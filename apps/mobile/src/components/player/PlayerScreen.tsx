import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badger, type BadgerMood } from '@/components/Badger';
import { NextUpCard } from '@/components/NextUpCard';
import { PrimaryButton } from '@/components/PrimaryButton';
import { preloadBankImages } from '@/content/bankAssets';
import { cardImageRefs } from '@/lib/cardImages';
import { haptics } from '@/lib/haptics';
import { cardNarration } from '@/lib/narration';
import { speak, stopSpeech } from '@/lib/speech';
import { useSettingsStore } from '@/stores/settingsStore';
import { usePlayerStore, type PlayerCard } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';
import { ConfidenceFooter } from './ConfidenceFooter';
import { FeedbackBanner } from './FeedbackBanner';
import { PlayerProgressBar } from './PlayerProgressBar';
import { StepRenderer } from './StepRenderer';

function explanationFor(card: PlayerCard): string {
  if (card.kind !== 'step') return card.question.explanation;
  const step = card.step;
  if (step.type === 'sequence') return step.explanation;
  if (step.type === 'checkpoint') return '';
  return step.question.explanation;
}

export function PlayerScreen() {
  const styles = useThemedStyles(makeStyles);
  const store = usePlayerStore();
  const card = store.queue[store.index];
  const autoPlay = useSettingsStore((s) => s.autoPlayAudio);
  const [confirmExit, setConfirmExit] = useState(false);

  const isCardPhase = store.phase === 'card';
  useEffect(() => {
    if (isCardPhase && card && autoPlay) speak(cardNarration(card));
  }, [isCardPhase, card, autoPlay]);

  useEffect(() => {
    if (!autoPlay) stopSpeech();
  }, [autoPlay]);

  useEffect(() => () => stopSpeech(), []);

  useEffect(() => {
    preloadBankImages(store.queue.flatMap(cardImageRefs));
  }, [store.queue]);

  const feedbackCorrect = store.phase === 'feedback' ? store.lastAnswer?.correct : undefined;
  useEffect(() => {
    if (feedbackCorrect === true) haptics.correct();
    if (feedbackCorrect === false) haptics.wrong();
  }, [feedbackCorrect, store.index]);

  const interstitialActionRef = useRef(false);
  useEffect(() => {
    interstitialActionRef.current = false;
  }, [store.phase]);

  const onDismissDone = () => {
    if (interstitialActionRef.current) return;
    interstitialActionRef.current = true;
    const wasPractice = store.phase === 'practice-summary';
    store.dismiss();
    router.replace(wasPractice ? '/(tabs)/practice' : '/(tabs)');
  };

  const onFixNow = () => {
    if (interstitialActionRef.current) return;
    interstitialActionRef.current = true;
    store.startDrill(store.missedConcepts);
    // Re-enter the player without the mission URL params, so the route's hijack
    // guard doesn't see a mission mismatch and abandon the just-seeded drill
    // (V11-D1). Mirrors mission-complete / mock-results "Fix them now".
    router.replace('/player');
  };

  const onExit = () => {
    stopSpeech();
    setConfirmExit(true);
  };

  const onLeave = () => {
    setConfirmExit(false);
    store.abandon();
    router.back();
  };

  const onAnswer = (input: string | string[]) => {
    stopSpeech();
    store.answer(input);
  };

  const repairConceptCount = new Set(
    store.queue.filter((c) => c.kind === 'step').map((c) => c.conceptId),
  ).size;

  const checkpointTotal = store.queue.filter((c) => c.kind === 'checkpoint-q').length;
  const checkpointPosition =
    card?.kind === 'checkpoint-q'
      ? store.queue.slice(0, store.index + 1).filter((c) => c.kind === 'checkpoint-q').length
      : 0;
  const heading =
    card?.kind === 'drill-q'
      ? 'Review'
      : store.inRepair
        ? 'Repair quiz'
        : `Checkpoint · Question ${checkpointPosition} of ${checkpointTotal}`;

  const interMood: BadgerMood =
    store.phase === 'failed'
      ? 'oops'
      : store.phase === 'repair-intro'
        ? 'think'
        : store.phase === 'checkpoint-intro'
          ? 'explain'
          : (store.phase === 'drill-summary' && store.drillCorrect === store.queue.length) ||
              store.phase === 'practice-summary' ||
              (store.phase === 'rehab-summary' && store.rehabCleared)
            ? 'celebrate'
            : 'happy';

  let content = null;
  if (store.phase === 'checkpoint-intro') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        <Text style={styles.interTitle}>Checkpoint</Text>
        <Text style={styles.interBody}>
          5 questions on what you just learned. Get 4 right to pass.
        </Text>
        <PrimaryButton title="Start checkpoint" onPress={store.advance} />
      </View>
    );
  } else if (store.phase === 'repair-intro') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        <Text style={styles.interTitle}>
          Let&apos;s fix {repairConceptCount} thing
          {repairConceptCount === 1 ? '' : 's'}
        </Text>
        <Text style={styles.interBody}>
          A quick look back at what tripped you up, then we&apos;ll try those questions again.
        </Text>
        <PrimaryButton title="Continue" onPress={store.advance} />
      </View>
    );
  } else if (store.phase === 'drill-summary') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        {/* only a clean sweep is "cleared" — misses are rescheduled, not gone */}
        <Text style={styles.interTitle}>
          {store.drillCorrect === store.queue.length ? 'Reviews cleared' : 'Review done'}
        </Text>
        <Text style={styles.interBody}>
          {store.drillCorrect}/{store.queue.length} correct
          {store.drillCorrect < store.queue.length
            ? `. The ${store.queue.length - store.drillCorrect} you missed will come back soon.`
            : ''}
        </Text>
        <NextUpCard
          onLeave={() => {
            interstitialActionRef.current = true;
            store.dismiss();
          }}
        />
        <PrimaryButton title="Done" onPress={onDismissDone} />
      </View>
    );
  } else if (store.phase === 'practice-summary') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        <Text style={styles.interTitle}>Session complete</Text>
        <Text style={styles.interBody}>
          {store.drillCorrect}/{store.queue.length} correct
        </Text>
        {store.missedConcepts.length > 0 ? (
          <Text style={styles.interMuted}>
            {store.missedConcepts.length} added to your review queue
          </Text>
        ) : null}
        <PrimaryButton title="Done" onPress={onDismissDone} />
      </View>
    );
  } else if (store.phase === 'rehab-summary') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        <Text style={styles.interTitle}>
          {store.rehabCleared ? 'Out of your review queue' : 'Keep at it'}
        </Text>
        <Text style={styles.interBody}>
          {store.rehabCleared
            ? "You fixed this one with confidence. It's gone from your reviews."
            : 'Not quite locked in yet — this one stays in your queue for tomorrow.'}
        </Text>
        <PrimaryButton title="Done" onPress={onDismissDone} />
      </View>
    );
  } else if (store.phase === 'failed') {
    content = (
      <View style={styles.interstitial}>
        <View style={styles.interBadger}>
          <Badger mood={interMood} size={140} />
        </View>
        <Text style={styles.interTitle}>Not this time</Text>
        <Text style={styles.interBody}>
          Those concepts are in your review queue now — clear them tomorrow and this mission will
          feel easy. You can replay it any time.
        </Text>
        <PrimaryButton title="Fix these now" onPress={onFixNow} />
        <PrimaryButton title="Back to Home" variant="secondary" onPress={onDismissDone} />
      </View>
    );
  } else if (card) {
    const showHint =
      store.phase === 'card' &&
      store.mode === 'mission' &&
      card.kind === 'step' &&
      card.step.type !== 'sequence' &&
      card.step.type !== 'checkpoint';
    content = (
      <View style={styles.cardArea}>
        {/* Cards are written to fit one screen; scrolling is only the safety net for
            small phones and 4-image questions, so the answer sheet below is never lost. */}
        <ScrollView style={styles.cardScroll} contentContainerStyle={styles.cardScrollContent}>
          <StepRenderer
            key={`${store.index}:${card.stepId}`}
            card={card}
            heading={heading}
            answered={store.phase === 'feedback'}
            selectedId={store.lastAnswer?.optionId}
            hintOptionId={store.hintOptionId}
            onAnswer={onAnswer}
          />
          {showHint ? (
            <Pressable
              onPress={store.useHint}
              accessibilityRole="button"
              accessibilityLabel="Show a hint"
              style={styles.hintButton}
            >
              <Text style={styles.hintText}>Hint</Text>
            </Pressable>
          ) : null}
        </ScrollView>
        {store.phase === 'feedback' && store.lastAnswer ? (
          <View style={styles.feedbackArea}>
            <FeedbackBanner correct={store.lastAnswer.correct} explanation={explanationFor(card)} />
            {store.lastAnswer.correct && store.mode !== 'practice' ? (
              <ConfidenceFooter mode={store.mode} onSelect={store.confirmConfidence} />
            ) : (
              <PrimaryButton title="Continue" onPress={store.advance} />
            )}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={onExit}
          hitSlop={12}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={28} color={styles.closeText.color} />
        </Pressable>
        <PlayerProgressBar
          progress={store.queue.length === 0 ? 0 : store.index / store.queue.length}
        />
      </View>
      {content}
      {confirmExit ? (
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>
              {store.mode === 'mission'
                ? 'Leave mission?'
                : store.mode === 'practice'
                  ? 'Leave practice?'
                  : 'Leave review?'}
            </Text>
            {store.mode === 'mission' ? (
              <Text style={styles.confirmBody}>Your progress is saved — you can resume later.</Text>
            ) : null}
            <PrimaryButton title="Keep going" onPress={() => setConfirmExit(false)} />
            <PrimaryButton title="Leave" variant="danger" onPress={onLeave} />
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingHorizontal: t.space.lg,
      paddingVertical: t.space.md,
    },
    close: { padding: t.space.xs },
    closeText: { ...t.text(t.font.lg), color: t.colors.textMuted },
    cardArea: { flex: 1 },
    cardScroll: { flex: 1 },
    cardScrollContent: {
      paddingHorizontal: t.space.lg,
      paddingBottom: t.space.lg,
      gap: t.space.lg,
    },
    hintButton: { alignSelf: 'flex-start', paddingVertical: t.space.xs },
    hintText: { ...t.text(t.font.sm, 'bold'), color: t.colors.accent },
    feedbackArea: {
      gap: t.space.md,
      paddingHorizontal: t.space.lg,
      paddingBottom: t.space.lg,
    },
    interstitial: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: t.space.xl,
      gap: t.space.lg,
    },
    interBadger: { alignItems: 'center' },
    interTitle: {
      ...t.display(t.font.xl, 'bold'),
      color: t.colors.text,
      textAlign: 'center',
    },
    interBody: {
      ...t.text(t.font.md),
      color: t.colors.textMuted,
      textAlign: 'center',
    },
    interMuted: {
      ...t.text(t.font.sm),
      color: t.colors.textMuted,
      textAlign: 'center',
    },
    confirmOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: t.colors.overlay,
      justifyContent: 'center',
      padding: t.space.xl,
    },
    confirmCard: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.xl,
      gap: t.space.md,
    },
    confirmTitle: {
      ...t.display(t.font.lg, 'bold'),
      color: t.colors.text,
      textAlign: 'center',
    },
    confirmBody: {
      ...t.text(t.font.md),
      color: t.colors.textMuted,
      textAlign: 'center',
    },
  });
