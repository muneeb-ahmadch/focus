import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { PressableScale, useAnswerAnim } from '@/components/motion';
import { bankAsset } from '@/content/bankAssets';
import type { PlayerQuestion } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import { AudioButton } from './AudioButton';

function shuffle<T>(input: T[]): T[] {
  const out = [...input];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) {
      out[i] = b;
      out[j] = a;
    }
  }
  return out;
}

type Option = PlayerQuestion['options'][number];

function OptionRow(props: {
  option: Option;
  answered: boolean;
  selected: boolean;
  hinted: boolean;
  onAnswer: (optionId: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { option, answered, selected, hinted } = props;
  const showCorrect = answered && option.correct;
  const showWrong = answered && selected && !option.correct;
  const dimmed = answered && !showCorrect && !showWrong;
  const disabled = answered || hinted;
  const anim = useAnswerAnim(answered && selected ? (option.correct ? 'correct' : 'wrong') : null);
  // an image option is audible via its authored altText (rule 8)
  const label = option.text ?? option.altText ?? '';
  return (
    <Animated.View
      style={[
        styles.row,
        showCorrect && styles.correct,
        showWrong && styles.wrong,
        dimmed && styles.dimmed,
        hinted && styles.hinted,
        anim,
      ]}
    >
      <PressableScale
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        aria-disabled={disabled}
        onPress={() => props.onAnswer(option.id)}
        style={styles.option}
      >
        {option.imageRef ? (
          <Image fadeDuration={0}
            source={bankAsset(option.imageRef)}
            accessibilityRole="image"
            accessibilityLabel={option.altText}
            resizeMode="contain"
            style={styles.image}
          />
        ) : (
          <Text style={[styles.text, showCorrect && styles.textCorrect, showWrong && styles.textWrong]}>
            {option.text}
          </Text>
        )}
        {showCorrect ? (
          <View style={[styles.badge, { backgroundColor: t.colors.success }]}>
            <Ionicons name="checkmark" size={18} color={t.colors.surface} />
          </View>
        ) : null}
        {showWrong ? (
          <View style={[styles.badge, { backgroundColor: t.colors.danger }]}>
            <Ionicons name="close" size={18} color={t.colors.surface} />
          </View>
        ) : null}
      </PressableScale>
      <AudioButton text={label} small />
    </Animated.View>
  );
}

export function AnswerOptions(props: {
  question: PlayerQuestion;
  answered: boolean;
  selectedId?: string;
  hintOptionId?: string;
  onAnswer: (optionId: string) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const [options] = useState(() => shuffle(props.question.options));
  return (
    <View style={styles.list}>
      {options.map((option) => (
        <OptionRow
          key={option.id}
          option={option}
          answered={props.answered}
          selected={props.answered && props.selectedId === option.id}
          hinted={props.hintOptionId === option.id}
          onAnswer={props.onAnswer}
        />
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    list: { gap: t.space.md },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderRadius: t.corner.option,
      paddingRight: t.space.md,
      gap: t.space.xs,
      minHeight: 56,
    },
    option: {
      flex: 1,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingVertical: t.space.md,
      paddingLeft: t.space.lg,
    },
    correct: { borderColor: t.colors.success, backgroundColor: t.colors.successSoft },
    wrong: { borderColor: t.colors.danger, backgroundColor: t.colors.dangerSoft },
    dimmed: { opacity: 0.55 },
    hinted: { backgroundColor: t.colors.lockedBg, opacity: 0.5 },
    text: { flex: 1, ...t.text(t.font.md), color: t.colors.text },
    textCorrect: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    textWrong: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    badge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: { flex: 1, height: 96, alignSelf: 'stretch' },
  });
