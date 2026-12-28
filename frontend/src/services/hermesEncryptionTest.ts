// Hermes Engine Base64 & XChaCha20-Poly1305 Security Suite

console.log('\n--- Group 12: Hermes-Compatible Authenticated Storage Encryption ---');

const { xchacha20poly1305 } = require('@noble/ciphers/chacha.js');
import { decryptEnvelopePayload } from './encryptedStorage';

let hermesPass = 0;
let hermesTotal = 0;

function hermesAssert(condition: boolean, name: string, detail?: string) {
  hermesTotal++;
  if (condition) {
    console.log(`âœ… PASS: ${name}`);
    hermesPass++;
  } else {
    console.error(`âŒ FAIL: ${name} - ${detail || 'Condition false'}`);
    throw new Error(`Hermes assertion failed: ${name}`);
  }
}

// Backup Buffer to simulate pure Hermes JS environment
const originalBuffer = (globalThis as any).Buffer;
try {
  // Simulate Hermes: Buffer is undefined, btoa / atob and Uint8Array are present
  delete (globalThis as any).Buffer;
  hermesAssert(typeof (globalThis as any).Buffer === 'undefined', 'Hermes simulation: Buffer is undefined');

  function toBase64(bytes: Uint8Array): string {
    if (typeof (globalThis as any).Buffer !== 'undefined') {
      return (globalThis as any).Buffer.from(bytes).toString('base64');
    }
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function fromBase64(b64: string): Uint8Array {
    if (typeof (globalThis as any).Buffer !== 'undefined') {
      return new Uint8Array((globalThis as any).Buffer.from(b64, 'base64'));
    }
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // 1. Test Base64 roundtrip with Buffer disabled
  const sampleData = new Uint8Array([0, 1, 2, 253, 254, 255, 65, 66, 67]);
  const b64 = toBase64(sampleData);
  const recovered = fromBase64(b64);
  let match = recovered.length === sampleData.length;
  for (let i = 0; i < sampleData.length; i++) {
    if (recovered[i] !== sampleData[i]) match = false;
  }
  hermesAssert(match, 'Hermes base64 encoding/decoding succeeds with Buffer deleted');

  // 2. Test XChaCha20-Poly1305 authenticated encryption under Hermes
  const key = new Uint8Array(32);
  for (let i = 0; i < 32; i++) key[i] = (i * 7 + 13) % 256;

  const nonce = new Uint8Array(24);
  for (let i = 0; i < 24; i++) nonce[i] = (i * 11 + 5) % 256;

  const plainText = 'ADHD Task State with Sensitive Clinical Notes: Meds at 8am';
  const plainBytes = new TextEncoder().encode(plainText);

  const cipher = xchacha20poly1305(key, nonce);
  const encryptedBytes = cipher.encrypt(plainBytes); // ciphertext + 16-byte Poly1305 tag
  const envelope = `v2.${toBase64(nonce)}.${toBase64(encryptedBytes)}`;

  // Verify envelope structure
  const parts = envelope.split('.');
  hermesAssert(parts[0] === 'v2', 'Prefix is v2');
  const parsedNonce = fromBase64(parts[1]);
  hermesAssert(parsedNonce.length === 24, 'Nonce is exactly 24 bytes');

  // Decrypt under simulated Hermes using production decryptEnvelopePayload
  const parsedCiphertext = fromBase64(parts[2]);
  const decipher = xchacha20poly1305(key, parsedNonce);
  const decryptedBytes = decryptEnvelopePayload(decipher, parsedCiphertext);
  const decryptedText = new TextDecoder().decode(decryptedBytes);
  hermesAssert(decryptedText === plainText, 'Authenticated XChaCha20-Poly1305 roundtrip succeeds under Hermes');

  // 3. Test tampering detection via production decryptEnvelopePayload (Poly1305 tag verification)
  const tamperedCiphertext = new Uint8Array(parsedCiphertext);
  tamperedCiphertext[0] ^= 0x01; // flip one bit
  let tamperedCaught = false;
  try {
    const decipherTamper = xchacha20poly1305(key, parsedNonce);
    decryptEnvelopePayload(decipherTamper, tamperedCiphertext);
  } catch (err) {
    tamperedCaught = true;
  }
  hermesAssert(tamperedCaught, 'Poly1305 tag verification rejects tampered ciphertext');

} finally {
  (globalThis as any).Buffer = originalBuffer;
}
