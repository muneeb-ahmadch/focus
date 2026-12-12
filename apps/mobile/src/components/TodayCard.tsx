import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TASK_ICON } from '@/components/PlanParts';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getDb } from '@/db';
import { getMissionState } from '@/db/repo/missions';
import { haptics } from '@/lib/haptics';
import { startTask } from '@/lib/startTask';
import { planInsight, type TodayTask, type TodayView } from '@/lib/studyPlan';

const BRING = [
  { icon: 'card' as const, text: 'Your photocard provisional driving licence' },
  { icon: 'time' as const, text: 'Arrive early, so there is no rush' },
  { icon: 'moon' as const, text: 'A good night’s sleep tonight' },
];
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

function startLabel(task: TodayTask): string {
  if (task.task.kind === 'mission') {
    const state = getMissionState(getDb(), task.task.missionId);
    if (state?.status === 'in_progress' && state.resume_payload_json) return `Continue: ${task.title}`;
  }
  return `Start: ${task.title}`;
}

const summary = (tasks: TodayTask[]) => tasks.map((x) => x.title).join(' · ');

// Home's "Today": the plan decides what to do, the learner just presses Start.
export function TodayCard(props: { view: TodayView; isPremium: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { view } = props;
  const minutes = view.tasks.reduce((sum, x) => sum + (x.done ? 0 : x.minutes), 0);
  const allDone = view.tasks.length > 0 && view.next === null;
  const restDay = view.tasks.length === 0;
  const insight = planInsight(view.plan.fit, view.daysToTest);
  // reviews only exist once they fall due, so getting ahead means tomorrow's mission or mock
  const firstUpcoming = view.upcoming?.tasks.find((x) => x.task.kind === 'mission' || x.task.kind === 'mock');

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.heading}>Today</Text>
        {!restDay && !allDone ? (
          <View style={styles.timeChip}>
            <Ionicons name="time" size={14} color={t.colors.textMuted} />
            <Text style={styles.timeText}>About {minutes} min</Text>
          </View>
        ) : null}
      </View>

      {view.testWeek ? (
        <Text style={styles.calm}>Test week. Nothing new now, just light recaps. Rest counts too.</Text>
      ) : null}

      {view.tasks.map((x, i) => (
        <View
          key={i}
          style={styles.taskRow}
          accessible
          accessibilityLabel={`${x.title}${x.detail ? `, ${x.detail}` : ''}${x.done ? ', done' : ''}`}
        >
          <View style={[styles.taskIcon, x.done && styles.taskIconDone]}>
            <Ionicons
              name={x.done ? 'checkmark' : TASK_ICON[x.task.kind]}
              size={18}
              color={x.done ? t.colors.surface : t.colors.accent}
            />
          </View>
          <View style={styles.taskText}>
            <Text style={[styles.taskTitle, x.done && styles.taskTitleDone]} numberOfLines={1}>
              {x.title}
            </Text>
            {x.detail ? (
              <Text style={styles.taskDetail} numberOfLines={1}>
                {x.detail}
              </Text>
            ) : null}
          </View>
          <Text style={styles.taskMin}>{x.done ? 'Done' : `${x.minutes} min`}</Text>
        </View>
      ))}

      {restDay ? (
        <Text style={styles.note}>
          {view.daysToTest === 0
            ? 'Test day. Bring your photocard provisional licence and arrive early. You have prepared for this. Good luck!'
            : view.daysToTest < 0
              ? 'Nothing planned. Set your test date in Profile to get a new plan.'
              : 'Rest day. Nothing planned today, and that is part of the plan.'}
        </Text>
      ) : null}
      {allDone ? <Text style={styles.note}>All done for today. Nice work.</Text> : null}

      {view.next ? (
        <PrimaryButton
          title={startLabel(view.next)}
          onPress={() => {
            haptics.tap();
            startTask(view.next!.task, props.isPremium);
          }}
        />
      ) : null}

      {view.daysToTest === 1 ? (
        <View style={styles.bring} accessible accessibilityLabel={`What to bring tomorrow: ${BRING.map((b) => b.text).join(', ')}`}>
          <Text style={styles.bringTitle}>What to bring tomorrow</Text>
          {BRING.map((b) => (
            <View key={b.icon} style={styles.bringRow}>
              <Ionicons name={b.icon} size={16} color={t.colors.accent} />
              <Text style={styles.bringText}>{b.text}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {(restDay || allDone) && view.upcoming && view.upcoming.tasks.length > 0 ? (
        <View style={styles.upcoming}>
          <Text style={styles.upcomingLabel}>
            {view.upcoming.label}: {summary(view.upcoming.tasks)}
          </Text>
          {firstUpcoming ? (
            <PrimaryButton
              size="small"
              variant="secondary"
              title="Get ahead now"
              onPress={() => startTask(firstUpcoming.task, props.isPremium)}
            />
          ) : null}
        </View>
      ) : null}

      {insight.tone !== 'good' ? (
        <Pressable
          onPress={() => router.push('/plan')}
          accessibilityRole="button"
          accessibilityLabel={`${insight.title}. See your plan`}
          style={styles.warnRow}
        >
          <Ionicons
            name="alert-circle"
            size={18}
            color={insight.tone === 'bad' ? t.colors.danger : t.colors.warning}
          />
          <Text style={styles.warnText}>{insight.title}. See how to fix it</Text>
          <Ionicons name="chevron-forward" size={16} color={t.colors.textMuted} />
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => router.push('/plan')}
        accessibilityRole="button"
        accessibilityLabel="See your full plan"
        hitSlop={8}
        style={styles.planLink}
      >
        <Text style={styles.planLinkText}>See your full plan</Text>
        <Ionicons name="chevron-forward" size={16} color={t.colors.accent} />
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      gap: t.space.md,
      boxShadow: t.shadow.card,
    },
    headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heading: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    timeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.colors.lockedBg,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.sm,
      paddingVertical: 3,
    },
    timeText: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    taskRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    taskIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    taskIconDone: { backgroundColor: t.colors.success },
    taskText: { flex: 1, gap: 1 },
    taskTitle: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    taskTitleDone: { color: t.colors.textMuted, textDecorationLine: 'line-through' },
    taskDetail: { ...t.text(t.font.xs), color: t.colors.textMuted },
    taskMin: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    note: { ...t.text(t.font.sm), color: t.colors.text },
    calm: { ...t.text(t.font.sm), color: t.colors.textMuted },
    bring: { gap: t.space.xs, backgroundColor: t.colors.primarySoft, borderRadius: t.radius.card, padding: t.space.md },
    bringTitle: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    bringRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    bringText: { ...t.text(t.font.sm), color: t.colors.text, flex: 1 },
    upcoming: { gap: t.space.sm },
    upcomingLabel: { ...t.text(t.font.sm), color: t.colors.textMuted },
    warnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      backgroundColor: t.colors.lockedBg,
      borderRadius: t.radius.card,
      padding: t.space.sm,
    },
    warnText: { ...t.text(t.font.sm, 'bold'), color: t.colors.text, flex: 1 },
    planLink: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'center' },
    planLinkText: { ...t.text(t.font.sm, 'bold'), color: t.colors.accent },
  });
