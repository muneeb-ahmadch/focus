import { buildPracticeSet, filterPracticePool, PRACTICE_MIN_POOL, type PracticeFilter } from '@focus/engine';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip } from '@/components/Chip';
import { PrimaryButton } from '@/components/PrimaryButton';
import { PoolUnavailable } from '@/components/practice/PoolUnavailable';
import { CloseButton } from '@/components/ScreenIntro';
import { getRouteManifest, ROUTES } from '@/content';
import { getDb } from '@/db';
import { getPracticePool, getPracticeTopics, getWeakConceptIds } from '@/lib/practicePool';
import { usePlayerStore } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

type Kind = 'topic' | 'route' | 'weak';
const LENGTH_OPTIONS = [10, 20];

export default function PracticeConfigScreen() {
  const styles = useThemedStyles(makeStyles);
  const { kind: kindParam } = useLocalSearchParams<{ kind: string }>();
  const kind: Kind = kindParam === 'route' || kindParam === 'weak' ? kindParam : 'topic';

  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [length, setLength] = useState(10);
  const [unavailable, setUnavailable] = useState(false);
  const startGuardRef = useRef(false);

  // backing out of a started session returns to this same mounted instance —
  // the one-shot guard must unburn on refocus (V9-D1's class)
  useFocusEffect(
    useCallback(() => {
      startGuardRef.current = false;
    }, []),
  );

  const pool = useMemo(() => getPracticePool(), []);
  const topics = useMemo(() => getPracticeTopics(), []);
  const routeChoices = useMemo(
    () =>
      getRouteManifest()
        .filter(
          (r) =>
            r.totalMissions > 0 &&
            // never offer a route whose pool can't build a session (topic
            // picker already hides thin topics — same rule here)
            pool.filter((q) => q.routeId === r.routeId).length >= PRACTICE_MIN_POOL,
        )
        .map((r) => ({ routeId: r.routeId, title: ROUTES.find((x) => x.routeId === r.routeId)!.title })),
    [pool],
  );
  const weakConceptIds = useMemo(() => (kind === 'weak' ? getWeakConceptIds(getDb()) : []), [kind]);

  if (kind === 'weak' && weakConceptIds.length === 0) {
    return <PoolUnavailable variant="weak-empty" />;
  }

  const weakFiltered =
    kind === 'weak'
      ? filterPracticePool(pool, { kind: 'weak', conceptIds: weakConceptIds })
      : [];
  if (kind === 'weak' && weakFiltered.length < PRACTICE_MIN_POOL) {
    return <PoolUnavailable variant="thin" />;
  }

  if (unavailable) {
    return <PoolUnavailable variant="thin" />;
  }

  const filter: PracticeFilter | null =
    kind === 'topic'
      ? selectedTopic
        ? { kind: 'topic', topic: selectedTopic }
        : null
      : kind === 'route'
        ? selectedRouteId
          ? { kind: 'route', routeId: selectedRouteId }
          : null
        : { kind: 'weak', conceptIds: weakConceptIds };

  const contentLabel =
    kind === 'topic' ? `topic:${selectedTopic}` : kind === 'route' ? `route:${selectedRouteId}` : 'weak';

  const onStart = () => {
    if (startGuardRef.current || !filter) return;
    startGuardRef.current = true;
    const ids = buildPracticeSet(pool, filter, length, Math.random);
    if (!ids) {
      startGuardRef.current = false;
      setUnavailable(true);
      return;
    }
    usePlayerStore.getState().startPractice(ids, contentLabel);
    router.push('/player');
  };

  const heading =
    kind === 'topic'
      ? { title: 'Topic test', sub: 'Pick one family of concepts to drill.' }
      : kind === 'route'
        ? { title: 'Route test', sub: 'Mixed questions from one route.' }
        : {
            title: 'Fix weak areas',
            sub:
              weakConceptIds.length === 1
                ? '1 concept needs work'
                : `${weakConceptIds.length} concepts need work`,
          };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <CloseButton />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>{heading.title}</Text>
          <Text style={styles.sub}>{heading.sub}</Text>
        </View>

        {kind === 'topic' ? (
          <View style={styles.card}>
            <Text style={styles.section}>Topic</Text>
            <View style={styles.chips}>
              {topics.map((tp) => (
                <Chip
                  key={tp.topic}
                  label={tp.label}
                  sublabel={`${tp.count} available`}
                  selected={selectedTopic === tp.topic}
                  onPress={() => setSelectedTopic(tp.topic)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {kind === 'route' ? (
          <View style={styles.card}>
            <Text style={styles.section}>Route</Text>
            <View style={styles.chips}>
              {routeChoices.map((r) => (
                <Chip
                  key={r.routeId}
                  label={r.title}
                  selected={selectedRouteId === r.routeId}
                  onPress={() => setSelectedRouteId(r.routeId)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.section}>Length</Text>
          <View style={styles.lengthRow}>
            {LENGTH_OPTIONS.map((option) => (
              <Chip
                key={option}
                label={`${option} questions`}
                selected={length === option}
                onPress={() => setLength(option)}
                style={styles.lengthChip}
              />
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton title="Start" onPress={onStart} disabled={!filter} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.lg },
    heading: { gap: t.space.xs, paddingHorizontal: t.space.xs },
    title: { ...t.display(t.font.xxl, 'extrabold'), color: t.colors.text },
    sub: { ...t.text(t.font.md), color: t.colors.textMuted },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    section: {
      ...t.text(t.font.xs, 'bold'),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: 'uppercase',
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    lengthRow: { flexDirection: 'row', gap: t.space.sm },
    lengthChip: { flex: 1, alignItems: 'center' },
    footer: {
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.md,
      paddingBottom: t.space.lg,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.sheet,
    },
  });
