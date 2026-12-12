import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Step } from '@focus/shared';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import { stepNarration } from '@/lib/narration';
import { AudioButton } from './AudioButton';

// Shown in a random order that is never already the answer, so the list doesn't give it away.
export function scrambled<T extends { id: string }>(items: T[], correctOrder: string[]): T[] {
  if (items.length < 2) return items;
  for (let tries = 0; tries < 10; tries++) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    if (out.some((item, i) => item.id !== correctOrder[i])) return out;
  }
  return [...items].reverse();
}

export function Sequence(props: {
  step: Extract<Step, { type: 'sequence' }>;
  answered: boolean;
  onAnswer: (order: string[]) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const [picked, setPicked] = useState<string[]>([]);
  const [items] = useState(() => scrambled(props.step.items, props.step.correctOrder));

  useEffect(() => {
    if (!props.answered && picked.length === props.step.items.length) {
      props.onAnswer(picked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  const toggle = (id: string) => {
    if (props.answered || picked.includes(id)) return;
    setPicked([...picked, id]);
  };

  return (
    <View style={styles.card}>
      {props.step.title ? <Text style={styles.title}>{props.step.title}</Text> : null}
      <View style={styles.promptRow}>
        <Text style={styles.prompt}>{props.step.prompt}</Text>
        <AudioButton text={stepNarration(props.step)} />
      </View>
      <View style={styles.list}>
        {items.map((item) => {
          const position = picked.indexOf(item.id);
          const rightSlot = props.step.correctOrder.indexOf(item.id);
          const judged = props.answered && position >= 0;
          const right = judged && position === rightSlot;
          const wrong = judged && position !== rightSlot;
          return (
            <View
              key={item.id}
              style={[
                styles.row,
                position >= 0 && styles.rowPicked,
                right && styles.rowRight,
                wrong && styles.rowWrong,
              ]}
            >
              <Pressable
                onPress={() => toggle(item.id)}
                disabled={props.answered}
                accessibilityRole="button"
                accessibilityLabel={
                  wrong ? `${item.text}. You put it ${position + 1}, it should be ${rightSlot + 1}` : item.text
                }
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                <View
                  style={[
                    styles.chip,
                    position >= 0 && styles.chipFilled,
                    right && styles.chipRight,
                    wrong && styles.chipWrong,
                  ]}
                >
                  <Text style={[styles.chipText, position >= 0 && styles.chipTextFilled, judged && styles.chipTextJudged]}>
                    {position >= 0 ? String(position + 1) : ''}
                  </Text>
                </View>
                <View style={styles.textCol}>
                  <Text style={styles.text}>{item.text}</Text>
                  {wrong ? <Text style={styles.fix}>Should be {rightSlot + 1}</Text> : null}
                </View>
                {judged ? (
                  <View style={[styles.badge, { backgroundColor: right ? t.colors.success : t.colors.danger }]}>
                    <Ionicons name={right ? 'checkmark' : 'close'} size={16} color={t.colors.surface} />
                  </View>
                ) : null}
              </Pressable>
              <AudioButton text={item.text} small />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: { gap: t.space.lg },
    title: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    promptRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    prompt: { flex: 1, ...t.text(t.font.md, 'bold'), color: t.colors.text },
    list: { gap: t.space.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      backgroundColor: t.colors.surface,
      borderWidth: 2,
      borderColor: t.colors.border,
      borderRadius: t.radius.control,
      paddingRight: t.space.md,
    },
    item: {
      flex: 1,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingVertical: t.space.md,
      paddingLeft: t.space.md,
    },
    rowPicked: { borderColor: t.colors.accent },
    rowRight: { borderColor: t.colors.success },
    rowWrong: { borderColor: t.colors.danger },
    pressed: { opacity: 0.7 },
    chip: {
      width: 28,
      height: 28,
      borderRadius: t.radius.pill,
      borderWidth: 2,
      borderColor: t.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipFilled: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    chipText: { ...t.text(t.font.sm, 'bold'), color: t.colors.textMuted },
    chipTextFilled: { color: t.colors.onAccent },
    chipRight: { backgroundColor: t.colors.success, borderColor: t.colors.success },
    chipWrong: { backgroundColor: t.colors.danger, borderColor: t.colors.danger },
    chipTextJudged: { color: t.colors.surface },
    textCol: { flex: 1, gap: 2 },
    fix: { ...t.text(t.font.xs, 'bold'), color: t.colors.danger },
    badge: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { ...t.text(t.font.sm), color: t.colors.text },
  });
