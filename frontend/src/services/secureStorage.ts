import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const AUTH_TOKEN_KEY = 'cove_auth_token_secure';
const LEGACY_AUTH_TOKEN_KEY = 'capacity_auth_token_secure';

/**
 * Secure token storage:
 * - Native iOS: Apple Keychain (Hardware-backed encrypted storage)
 * - Native Android: Android Keystore + EncryptedSharedPreferences
 * - Web: In-memory with fallback to web storage
 */
export const SecureTokenStorage = {
  async setToken(token: string): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
        }
        return;
      }
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK
      });
    } catch (e) {
      console.warn('[SecureTokenStorage] Failed to store secure token:', e);
    }
  },

  async getToken(): Promise<string | null> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          return window.sessionStorage.getItem(AUTH_TOKEN_KEY) || window.sessionStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
        }
        return null;
      }
      const token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
      if (token) return token;
      // Legacy migration check
      const legacyToken = await SecureStore.getItemAsync(LEGACY_AUTH_TOKEN_KEY);
      if (legacyToken) {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, legacyToken);
        await SecureStore.deleteItemAsync(LEGACY_AUTH_TOKEN_KEY);
        return legacyToken;
      }
      return null;
    } catch (e) {
      console.warn('[SecureTokenStorage] Failed to retrieve secure token:', e);
      return null;
    }
  },

  async removeToken(): Promise<void> {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
          window.sessionStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
        }
        return;
      }
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
      await SecureStore.deleteItemAsync(LEGACY_AUTH_TOKEN_KEY);
    } catch (e) {
      console.warn('[SecureTokenStorage] Failed to remove secure token:', e);
    }
  }
};
