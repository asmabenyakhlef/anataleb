import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppError } from '@/lib/errors';
import { radii, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

interface StateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'slate' | 'gold' | 'danger';
}

function StateView({
  icon = 'chatbubbles-outline',
  title,
  body,
  actionLabel,
  onAction,
  tone = 'slate',
}: StateProps) {
  const { colors } = useTheme();
  const tile = tone === 'gold' ? colors.accent : tone === 'danger' ? colors.danger : colors.secondary;
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={[styles.tile, { backgroundColor: tile }]}>
        <Ionicons name={icon} size={32} color={tone === 'gold' ? '#1E3349' : '#FCF6EC'} />
      </View>
      <AppText variant="h2" align="center">
        {title}
      </AppText>
      {body && (
        <AppText variant="body" align="center" color={colors.textMuted}>
          {body}
        </AppText>
      )}
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={{ alignSelf: 'center' }} />
      )}
    </View>
  );
}

export function EmptyState(props: StateProps) {
  return <StateView tone="gold" {...props} />;
}

/** Error with retry. Pass the caught error to get a friendly, localized message. */
export function ErrorState({
  error,
  onRetry,
  title,
}: {
  error?: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const { t } = useTranslation();
  let body = t('states.errorBody');
  if (error instanceof AppError) {
    if (error.code === 'NETWORK') body = t('states.network');
    else if (error.code === 'TIMEOUT') body = t('states.timeout');
  }
  return (
    <StateView
      icon="cloud-offline-outline"
      tone="danger"
      title={title ?? t('states.errorTitle')}
      body={body}
      actionLabel={onRetry ? t('common.retry') : undefined}
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
  },
  tile: { width: 72, height: 72, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
});
