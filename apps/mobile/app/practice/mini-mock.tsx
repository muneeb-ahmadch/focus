import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { CloseButton, IntroPanel } from '@/components/ScreenIntro';
import { MINI_MOCK_CONFIG, useMockStore } from '@/stores/mockStore';
import { usePlayerStore } from '@/stores/playerStore';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

export default function MiniMockScreen() {
  const styles = useThemedStyles(makeStyles);
  const phase = useMockStore((s) => s.phase);
  const runConfig = useMockStore((s) => s.runConfig);
  const [unavailable, setUnavailable] = useState(false);
  const startGuardRef = useRef(false);
  const discardGuardRef = useRef(false);

  const live = phase === 'running' || phase === 'submit-confirm';
  // only a mini mock is this screen's session; a live REAL paper must never be
  // resumable-as-mini or discardable from here (QA V10-Q1)
  const inSession = live && runConfig.contentId === 'mini-mock';
  const realMockLive = live && runConfig.attemptType === 'mock';

  // the guard unburns on REFOCUS only (returning from the runner), never on
  // the variant flip itself — an immediate unburn would let a fast double-tap
  // stack a second runner
  useFocusEffect(
    useCallback(() => {
      startGuardRef.current = false;
    }, []),
  );

  const onStart = useCallback(() => {
    if (startGuardRef.current) return;
    startGuardRef.current = true;
    // keep the single-session world consistent: an in-memory lesson/practice
    // session can't survive the attempt sweep the next startAttempt performs
    if (usePlayerStore.getState().active) usePlayerStore.getState().abandon();
    try {
      useMockStore.getState().startMock(MINI_MOCK_CONFIG);
    } catch {
      startGuardRef.current = false;
      setUnavailable(true);
      return;
    }
    router.push('/mock/runner');
  }, []);

  const onResume = useCallback(() => {
    if (startGuardRef.current) return;
    startGuardRef.current = true;
    router.push('/mock/runner');
  }, []);

  const onDiscard = useCallback(() => {
    if (discardGuardRef.current) return;
    discardGuardRef.current = true;
    useMockStore.getState().discard();
    discardGuardRef.current = false;
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <CloseButton />

      {realMockLive ? (
        <>
          <IntroPanel
            icon="document-text"
            tone="muted"
            title="Mock test in progress"
            body="You have a full mock test in progress. Finish it before starting a mini mock."
          />
          <View style={styles.footer}>
            <PrimaryButton title="Resume" onPress={onResume} />
          </View>
        </>
      ) : inSession ? (
        <>
          <IntroPanel
            icon="play"
            title="Resume mini mock"
            body="You left a mini mock in progress. Resume it from where you stopped, or discard it and start over."
          />
          <View style={styles.footer}>
            <PrimaryButton title="Resume" onPress={onResume} />
            <PrimaryButton title="Discard" variant="secondary" onPress={onDiscard} />
          </View>
        </>
      ) : (
        <>
          <IntroPanel
            icon="stopwatch"
            title="Mini mock"
            facts={[
              { icon: 'help-circle', label: `${MINI_MOCK_CONFIG.blueprint.total} questions` },
              { icon: 'time', label: `${Math.round(MINI_MOCK_CONFIG.durationMs / 60_000)} minutes` },
              { icon: 'ribbon', label: `Pass mark ${MINI_MOCK_CONFIG.passMark}` },
            ]}
            body="A shorter timed paper drawn from the full question bank. No videos. Nothing is revealed until you submit."
            error={unavailable ? 'Not enough questions available yet.' : null}
          />
          <View style={styles.footer}>
            <PrimaryButton title="Start mini mock" onPress={onStart} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    footer: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg, gap: t.space.md },
  });
