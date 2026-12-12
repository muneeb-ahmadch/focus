import { PLAN_MINUTE_STEPS } from '@focus/engine';
import { StyleSheet, Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

// the same steps the study plan suggests, so every fix it offers can be picked here
const MINUTE_OPTIONS = PLAN_MINUTE_STEPS;
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Daily target + study days, shared by onboarding and the Schedule editor.
export function ScheduleFields(props: {
  minutes: number;
  onMinutes: (m: number) => void;
  studyDays: number[];
  onToggleDay: (day: number) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.section}>Daily study target</Text>
        <View style={styles.minuteGrid}>
          {MINUTE_OPTIONS.map((option) => {
            const on = props.minutes === option;
            return (
              <Chip
                key={option}
                label=""
                selected={on}
                onPress={() => props.onMinutes(option)}
                accessibilityLabel={`${option} minutes`}
                style={styles.minuteTile}
              >
                <Text style={[styles.minuteValue, on && styles.onText]}>{option}</Text>
                <Text style={[styles.minuteUnit, on && styles.onText]}>min</Text>
              </Chip>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Study days</Text>
        <View style={styles.row}>
          {DAY_LABELS.map((label, i) => {
            const day = i + 1;
            const on = props.studyDays.includes(day);
            return (
              <Chip
                key={label}
                label=""
                selected={on}
                onPress={() => props.onToggleDay(day)}
                accessibilityLabel={label}
                style={styles.dayChip}
              >
                <Text style={[styles.dayText, on && styles.onText]}>{label.slice(0, 2)}</Text>
              </Chip>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.md },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    section: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    row: { flexDirection: 'row', gap: t.space.sm },
    minuteGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    minuteTile: {
      flexGrow: 1,
      flexBasis: '30%',
      borderRadius: t.corner.option,
      paddingHorizontal: 0,
      paddingVertical: t.space.md,
      alignItems: 'center',
      backgroundColor: t.colors.bg,
    },
    minuteValue: { ...t.display(t.font.xl, 'extrabold'), color: t.colors.text },
    minuteUnit: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    dayChip: {
      flex: 1,
      aspectRatio: 1,
      maxWidth: 48,
      paddingHorizontal: 0,
      paddingVertical: 0,
      alignItems: 'center',
      backgroundColor: t.colors.bg,
    },
    dayText: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    onText: { color: t.colors.onAccent },
  });
