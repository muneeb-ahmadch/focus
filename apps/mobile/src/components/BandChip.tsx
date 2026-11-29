import { StyleSheet, Text, View } from 'react-native';
import type { Band } from '@focus/engine';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles, useTheme } from '@/theme/useTheme';

const BAND_LABEL: Record<Band, string> = { low: 'Low', medium: 'Medium', high: 'High' };

export function bandColors(t: Theme, band: Band): { dot: string; bg: string } {
  if (band === 'low') return { dot: t.colors.danger, bg: t.colors.dangerSoft };
  if (band === 'medium') return { dot: t.colors.primary, bg: t.colors.primarySoft };
  return { dot: t.colors.success, bg: t.colors.successSoft };
}

// colour marks the band; the word carries it, so text stays full-contrast
export function BandChip(props: { band: Band }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const c = bandColors(theme, props.band);
  return (
    <View style={[styles.chip, { backgroundColor: c.bg }]}>
      <View style={[styles.dot, { backgroundColor: c.dot }]} />
      <Text style={styles.label}>{BAND_LABEL[props.band]}</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.xs,
      alignSelf: 'flex-start',
    },
    dot: { width: 8, height: 8, borderRadius: 4 },
    label: { color: t.colors.text, ...t.text(t.font.xs, 'bold') },
  });
