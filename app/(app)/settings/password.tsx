import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, PasswordField, Screen, ScreenHeader, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { appHasher, changePassword, useSession } from '@/features/auth';

export default function ChangePassword() {
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!me) return;
    if (next !== confirm) {
      setErrors({ confirm: 'validation.passwordMatch' });
      return;
    }
    setBusy(true);
    try {
      const res = await changePassword(repos, appHasher, me, current, next);
      if (!res.ok) {
        setErrors({ [res.field]: res.error });
        return;
      }
      toast.show(t('settings.passwordChanged'), 'success');
      router.back();
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const err = (k: keyof typeof errors) => (errors[k] ? t(errors[k]!) : null);
  return (
    <Screen
      footer={
        <Button label={t('common.save')} icon="key" size="lg" fullWidth loading={busy} onPress={save} />
      }
    >
      <ScreenHeader back title={t('settings.changePassword')} compact />
      <PasswordField
        label={t('settings.currentPassword')}
        value={current}
        onChangeText={(v) => {
          setCurrent(v);
          setErrors({});
        }}
        error={err('current')}
      />
      <PasswordField
        label={t('forgot.newPassword')}
        value={next}
        onChangeText={(v) => {
          setNext(v);
          setErrors({});
        }}
        showStrength
        autoComplete="new-password"
        error={err('next')}
      />
      <PasswordField
        label={t('forgot.confirm')}
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v);
          setErrors({});
        }}
        autoComplete="new-password"
        error={err('confirm')}
        onSubmitEditing={save}
      />
    </Screen>
  );
}
