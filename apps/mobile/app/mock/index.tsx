import { MOCK_DURATION_MS, MOCK_PASS_MARK, MOCK_TOTAL, MOCK_VIDEO_COUNT } from '@focus/engine';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { CloseButton, IntroPanel } from '@/components/ScreenIntro';
import { getDb } from '@/db';
import { countMocksTaken } from '@/db/repo/premium';
import { freeMocksLeft } from '@/lib/premium';
import { peekDanglingMock, useMockStore } from '@/stores/mockStore';
import { usePlayerStore } from '@/stores/playerStore';
import { usePremiumStore } from '@/stores/premiumStore';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

export default function MockStartScreen() {
  const styles = useThemedStyles(makeStyles);
  const phase = useMockStore((s) => s.phase);
  const attemptType = useMockStore((s) => s.runConfig.attemptType);
  const [recheck, setRecheck] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  // Start creates the session before the runner slides in; without this the screen
  // briefly redrew itself as "Resume mock test" during that hand-off
  const [launching, setLaunching] = useState(false);
  const startGuardRef = useRef(false);
  const isPremium = usePremiumStore((s) => s.isPremium);
  const discardGuardRef = useRef(false);

  // every return to this screen (fresh mount OR hardware-back into a stacked
  // instance) must re-peek the DB and unburn the guards — V9-D1 was exactly
  // this screen going stale against the live session
  useFocusEffect(
    useCallback(() => {
      startGuardRef.current = false;
      setLaunching(false);
      setRecheck((n) => n + 1);
    }, []),
  );

  // only a REAL paper is this screen's session — a parked mini mock (practice)
  // must never masquerade as a resumable mock test (QA V10-Q1)
  const inSession =
    (phase === 'running' || phase === 'submit-confirm') && attemptType === 'mock';

  const dangling = useMemo(() => {
    void recheck;
    if (inSession) return 'live';
    // an in-session expired/submitted phase has already handed off to the
    // results/expired screens — that attempt row is no longer in_progress,
    // so there is nothing left here for the peek to surface
    if (phase === 'expired' || phase === 'submitted') return null;
    return peekDanglingMock();
  }, [inSession, phase, recheck]);

  const mocksLeft = useMemo(() => {
    void recheck;
    return freeMocksLeft(isPremium, countMocksTaken(getDb()));
  }, [isPremium, recheck]);

  // no unburn on variant change: an immediate reset would let a fast
  // double-tap push a second runner; refocus (above) is the unburn point

  const onStart = useCallback(() => {
    if (startGuardRef.current) return;
    startGuardRef.current = true;
    // keep the single-session world consistent: an in-memory lesson/practice
    // session can't survive the attempt sweep the next startAttempt performs
    if (usePlayerStore.getState().active) usePlayerStore.getState().abandon();
    const store = useMockStore.getState();
    // a parked practice paper (mini mock) is disposable — the real mock takes over
    if (store.phase !== 'idle' && store.runConfig.attemptType === 'practice') {
      store.discard();
    }
    setLaunching(true);
    try {
      useMockStore.getState().startMock();
    } catch {
      startGuardRef.current = false;
      setLaunching(false);
      setUnavailable(true);
      return;
    }
    router.push('/mock/runner');
  }, []);

  const onResume = useCallback(() => {
    if (startGuardRef.current) return;
    startGuardRef.current = true;
    if (inSession) {
      router.push('/mock/runner');
      return;
    }
    useMockStore.getState().resumeMock();
    router.push('/mock/runner');
  }, [inSession]);

  const onDiscard = useCallback(() => {
    if (discardGuardRef.current) return;
    discardGuardRef.current = true;
    useMockStore.getState().discardDangling();
    setRecheck((n) => n + 1);
    discardGuardRef.current = false;
  }, []);

  const shown = launching ? null : dangling;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <CloseButton />

      {shown === 'live' ? (
        <>
          <IntroPanel
            icon="play"
            title="Resume mock test"
            body="You left a mock test in progress. Resume it from where you stopped, or discard it and start over."
          />
          <View style={styles.footer}>
            <PrimaryButton title="Resume" onPress={onResume} />
            <PrimaryButton title="Discard" variant="secondary" onPress={onDiscard} />
          </View>
        </>
      ) : shown === 'expired' ? (
        <>
          <IntroPanel
            icon="alarm"
            tone="muted"
            title="Time ran out"
            body="Your mock test reached the 57-minute limit while you were away. The answers you gave were submitted automatically."
          />
          <View style={styles.footer}>
            <PrimaryButton title="View result" onPress={onResume} />
          </View>
        </>
      ) : (
        <>
          <IntroPanel
            icon="document-text"
            title="Mock test"
            facts={[
              { icon: 'help-circle', label: `${MOCK_TOTAL} questions` },
              { icon: 'time', label: `${MOCK_DURATION_MS / 60_000} minutes` },
              { icon: 'ribbon', label: `Pass mark ${MOCK_PASS_MARK}` },
            ]}
            body={`Includes ${MOCK_VIDEO_COUNT} silent video questions. Answer every question in one sitting — nothing is revealed until you submit.${
              mocksLeft === null
                ? ''
                : mocksLeft === 0
                  ? "\n\nYou've used your 3 free mock tests."
                  : `\n\n${mocksLeft} of 3 free mock tests left.`
            }`}
            error={unavailable ? 'Not enough questions available yet.' : null}
          />
          <View style={styles.footer}>
            {mocksLeft === 0 ? (
              <PrimaryButton
                title="Unlock unlimited mocks"
                onPress={() =>
                  router.push({ pathname: '/premium', params: { trigger: 'mock_limit' } })
                }
              />
            ) : (
              <PrimaryButton title="Start mock" onPress={onStart} />
            )}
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
