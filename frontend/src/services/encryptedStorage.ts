import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import aesjs from 'aes-js';

const MASTER_KEY_STORAGE_ID = 'cove_master_encryption_key_v2';
const V2_PREFIX = 'v2.';
const LEGACY_V1_PREFIX = 'enc:v1:';

let cachedKeyBytes: Uint8Array | null = null;

/**
 * Base64 conversion helpers compatible with Hermes, React Native, Web, and Node.
 */
function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Generates cryptographically secure random bytes using hardware-backed CSPRNG (expo-crypto).
 * Hermes and React Native compliant.
 */
function getSecureRandomBytes(length: number): Uint8Array {
  try {
    return getRandomBytes(length);
  } catch {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      const bytes = new Uint8Array(length);
      globalThis.crypto.getRandomValues(bytes);
      return bytes;
    }
    throw new Error('Hardware-backed CSPRNG (expo-crypto) required for storage encryption but unavailable.');
  }
}

/**
 * Generates 32 cryptographically secure random bytes (256-bit key)
 */
function generateRandom256BitKey(): Uint8Array {
  return getSecureRandomBytes(32);
}

/**
 * Retrieves or generates the hardware-backed authenticated master encryption key.
 * - iOS: Apple Keychain via expo-secure-store
 * - Android: Android Keystore via expo-secure-store
 * - Web: Local storage fallback
 */
export async function getOrCreateMasterEncryptionKey(): Promise<Uint8Array> {
  if (cachedKeyBytes) return cachedKeyBytes;

  try {
    let storedB64: string | null = null;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        storedB64 = window.localStorage.getItem(MASTER_KEY_STORAGE_ID);
      }
    } else {
      storedB64 = await SecureStore.getItemAsync(MASTER_KEY_STORAGE_ID);
    }

    if (storedB64) {
      cachedKeyBytes = fromBase64(storedB64);
      if (cachedKeyBytes.length === 32) {
        return cachedKeyBytes;
      }
    }

    // Generate fresh 256-bit key
    const newKey = generateRandom256BitKey();
    const newB64 = toBase64(newKey);

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MASTER_KEY_STORAGE_ID, newB64);
      }
    } else {
      await SecureStore.setItemAsync(MASTER_KEY_STORAGE_ID, newB64, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK
      });
    }

    cachedKeyBytes = newKey;
    return newKey;
  } catch (error) {
    console.warn('[EncryptedStorage] Master key retrieval warning, using memory key fallback:', error);
    if (!cachedKeyBytes) {
      cachedKeyBytes = generateRandom256BitKey();
    }
    return cachedKeyBytes;
  }
}

/**
 * Encrypts a plaintext string using authenticated XChaCha20-Poly1305 mode
 * with a fresh, unique 24-byte nonce per write. Outputs a versioned envelope 'v2.<nonce>.<ciphertext+tag>'.
 */
export async function encryptAtRest(plainText: string): Promise<string> {
  const key = await getOrCreateMasterEncryptionKey();
  const plainBytes = new TextEncoder().encode(plainText);

  // Generate fresh 24-byte nonce per write via CSPRNG
  const nonce = getSecureRandomBytes(24);
  const cipher = xchacha20poly1305(key, nonce);
  const encryptedBytes = cipher.encrypt(plainBytes);

  return `${V2_PREFIX}${toBase64(nonce)}.${toBase64(encryptedBytes)}`;
}

/**
 * Decrypts an authenticated XChaCha20-Poly1305 envelope.
 * Strictly throws on tampering / authentication failure (never silently wipes).
 * Supports transparent one-time migration from legacy v1 unauthenticated records.
 */
export function decryptEnvelopePayload(cipher: any, ciphertextAndTag: Uint8Array): Uint8Array {
  return cipher.decrypt(ciphertextAndTag);
}

export async function decryptAtRest(storedValue: string): Promise<string> {
  if (storedValue.startsWith(V2_PREFIX)) {
    const parts = storedValue.slice(V2_PREFIX.length).split('.');
    if (parts.length !== 2) {
      throw new Error('[EncryptedStorage] Malformed v2 authenticated envelope.');
    }

    const nonce = fromBase64(parts[0]);
    const ciphertextAndTag = fromBase64(parts[1]);
    const key = await getOrCreateMasterEncryptionKey();

    const cipher = xchacha20poly1305(key, nonce);
    // cipher.decrypt throws an exception if the Poly1305 MAC does not authenticate (tampered)
    const decryptedBytes = decryptEnvelopePayload(cipher, ciphertextAndTag);
    return new TextDecoder().decode(decryptedBytes);
  }

  if (storedValue.startsWith(LEGACY_V1_PREFIX)) {
    // One-time legacy v1 migration
    const key = await getOrCreateMasterEncryptionKey();
    const payload = storedValue.slice(LEGACY_V1_PREFIX.length);
    const [counterHex, cipherHex] = payload.split(':');

    if (!counterHex || !cipherHex) {
      return storedValue;
    }

    const counterBytes = aesjs.utils.hex.toBytes(counterHex);
    const cipherBytes = aesjs.utils.hex.toBytes(cipherHex);

    const counter = new aesjs.Counter(Array.from(counterBytes));
    const aesCtr = new aesjs.ModeOfOperation.ctr(Array.from(key), counter);
    const decryptedBytes = aesCtr.decrypt(cipherBytes);

    return aesjs.utils.utf8.fromBytes(decryptedBytes);
  }

  // Transparent backward-compatibility for unencrypted strings
  return storedValue;
}

/**
 * Zustand-compatible encrypted storage adapter implementing StateStorage interface.
 */
export const EncryptedAsyncStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const encrypted = await AsyncStorage.getItem(name);
    if (!encrypted) return null;
    return decryptAtRest(encrypted);
  },
  setItem: async (name: string, value: string): Promise<void> => {
    const encrypted = await encryptAtRest(value);
    await AsyncStorage.setItem(name, encrypted);
  },
  removeItem: async (name: string): Promise<void> => {
    await AsyncStorage.removeItem(name);
  }
};
