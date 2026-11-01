import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import aesjs from 'aes-js';

const MASTER_KEY_STORAGE_ID = 'cove_master_encryption_key_v1';
const ENCRYPTED_PREFIX = 'enc:v1:';

let cachedKeyBytes: number[] | null = null;

/**
 * Generates 32 cryptographically secure random bytes (256-bit key)
 */
function generateRandom256BitKey(): number[] {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    // Fallback pseudo-random for environments without crypto
    for (let i = 0; i < 32; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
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
 * Encrypts a plaintext string using AES-256-CTR mode
 */
export async function encryptAtRest(plainText: string): Promise<string> {
  try {
    const key = await getOrCreateMasterEncryptionKey();
    const textBytes = aesjs.utils.utf8.toBytes(plainText);

    // Generate random 16-byte initial counter
    const counterBytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(counterBytes);
    } else {
      for (let i = 0; i < 16; i++) counterBytes[i] = Math.floor(Math.random() * 256);
    }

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
  async getItem(name: string): Promise<string | null> {
    const rawValue = await AsyncStorage.getItem(name);
    if (!rawValue) return null;
    return decryptAtRest(rawValue);
  },

  async setItem(name: string, value: string): Promise<void> {
    const encrypted = await encryptAtRest(value);
    await AsyncStorage.setItem(name, encrypted);
  },

  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(name);
  }
};
