import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { passwordStrength } from '@/features/auth/password';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { TextField } from './TextField';

export interface PasswordFieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string | null;
  /** Shows the 4-bar strength meter and the rule hint. */
  showStrength?: boolean;
  autoComplete?: 'password' | 'new-password';
  onSubmitEditing?: () => void;
}

export function PasswordField({
  label,
  value,
  onChangeText,
  error,
  showStrength,
  autoComplete = 'password',
  onSubmitEditing,
}: PasswordFieldProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const dir = useDirection();
  const [visible, setVisible] = useState(false);
  const strength = passwordStrength(value);
  const barColor = [colors.danger, colors.danger, colors.warning, colors.success, colors.success][
    strength.score
  ]!;

  return (
    <View style={{ gap: spacing.xs }}>
      <View>
        <TextField
          label={label}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={autoComplete}
          textContentType={autoComplete === 'new-password' ? 'newPassword' : 'password'}
          ltr
          error={error}
          onSubmitEditing={onSubmitEditing}
          style={{ paddingEnd: 52 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? t('password.hide') : t('password.show')}
          onPress={() => setVisible((v) => !v)}
          hitSlop={8}
          style={[styles.eye, dir.isRTL ? { left: 4 } : { right: 4 }]}
        >
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
        </Pressable>
      </View>
      {showStrength && (
        <View style={{ gap: spacing.xs }}>
          <View style={[styles.bars, { flexDirection: dir.row }]}>
            {[1, 2, 3, 4].map((i) => (
              <View
                key={i}
                style={[styles.bar, { backgroundColor: i <= strength.score ? barColor : colors.skeleton }]}
              />
            ))}
          </View>
          <AppText variant="small" color={colors.textMuted}>
            {value ? t('password.strength', { level: t(`password.${strength.key}`) }) : t('password.hint')}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Vertically centered on the 52px input, below the label line.
  eye: {
    position: 'absolute',
    bottom: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: { gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
});
