import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDirection } from '@/i18n';
import { radii, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

type Tone = 'info' | 'success' | 'error';
export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ToastState {
  message: string;
  tone: Tone;
  action?: ToastAction;
}

const ToastContext = createContext<{
  show: (message: string, tone?: Tone, action?: ToastAction) => void;
}>({
  show: () => undefined,
});

export const useToast = () => useContext(ToastContext);

const ICONS: Record<Tone, keyof typeof Ionicons.glyphMap> = {
  info: 'information-circle',
  success: 'checkmark-circle',
  error: 'alert-circle',
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const dir = useDirection();
  const { colors } = useTheme();
  const [toast, setToast] = useState<ToastState | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (message: string, tone: Tone = 'info', action?: ToastAction) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, tone, action });
      Haptics.notificationAsync(
        tone === 'error' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      Animated.timing(anim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(
        () => {
          Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() =>
            setToast(null),
          );
        },
        action ? 5000 : 2800,
      );
    },
    [anim],
  );

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(anim, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => setToast(null));
  }, [anim]);

  const value = useMemo(() => ({ show }), [show]);
  const bg = toast?.tone === 'error' ? colors.danger : colors.ink;
  const iconColor = toast?.tone === 'success' ? colors.accent : colors.textOnDark;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents={toast.action ? 'box-none' : 'none'}
          accessibilityLiveRegion="polite"
          style={[
            styles.toast,
            {
              top: insets.top + spacing.sm,
              backgroundColor: bg,
              opacity: anim,
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
            },
          ]}
        >
          <View style={[styles.row, { flexDirection: dir.row }]}>
            <Ionicons name={ICONS[toast.tone]} size={22} color={iconColor} />
            <AppText variant="bodyBold" color={colors.textOnDark} style={{ flex: 1 }}>
              {toast.message}
            </AppText>
            {toast.action && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  toast.action?.onPress();
                  hide();
                }}
                hitSlop={8}
                style={styles.action}
              >
                <AppText variant="bodyBold" color={colors.accent}>
                  {toast.action.label}
                </AppText>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: radii.lg,
    borderBottomLeftRadius: radii.sm / 2,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  row: { alignItems: 'center', gap: spacing.sm },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
});
