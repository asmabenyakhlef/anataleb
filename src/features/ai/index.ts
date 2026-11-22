import Constants from 'expo-constants';
import { fetch as expoFetch } from 'expo/fetch';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { HttpAIProvider, registerDevice } from './http';
import { MockAIProvider } from './mock';
import { type AIProvider } from './types';
import { resolveServiceUrl } from './url';

export * from './types';
export { buildAIContext, detectIntent } from './context';

const TOKEN_KEY = 'anataleb.ai.deviceToken';
const DEVICE_ID_KEY = 'anataleb.ai.deviceId';

/** expo/fetch streams response bodies, which the default React Native fetch does not. */
const streamingFetch = expoFetch as unknown as (input: string, init: RequestInit) => Promise<Response>;

async function deviceId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
  if (existing) return existing;
  // A label for the service's rate limits, not a secret.
  const id = `dev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
  return id;
}

/**
 * The AI service URL from `.env`, with `localhost` replaced by the laptop's LAN address when the app runs on a
 * phone or emulator in development (see ./url.ts). Null means no service: the built-in mock answers.
 */
export const aiServiceUrl = resolveServiceUrl(
  process.env.EXPO_PUBLIC_AI_SERVICE_URL,
  Platform.OS === 'web' ? null : Constants.expoConfig?.hostUri,
);

function createProvider(): AIProvider {
  const baseUrl = aiServiceUrl;
  if (!baseUrl) return new MockAIProvider();

  return new HttpAIProvider({
    baseUrl,
    fetchImpl: streamingFetch,
    async getToken() {
      const cached = await SecureStore.getItemAsync(TOKEN_KEY);
      if (cached) return cached;
      const token = await registerDevice(
        baseUrl,
        {
          deviceId: await deviceId(),
          platform: Platform.OS,
          appVersion: Constants.expoConfig?.version ?? '0',
        },
        streamingFetch,
      );
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      return token;
    },
    onTokenRejected: () => SecureStore.deleteItemAsync(TOKEN_KEY),
  });
}

/** The real AI service when EXPO_PUBLIC_AI_SERVICE_URL is set (docs/AI_CONTRACT.md), the offline mock otherwise. */
export const aiProvider: AIProvider = createProvider();
