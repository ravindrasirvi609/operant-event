import { getConfig } from 'expo/config';
import { compileModsAsync } from 'expo/config-plugins';
import { join } from 'node:path';
import appConfig from '../app.config';
import { expo } from '../app.json';

const root = join(__dirname, '..');

interface Permission {
  $: { 'android:name': string; 'tools:node'?: string };
}

describe('the address of the API in a build', () => {
  const EAS_BUILD_PROFILE = process.env.EAS_BUILD_PROFILE;
  const EXPO_PUBLIC_API_URL = process.env.EXPO_PUBLIC_API_URL;
  const setEnv = (values: Record<string, string | undefined>) => {
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  };
  afterEach(() => setEnv({ EAS_BUILD_PROFILE, EXPO_PUBLIC_API_URL }));

  const build = (profile: string, url?: string) => {
    setEnv({ EAS_BUILD_PROFILE: profile, EXPO_PUBLIC_API_URL: url });
    return appConfig({ config: expo } as never);
  };

  test.each(['preview', 'production'])('has to be set for %s', (profile) => {
    expect(() => build(profile)).toThrow(`EXPO_PUBLIC_API_URL is missing for the "${profile}" build`);
    expect(build(profile, 'https://api.test/api/v1')).toEqual(expo);
  });

  test('may be left out for development', () => {
    expect(build('development')).toEqual(expo);
  });
});

/** A plugin that is told "no camera" takes the permission away from the ticket scanner too. */
test('no plugin removes the camera permission', async () => {
  const { exp } = getConfig(root, { isModdedConfig: true, skipSDKVersionRequirement: true });
  const result = await compileModsAsync(exp as never, {
    projectRoot: root,
    introspect: true,
    platforms: ['android'],
    assertMissingModProviders: false,
  });
  const permissions: Permission[] =
    (
      result as never as {
        _internal: { modResults: { android: { manifest: { manifest: Record<string, Permission[]> } } } };
      }
    )._internal.modResults.android.manifest.manifest['uses-permission'] ?? [];
  const removed = permissions
    .filter(({ $ }) => $['tools:node'] === 'remove')
    .map(({ $ }) => $['android:name']);
  expect(removed).toEqual(['android.permission.RECORD_AUDIO']);
});
