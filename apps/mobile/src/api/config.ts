import Constants from 'expo-constants';

const DEVELOPMENT_PORT = 3001;

/** In development the API runs on the same computer as Metro, whose address the phone already knows. */
function developmentUrl(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:${DEVELOPMENT_PORT}/api/v1`;
}

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  if (!__DEV__) {
    throw new Error('EXPO_PUBLIC_API_URL was not set when this app was built.');
  }
  return developmentUrl();
}

export const API_URL = resolveApiUrl();
