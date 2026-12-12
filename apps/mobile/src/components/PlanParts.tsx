import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StudyDay, StudyPlan, StudyTask } from '@focus/engine';
import { addDaysLocal, localDayToDate } from '@/lib/clock';
import { describeTask, shortDay } from '@/lib/studyPlan';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const TASK_ICON: Record<StudyTask['kind'], IconName> = {
  mission: 'map',
  reviews: 'refresh',
  drill: 'shuffle',
  mock: 'document-text',
  mock_fix: 'construct',
  final: 'sparkles',
};

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function PlanSummary(props: { plan: StudyPlan; today: string }) {
  const styles = useThemedStyles(makeStyles);
  const { fit } = props.plan;
  const finish =
    fit.learnFinishOffset !== null ? shortDay(addDaysLocal(props.today, fit.learnFinishOffset)) : 'All done';
  const stats = [
    { value: String(fit.studyDayCount), label: fit.studyDayCount === 1 ? 'study day' : 'study days' },
    { value: finish, label: 'lessons finished' },
    { value: String(fit.mocksPlanned), label: fit.mocksPlanned === 1 ? 'mock test' : 'mock tests' },
  ];
  return (
    <View style={styles.summary}>
      {stats.map((s) => (
        <View key={s.label} style={styles.stat} accessible accessibilityLabel={`${s.value} ${s.label}`}>
          <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          <Text style={styles.statLabel}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function PlanDayRow(props: { day: StudyDay; date: string; isToday?: boolean; doneTasks?: boolean[] }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { day } = props;
  const d = localDayToDate(props.date);
  const label =
    day.type === 'test' ? 'Test day' : day.type === 'rest' ? 'Rest day' : `About ${day.minutes} min`;
  return (
    <View style={[styles.dayRow, props.isToday && styles.dayRowToday]}>
      <View style={styles.dateCol}>
        <Text style={[styles.weekday, props.isToday && styles.todayText]}>{props.isToday ? 'Today' : WEEKDAY[d.getDay()]}</Text>
        <Text style={[styles.dateNum, day.type === 'rest' && styles.muted]}>{d.getDate()}</Text>
      </View>
      <View style={styles.dayBody}>
        <Text style={[styles.dayLabel, day.type === 'test' && styles.testLabel]}>{label}</Text>
        {day.type === 'test' ? (
          <View style={styles.taskLine}>
            <Ionicons name="flag" size={16} color={t.colors.accent} />
            <Text style={styles.taskText}>Your theory test. Good luck!</Text>
          </View>
        ) : null}
        {day.tasks.map((task, i) => {
          const info = describeTask(task, 0);
          const done = props.doneTasks?.[i] ?? false;
          return (
            <View key={i} style={styles.taskLine}>
              <Ionicons
                name={done ? 'checkmark-circle' : TASK_ICON[task.kind]}
                size={16}
                color={done ? t.colors.success : t.colors.textMuted}
              />
              <Text style={[styles.taskText, done && styles.taskDone]} numberOfLines={1}>
                {task.kind === 'mission' && info.mission
                  ? `${info.mission.routeTitle} ${info.mission.index + 1}: ${info.title}`
                  : info.title}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function PlanWeek(props: { plan: StudyPlan; today: string; title?: string }) {
  const styles = useThemedStyles(makeStyles);
  const days = props.plan.days.slice(0, 7);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{props.title ?? 'Your first week'}</Text>
      {days.map((day) => (
        <PlanDayRow key={day.offset} day={day} date={addDaysLocal(props.today, day.offset)} isToday={day.offset === 0} />
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    summary: {
      flexDirection: 'row',
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      paddingVertical: t.space.md,
    },
    stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: t.space.xs },
    statValue: { ...t.display(t.font.md, 'bold'), color: t.colors.text },
    statLabel: { ...t.text(t.font.xs), color: t.colors.textMuted },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.md,
      gap: t.space.xs,
    },
    cardTitle: { ...t.display(t.font.md, 'bold'), color: t.colors.text, marginBottom: t.space.xs },
    dayRow: {
      flexDirection: 'row',
      gap: t.space.md,
      paddingVertical: t.space.sm,
      paddingHorizontal: t.space.sm,
      borderRadius: t.radius.card,
    },
    dayRowToday: { backgroundColor: t.colors.primarySoft },
    dateCol: { width: 44, alignItems: 'center' },
    weekday: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    todayText: { color: t.colors.text },
    dateNum: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    muted: { color: t.colors.textMuted },
    dayBody: { flex: 1, gap: 4, justifyContent: 'center' },
    dayLabel: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    testLabel: { color: t.colors.accent },
    taskLine: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    taskText: { ...t.text(t.font.sm), color: t.colors.text, flex: 1 },
    taskDone: { color: t.colors.textMuted, textDecorationLine: 'line-through' },
  });
