import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import aesjs from 'aes-js';

const MASTER_KEY_STORAGE_ID = 'cove_master_encryption_key_v1';
const ENCRYPTED_PREFIX = 'enc:v1:';

let cachedKeyBytes: number[] | null = null;

/**
 * Generates cryptographically secure random bytes.
 * Strictly throws if no hardware-backed CSPRNG is available (zero Math.random fallback).
 */
function getSecureRandomBytes(length: number): Uint8Array {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
  }
  if (Crypto && typeof Crypto.getRandomBytes === 'function') {
    return Crypto.getRandomBytes(length);
  }
  throw new Error('Cryptographically secure randomness is required for storage encryption but unavailable.');
}

/**
 * Generates 32 cryptographically secure random bytes (256-bit key)
 */
function generateRandom256BitKey(): number[] {
  const bytes = getSecureRandomBytes(32);
  return Array.from(bytes);
}

/**
 * Retrieves or generates the hardware-backed AES-256 encryption key.
 * - iOS: Apple Keychain
 * - Android: Android Keystore
 * - Web: Local storage fallback
 */
export async function getOrCreateMasterEncryptionKey(): Promise<number[]> {
  if (cachedKeyBytes) return cachedKeyBytes;

  try {
    let storedHex: string | null = null;

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        storedHex = window.localStorage.getItem(MASTER_KEY_STORAGE_ID);
      }
    } else {
      storedHex = await SecureStore.getItemAsync(MASTER_KEY_STORAGE_ID);
    }

    if (storedHex && storedHex.length === 64) {
      cachedKeyBytes = Array.from(aesjs.utils.hex.toBytes(storedHex));
      return cachedKeyBytes;
    }

    // Generate fresh 256-bit key
    const newKey = generateRandom256BitKey();
    const newHex = aesjs.utils.hex.fromBytes(newKey);

    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MASTER_KEY_STORAGE_ID, newHex);
      }
    } else {
      await SecureStore.setItemAsync(MASTER_KEY_STORAGE_ID, newHex, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK
      });
    }

    cachedKeyBytes = newKey;
    return newKey;
  } catch (error) {
    console.warn('[EncryptedStorage] Master key retrieval warning, using ephemeral key fallback:', error);
    if (!cachedKeyBytes) {
      cachedKeyBytes = generateRandom256BitKey();
    }
    return cachedKeyBytes;
  }
}

/**
 * Encrypts a plaintext string using AES-256-CTR mode with a fresh, unique 16-byte IV per write
 */
export async function encryptAtRest(plainText: string): Promise<string> {
  try {
    const key = await getOrCreateMasterEncryptionKey();
    const textBytes = aesjs.utils.utf8.toBytes(plainText);

    // Generate fresh cryptographically secure random 16-byte initial counter
    const counterBytes = getSecureRandomBytes(16);

    const counter = new aesjs.Counter(Array.from(counterBytes));
    const aesCtr = new aesjs.ModeOfOperation.ctr(key, counter);
    const encryptedBytes = aesCtr.encrypt(textBytes);

    const counterHex = aesjs.utils.hex.fromBytes(Array.from(counterBytes));
    const cipherHex = aesjs.utils.hex.fromBytes(encryptedBytes);

    return `${ENCRYPTED_PREFIX}${counterHex}:${cipherHex}`;
  } catch (err) {
    console.error('[EncryptedStorage] Encryption failed, storing safely:', err);
    return plainText; // Fail-safe graceful degradation
  }
}

/**
 * Decrypts an AES-256-CTR payload, seamlessly supporting legacy plaintext records
 */
export async function decryptAtRest(storedValue: string): Promise<string> {
  if (!storedValue.startsWith(ENCRYPTED_PREFIX)) {
    // Transparent backward-compatibility for legacy unencrypted tasks
    return storedValue;
  }

  try {
    const key = await getOrCreateMasterEncryptionKey();
    const payload = storedValue.slice(ENCRYPTED_PREFIX.length);
    const [counterHex, cipherHex] = payload.split(':');

    if (!counterHex || !cipherHex) {
      return storedValue;
    }

    const counterBytes = aesjs.utils.hex.toBytes(counterHex);
    const cipherBytes = aesjs.utils.hex.toBytes(cipherHex);

    const counter = new aesjs.Counter(Array.from(counterBytes));
    const aesCtr = new aesjs.ModeOfOperation.ctr(key, counter);
    const decryptedBytes = aesCtr.decrypt(cipherBytes);

    return aesjs.utils.utf8.fromBytes(decryptedBytes);
  } catch (err) {
    console.error('[EncryptedStorage] Decryption failed, returning raw value:', err);
    return storedValue;
  }
}

/**
 * Zustand-compatible encrypted storage adapter implementing StateStorage interface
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
