import { router } from 'expo-router';
import { useRef } from 'react';
import { Image, Pressable } from 'react-native';
import { radii } from '@/theme';

const SECRET_TAPS = 5;
const WINDOW_MS = 2500;

/**
 * The brand logo. Hidden door: 5 quick taps (or a long press) open the Demo Admin screen,
 * which plays the verification team in this backend-less prototype.
 */
export function Logo({ size = 56, secret = true }: { size?: number; secret?: boolean }) {
  const taps = useRef<number[]>([]);
  const openAdmin = () => router.push('/demo-admin');

  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel="Ana Taleb"
      disabled={!secret}
      onLongPress={openAdmin}
      delayLongPress={1200}
      onPress={() => {
        const now = Date.now();
        taps.current = [...taps.current.filter((t) => now - t < WINDOW_MS), now];
        if (taps.current.length >= SECRET_TAPS) {
          taps.current = [];
          openAdmin();
        }
      }}
    >
      <Image
        source={require('../../assets/logo.png')}
        style={{ width: size, height: size, borderRadius: size > 48 ? radii.sm : radii.sm / 2 }}
        accessibilityIgnoresInvertColors
      />
    </Pressable>
  );
}
