import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { radii, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

export interface PickOptions {
  /** Square crop for avatars, free for documents. */
  aspect?: [number, number];
  allowsEditing?: boolean;
}

/**
 * Camera or gallery via expo-image-picker (works in Expo Go), with the built-in crop editor.
 * Returns a local file URI, or null when the user cancels or denies access.
 */
export function usePhotoPicker() {
  const { t } = useTranslation();

  const denied = (message: string) =>
    Alert.alert(t('photo.sourceTitle'), message, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('photo.openSettings'), onPress: () => void Linking.openSettings() },
    ]);

  return async function pick(source: 'camera' | 'library', opts: PickOptions = {}): Promise<string | null> {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: opts.allowsEditing ?? true,
      aspect: opts.aspect,
      quality: 0.7,
    };
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        denied(t('photo.cameraDenied'));
        return null;
      }
      const res = await ImagePicker.launchCameraAsync(options);
      return res.canceled ? null : (res.assets[0]?.uri ?? null);
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      denied(t('photo.libraryDenied'));
      return null;
    }
    const res = await ImagePicker.launchImageLibraryAsync(options);
    return res.canceled ? null : (res.assets[0]?.uri ?? null);
  };
}

/** "Take a photo / Choose from gallery" sheet. */
export function PhotoSourceSheet({
  visible,
  onClose,
  onPicked,
  options,
  onRemove,
}: {
  visible: boolean;
  onClose: () => void;
  onPicked: (uri: string) => void;
  options?: PickOptions;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const pick = usePhotoPicker();
  const choose = async (source: 'camera' | 'library') => {
    onClose();
    const uri = await pick(source, options);
    if (uri) onPicked(uri);
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('photo.sourceTitle')}>
      <View style={{ gap: spacing.md }}>
        <Button label={t('photo.camera')} icon="camera" fullWidth onPress={() => void choose('camera')} />
        <Button
          label={t('photo.library')}
          icon="images"
          variant="secondary"
          fullWidth
          onPress={() => void choose('library')}
        />
        {onRemove && (
          <Button
            label={t('photo.remove')}
            icon="trash-outline"
            variant="danger"
            fullWidth
            onPress={() => {
              onClose();
              onRemove();
            }}
          />
        )}
      </View>
    </BottomSheet>
  );
}

/** Seeded documents use `demo://…`: shown as a placeholder card instead of a broken image. */
export const isDemoUri = (uri: string | null | undefined) => Boolean(uri?.startsWith('demo://'));

/** A photo slot with live preview: empty state, picked photo, change/remove. */
export function PhotoSlot({
  label,
  uri,
  onChange,
  aspect = [4, 3],
  error,
  height = 150,
}: {
  label: string;
  uri: string | null;
  onChange: (uri: string | null) => void;
  aspect?: [number, number];
  error?: string | null;
  height?: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [sheet, setSheet] = useState(false);
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="bodyBold">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={uri ? `${label}: ${t('photo.change')}` : `${label}: ${t('photo.add')}`}
        onPress={() => setSheet(true)}
        style={[
          styles.slot,
          {
            height,
            borderColor: error ? colors.danger : uri ? colors.accent : colors.divider,
            backgroundColor: colors.surface,
          },
        ]}
      >
        {uri && !isDemoUri(uri) ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        ) : uri ? (
          <DemoDocument />
        ) : (
          <View style={styles.empty}>
            <Ionicons name="camera-outline" size={30} color={colors.textMuted} />
            <AppText variant="small" color={colors.textMuted}>
              {t('photo.add')}
            </AppText>
          </View>
        )}
        {uri && (
          <View style={[styles.changePill, { backgroundColor: colors.ink }]}>
            <Ionicons name="refresh" size={14} color="#FCF6EC" />
            <AppText variant="caption" color="#FCF6EC">
              {t('photo.change')}
            </AppText>
          </View>
        )}
      </Pressable>
      {error ? (
        <AppText variant="small" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
      <PhotoSourceSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        onPicked={onChange}
        options={{ aspect, allowsEditing: true }}
        onRemove={uri ? () => onChange(null) : undefined}
      />
    </View>
  );
}

/** Placeholder for seeded documents (no real photos in the demo data). */
export function DemoDocument() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, styles.demoDoc, { backgroundColor: colors.ink }]}>
      <Ionicons name="card-outline" size={34} color="#EFB057" />
      <AppText variant="caption" color="#FCF6EC">
        {t('verify.demoDoc')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    borderRadius: radii.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { alignItems: 'center', gap: spacing.xs },
  changePill: {
    position: 'absolute',
    bottom: spacing.sm,
    end: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  demoDoc: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
});
