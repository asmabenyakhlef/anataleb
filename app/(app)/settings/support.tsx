import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  AppText,
  BubbleCard,
  Button,
  Chip,
  PhotoSlot,
  Screen,
  ScreenHeader,
  TextField,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

/** Fictional support contacts (no real address or phone number in the prototype). */
const SUPPORT_EMAIL = 'support@anataleb.example';
const WHATSAPP_URL = 'https://wa.me/21600000000';
const TOPICS = ['account', 'verification', 'post', 'bug', 'other'] as const;
const FAQ = ['verify', 'free', 'safety', 'data', 'delete'] as const;

/** Contact the team in the app, by email or WhatsApp, FAQ, and "Report a problem". */
export default function Support() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('account');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ subject?: boolean; message?: boolean }>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const e = { subject: subject.trim().length < 3, message: message.trim().length < 10 };
    setErrors(e);
    if (e.subject || e.message || !me) return;
    setBusy(true);
    // No support backend: the request is acknowledged with an in-app notification.
    await repos.notifications.create({ studentId: me, kind: 'system', params: { name: subject.trim() } });
    setBusy(false);
    setSubject('');
    setMessage('');
    setScreenshot(null);
    toast.show(t('support.sent'), 'success');
  };

  return (
    <Screen>
      <ScreenHeader back title={t('settings.support')} compact />

      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Button
          label={t('support.email')}
          icon="mail-outline"
          variant="secondary"
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Ana%20Taleb`)}
          style={{ flex: 1 }}
        />
        <Button
          label="WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          onPress={() => void Linking.openURL(WHATSAPP_URL)}
          style={{ flex: 1 }}
        />
      </View>

      <BubbleCard tone="white" style={{ gap: spacing.md }}>
        <AppText variant="h3">{t('support.formTitle')}</AppText>
        <View style={[styles.chips, { flexDirection: dir.row }]}>
          {TOPICS.map((tp) => (
            <Chip
              key={tp}
              label={t(`support.topics.${tp}`)}
              selected={topic === tp}
              onPress={() => setTopic(tp)}
            />
          ))}
        </View>
        <TextField
          label={t('support.subject')}
          value={subject}
          onChangeText={(v) => {
            setSubject(v);
            setErrors({});
          }}
          maxLength={100}
          error={errors.subject ? t('compose.errors.title') : null}
        />
        <TextField
          label={t('support.message')}
          value={message}
          onChangeText={(v) => {
            setMessage(v);
            setErrors({});
          }}
          multiline
          maxLength={2000}
          error={errors.message ? t('support.messageTooShort') : null}
        />
        <PhotoSlot
          label={`${t('support.screenshot')} (${t('common.optional')})`}
          uri={screenshot}
          onChange={setScreenshot}
          aspect={[9, 16]}
          height={120}
        />
        <Button label={t('common.send')} icon="send" fullWidth loading={busy} onPress={() => void send()} />
        <Button
          label={t('support.reportProblem')}
          icon="bug-outline"
          variant="ghost"
          fullWidth
          onPress={() => {
            setTopic('bug');
            setSubject(t('support.problemSubject'));
          }}
        />
      </BubbleCard>

      <AppText variant="h3">{t('support.faqTitle')}</AppText>
      {FAQ.map((q) => {
        const expanded = open === q;
        return (
          <Pressable
            key={q}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setOpen(expanded ? null : q)}
            style={[styles.faq, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.row, { flexDirection: dir.row }]}>
              <AppText variant="bodyBold" style={{ flex: 1 }}>
                {t(`support.faq.${q}.q`)}
              </AppText>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
            </View>
            {expanded && (
              <Animated.View entering={FadeIn}>
                <AppText variant="body" color={colors.textMuted}>
                  {t(`support.faq.${q}.a`)}
                </AppText>
              </Animated.View>
            )}
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.sm },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  faq: { borderWidth: 1, borderRadius: 20, padding: spacing.lg, gap: spacing.sm },
});
