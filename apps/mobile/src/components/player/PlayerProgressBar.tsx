import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import { useMotion } from '@/theme/useMotion';

const DASHES = Array.from({ length: 24 }, (_, i) => i);

export function PlayerProgressBar(props: { progress: number }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { ms } = useMotion();
  const pct = Math.max(0, Math.min(1, props.progress)) * 100;
  const width = useSharedValue(pct);
  useEffect(() => {
    width.value = withTiming(pct, { duration: ms(t.motion.slow), easing: Easing.bezier(...t.motion.easeOut) });
  }, [pct, width, ms, t]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View
      style={styles.track}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
    >
      <Animated.View style={[styles.fill, fill]}>
        <View style={styles.dashes}>
          {DASHES.map((i) => (
            <View key={i} style={styles.dash} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    track: {
      flex: 1,
      height: 12,
      backgroundColor: t.colors.lockedBg,
      borderRadius: t.radius.pill,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      backgroundColor: t.colors.accent,
      borderRadius: t.radius.pill,
      overflow: 'hidden',
      justifyContent: 'center',
    },
    dashes: { flexDirection: 'row', gap: 6, paddingLeft: 6, width: 400 },
    dash: {
      width: 8,
      height: 2,
      borderRadius: 1,
      backgroundColor: t.scheme === 'dark' ? t.colors.hero : t.colors.primary,
    },
  });
