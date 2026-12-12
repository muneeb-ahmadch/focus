import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type { PlanFit } from '@focus/engine';
import { PrimaryButton } from '@/components/PrimaryButton';
import type { PlanInsight } from '@/lib/studyPlan';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

// The honest verdict on a plan, with one-tap fixes when the time given isn't enough.
export function PlanInsightCard(props: {
  insight: PlanInsight;
  fit: PlanFit;
  onMinutes?: (minutes: number) => void;
  onEveryDay?: () => void;
  onChangeDate?: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const tone = {
    good: { icon: 'checkmark-circle' as const, color: t.colors.success, bg: t.colors.successSoft },
    warn: { icon: 'alert-circle' as const, color: t.colors.warning, bg: t.colors.primarySoft },
    bad: { icon: 'close-circle' as const, color: t.colors.danger, bg: t.colors.dangerSoft },
  }[props.insight.tone];
  const { fit } = props;
  const showFixes = props.insight.tone !== 'good';

  return (
    <View style={styles.card} accessible={!showFixes} accessibilityLabel={`${props.insight.title}. ${props.insight.body}`}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: tone.bg }]}>
          <Ionicons name={tone.icon} size={22} color={tone.color} />
        </View>
        <Text style={styles.title}>{props.insight.title}</Text>
      </View>
      <Text style={styles.body}>{props.insight.body}</Text>
      {showFixes ? (
        <View style={styles.fixes}>
          {fit.suggestMinutes !== null && props.onMinutes ? (
            <PrimaryButton
              size="small"
              title={`Make it ${fit.suggestMinutes} min a day`}
              onPress={() => props.onMinutes?.(fit.suggestMinutes!)}
            />
          ) : null}
          {fit.suggestEveryDay && props.onEveryDay ? (
            <PrimaryButton
              size="small"
              variant={fit.suggestMinutes !== null && props.onMinutes ? 'secondary' : 'primary'}
              title="Study every day"
              onPress={props.onEveryDay}
            />
          ) : null}
          {props.onChangeDate ? (
            <PrimaryButton size="small" variant="secondary" title="Change test date" onPress={props.onChangeDate} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.sm,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    title: { ...t.display(t.font.md, 'bold'), color: t.colors.text, flex: 1 },
    body: { ...t.text(t.font.sm), color: t.colors.text, lineHeight: 21 },
    fixes: { gap: t.space.sm, marginTop: t.space.xs },
  });
