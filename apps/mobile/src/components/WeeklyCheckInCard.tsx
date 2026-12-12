import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Badger } from '@/components/Badger';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getDb } from '@/db';
import { queryClient } from '@/lib/queryClient';
import { startTask } from '@/lib/startTask';
import { dismissCheckIn, type CheckIn } from '@/lib/weeklyCheckIn';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

export function WeeklyCheckInCard(props: { checkIn: CheckIn; isPremium: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { checkIn } = props;
  const close = () => {
    dismissCheckIn(getDb(), checkIn.weekStart);
    void queryClient.invalidateQueries({ queryKey: ['home'] });
  };
  const lines = [
    { icon: 'trending-up' as const, text: checkIn.readiness },
    { icon: 'calendar' as const, text: checkIn.plan },
    { icon: 'flag' as const, text: checkIn.focus },
  ];
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Badger mood="happy" size={56} />
        <View style={styles.headText}>
          <Text style={styles.label}>Weekly check-in</Text>
          <Text style={styles.title}>Here's your week with Benny</Text>
        </View>
      </View>
      {lines.map((l, i) => (
        <View key={l.icon} style={styles.line}>
          <Ionicons name={l.icon} size={18} color={i === 2 ? t.colors.accent : t.colors.textMuted} />
          <Text style={[styles.lineText, i === 2 && styles.focusText]}>
            {i === 2 ? 'This week: ' : ''}
            {l.text}
          </Text>
        </View>
      ))}
      <View style={styles.actions}>
        {checkIn.focusTask ? (
          <PrimaryButton
            title="Start now"
            size="small"
            onPress={() => {
              close();
              startTask(checkIn.focusTask!, props.isPremium);
            }}
          />
        ) : null}
        {checkIn.openPlan ? (
          <PrimaryButton
            title="See your plan"
            size="small"
            onPress={() => {
              close();
              router.push('/plan');
            }}
          />
        ) : null}
        <PrimaryButton
          title="Got it"
          size="small"
          variant={checkIn.focusTask || checkIn.openPlan ? 'secondary' : 'primary'}
          onPress={close}
        />
      </View>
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
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    headText: { flex: 1, gap: 2 },
    label: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted, letterSpacing: 1, textTransform: 'uppercase' },
    title: { ...t.display(t.font.md, 'bold'), color: t.colors.text },
    line: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.sm },
    lineText: { ...t.text(t.font.sm), color: t.colors.text, flex: 1 },
    focusText: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    actions: { gap: t.space.sm },
  });
