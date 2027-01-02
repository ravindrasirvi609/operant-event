import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Everything is in app.json. This only stops a store or test build that could not reach the API. */
export default ({ config }: ConfigContext): ExpoConfig => {
  // Set by EAS on the build server.
  const profile = process.env.EAS_BUILD_PROFILE;
  if (profile && profile !== 'development' && !process.env.EXPO_PUBLIC_API_URL?.trim()) {
    throw new Error(
      `EXPO_PUBLIC_API_URL is missing for the "${profile}" build. Set it to the address of the API, with /api/v1, in the "${profile}" environment of the Expo project, then build again.`,
    );
  }
  return config as ExpoConfig;
};
