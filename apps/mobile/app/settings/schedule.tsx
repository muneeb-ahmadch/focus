import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScheduleFields } from '@/components/ScheduleFields';
import { getDb } from '@/db';
import { getProfile, updateSchedule } from '@/db/repo/profile';
import { queryClient } from '@/lib/queryClient';
import { rescheduleAll } from '@/notifications/scheduler';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

function parseStudyDays(json: string): number[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [1, 2, 3, 4, 5, 6, 7];
  }
  if (Array.isArray(parsed) && parsed.every((d) => typeof d === 'number' && d >= 1 && d <= 7)) {
    return parsed;
  }
  return [1, 2, 3, 4, 5, 6, 7];
}

export default function ScheduleEditorScreen() {
  const styles = useThemedStyles(makeStyles);
  const [profile] = useState(() => getProfile(getDb())!);
  const [minutes, setMinutes] = useState(profile.daily_minutes_target);
  const [studyDays, setStudyDays] = useState<number[]>(() => parseStudyDays(profile.study_days_json));
  const savedRef = useRef(false);

  const toggleDay = (day: number) => {
    setStudyDays((days) =>
      days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b),
    );
  };

  const onSave = () => {
    if (studyDays.length === 0 || savedRef.current) return;
    savedRef.current = true;
    updateSchedule(getDb(), { dailyMinutesTarget: minutes, studyDays });
    void rescheduleAll(getDb());
    void queryClient.invalidateQueries();
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScheduleFields
          minutes={minutes}
          onMinutes={setMinutes}
          studyDays={studyDays}
          onToggleDay={toggleDay}
        />
        {studyDays.length === 0 ? <Text style={styles.hint}>Pick at least one study day</Text> : null}
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton title="Save" onPress={onSave} disabled={studyDays.length === 0} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    hint: { ...t.text(t.font.sm, 'bold'), color: t.colors.danger, textAlign: 'center' },
    footer: { padding: t.space.lg },
  });
