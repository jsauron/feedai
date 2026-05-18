import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  getAudienceTimezone,
  getDeviceTimezoneLabel,
  getInsightsAudienceLabel,
  getTimezoneShortLabel,
  INSIGHTS_AUDIENCE_COUNTRIES,
  type InsightsAudienceCountryCode,
} from '@/constants/insights-audience';
import { theme } from '@/constants/theme';
import {
  DAY_LABELS,
  type DayOfWeek,
  type InsightsHours,
  type InsightsTimeSlot,
} from '@/constants/insights-hours';
import {
  convertInsightsSlotToDevice,
  formatInsightsSlot,
  needsTimezoneConversion,
} from '@/lib/insights-timezone';
import { useTranslation } from '@/lib/language';

type Props = {
  /** Heures effectives affichées (défauts pays + surcharges utilisateur). */
  displayHours: InsightsHours;
  customized: boolean;
  audienceCountry: InsightsAudienceCountryCode;
  onAudienceCountryChange: (code: InsightsAudienceCountryCode) => void;
  onChange: (dow: DayOfWeek, slot: InsightsTimeSlot | null) => void;
  onClear: () => void;
};

function buildHoursSummary(hours: InsightsHours): string {
  const parts = DAY_LABELS.filter(({ dow }) => hours[dow]).map(
    ({ dow, short }) => `${short} ${formatInsightsSlot(hours[dow]!)}`,
  );
  return parts.join(' · ');
}

function formatSlot(slot: InsightsTimeSlot | undefined): string {
  if (!slot) return '';
  return formatInsightsSlot(slot);
}

function parseSlot(text: string): InsightsTimeSlot | null {
  const t = text.trim();
  if (!t) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!match) return null;
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function getAudienceLabel(code: InsightsAudienceCountryCode, language: 'fr' | 'en'): string {
  if (language === 'fr') return getInsightsAudienceLabel(code);
  const labels: Record<InsightsAudienceCountryCode, string> = {
    FR: 'France',
    BE: 'Belgium',
    CH: 'Switzerland',
    CA: 'Canada',
    US: 'United States',
    GB: 'United Kingdom',
    DE: 'Germany',
    ES: 'Spain',
    IT: 'Italy',
    MA: 'Morocco',
    OTHER: 'Other',
  };
  return labels[code] ?? 'your audience';
}

export function InsightsHoursEditor({
  displayHours,
  customized,
  audienceCountry,
  onAudienceCountryChange,
  onChange,
  onClear,
}: Props) {
  const { language, t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const audienceLabel = getAudienceLabel(audienceCountry, language);
  const summary = buildHoursSummary(displayHours);
  const deviceTz = getDeviceTimezoneLabel();
  const audienceTz = getAudienceTimezone(audienceCountry);
  const convertsTz = useMemo(
    () => needsTimezoneConversion(audienceCountry),
    [audienceCountry],
  );
  const audienceTzLabel = getTimezoneShortLabel(audienceTz);
  const deviceTzLabel = getTimezoneShortLabel(deviceTz);

  return (
    <View style={styles.wrap}>
      <Pressable onPress={() => setExpanded((e) => !e)} style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{t('insights_title')}</Text>
          <Text style={styles.headerSub} numberOfLines={2}>
            {customized ? t('insights_custom') : t('insights_recommendedHours')} ·{' '}
            {audienceLabel}
          </Text>
          {!expanded && summary ? (
            <Text style={styles.headerSummary} numberOfLines={2}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
      </Pressable>

      {!expanded ? (
        <Pressable onPress={() => setExpanded(true)} style={styles.editCta}>
          <Text style={styles.editCtaText}>{t('insights_edit')}</Text>
        </Pressable>
      ) : null}

      {expanded ? (
        <View style={styles.body}>
          <Text style={styles.hint}>
            {t('insights_hint', {
              audience: audienceLabel,
              timezone: audienceTzLabel,
              tzNote: convertsTz
                ? t('insights_tzConverted', { deviceTzLabel, deviceTz })
                : t('insights_tzSame', { deviceTzLabel }),
            })}
          </Text>

          <Text style={styles.subLabel}>{t('insights_audienceCountry')}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.countryRow}>
            {INSIGHTS_AUDIENCE_COUNTRIES.map((c) => {
              const active = c.code === audienceCountry;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => onAudienceCountryChange(c.code)}
                  style={[styles.countryChip, active && styles.countryChipActive]}>
                  <Text style={[styles.countryChipText, active && styles.countryChipTextActive]}>
                    {getAudienceLabel(c.code, language)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {DAY_LABELS.map(({ dow, long, short }) => {
            const slot = displayHours[dow];
            const converted =
              slot && convertsTz
                ? convertInsightsSlotToDevice(dow, slot, audienceCountry)
                : null;
            const dayLabel =
              converted && converted.dow !== dow
                ? DAY_LABELS.find((d) => d.dow === converted.dow)?.short ?? ''
                : short;

            return (
              <View key={dow} style={styles.rowBlock}>
                <View style={styles.row}>
                  <Text style={styles.day}>{long}</Text>
                  <View style={styles.inputCol}>
                    <TextInput
                      style={styles.input}
                      placeholder={`${short} · 18:30`}
                      placeholderTextColor={theme.text.muted}
                      keyboardType="numbers-and-punctuation"
                      maxLength={5}
                      value={formatSlot(slot)}
                      onChangeText={(text) => onChange(dow, parseSlot(text))}
                    />
                    {converted ? (
                      <Text style={styles.converted}>
                        → {formatInsightsSlot(converted.slot)}
                        {converted.dow !== dow ? ` · ${dayLabel}` : ''} ({deviceTzLabel})
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })}

          {customized ? (
            <Pressable onPress={onClear} hitSlop={8}>
              <Text style={styles.clear}>{t('insights_clear')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 12,
    backgroundColor: theme.bg.card,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: 14,
    gap: 8,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: theme.text.primary,
  },
  headerSub: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: theme.text.secondary,
  },
  headerSummary: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    lineHeight: 16,
    color: theme.text.muted,
  },
  editCta: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  editCtaText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: theme.accent.primary,
  },
  chevron: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: theme.text.muted,
  },
  body: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  hint: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: theme.text.secondary,
  },
  subLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 12,
    color: theme.text.secondary,
    marginTop: 4,
  },
  countryRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  countryChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
  },
  countryChipActive: {
    borderColor: theme.accent.primary,
    backgroundColor: theme.bg.card,
  },
  countryChipText: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.text.secondary,
  },
  countryChipTextActive: {
    color: theme.accent.primary,
  },
  rowBlock: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  day: {
    width: 88,
    fontFamily: 'DMSans_500Medium',
    fontSize: 13,
    color: theme.text.secondary,
    paddingTop: 10,
  },
  inputCol: {
    flex: 1,
    gap: 4,
  },
  input: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
    color: theme.text.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: theme.bg.elevated,
  },
  converted: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: theme.accent.secondary,
    paddingLeft: 4,
  },
  clear: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: theme.accent.primary,
    marginTop: 4,
  },
});
