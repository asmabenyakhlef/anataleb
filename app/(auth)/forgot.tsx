import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  PasswordField,
  Screen,
  ScreenHeader,
  TextField,
  TextLink,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { appHasher, isEmail, resetCodes } from '@/features/auth';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

/**
 * Mock "email a code" reset. There is no mail server, so the code appears in a demo inbox card.
 */
export default function ForgotPassword() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { tones } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ code?: string; password?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!isEmail(email)) {
      setEmailError(t('validation.email'));
      return;
    }
    setBusy(true);
    const c = await resetCodes.request(repos, email).catch(() => null);
    setBusy(false);
    setDemoCode(c);
    setSent(true);
  };

  const reset = async () => {
    if (password !== confirm) {
      setErrors({ confirm: t('validation.passwordMatch') });
      return;
    }
    setBusy(true);
    const res = await resetCodes.reset(repos, appHasher, email, code, password).catch(() => null);
    setBusy(false);
    if (!res) {
      toast.show(t('states.generic'), 'error');
    } else if (!res.ok) {
      setErrors(res.error === 'validation.code' ? { code: t(res.error) } : { password: t(res.error) });
    } else {
      toast.show(t('forgot.done'), 'success');
      router.replace('/login');
    }
  };

  return (
    <Screen>
      <ScreenHeader back title={t('forgot.title')} subtitle={sent ? undefined : t('forgot.subtitle')} />
      {!sent ? (
        <>
          <TextField
            label={t('login.email')}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setEmailError(null);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            ltr
            error={emailError}
            onSubmitEditing={send}
          />
          <Button
            label={t('forgot.send')}
            icon="mail-outline"
            size="lg"
            fullWidth
            loading={busy}
            onPress={send}
          />
        </>
      ) : (
        <>
          <AppText variant="h3">{t('forgot.sentTitle')}</AppText>
          <AppText variant="body">{t('forgot.sentBody', { email })}</AppText>
          {demoCode && (
            <BubbleCard tone="gold" tail="start">
              <View style={[styles.mail, { flexDirection: dir.row }]}>
                <Ionicons name="mail-unread-outline" size={22} color={tones.gold.fg} />
                <AppText variant="bodyBold" color={tones.gold.fg} style={{ flex: 1 }}>
                  {t('forgot.demoMail', { code: demoCode })}
                </AppText>
              </View>
            </BubbleCard>
          )}
          <TextField
            label={t('forgot.code')}
            value={code}
            onChangeText={(v) => {
              setCode(v.replace(/\D/g, '').slice(0, 6));
              setErrors({});
            }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            ltr
            maxLength={6}
            error={errors.code}
          />
          <PasswordField
            label={t('forgot.newPassword')}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setErrors({});
            }}
            showStrength
            autoComplete="new-password"
            error={errors.password}
          />
          <PasswordField
            label={t('forgot.confirm')}
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setErrors({});
            }}
            autoComplete="new-password"
            error={errors.confirm}
            onSubmitEditing={reset}
          />
          <Button
            label={t('forgot.reset')}
            icon="key-outline"
            size="lg"
            fullWidth
            loading={busy}
            disabled={code.length !== 6 || !password}
            onPress={reset}
          />
          <TextLink label={t('forgot.resend')} onPress={() => void send()} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mail: { alignItems: 'center', gap: spacing.sm },
});
