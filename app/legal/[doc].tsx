import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText, Screen, ScreenHeader } from '@/components';

const DOCS = ['terms', 'privacy', 'about'] as const;
type Doc = (typeof DOCS)[number];

/** Terms, Privacy and About. Reachable before sign-in (from sign-up) and from Settings. */
export default function LegalDoc() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ doc: string }>();
  const doc: Doc = (DOCS as readonly string[]).includes(params.doc ?? '') ? (params.doc as Doc) : 'terms';
  const paragraphs = t(`legal.${doc}.body`).split('\n\n');

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader back title={t(`legal.${doc}.title`)} compact />
      {paragraphs.map((p, i) => (
        <AppText key={i} variant="body">
          {p}
        </AppText>
      ))}
    </Screen>
  );
}
