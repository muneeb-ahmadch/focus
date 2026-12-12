import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { StudyDay } from '@focus/engine';
import { PlanInsightCard } from '@/components/PlanInsightCard';
import { PlanDayRow, PlanSummary } from '@/components/PlanParts';
import { getDb } from '@/db';
import { updateSchedule } from '@/db/repo/profile';
import { addDaysLocal, localDayToDate, todayLocal } from '@/lib/clock';
import { queryClient } from '@/lib/queryClient';
import { buildToday, planInsight, profileSettings, shortDay } from '@/lib/studyPlan';
import { rescheduleAll } from '@/notifications/scheduler';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

interface Week {
  title: string;
  days: StudyDay[];
}

// Monday-start weeks: "This week", "Next week", then "Week of 21 Dec"
function groupWeeks(days: StudyDay[], today: string): Week[] {
  const weekday = (localDayToDate(today).getDay() + 6) % 7; // Mon = 0
  const weeks: Week[] = [];
  for (const day of days) {
    const index = Math.floor((day.offset + weekday) / 7);
    if (!weeks[index]) {
      const monday = addDaysLocal(today, index * 7 - weekday);
      weeks[index] = {
        title: index === 0 ? 'This week' : index === 1 ? 'Next week' : `Week of ${shortDay(monday).slice(4)}`,
        days: [],
      };
    }
    weeks[index]!.days.push(day);
  }
  return weeks.filter(Boolean);
}

export default function PlanScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { data } = useQuery({
    queryKey: ['plan'],
    queryFn: () => {
      const db = getDb();
      return { view: buildToday(db), settings: profileSettings(db), today: todayLocal() };
    },
  });
  if (!data?.view || !data.settings) return <View style={styles.screen} />;
  const { view, settings, today } = data;
  const { plan } = view;

  const save = (minutes: number, studyDays: number[]) => {
    updateSchedule(getDb(), { dailyMinutesTarget: minutes, studyDays });
    void rescheduleAll(getDb());
    void queryClient.invalidateQueries();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <PlanInsightCard
          insight={planInsight(plan.fit, view.daysToTest, today)}
          fit={plan.fit}
          onMinutes={(m) => save(m, settings.studyDays)}
          onEveryDay={() => save(settings.minutesPerDay, [1, 2, 3, 4, 5, 6, 7])}
          onChangeDate={() => router.push('/settings/test-date')}
        />
        <PlanSummary plan={plan} today={today} />

        {groupWeeks(plan.days, today).map((week) => (
          <View key={week.title} style={styles.week}>
            <Text style={styles.weekTitle}>{week.title}</Text>
            {week.days.map((day) => (
              <PlanDayRow
                key={day.offset}
                day={day.offset === 0 ? { ...day, tasks: view.tasks.map((x) => x.task) } : day}
                date={addDaysLocal(today, day.offset)}
                isToday={day.offset === 0}
                doneTasks={day.offset === 0 ? view.tasks.map((x) => x.done) : undefined}
              />
            ))}
          </View>
        ))}

        <Pressable
          onPress={() => router.push('/settings/schedule')}
          accessibilityRole="button"
          accessibilityLabel="Change your study time and days"
          style={styles.link}
        >
          <Ionicons name="options" size={18} color={t.colors.accent} />
          <Text style={styles.linkText}>Change study time or days</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md, paddingBottom: t.space.xxl },
    week: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.md,
      gap: t.space.xs,
    },
    weekTitle: { ...t.display(t.font.md, 'bold'), color: t.colors.text, marginBottom: t.space.xs },
    link: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, alignSelf: 'center', padding: t.space.sm },
    linkText: { ...t.text(t.font.sm, 'bold'), color: t.colors.accent },
  });
