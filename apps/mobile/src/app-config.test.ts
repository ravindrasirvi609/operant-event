import { getConfig } from 'expo/config';
import { compileModsAsync } from 'expo/config-plugins';
import { join } from 'node:path';

const root = join(__dirname, '..');

interface Permission {
  $: { 'android:name': string; 'tools:node'?: string };
}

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
