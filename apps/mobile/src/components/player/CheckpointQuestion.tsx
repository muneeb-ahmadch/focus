import { Image, StyleSheet, Text, View } from 'react-native';
import { bankAsset } from '@/content/bankAssets';
import type { PlayerQuestion } from '@/stores/playerStore';
import { FIXED, type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';
import { AnswerOptions } from './AnswerOptions';
import { AudioButton } from './AudioButton';
import { SignView } from './SignView';

export function CheckpointQuestion(props: {
  question: PlayerQuestion;
  heading: string;
  answered: boolean;
  selectedId?: string;
  hintOptionId?: string;
  onAnswer: (id: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{props.heading}</Text>
      {props.question.stemImage ? (
        // official images carry their own pale backgrounds; a white frame makes that read as intended
        <View style={styles.stemFrame}>
          <Image fadeDuration={0}
            source={bankAsset(props.question.stemImage)}
            accessibilityRole="image"
            accessibilityLabel="Question image"
            resizeMode="contain"
            style={styles.stemImage}
          />
        </View>
      ) : null}
      {props.question.sign ? <SignView {...props.question.sign} /> : null}
      {props.question.scene ? (
        <View style={styles.scene}>
          <Text style={styles.sceneText}>{props.question.scene}</Text>
        </View>
      ) : null}
      <View style={styles.promptRow}>
        <Text style={styles.prompt}>{props.question.prompt}</Text>
        <AudioButton text={props.question.prompt} />
      </View>
      <AnswerOptions
        question={props.question}
        answered={props.answered}
        selectedId={props.selectedId}
        hintOptionId={props.hintOptionId}
        onAnswer={props.onAnswer}
      />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: { gap: t.space.lg },
    scene: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      borderLeftWidth: 4,
      borderLeftColor: t.colors.accent,
    },
    sceneText: { ...t.text(t.font.md), color: t.colors.text, fontStyle: 'italic' },
    heading: {
      ...t.text(t.font.xs, 'bold'),
      color: t.colors.textMuted,
      letterSpacing: 1,
    },
    promptRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    prompt: { flex: 1, ...t.text(t.font.md, 'bold'), color: t.colors.text },
    stemFrame: {
      backgroundColor: FIXED.imageFrame,
      borderRadius: t.radius.card,
      padding: t.space.md,
      boxShadow: t.shadow.card,
    },
    stemImage: { width: '100%', height: 170 },
  });
