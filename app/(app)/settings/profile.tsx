import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  BubbleCard,
  Button,
  Chip,
  DateField,
  fromDateOnly,
  PhotoSourceSheet,
  ProgressRing,
  Screen,
  ScreenHeader,
  Tag,
  TextField,
  toDateOnly,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { CITIES, type City, UNIVERSITIES } from '@/data/reference/tunisia';
import { type Need } from '@/data/schemas';
import { ageOn, isEmail, MIN_AGE } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { BioField, NeedsPicker } from '@/features/profile/fields';
import { useMe } from '@/features/profile/useMe';
import { cityLabel, useDirection } from '@/i18n';
import { AppError } from '@/lib/errors';
import { spacing, useTheme } from '@/theme';

interface Draft {
  photoUri: string | null;
  firstName: string;
  lastName: string;
  email: string;
  birthDate: string;
  university: string;
  faculty: string;
  year: number;
  city: City;
  bio: string;
  needs: Need[];
}

/** Edit profile: photo, name, email, birth date, studies, city, bio, needs. */
export default function EditProfile() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const me = useMe();
  const verification = useVerification();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [photoSheet, setPhotoSheet] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me && !draft) {
      const s = me.student;
      setDraft({
        photoUri: s.photoUri ?? null,
        firstName: s.firstName,
        lastName: s.lastName,
        email: s.email ?? '',
        birthDate: s.birthDate ?? '',
        university: s.university,
        faculty: s.faculty,
        year: s.year,
        city: s.city,
        bio: s.bio ?? '',
        needs: s.needs,
      });
    }
  }, [me, draft]);

  if (!me || !draft) return <Screen>{null}</Screen>;
  const s = me.student;
  const uni = UNIVERSITIES.find((u) => u.code === draft.university);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => (d ? { ...d, [k]: v } : d));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const row = [styles.chips, { flexDirection: dir.row }];
  const now = new Date();

  const save = async () => {
    const e: typeof errors = {};
    if (draft.firstName.trim().length < 2) e.firstName = 'validation.name';
    if (draft.lastName.trim().length < 2) e.lastName = 'validation.name';
    if (!isEmail(draft.email)) e.email = 'validation.email';
    if (draft.birthDate && ageOn(draft.birthDate, now) < MIN_AGE) e.birthDate = 'validation.age';
    if (!uni?.faculties.some((f) => f.code === draft.faculty)) e.faculty = 'validation.required';
    if (draft.bio && draft.bio.trim().length > 0 && draft.bio.trim().length < 10)
      e.bio = 'profileEdit.bioHint';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await repos.students.update(s.id, {
        photoUri: draft.photoUri,
        firstName: draft.firstName.trim(),
        lastName: draft.lastName.trim(),
        email: draft.email.trim(),
        birthDate: draft.birthDate || undefined,
        university: draft.university,
        faculty: draft.faculty,
        year: draft.year,
        city: draft.city,
        bio: draft.bio.trim() || undefined,
        needs: draft.needs,
      });
      toast.show(t('settings.profileSaved'), 'success');
      router.back();
    } catch (err) {
      if (err instanceof AppError && err.message === 'email_taken')
        setErrors({ email: 'validation.emailTaken' });
      else toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <Button label={t('common.save')} icon="checkmark" size="lg" fullWidth loading={busy} onPress={save} />
      }
    >
      <ScreenHeader back title={t('settings.editProfile')} compact />

      <BubbleCard tone="white" style={[styles.top, { flexDirection: dir.row }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('photo.change')}
          onPress={() => setPhotoSheet(true)}
        >
          <Avatar
            name={`${draft.firstName} ${draft.lastName}`}
            color={s.avatarColor}
            photoUri={draft.photoUri}
            size={96}
            verified={verification?.status === 'approved'}
          />
        </Pressable>
        <View style={{ flex: 1, gap: spacing.sm }}>
          <Tag
            icon={verification?.status === 'approved' ? 'shield-checkmark' : 'time-outline'}
            tone={verification?.status === 'approved' ? 'gold' : 'muted'}
            label={t(`login.status.${verification?.status ?? 'unverified'}`)}
          />
          <AppText variant="caption" color={colors.textMuted} style={{ writingDirection: 'ltr' }}>
            {s.studentId}
          </AppText>
          <Button
            label={t('photo.change')}
            icon="camera-outline"
            variant="secondary"
            size="sm"
            onPress={() => setPhotoSheet(true)}
          />
        </View>
        <ProgressRing value={me.completion.percent} size={72} stroke={8} label={t('settings.complete')} />
      </BubbleCard>

      <TextField
        label={t('signup.firstName')}
        value={draft.firstName}
        onChangeText={(v) => set('firstName', v)}
        error={errors.firstName ? t(errors.firstName) : null}
      />
      <TextField
        label={t('signup.lastName')}
        value={draft.lastName}
        onChangeText={(v) => set('lastName', v)}
        error={errors.lastName ? t(errors.lastName) : null}
      />
      <TextField
        label={t('signup.email')}
        value={draft.email}
        onChangeText={(v) => set('email', v)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        ltr
        error={errors.email ? t(errors.email) : null}
      />
      <DateField
        label={t('signup.birthDate')}
        value={fromDateOnly(draft.birthDate)}
        onChange={(d) => set('birthDate', toDateOnly(d))}
        maximumDate={new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate())}
        minimumDate={new Date(1930, 0, 1)}
        placeholder={t('signup.pickDate')}
        error={errors.birthDate ? t(errors.birthDate) : null}
      />

      <AppText variant="bodyBold">{t('signup.university')}</AppText>
      <View style={row}>
        {UNIVERSITIES.map((u) => (
          <Chip
            key={u.code}
            label={u.code}
            selected={draft.university === u.code}
            onPress={() => {
              set('university', u.code);
              set('faculty', u.faculties[0]!.code);
            }}
          />
        ))}
      </View>
      <AppText variant="bodyBold">{t('signup.faculty')}</AppText>
      <View style={row}>
        {uni?.faculties.map((f) => (
          <Chip
            key={f.code}
            label={f.code}
            selected={draft.faculty === f.code}
            onPress={() => set('faculty', f.code)}
          />
        ))}
      </View>
      <AppText variant="bodyBold">{t('signup.year')}</AppText>
      <View style={row}>
        {[1, 2, 3, 4, 5, 6, 7].map((y) => (
          <Chip
            key={y}
            label={t('profile.year', { n: y })}
            selected={draft.year === y}
            onPress={() => set('year', y)}
          />
        ))}
      </View>
      <AppText variant="bodyBold">{t('settings.city')}</AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
      >
        {CITIES.map((c) => (
          <Chip key={c} label={cityLabel(c)} selected={draft.city === c} onPress={() => set('city', c)} />
        ))}
      </ScrollView>

      <AppText variant="bodyBold">{t('settings.bio')}</AppText>
      <BioField value={draft.bio} onChange={(v) => set('bio', v)} />
      {errors.bio && (
        <AppText variant="small" color={colors.danger}>
          {t(errors.bio)}
        </AppText>
      )}

      <AppText variant="bodyBold">{t('settings.needs')}</AppText>
      <NeedsPicker value={draft.needs} onChange={(v) => set('needs', v)} isFinalYear={s.isFinalYear} />

      <PhotoSourceSheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        onPicked={(uri) => set('photoUri', uri)}
        options={{ aspect: [1, 1] }}
        onRemove={draft.photoUri ? () => set('photoUri', null) : undefined}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: spacing.md },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  hrow: { gap: spacing.sm },
});
