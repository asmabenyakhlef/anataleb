import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createResetCodes } from './accounts';
import { type Hasher } from './password';
import { createSessionStore, type SessionStorage } from './session';

export * from './accounts';
export * from './password';

const secureStorage: SessionStorage = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};

/** App-wide session (expo-secure-store). Hydrated once in the root layout. */
export const useSession = createSessionStore(secureStorage);

/** SHA-256 and random bytes from expo-crypto (works in Expo Go). */
export const appHasher: Hasher = {
  sha256: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  randomHex: (bytes) =>
    Array.from(Crypto.getRandomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join(''),
};

/** One reset-code store for the app's lifetime. */
export const resetCodes = createResetCodes();
