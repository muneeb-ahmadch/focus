import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RiseIn } from '@/components/motion';
import { NextUpCard } from '@/components/NextUpCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ROUTES } from '@/content';
import { getMockPool } from '@/lib/mockPool';
import { useMockStore } from '@/stores/mockStore';
import { usePlayerStore } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

function topMistakeRoute(wrongQuestionIds: string[]): { routeId: string; count: number } | null {
  const { questionById } = getMockPool();
  const counts = new Map<string, number>();
  for (const id of wrongQuestionIds) {
    const routeId = questionById.get(id)?.routeId;
    if (!routeId) continue;
    counts.set(routeId, (counts.get(routeId) ?? 0) + 1);
  }
  let best: { routeId: string; count: number } | null = null;
  for (const [routeId, count] of counts) {
    if (!best || count > best.count) best = { routeId, count };
  }
  return best;
}

export default function MockResultsScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const phase = useMockStore((s) => s.phase);
  const score = useMockStore((s) => s.score);
  const passed = useMockStore((s) => s.passed);
  const wrongQuestionIds = useMockStore((s) => s.wrongQuestionIds);
  const savedConceptIds = useMockStore((s) => s.savedConceptIds);
  const answers = useMockStore((s) => s.answers);
  const paper = useMockStore((s) => s.paper);
  const runConfig = useMockStore((s) => s.runConfig);
  const leaveGuardRef = useRef(false);

  if ((phase !== 'submitted' && phase !== 'expired') || !paper) return <View style={styles.screen} />;

  const total = paper.questionIds.length;
  const unanswered = total - Object.keys(answers).length;
  const topRoute = topMistakeRoute(wrongQuestionIds);
  const rebuildRoute =
    topRoute && topRoute.count >= 3 ? ROUTES.find((r) => r.routeId === topRoute.routeId) : undefined;

  const onReviewMistakes = () => router.push('/mock/mistakes');

  const onFixThemNow = () => {
    if (leaveGuardRef.current) return;
    leaveGuardRef.current = true;
    const ids = useMockStore.getState().savedConceptIds;
    useMockStore.getState().discard();
    usePlayerStore.getState().startDrill(ids);
    router.replace('/player');
  };

  const onRebuildRoute = () => {
    if (leaveGuardRef.current || !rebuildRoute) return;
    leaveGuardRef.current = true;
    useMockStore.getState().discard();
    router.replace(`/route/${rebuildRoute.routeId}`);
  };

  const onDone = () => {
    if (leaveGuardRef.current) return;
    leaveGuardRef.current = true;
    useMockStore.getState().discard();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <RiseIn>
          <View style={styles.hero}>
            <View style={[styles.heroIcon, { backgroundColor: passed ? t.colors.success : t.colors.danger }]}>
              <Ionicons name={passed ? 'ribbon' : 'flag'} size={30} color={t.colors.surface} />
            </View>
            <Text style={styles.title}>{phase === 'expired' ? "Time's up" : 'Mock complete'}</Text>
            {phase === 'expired' ? (
              <Text style={styles.explainer}>Your answers were submitted automatically.</Text>
            ) : null}
            <Text style={styles.score}>
              {score ?? 0} / {total}
            </Text>
            <Text style={styles.passMark}>Pass mark: {runConfig.passMark}</Text>
            <View style={[styles.verdict, { backgroundColor: passed ? t.colors.success : t.colors.danger }]}>
              <Ionicons name={passed ? 'checkmark-circle' : 'close-circle'} size={18} color={t.colors.surface} />
              <Text style={styles.verdictText}>{passed ? 'Pass' : 'Below pass mark'}</Text>
            </View>
          </View>
        </RiseIn>

        {wrongQuestionIds.length > 0 || unanswered > 0 ? (
          <Text style={styles.mistakesLine}>
            {wrongQuestionIds.length} wrong · {unanswered} unanswered
          </Text>
        ) : null}

        {wrongQuestionIds.length > 0 ? (
          <PrimaryButton title="Review mistakes" variant="secondary" onPress={onReviewMistakes} />
        ) : null}

        {savedConceptIds.length > 0 ? (
          <RiseIn delay={80}>
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.cardIcon, { backgroundColor: t.colors.primarySoft }]}>
                  <Ionicons name="refresh" size={20} color={t.colors.accent} />
                </View>
                <Text style={styles.cardText}>
                  {savedConceptIds.length} concept{savedConceptIds.length === 1 ? '' : 's'} added to
                  your review queue
                </Text>
              </View>
              <PrimaryButton title="Fix them now" onPress={onFixThemNow} />
            </View>
          </RiseIn>
        ) : null}

        {rebuildRoute ? (
          <RiseIn delay={140}>
            <View style={styles.card}>
              <View style={styles.cardRow}>
                <View style={[styles.cardIcon, { backgroundColor: t.colors.successSoft }]}>
                  <Ionicons name="map" size={20} color={t.colors.success} />
                </View>
                <Text style={styles.cardText}>Most of your mistakes came from {rebuildRoute.title}</Text>
              </View>
              <PrimaryButton title="Rebuild this route" onPress={onRebuildRoute} />
            </View>
          </RiseIn>
        ) : null}

        <NextUpCard
          quiet={savedConceptIds.length > 0}
          onLeave={() => {
            leaveGuardRef.current = true;
            useMockStore.getState().discard();
          }}
        />
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton title="Done" onPress={onDone} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    hero: {
      backgroundColor: t.colors.hero,
      borderRadius: t.radius.card,
      padding: t.space.xl,
      gap: t.space.sm,
      alignItems: 'center',
    },
    heroIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: t.space.xs,
    },
    title: { ...t.display(t.font.xl, 'extrabold'), color: t.colors.onHero, textAlign: 'center' },
    explainer: { ...t.text(t.font.sm), color: t.colors.heroMuted, textAlign: 'center' },
    score: {
      ...t.display(48, 'extrabold'),
      color: t.colors.primary,
      marginTop: t.space.sm,
      fontVariant: ['tabular-nums'],
    },
    passMark: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    verdict: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.lg,
      paddingVertical: t.space.sm,
      marginTop: t.space.sm,
    },
    verdictText: { ...t.text(t.font.md, 'bold'), color: t.colors.surface },
    mistakesLine: { ...t.text(t.font.sm, 'bold'), color: t.colors.textMuted, textAlign: 'center' },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    cardRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    cardIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardText: { ...t.text(t.font.md), color: t.colors.text, flex: 1 },
    footer: {
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.md,
      paddingBottom: t.space.lg,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.sheet,
    },
  });
