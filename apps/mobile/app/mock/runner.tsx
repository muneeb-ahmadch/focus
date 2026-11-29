import { Ionicons } from '@expo/vector-icons';
import { mockRemainingMs } from '@focus/engine';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PressableScale } from '@/components/motion';
import { PlayerProgressBar } from '@/components/player/PlayerProgressBar';
import { PrimaryButton } from '@/components/PrimaryButton';
import { bankAsset } from '@/content/bankAssets';
import { now } from '@/lib/clock';
import { haptics } from '@/lib/haptics';
import { getMockPool } from '@/lib/mockPool';
import { useMockStore } from '@/stores/mockStore';
import { FIXED, type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

function formatCountdown(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const seconds = String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export default function MockRunnerScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const phase = useMockStore((s) => s.phase);
  const paper = useMockStore((s) => s.paper);
  const startedAt = useMockStore((s) => s.startedAt);
  const index = useMockStore((s) => s.index);
  const answers = useMockStore((s) => s.answers);
  const flags = useMockStore((s) => s.flags);
  const runConfig = useMockStore((s) => s.runConfig);
  const [, forceTick] = useState(0);
  const resultsNavGuardRef = useRef(false);

  useEffect(() => {
    if (phase !== 'running' && phase !== 'submit-confirm') return;
    const id = setInterval(() => {
      useMockStore.getState().tick();
      forceTick((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'expired' && phase !== 'submitted') return;
    if (resultsNavGuardRef.current) return;
    resultsNavGuardRef.current = true;
    router.replace('/mock/results');
  }, [phase]);

  if (phase === 'idle') return <View style={styles.screen} />;

  if (phase === 'expired' || phase === 'submitted') return <View style={styles.screen} />;

  if (!paper) return <View style={styles.screen} />;

  const { questionById } = getMockPool();
  const questionId = paper.questionIds[index]!;
  const question = questionById.get(questionId)!;
  const remaining = mockRemainingMs(startedAt, now().getTime(), runConfig.durationMs);
  const flagged = flags.includes(questionId);
  const answeredCount = paper.questionIds.filter((id) => answers[id] !== undefined).length;
  const unansweredCount = paper.questionIds.length - answeredCount;
  const isFirst = index === 0;
  const isLast = index === paper.questionIds.length - 1;

  const lowTime = remaining < 5 * 60_000;
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={[styles.timer, lowTime && styles.timerLow]}>
            <Ionicons name="time" size={16} color={lowTime ? t.colors.danger : t.colors.text} />
            <Text style={[styles.countdown, lowTime && styles.countdownLow]}>
              {formatCountdown(remaining)}
            </Text>
          </View>
          <View style={styles.spacer} />
          <Pressable
            onPress={() => {
              // the grid only works on a running paper; leave the submit card first
              // (opening it from submit-confirm left a blank screen with no way back)
              if (useMockStore.getState().phase === 'submit-confirm') {
                useMockStore.getState().cancelSubmit();
              }
              router.push('/mock/review');
            }}
            accessibilityRole="button"
            accessibilityLabel="Review"
            style={styles.headerButton}
          >
            <Ionicons name="grid" size={14} color={t.colors.text} />
            <Text style={styles.headerButtonText}>Review</Text>
          </Pressable>
          <Pressable
            onPress={() => useMockStore.getState().requestSubmit()}
            accessibilityRole="button"
            accessibilityLabel="Finish"
            style={[styles.headerButton, styles.finishButton]}
          >
            <Text style={[styles.headerButtonText, styles.finishText]}>Finish</Text>
          </Pressable>
        </View>
        <View style={styles.headerRow}>
          <Text style={styles.progress}>
            Question {index + 1} of {paper.questionIds.length}
          </Text>
          <Pressable
            onPress={() => useMockStore.getState().toggleFlag(questionId)}
            accessibilityRole="button"
            accessibilityLabel="Flag question"
            accessibilityState={{ selected: flagged }}
            hitSlop={8}
            style={[styles.flag, flagged && styles.flagOn]}
          >
            <Ionicons
              name={flagged ? 'flag' : 'flag-outline'}
              size={14}
              color={flagged ? t.colors.onPrimary : t.colors.textMuted}
            />
            <Text style={[styles.flagText, flagged && styles.flagTextOn]}>
              {flagged ? 'Flagged' : 'Flag'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.barRow}>
          <PlayerProgressBar progress={(index + 1) / paper.questionIds.length} />
        </View>
      </View>

      {phase === 'submit-confirm' ? (
        <View style={styles.confirmBody}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="checkmark-done" size={32} color={t.colors.onPrimary} />
            </View>
            <Text style={styles.confirmLine}>
              {unansweredCount === 0 ? 'All answered' : `${unansweredCount} unanswered`}
            </Text>
            <Text style={styles.confirmHint}>
              Once you submit, your answers are locked in and marked.
            </Text>
            <View style={styles.confirmButtons}>
              <PrimaryButton title="Submit" onPress={() => useMockStore.getState().confirmSubmit()} />
              <PrimaryButton
                title="Go back"
                variant="secondary"
                onPress={() => useMockStore.getState().cancelSubmit()}
              />
            </View>
          </View>
        </View>
      ) : (
        <>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {paper.videoQuestionIds.includes(questionId) ? (
              <View style={styles.videoFrame}>
                <Ionicons name="videocam" size={28} color={t.colors.heroMuted} />
                <Text style={styles.videoText}>Silent video clip — placeholder</Text>
              </View>
            ) : null}
            {question.stemImage ? (
              <View style={styles.stemWrap}>
                <Image
                  source={bankAsset(question.stemImage)}
                  accessibilityRole="image"
                  accessibilityLabel="Question image"
                  resizeMode="contain"
                  style={styles.stemImage}
                />
              </View>
            ) : null}
            <Text style={styles.prompt}>{question.prompt}</Text>
            <View style={styles.options}>
              {question.options.map((option, i) => {
                const selected = answers[questionId] === option.id;
                return (
                  <PressableScale
                    key={option.id}
                    onPress={() => {
                      haptics.tap();
                      useMockStore.getState().answer(questionId, option.id);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={option.imageRef ? option.altText : undefined}
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    style={[styles.option, selected && styles.optionSelected]}
                  >
                    <View style={[styles.letter, selected && styles.letterSelected]}>
                      <Text style={[styles.letterText, selected && styles.letterTextSelected]}>
                        {letters[i] ?? ''}
                      </Text>
                    </View>
                    {option.imageRef ? (
                      <Image
                        source={bankAsset(option.imageRef)}
                        accessibilityRole="image"
                        accessibilityLabel={option.altText}
                        resizeMode="contain"
                        style={styles.optionImage}
                      />
                    ) : (
                      <Text style={styles.optionText}>{option.text}</Text>
                    )}
                  </PressableScale>
                );
              })}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <Pressable
              onPress={() => !isFirst && useMockStore.getState().goTo(index - 1)}
              disabled={isFirst}
              accessibilityRole="button"
              accessibilityLabel="Previous"
              accessibilityState={{ disabled: isFirst }}
              style={[styles.navButton, styles.prevButton, isFirst && styles.navButtonDisabled]}
            >
              <Ionicons name="chevron-back" size={18} color={t.colors.text} />
              <Text style={styles.navButtonText}>Previous</Text>
            </Pressable>
            <Pressable
              onPress={() => !isLast && useMockStore.getState().goTo(index + 1)}
              disabled={isLast}
              accessibilityRole="button"
              accessibilityLabel="Next"
              accessibilityState={{ disabled: isLast }}
              style={[styles.navButton, styles.nextButton, isLast && styles.navButtonDisabled]}
            >
              <Text style={[styles.navButtonText, styles.nextText]}>Next</Text>
              <Ionicons name="chevron-forward" size={18} color={t.colors.onPrimary} />
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      gap: t.space.sm,
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.sm,
      paddingBottom: t.space.md,
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    spacer: { flex: 1 },
    timer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.md,
      paddingVertical: 6,
      boxShadow: t.shadow.card,
    },
    timerLow: { backgroundColor: t.colors.dangerSoft },
    countdown: {
      ...t.display(t.font.md, 'bold'),
      color: t.colors.text,
      fontVariant: ['tabular-nums'],
    },
    countdownLow: { color: t.colors.danger },
    progress: { ...t.text(t.font.sm, 'bold'), color: t.colors.textMuted, flex: 1 },
    headerButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.md,
      paddingVertical: 6,
    },
    headerButtonText: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    finishButton: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    finishText: { color: t.colors.onAccent },
    flag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.sm + 2,
      paddingVertical: 4,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    flagOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    flagText: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    flagTextOn: { color: t.colors.onPrimary },
    barRow: { flexDirection: 'row' },
    body: { flex: 1 },
    bodyContent: { paddingHorizontal: t.space.lg, paddingBottom: t.space.lg, gap: t.space.lg },
    videoFrame: {
      aspectRatio: 16 / 9,
      backgroundColor: t.colors.hero,
      borderRadius: t.radius.card,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.sm,
    },
    videoText: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    stemWrap: {
      backgroundColor: FIXED.imageFrame,
      borderRadius: t.radius.card,
      padding: t.space.md,
      boxShadow: t.shadow.card,
    },
    stemImage: { width: '100%', height: 180 },
    prompt: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    options: { gap: t.space.md },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderRadius: t.corner.option,
      paddingVertical: t.space.md,
      paddingHorizontal: t.space.md,
      minHeight: 56,
    },
    optionSelected: {
      borderColor: t.colors.accent,
      borderWidth: 2.5,
      backgroundColor: t.colors.accentSoft,
    },
    letter: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letterSelected: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    letterText: { ...t.text(t.font.sm, 'bold'), color: t.colors.textMuted },
    letterTextSelected: { color: t.colors.onAccent },
    optionImage: { flex: 1, height: 96 },
    optionText: { ...t.text(t.font.md), color: t.colors.text, flex: 1 },
    footer: {
      flexDirection: 'row',
      gap: t.space.md,
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.md,
      paddingBottom: t.space.lg,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.sheet,
    },
    navButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      borderRadius: t.radius.pill,
      minHeight: 52,
    },
    prevButton: { borderWidth: 1.5, borderColor: t.colors.border, backgroundColor: t.colors.surface },
    nextButton: { backgroundColor: t.colors.primary },
    navButtonDisabled: { opacity: 0.4 },
    navButtonText: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    nextText: { color: t.colors.onPrimary },
    confirmBody: { flex: 1, justifyContent: 'center', padding: t.space.lg },
    confirmCard: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.raised,
      padding: t.space.xl,
      gap: t.space.md,
      alignItems: 'center',
    },
    confirmIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    confirmLine: { ...t.display(t.font.xl, 'extrabold'), color: t.colors.text, textAlign: 'center' },
    confirmHint: { ...t.text(t.font.sm), color: t.colors.textMuted, textAlign: 'center' },
    confirmButtons: { alignSelf: 'stretch', gap: t.space.sm, marginTop: t.space.sm },
  });
