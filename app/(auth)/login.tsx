import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Button,
  Chip,
  PasswordField,
  Screen,
  ScreenHeader,
  TextField,
  TextLink,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { type VerificationStatus } from '@/data/schemas';
import { appHasher, isEmail, logIn, useSession } from '@/features/auth';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

/** Shared password of the seeded demo accounts (also printed in the README). */
const DEMO_PASSWORD = 'Taleb2026!';

interface DemoAccount {
  email: string;
  firstName: string;
  status: VerificationStatus;
}

/** Email + password. The route guards then send the student to verification, waiting or the app. */
export default function LogIn() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const signIn = useSession((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<DemoAccount[]>([]);

  useEffect(() => {
    void (async () => {
      const accounts = await repos.students.listDemoAccounts();
      const withStatus = await Promise.all(
        accounts.map(async (a) => {
          const s = await repos.students.findByEmail(a.email);
          const v = s ? await repos.verification.getForStudent(s.id) : null;
          return { email: a.email, firstName: a.firstName, status: v?.status ?? 'unverified' };
        }),
      );
      setDemo(withStatus);
    })().catch(() => setDemo([]));
  }, [repos]);

  const submit = async () => {
    if (busy) return;
    if (!isEmail(email) || !password) {
      setError(t('login.invalid'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await logIn(repos, appHasher, email, password);
      if (!res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
        setError(t('login.invalid'));
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await signIn({ id: res.student.id, studentId: res.student.studentId });
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader back title={t('login.title')} subtitle={t('login.subtitle')} />
      <TextField
        label={t('login.email')}
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setError(null);
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        autoCorrect={false}
        ltr
        returnKeyType="next"
      />
      <PasswordField
        label={t('login.password')}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        error={error}
        onSubmitEditing={submit}
      />
      <TextLink label={t('login.forgot')} onPress={() => router.push('/forgot')} />
      <Button
        label={t('login.submit')}
        icon="log-in-outline"
        size="lg"
        fullWidth
        loading={busy}
        onPress={submit}
      />
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <AppText variant="body" color={colors.textMuted}>
          {t('login.noAccount')}
        </AppText>
        <TextLink label={t('login.create')} onPress={() => router.replace('/signup')} />
      </View>

      {demo.length > 0 && (
        <View style={styles.demo}>
          <AppText variant="small" color={colors.textMuted}>
            {t('login.demoTitle', { password: DEMO_PASSWORD })}
          </AppText>
          <View style={[styles.chips, { flexDirection: dir.row }]}>
            {demo.map((d) => (
              <Chip
                key={d.email}
                label={`${d.firstName} · ${t(`login.status.${d.status}`)}`}
                selected={email === d.email}
                onPress={() => {
                  setEmail(d.email);
                  setPassword(DEMO_PASSWORD);
                  setError(null);
                }}
              />
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  demo: { gap: spacing.sm, paddingTop: spacing.md },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
});
