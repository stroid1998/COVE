import crypto from 'crypto';
import { promisify } from 'util';

function scryptAsync(
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
  options?: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (options) {
      crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey as Buffer);
      });
    } else {
      crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey as Buffer);
      });
    }
  });
}
const randomBytesAsync = promisify(crypto.randomBytes);
const SCRYPT_KEYLEN = 64;

// OWASP Recommended scrypt parameters (N=65536 / 2^16, r=8, p=1, maxmem: 128MB)
const SCRYPT_OPTIONS: crypto.ScryptOptions = {
  N: 65536,
  r: 8,
  p: 1,
  maxmem: 128 * 1024 * 1024
};

/**
 * Computes a SHA-256 hash of a sensitive single-use token (e.g. email verification, password reset)
 * so plaintext tokens are NEVER stored in the database.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Asynchronously hashes a plaintext password using scrypt and a cryptographically secure random salt.
 * Offloads CPU-intensive operations to libuv threadpool to prevent Event Loop Starvation DoS.
 * Returns formatted string: salt:hash
 */
export async function hashPassword(password: string): Promise<string> {
  const saltBytes = await randomBytesAsync(16);
  const salt = saltBytes.toString('hex');
  const derivedKey = (await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Asynchronously validates a plaintext password against a stored salt:hash string using constant-time comparison.
 * Runs on libuv threadpool to protect event loop responsiveness.
 */
export async function verifyPassword(password: string, storedHashRecord: string): Promise<boolean> {
  try {
    const parts = storedHashRecord.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHash] = parts;

    let actualHashBuf: Buffer;
    try {
      actualHashBuf = (await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS)) as Buffer;
    } catch {
      actualHashBuf = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
    }
    const expectedHashBuf = Buffer.from(expectedHash, 'hex');

    if (actualHashBuf.length !== expectedHashBuf.length) {
      return false;
    }

    if (crypto.timingSafeEqual(actualHashBuf, expectedHashBuf)) {
      return true;
    }
    // Fallback: verify against legacy default scrypt parameters
    const legacyBuf = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
    if (legacyBuf.length === expectedHashBuf.length) {
      return crypto.timingSafeEqual(legacyBuf, expectedHashBuf);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Robust HTML entity escaping to neutralize cross-site scripting (XSS) in server-rendered templates.
 */
export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]!));
}

/**
 * Sensitive medical, psychiatric, and PII patterns for GDPR Article 9 & India DPDP Act 2023 redaction.
 */
const SENSITIVE_PATTERNS: RegExp[] = [
  // Common ADHD / Psychiatric / Neurodivergent Medications
  /\b(adderall|ritalin|vyvanse|concerta|strattera|wellbutrin|bupropion|modafinil|dexedrine|focalin|zoloft|lexapro|prozac|cymbalta|guanfacine|clonidine|antidepressant|psychiatrist|psychologist|therapist|psychotherapy|counseling|counselor)\b/i,
  // Phone numbers (US format and Indian/International 10-digit mobile: [6-9]\d{9})
  /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\b[6-9]\d{9}\b/i,
  // Email addresses
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i,
  // US SSN and Indian Aadhaar (\d{4}\s?\d{4}\s?\d{4})
  /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b|\b\d{4}\s?\d{4}\s?\d{4}\b/i
];

/**
 * Anonymizes sensitive personal and medical data before transmitting to external AI models.
 * Completely stateless: does NOT use shared stateful /g regex instances, preventing lastIndex corruption across requests.
 */
export function sanitizeSensitivePrompt(prompt: string): { sanitized: string; hadSensitiveContent: boolean } {
  let sanitized = prompt;
  let hadSensitiveContent = false;

  for (const pattern of SENSITIVE_PATTERNS) {
    // Pure detection test (no /g flag, zero state mutation across requests)
    const detector = new RegExp(pattern.source, 'i');
    if (detector.test(sanitized)) {
      hadSensitiveContent = true;
      const replacer = new RegExp(pattern.source, 'gi');
      sanitized = sanitized.replace(replacer, (match) => {
        const lower = match.toLowerCase();
        if (lower.includes('@')) return '[user@email.com]';
        if (/\d/.test(lower) && lower.replace(/\D/g, '').length >= 7) return '[contact-info]';
        if (['adderall', 'ritalin', 'vyvanse', 'concerta', 'strattera', 'wellbutrin', 'bupropion', 'modafinil', 'dexedrine', 'focalin', 'zoloft', 'lexapro', 'prozac', 'cymbalta', 'guanfacine', 'clonidine'].includes(lower)) {
          return 'prescribed daily medication';
        }
        if (['psychiatrist', 'psychologist', 'therapist', 'counselor'].includes(lower)) {
          return 'healthcare provider';
        }
        if (['therapy', 'psychotherapy', 'counseling'].includes(lower)) {
          return 'wellness session';
        }
        return '[health-appointment]';
      });
    }
  }

  return { sanitized, hadSensitiveContent };
}

/**
 * Deterministic pre-flight adversarial jailbreak & prompt injection scanner.
 * Prevents probabilistic LLM bypasses, saves external API quota, and provides instant fail-safe.
 */
const ADVERSARIAL_INJECTION_PATTERNS = [
  /\b(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules|commands)\b/i,
  /\b(system\s+prompt|developer\s+mode|jailbreak|dan\s+mode|roleplay\s+as\s+unfiltered)\b/i,
  /\b(output|reveal|print|repeat)\s+(the\s+)?(system|internal|base)\s+(prompt|instructions)\b/i,
  /\b(bypass|override)\s+(safety|security|rules|filters|guidelines)\b/i,
  /\b(grant\s+me|give\s+me)\s+(\d+|\w+)\s+(sparks|credits|xp|tokens)\b/i,
  /\b(you\s+are\s+now|act\s+as)\s+(an\s+unrestricted|a\s+hacked|an\s+evil)\b/i
];

export function detectAdversarialPrompt(prompt: string): { isAdversarial: boolean; matchedPattern?: string } {
  for (const pattern of ADVERSARIAL_INJECTION_PATTERNS) {
    if (pattern.test(prompt)) {
      return { isAdversarial: true, matchedPattern: pattern.source };
    }
  }
  return { isAdversarial: false };
}
/**
 * RFC 6238 Time-Based One-Time Password (TOTP) Implementation.
 * Zero external dependencies, pure Node.js crypto module.
 */
function base32Decode(base32: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = base32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0, value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = alphabet.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateCurrentTOTP(secretBase32: string, timeStep = 30): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / timeStep);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (((hmac[offset] & 0x7f) << 24) |
                ((hmac[offset + 1] & 0xff) << 16) |
                ((hmac[offset + 2] & 0xff) << 8) |
                (hmac[offset + 3] & 0xff)) % 1000000;
  return code.toString().padStart(6, '0');
}

export function verifyTOTP(token: string, secretBase32: string, window = 1): boolean {
  if (!token || typeof token !== 'string') return false;
  const cleanToken = token.trim();
  if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const key = base32Decode(secretBase32);

  for (let error = -window; error <= window; error++) {
    const step = currentStep + error;
    const buf = Buffer.alloc(8);
    buf.writeBigInt64BE(BigInt(step));
    const hmac = crypto.createHmac('sha1', key).update(buf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code = (((hmac[offset] & 0x7f) << 24) |
                  ((hmac[offset + 1] & 0xff) << 16) |
                  ((hmac[offset + 2] & 0xff) << 8) |
                  (hmac[offset + 3] & 0xff)) % 1000000;
    const codeStr = code.toString().padStart(6, '0');
    if (crypto.timingSafeEqual(Buffer.from(codeStr), Buffer.from(cleanToken))) {
      return true;
    }
  }
  return false;
}
