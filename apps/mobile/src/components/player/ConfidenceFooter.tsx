import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '@/components/PrimaryButton';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

type Choice = 'sure' | 'unsure' | 'easy' | 'okay';

export function ConfidenceFooter(props: {
  mode: 'mission' | 'drill' | 'rehab';
  onSelect: (c: Choice) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const isMissionLike = props.mode === 'mission' || props.mode === 'rehab';
  const choices: { label: string; value: Choice }[] = isMissionLike
    ? [
        { label: 'I was sure', value: 'sure' },
        { label: 'Not sure', value: 'unsure' },
      ]
    : [
        { label: 'Easy', value: 'easy' },
        { label: 'Got it', value: 'okay' },
        { label: 'Not sure', value: 'unsure' },
      ];
  return (
    <View style={styles.footer}>
      <Text style={styles.prompt}>{isMissionLike ? 'Were you sure?' : 'How did that feel?'}</Text>
      <View style={styles.row}>
        {choices.map((choice, i) => (
          <View key={choice.value} style={styles.cell}>
            <PrimaryButton
              title={choice.label}
              variant={i === 0 ? 'primary' : 'secondary'}
              onPress={() => props.onSelect(choice.value)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    footer: { gap: t.space.sm },
    prompt: { ...t.text(t.font.sm, 'bold'), color: t.colors.textMuted, textAlign: 'center' },
    row: { flexDirection: 'row', gap: t.space.sm },
    cell: { flex: 1 },
  });
