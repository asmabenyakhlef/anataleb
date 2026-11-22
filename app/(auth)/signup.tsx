import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { SlideInLeft, SlideInRight } from 'react-native-reanimated';
import {
  AppText,
  Avatar,
  Button,
  Checkbox,
  Chip,
  DateField,
  fromDateOnly,
  PasswordField,
  PhotoSourceSheet,
  Screen,
  ScreenHeader,
  StepProgress,
  TextField,
  TextLink,
  toDateOnly,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { UNIVERSITIES } from '@/data/reference/tunisia';
import {
  appHasher,
  MIN_AGE,
  SIGN_UP_STEPS,
  signUp,
  type FieldErrors,
  type SignUpInput,
  useSession,
  validateSignUp,
} from '@/features/auth';
import { type AppLanguage, useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

const STEP_KEYS = ['account', 'about', 'studies', 'photo'] as const;
const YEARS = [1, 2, 3, 4, 5, 6, 7];

/** Create account: 4 short steps, each validated before moving on. Ends signed in, on verification. */
export default function SignUp() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const signIn = useSession((s) => s.signIn);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState<SignUpInput>({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    birthDate: '',
    university: '',
    faculty: '',
    year: 0,
    photoUri: null,
    acceptedTerms: false,
    language: i18n.language as AppLanguage,
  });

  const set = <K extends keyof SignUpInput>(key: K, value: SignUpInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const err = (key: keyof SignUpInput) => (errors[key] ? t(errors[key]!) : null);

  const now = new Date();
  const maxBirth = new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate());
  const uni = UNIVERSITIES.find((u) => u.code === form.university);

  const next = async () => {
    const found = validateSignUp(form, SIGN_UP_STEPS[step]!);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    if (step < STEP_KEYS.length - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      const res = await signUp(repos, appHasher, { ...form, language: i18n.language as AppLanguage });
      if (!res.ok) {
        setErrors(res.errors);
        const first = SIGN_UP_STEPS.findIndex((fields) => fields.some((f) => res.errors[f]));
        if (first >= 0) setStep(first);
        return;
      }
      // The route guards take over: an unverified student lands on the verification screen.
      await signIn({ id: res.student.id, studentId: res.student.studentId });
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const Enter = dir.isRTL ? SlideInLeft : SlideInRight;

  return (
    <Screen
      footer={
        <View style={[styles.nav, { flexDirection: dir.row }]}>
          {step > 0 && (
            <Button
              label={t('common.back')}
              variant="ghost"
              onPress={() => setStep(step - 1)}
              style={{ flex: 1 }}
            />
          )}
          <Button
            label={step === STEP_KEYS.length - 1 ? t('signup.create') : t('common.next')}
            icon={step === STEP_KEYS.length - 1 ? 'checkmark' : undefined}
            loading={busy}
            onPress={next}
            style={{ flex: 2 }}
          />
        </View>
      }
    >
      <ScreenHeader back title={t('signup.title')} compact />
      <View style={{ gap: spacing.sm }}>
        <AppText variant="small" color={colors.textMuted}>
          {t('signup.step', { n: step + 1, total: STEP_KEYS.length })}
        </AppText>
        <StepProgress step={step + 1} total={STEP_KEYS.length} />
        <AppText variant="h2">{t(`signup.steps.${STEP_KEYS[step]}`)}</AppText>
      </View>

      <Animated.View key={step} entering={Enter.duration(260)} style={styles.step}>
        {step === 0 && (
          <>
            <TextField
              label={t('signup.email')}
              value={form.email}
              onChangeText={(v) => set('email', v)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              autoCorrect={false}
              ltr
              error={err('email')}
            />
            <PasswordField
              label={t('signup.password')}
              value={form.password}
              onChangeText={(v) => set('password', v)}
              autoComplete="new-password"
              showStrength
              error={err('password')}
            />
            <PasswordField
              label={t('signup.confirmPassword')}
              value={form.confirmPassword}
              onChangeText={(v) => set('confirmPassword', v)}
              autoComplete="new-password"
              error={err('confirmPassword')}
            />
          </>
        )}

        {step === 1 && (
          <>
            <TextField
              label={t('signup.firstName')}
              value={form.firstName}
              onChangeText={(v) => set('firstName', v)}
              autoComplete="given-name"
              textContentType="givenName"
              error={err('firstName')}
            />
            <TextField
              label={t('signup.lastName')}
              value={form.lastName}
              onChangeText={(v) => set('lastName', v)}
              autoComplete="family-name"
              textContentType="familyName"
              error={err('lastName')}
            />
            <DateField
              label={t('signup.birthDate')}
              value={fromDateOnly(form.birthDate)}
              onChange={(d) => set('birthDate', toDateOnly(d))}
              maximumDate={maxBirth}
              minimumDate={new Date(1930, 0, 1)}
              placeholder={t('signup.pickDate')}
              hint={t('signup.birthHint')}
              error={err('birthDate')}
            />
          </>
        )}

        {step === 2 && (
          <>
            <Picker label={t('signup.university')} error={err('university')}>
              {UNIVERSITIES.map((u) => (
                <Chip
                  key={u.code}
                  label={`${u.code} · ${u.name}`}
                  selected={form.university === u.code}
                  onPress={() => {
                    set('university', u.code);
                    set('faculty', '');
                  }}
                />
              ))}
            </Picker>
            <Picker label={t('signup.faculty')} error={err('faculty')}>
              {uni ? (
                uni.faculties.map((f) => (
                  <Chip
                    key={f.code}
                    label={`${f.code} · ${f.name}`}
                    selected={form.faculty === f.code}
                    onPress={() => set('faculty', f.code)}
                  />
                ))
              ) : (
                <AppText variant="small" color={colors.textMuted}>
                  {t('signup.pickUniversityFirst')}
                </AppText>
              )}
            </Picker>
            <Picker label={t('signup.year')} error={err('year')}>
              {YEARS.map((y) => (
                <Chip
                  key={y}
                  label={t('profile.year', { n: y })}
                  selected={form.year === y}
                  onPress={() => set('year', y)}
                />
              ))}
            </Picker>
          </>
        )}

        {step === 3 && (
          <>
            <View style={styles.avatarBlock}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={form.photoUri ? t('photo.change') : t('photo.add')}
                onPress={() => setPhotoSheet(true)}
              >
                <Avatar
                  name={`${form.firstName} ${form.lastName}`}
                  photoUri={form.photoUri}
                  color={colors.secondary}
                  size={128}
                />
              </Pressable>
              <AppText variant="bodyBold">{t('signup.photo')}</AppText>
              <AppText variant="small" align="center" color={colors.textMuted}>
                {t('signup.photoHint')}
              </AppText>
              <Button
                label={form.photoUri ? t('photo.change') : t('photo.add')}
                icon="camera-outline"
                variant="secondary"
                size="sm"
                onPress={() => setPhotoSheet(true)}
              />
            </View>
            <Checkbox
              checked={form.acceptedTerms}
              onChange={(v) => set('acceptedTerms', v)}
              label={t('signup.accept')}
              error={err('acceptedTerms')}
            />
            <View style={[styles.links, { flexDirection: dir.row }]}>
              <TextLink label={t('signup.readTerms')} onPress={() => router.push('/legal/terms')} />
              <TextLink label={t('signup.readPrivacy')} onPress={() => router.push('/legal/privacy')} />
            </View>
            <PhotoSourceSheet
              visible={photoSheet}
              onClose={() => setPhotoSheet(false)}
              onPicked={(uri) => set('photoUri', uri)}
              options={{ aspect: [1, 1] }}
              onRemove={form.photoUri ? () => set('photoUri', null) : undefined}
            />
          </>
        )}
      </Animated.View>

      <View style={[styles.links, { flexDirection: dir.row }]}>
        <AppText variant="body" color={colors.textMuted}>
          {t('signup.haveAccount')}
        </AppText>
        <TextLink label={t('signup.login')} onPress={() => router.replace('/login')} />
      </View>
    </Screen>
  );
}

function Picker({
  label,
  error,
  children,
}: {
  label: string;
  error: string | null;
  children: React.ReactNode;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="bodyBold">{label}</AppText>
      <View style={[styles.chips, { flexDirection: dir.row }]}>{children}</View>
      {error ? (
        <AppText variant="small" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: spacing.lg },
  nav: { gap: spacing.md },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  links: { flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.lg },
  avatarBlock: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
});
