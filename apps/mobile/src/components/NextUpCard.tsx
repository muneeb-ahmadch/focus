import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TASK_ICON } from '@/components/PlanParts';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getDb } from '@/db';
import { haptics } from '@/lib/haptics';
import { startTask } from '@/lib/startTask';
import { nextUp } from '@/lib/studyPlan';
import { usePremiumStore } from '@/stores/premiumStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

// The end of every session points at the plan's next step, so the learner never has to decide.
// `onLeave` tidies the finished session before the next one opens.
// `quiet`: another action on the screen is the main one, so this button steps back
export function NextUpCard(props: { onLeave?: () => void; quiet?: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const isPremium = usePremiumStore((s) => s.isPremium);
  const [next] = useState(() => nextUp(getDb()));
  const [leaving, setLeaving] = useState(false);
  if (!next) return null;

  if (next.kind === 'today') {
    const { task } = next;
    return (
      <View style={styles.card}>
        <Text style={styles.label}>Next up</Text>
        <View style={styles.row}>
          <View style={styles.icon}>
            <Ionicons name={TASK_ICON[task.task.kind]} size={18} color={t.colors.accent} />
          </View>
          <View style={styles.text}>
            <Text style={styles.title} numberOfLines={1}>
              {task.title}
            </Text>
            <Text style={styles.detail} numberOfLines={1}>
              {task.detail ? `${task.detail} · ` : ''}
              {task.minutes} min
            </Text>
          </View>
        </View>
        <PrimaryButton
          title="Start next"
          size="small"
          variant={props.quiet ? 'secondary' : 'primary'}
          onPress={() => {
            if (leaving) return;
            setLeaving(true);
            haptics.tap();
            props.onLeave?.();
            startTask(task.task, isPremium, { replace: true });
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.card} accessible>
      <Text style={styles.label}>Next up</Text>
      <Text style={styles.title}>That's today's plan done.</Text>
      {next.kind === 'tomorrow' ? (
        <Text style={styles.detail}>
          {next.label}: {next.tasks.map((x) => x.title).join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.md,
      gap: t.space.sm,
      boxShadow: t.shadow.card,
      alignSelf: 'stretch',
    },
    label: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted, letterSpacing: 1, textTransform: 'uppercase' },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 1 },
    title: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    detail: { ...t.text(t.font.sm), color: t.colors.textMuted },
  });
