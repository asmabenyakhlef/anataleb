import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppText,
  Avatar,
  BottomSheet,
  BubbleCard,
  Button,
  Chip,
  DemoDocument,
  EmptyState,
  ErrorState,
  isDemoUri,
  ScreenHeader,
  SkeletonBubble,
  TextField,
  useToast,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type PendingVerification } from '@/data/repositories/types';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';

const REASONS = ['blurry', 'mismatch', 'expired', 'incomplete'] as const;

/**
 * Hidden Demo Admin (5 taps on the logo): plays the verification team, since there is no backend.
 * Works through the VerificationRepository, the same interface a real admin panel would use.
 */
export default function DemoAdmin() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos, resetDemoData } = useData();
  const version = useDataVersion();
  const [items, setItems] = useState<PendingVerification[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [rejecting, setRejecting] = useState<PendingVerification | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await repos.verification.listPending());
    } catch (e) {
      setError(e);
    }
  }, [repos]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const approve = async (v: PendingVerification) => {
    await repos.verification.approve(v.id);
    toast.show(t('admin.approved', { name: v.student.displayName }), 'success');
  };

  const confirmReject = async () => {
    if (!rejecting || reason.trim().length < 3) return;
    await repos.verification.reject(rejecting.id, reason);
    toast.show(t('admin.rejected', { name: rejecting.student.displayName }), 'info');
    setRejecting(null);
    setReason('');
  };

  const reset = () =>
    Alert.alert(t('admin.resetTitle'), t('admin.resetBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.reset'),
        style: 'destructive',
        onPress: async () => {
          await resetDemoData();
          toast.show(t('admin.resetDone'), 'success');
        },
      },
    ]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <ScreenHeader back title={t('admin.title')} subtitle={t('admin.subtitle')} compact />

        {error ? (
          <ErrorState error={error} onRetry={load} />
        ) : items === null ? (
          <>
            <SkeletonBubble />
            <SkeletonBubble />
          </>
        ) : (
          <>
            <AppText variant="h3">{t('admin.pendingTitle', { n: items.length })}</AppText>
            {items.length === 0 && (
              <EmptyState
                icon="shield-checkmark-outline"
                title={t('admin.empty')}
                body={t('admin.emptyBody')}
              />
            )}
            {items.map((v) => {
              const photos = v.documents
                ? [v.documents.front, ...(v.documents.back ? [v.documents.back] : [])]
                : [];
              return (
                <BubbleCard key={v.id} tone="white">
                  <View style={[styles.row, { flexDirection: dir.row }]}>
                    <Avatar
                      name={v.student.displayName}
                      color={v.student.avatarColor}
                      photoUri={v.student.photoUri}
                      size={48}
                    />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodyBold">{`${v.student.displayName} · ${v.student.studentId}`}</AppText>
                      <AppText variant="small" color={colors.textMuted} style={{ writingDirection: 'ltr' }}>
                        {v.student.email}
                      </AppText>
                      <AppText variant="caption" color={colors.textMuted}>
                        {`${v.documents?.kind === 'certificate' ? t('verify.kindCertificate') : t('verify.kindCard')} · ${
                          v.submittedAt ? relativeTime(t, v.submittedAt) : ''
                        }`}
                      </AppText>
                    </View>
                  </View>
                  <View style={[styles.thumbs, { flexDirection: dir.row }]}>
                    {photos.map((uri) => (
                      <View key={uri} style={[styles.thumb, { borderColor: colors.border }]}>
                        {isDemoUri(uri) ? (
                          <DemoDocument />
                        ) : (
                          <Image
                            source={{ uri }}
                            style={StyleSheet.absoluteFill}
                            accessibilityIgnoresInvertColors
                          />
                        )}
                      </View>
                    ))}
                  </View>
                  <View style={[styles.row, { flexDirection: dir.row }]}>
                    <Button
                      label={t('admin.reject')}
                      icon="close"
                      variant="danger"
                      size="sm"
                      onPress={() => setRejecting(v)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label={t('admin.approve')}
                      icon="checkmark"
                      size="sm"
                      onPress={() => void approve(v)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </BubbleCard>
              );
            })}
          </>
        )}

        <Button label={t('admin.resetDemo')} icon="refresh" variant="ghost" fullWidth onPress={reset} />
      </ScrollView>

      <BottomSheet
        visible={rejecting !== null}
        onClose={() => setRejecting(null)}
        title={t('admin.rejectTitle')}
      >
        <View style={{ gap: spacing.md }}>
          <View style={[styles.chips, { flexDirection: dir.row }]}>
            {REASONS.map((r) => (
              <Chip
                key={r}
                label={t(`admin.reasons.${r}`)}
                selected={reason === t(`admin.reasons.${r}`)}
                onPress={() => setReason(t(`admin.reasons.${r}`))}
              />
            ))}
          </View>
          <TextField
            label={t('admin.reasonLabel')}
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={200}
          />
          <Button
            label={t('admin.reject')}
            icon="close"
            variant="danger"
            fullWidth
            disabled={reason.trim().length < 3}
            onPress={() => void confirmReject()}
          />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.huge, gap: spacing.lg },
  row: { alignItems: 'center', gap: spacing.md },
  thumbs: { gap: spacing.md, marginVertical: spacing.md },
  thumb: { width: 120, height: 80, borderRadius: radii.sm, overflow: 'hidden', borderWidth: 1 },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
});
