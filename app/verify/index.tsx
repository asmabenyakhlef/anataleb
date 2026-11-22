import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  Logo,
  PhotoSlot,
  Screen,
  SegmentedControl,
  TextLink,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { type VerificationDocuments } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

const TIPS: { key: string; icon: 'scan-outline' | 'text-outline' | 'sunny-outline' | 'person-outline' }[] = [
  { key: 'corners', icon: 'scan-outline' },
  { key: 'readable', icon: 'text-outline' },
  { key: 'light', icon: 'sunny-outline' },
  { key: 'name', icon: 'person-outline' },
];

/** Proof of student status: student card (front + optional back) or an enrollment certificate. */
export default function VerifyUpload() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors, tones } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const session = useSession((s) => s.session);
  const signOut = useSession((s) => s.signOut);
  const verification = useVerification();
  const [kind, setKind] = useState<VerificationDocuments['kind']>('student_card');
  const [front, setFront] = useState<string | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [showError, setShowError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prefilled, setPrefilled] = useState(false);

  // Editing a pending request starts from what was sent.
  useEffect(() => {
    if (prefilled || !verification) return;
    if (verification.status === 'pending' && verification.documents) {
      setKind(verification.documents.kind);
      setFront(verification.documents.front);
      setBack(verification.documents.back ?? null);
    }
    setPrefilled(true);
  }, [verification, prefilled]);

  const submit = async () => {
    if (!front) {
      setShowError(true);
      return;
    }
    if (!session) return;
    setBusy(true);
    try {
      await repos.verification.submit(session.studentId, {
        kind,
        front,
        back: kind === 'student_card' ? back : null,
      });
      toast.show(t('verify.sent'), 'success');
      router.replace('/verify/pending');
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        <Button
          label={t('verify.submit')}
          icon="shield-checkmark"
          size="lg"
          fullWidth
          loading={busy}
          onPress={submit}
        />
      }
    >
      <View style={[styles.head, { flexDirection: dir.row }]}>
        <Logo size={44} />
        <View style={{ flex: 1 }} />
        <TextLink label={t('common.logout')} onPress={() => void signOut()} color={colors.textMuted} />
      </View>
      <AppText variant="h1">{t('verify.title')}</AppText>
      <AppText variant="body" color={colors.textMuted}>
        {t('verify.subtitle')}
      </AppText>

      {verification?.status === 'rejected' && verification.rejectionReason && (
        <BubbleCard tone="gold" tail="start">
          <AppText variant="bodyBold" color={tones.gold.fg}>
            {t('verify.rejectedBanner', { reason: verification.rejectionReason })}
          </AppText>
        </BubbleCard>
      )}

      <SegmentedControl
        value={kind}
        onChange={(k) => {
          setKind(k);
          setFront(null);
          setBack(null);
          setShowError(false);
        }}
        options={[
          { value: 'student_card', label: t('verify.kindCard'), icon: 'card-outline' },
          { value: 'certificate', label: t('verify.kindCertificate'), icon: 'document-text-outline' },
        ]}
      />

      {kind === 'student_card' ? (
        <>
          <PhotoSlot
            label={t('verify.front')}
            uri={front}
            onChange={(u) => {
              setFront(u);
              setShowError(false);
            }}
            aspect={[16, 10]}
            error={showError && !front ? t('validation.photoRequired') : null}
          />
          <PhotoSlot label={t('verify.back')} uri={back} onChange={setBack} aspect={[16, 10]} />
        </>
      ) : (
        <PhotoSlot
          label={t('verify.certificate')}
          uri={front}
          onChange={(u) => {
            setFront(u);
            setShowError(false);
          }}
          aspect={[3, 4]}
          height={220}
          error={showError && !front ? t('validation.photoRequired') : null}
        />
      )}

      <BubbleCard tone="white">
        <AppText variant="h3" style={{ marginBottom: spacing.sm }}>
          {t('verify.tipsTitle')}
        </AppText>
        {TIPS.map((tip) => (
          <View key={tip.key} style={[styles.tip, { flexDirection: dir.row }]}>
            <Ionicons name={tip.icon} size={20} color={colors.accent} />
            <AppText variant="body" style={{ flex: 1 }}>
              {t(`verify.tips.${tip.key}`)}
            </AppText>
          </View>
        ))}
      </BubbleCard>

      <View style={[styles.privacy, { flexDirection: dir.row }]}>
        <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
        <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }}>
          {t('verify.privacy')}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', paddingTop: spacing.lg },
  tip: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  privacy: { alignItems: 'center', gap: spacing.sm },
});
