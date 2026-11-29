import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { Badger } from '@/components/Badger';
import { RiseIn } from '@/components/motion';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

// The answer sheet: rises in after every answer with the FULL explanation
// (never truncated) and a small Badger reacting.
export function FeedbackBanner(props: { correct: boolean; explanation: string }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  return (
    <RiseIn style={[styles.sheet, props.correct ? styles.success : styles.danger]}>
      <View style={styles.headRow}>
        <View style={[styles.mark, { backgroundColor: props.correct ? t.colors.success : t.colors.danger }]}>
          <Ionicons name={props.correct ? 'checkmark' : 'close'} size={20} color={t.colors.surface} />
        </View>
        <Text style={styles.title}>{props.correct ? 'Correct' : 'Not quite'}</Text>
        <View style={styles.badger}>
          <Badger mood={props.correct ? 'cheer' : 'oops'} pose="stand" size={64} />
        </View>
      </View>
      {props.explanation ? <Text style={styles.explanation}>{props.explanation}</Text> : null}
    </RiseIn>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    sheet: {
      borderRadius: t.radius.card,
      padding: t.space.lg,
      paddingTop: t.space.md,
      gap: t.space.sm,
      marginTop: 28,
    },
    success: { backgroundColor: t.colors.successSoft },
    danger: { backgroundColor: t.colors.dangerSoft },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, minHeight: 36 },
    mark: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    title: { ...t.display(t.font.lg, 'extrabold'), color: t.colors.text, flex: 1 },
    badger: { position: 'absolute', right: -4, bottom: -2 },
    explanation: { ...t.text(t.font.md), color: t.colors.text, paddingRight: 56 },
  });
