import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badger } from '@/components/Badger';
import { RiseIn } from '@/components/motion';
import { PrimaryButton } from '@/components/PrimaryButton';
import { conceptLabel } from '@/content';
import { getDb } from '@/db';
import { getDue, snoozeItem, type ReviewOrigin } from '@/db/repo/reviews';
import { todayLocal } from '@/lib/clock';
import { bankTopicLabel } from '@/lib/practicePool';
import { queryClient } from '@/lib/queryClient';
import { usePlayerStore } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ORIGIN_LABEL: Record<ReviewOrigin, string> = {
  wrong: 'Got it wrong',
  unsure: 'Felt unsure',
  slow: 'Slow to answer',
  hint_heavy: 'Needed a hint',
};

const ORIGIN_ICON: Record<ReviewOrigin, IconName> = {
  wrong: 'close-circle',
  unsure: 'help-circle',
  slow: 'time',
  hint_heavy: 'bulb',
};

export default function ReviewQueueScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const navGuardRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      navGuardRef.current = false;
    }, []),
  );
  const { data } = useQuery({
    queryKey: ['review-queue'],
    queryFn: () => getDue(getDb(), todayLocal()),
  });

  if (!data) return <View style={styles.screen} />;

  const guardedNav = (fn: () => void) => {
    if (navGuardRef.current) return;
    navGuardRef.current = true;
    fn();
  };

  const onFixNow = (conceptId: string) =>
    guardedNav(() => {
      usePlayerStore.getState().startRehab(conceptId);
      router.push('/player');
    });

  const onClearAll = () =>
    guardedNav(() => {
      usePlayerStore.getState().startDrill();
      router.push('/player');
    });

  const onSnooze = (conceptId: string) => {
    snoozeItem(getDb(), conceptId, todayLocal());
    // every count (Home plan, Progress, route cards) reads the queue, not just this screen
    void queryClient.invalidateQueries();
  };

  const originTint: Record<ReviewOrigin, { fg: string; bg: string }> = {
    wrong: { fg: t.colors.danger, bg: t.colors.dangerSoft },
    unsure: { fg: t.colors.text, bg: t.colors.primarySoft },
    slow: { fg: t.colors.text, bg: t.colors.lockedBg },
    hint_heavy: { fg: t.colors.text, bg: t.colors.lockedBg },
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {data.length === 0 ? (
        <View style={styles.empty}>
          <Badger mood="cheer" size={150} />
          <Text style={styles.emptyTitle}>All caught up</Text>
          <Text style={styles.emptyBody}>Nothing due for review right now.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>
              {data.length === 1 ? 'One concept' : `${data.length} concepts`} to tighten up
            </Text>
            <Text style={styles.summaryBody}>
              Each one came from a slip. Fixing it now makes it stick before test day.
            </Text>
            <View style={styles.summaryAction}>
              <PrimaryButton title={`Clear all ${data.length}`} onPress={onClearAll} />
            </View>
          </View>
          {data.map((item, i) => {
            const tint = originTint[item.origin_type];
            const topic = bankTopicLabel(item.concept_id);
            return (
              <RiseIn key={item.concept_id} delay={Math.min(i, 6) * 50}>
                <View style={styles.row}>
                  <View style={styles.rowTitle}>
                    <Text style={styles.rowLabel}>{conceptLabel(item.concept_id)}</Text>
                    {topic ? <Text style={styles.rowTopic}>{topic}</Text> : null}
                  </View>
                  <View style={[styles.originChip, { backgroundColor: tint.bg }]}>
                    <Ionicons name={ORIGIN_ICON[item.origin_type]} size={14} color={tint.fg} />
                    <Text style={[styles.rowOrigin, { color: tint.fg }]}>
                      {ORIGIN_LABEL[item.origin_type]}
                    </Text>
                  </View>
                  <View style={styles.rowActions}>
                    <View style={styles.action}>
                      <PrimaryButton
                        title="Fix now"
                        size="small"
                        variant="secondary"
                        onPress={() => onFixNow(item.concept_id)}
                      />
                    </View>
                    <View style={styles.action}>
                      <PrimaryButton
                        title="Snooze 3 days"
                        size="small"
                        variant="secondary"
                        onPress={() => onSnooze(item.concept_id)}
                      />
                    </View>
                  </View>
                </View>
              </RiseIn>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.sm,
      padding: t.space.xl,
    },
    emptyTitle: {
      ...t.display(t.font.xl, 'extrabold'),
      color: t.colors.text,
      marginTop: t.space.md,
    },
    emptyBody: { ...t.text(t.font.md), color: t.colors.textMuted, textAlign: 'center' },
    summary: {
      backgroundColor: t.colors.hero,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      gap: t.space.xs,
    },
    summaryTitle: { ...t.display(t.font.lg, 'extrabold'), color: t.colors.onHero },
    summaryBody: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    summaryAction: { marginTop: t.space.sm },
    row: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.sm,
    },
    rowTitle: { gap: 2 },
    rowLabel: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    rowTopic: { ...t.text(t.font.sm), color: t.colors.textMuted },
    originChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      alignSelf: 'flex-start',
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.sm,
      paddingVertical: 3,
    },
    rowOrigin: { ...t.text(t.font.xs, 'bold'), color: t.colors.text },
    rowActions: { flexDirection: 'row', gap: t.space.sm, marginTop: t.space.xs },
    // size to content so "Snooze 3 days" stays on one line
    action: { flexGrow: 1 },
  });
