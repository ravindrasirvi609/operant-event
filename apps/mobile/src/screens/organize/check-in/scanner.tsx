import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused } from 'expo-router/react-navigation';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { radius, spacing, useTheme } from '@/theme';

/** The camera, looking for ticket codes. It is off while another screen is in front. */
export function Scanner({ onCode }: { onCode(code: string): void }) {
  const theme = useTheme();
  const isFocused = useIsFocused();
  const [permission, ask] = useCameraPermissions();
  const [light, setLight] = useState(false);
  const frame = {
    aspectRatio: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: theme.fill,
  } as const;

  if (!permission) {
    return <View style={frame} />;
  }
  if (!permission.granted) {
    return (
      <View style={[frame, { justifyContent: 'center', gap: spacing.lg, padding: spacing.xl }]}>
        <Text style={{ textAlign: 'center' }}>
          {permission.canAskAgain
            ? 'The camera reads the code on a ticket.'
            : 'The camera is turned off for this app. Turn it on in the settings of your phone.'}
        </Text>
        <Button
          title={permission.canAskAgain ? 'Allow the camera' : 'Open settings'}
          onPress={() => void (permission.canAskAgain ? ask() : Linking.openSettings())}
        />
      </View>
    );
  }
  return (
    <View style={frame}>
      {isFocused ? (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={light}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => onCode(data)}
        />
      ) : null}
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Light"
        accessibilityState={{ checked: light }}
        hitSlop={8}
        onPress={() => setLight(!light)}
        style={{
          position: 'absolute',
          right: spacing.md,
          bottom: spacing.md,
          padding: spacing.md,
          borderRadius: radius.full,
          backgroundColor: light ? theme.brand : theme.card,
        }}
      >
        <Icon name="flash" color={light ? 'onBrand' : 'text'} size={22} />
      </Pressable>
    </View>
  );
}
