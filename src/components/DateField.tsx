import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useDirection } from '@/i18n';
import { radii, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

export interface DateFieldProps {
  label: string;
  value: Date | null;
  onChange: (d: Date) => void;
  mode?: 'date' | 'time';
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string | null;
  hint?: string;
  placeholder?: string;
}

/**
 * Native date/time picker. Android shows its own dialog; iOS shows the spinner in a sheet with Done.
 */
export function DateField({
  label,
  value,
  onChange,
  mode = 'date',
  minimumDate,
  maximumDate,
  error,
  hint,
  placeholder,
}: DateFieldProps) {
  const { i18n } = useTranslation();
  const { colors, scheme } = useTheme();
  const dir = useDirection();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ?? maximumDate ?? new Date());
  const locale = i18n.language === 'ar' ? 'ar-TN' : i18n.language === 'fr' ? 'fr-TN' : 'en-GB';

  const shown = value
    ? mode === 'date'
      ? value.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
      : value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    : (placeholder ?? '');

  const onAndroidChange = (e: DateTimePickerEvent, d?: Date) => {
    setOpen(false);
    if (e.type === 'set' && d) onChange(d);
  };

  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="bodyBold">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        onPress={() => {
          setDraft(value ?? maximumDate ?? new Date());
          setOpen(true);
        }}
        style={[
          styles.field,
          {
            flexDirection: dir.row,
            borderColor: error ? colors.danger : colors.border,
            backgroundColor: colors.surface,
          },
        ]}
      >
        <Ionicons
          name={mode === 'date' ? 'calendar-outline' : 'time-outline'}
          size={20}
          color={colors.textMuted}
        />
        <AppText variant="bodyBold" color={value ? colors.text : colors.textMuted} style={{ flex: 1 }}>
          {shown}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="small" color={colors.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" color={colors.textMuted}>
          {hint}
        </AppText>
      ) : null}

      {Platform.OS === 'android' && open && (
        <DateTimePicker
          value={draft}
          mode={mode}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onChange={onAndroidChange}
        />
      )}
      {Platform.OS !== 'android' && (
        <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
          <DateTimePicker
            value={draft}
            mode={mode}
            display="spinner"
            locale={locale}
            themeVariant={scheme}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(_e, d) => d && setDraft(d)}
          />
          <DoneButton
            onPress={() => {
              onChange(draft);
              setOpen(false);
            }}
          />
        </BottomSheet>
      )}
    </View>
  );
}

function DoneButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  return <Button label={t('common.done')} fullWidth onPress={onPress} />;
}

/** YYYY-MM-DD in local time (birth dates are calendar days, not instants). */
export const toDateOnly = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fromDateOnly = (s: string | undefined): Date | null => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    borderWidth: 2,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
});
