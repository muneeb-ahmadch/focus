import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CONFETTI_COLORS } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useMotion } from '@/theme/useMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Night Drive tap: a soft squeeze to 0.97 that springs back.
export function PressableScale(
  props: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; children?: ReactNode },
) {
  const { reduce } = useMotion();
  const t = useTheme();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const { style, onPressIn, onPressOut, children, ...rest } = props;
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        if (!reduce) scale.set(withTiming(0.97, { duration: t.motion.fast }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduce) scale.set(withSpring(1, t.motion.spring.pop));
        onPressOut?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </AnimatedPressable>
  );
}

// Answer feedback on the chosen option: correct pops, wrong nudges.
// `trigger` changes once per answer; null means "not answered yet".
export function useAnswerAnim(trigger: 'correct' | 'wrong' | null) {
  const { reduce } = useMotion();
  const t = useTheme();
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduce || trigger === null) return;
    if (trigger === 'correct') {
      scale.value = withSequence(withTiming(1.04, { duration: t.motion.fast }), withSpring(1, t.motion.spring.pop));
    } else {
      x.value = withSequence(
        withTiming(-6, { duration: 60 }),
        withTiming(6, { duration: 60 }),
        withTiming(-4, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      );
    }
  }, [trigger, reduce, scale, x, t]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: scale.value }] }));
}

// Slides content up into place (answer sheet, celebration tiles).
export function RiseIn(props: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const { reduce, ms } = useMotion();
  const t = useTheme();
  const y = useSharedValue(reduce ? 0 : 32);
  const o = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    const easing = Easing.bezier(...t.motion.easeOut);
    y.value = withDelay(ms(props.delay ?? 0), withTiming(0, { duration: ms(t.motion.base + 40), easing }));
    o.value = withDelay(ms(props.delay ?? 0), withTiming(1, { duration: ms(t.motion.base), easing }));
  }, [y, o, ms, props.delay, t]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: y.value }] }));
  return <Animated.View style={[props.style, anim]}>{props.children}</Animated.View>;
}

// Rolls a number up to its value, odometer style.
export function CountUp(props: { value: number; from?: number; style?: StyleProp<TextStyle>; suffix?: string }) {
  const { reduce } = useMotion();
  const [shown, setShown] = useState(props.from ?? 0);
  useEffect(() => {
    if (reduce) return;
    const start = performance.now();
    const from = props.from ?? 0;
    const duration = 600;
    const id = setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / duration);
      const eased = 1 - (1 - p) ** 3;
      setShown(Math.round(from + (props.value - from) * eased));
      if (p >= 1) clearInterval(id);
    }, 16);
    return () => clearInterval(id);
  }, [props.value, props.from, reduce]);
  return (
    <Text style={props.style}>
      {reduce ? props.value : shown}
      {props.suffix ?? ''}
    </Text>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

// The streak flame glows like an ember: it stays put while a soft halo behind it
// slowly brightens and fades. Still when Reduce motion is on.
export function Flicker(props: { name?: IconName; size: number; color: string }) {
  const { reduce } = useMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [reduce, v]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.1 + 0.3 * v.value,
    transform: [{ scale: 0.9 + 0.25 * v.value }],
  }));
  const flame = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.05 * v.value }] }));
  const d = props.size * 1.5;
  return (
    <View style={{ width: props.size, height: props.size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: props.color },
          reduce ? { opacity: 0 } : halo,
        ]}
      />
      <Animated.View style={[{ transformOrigin: 'bottom' }, flame]}>
        <Ionicons name={props.name ?? 'flame'} size={props.size} color={props.color} />
      </Animated.View>
    </View>
  );
}


function Piece(props: { i: number; width: number; height: number }) {
  const { i, width, height } = props;
  const seed = (n: number) => {
    const s = Math.sin(i * 9301 + n * 49297) * 233280;
    return s - Math.floor(s);
  };
  const x0 = width / 2 + (seed(1) - 0.5) * 60;
  const x1 = seed(2) * width;
  const y = useSharedValue(-20);
  const x = useSharedValue(x0);
  const r = useSharedValue(0);
  const o = useSharedValue(1);
  useEffect(() => {
    const delay = seed(3) * 250;
    const duration = 1800 + seed(4) * 1200;
    // burst up from the middle, then drift down across the screen
    y.value = withDelay(
      delay,
      withSequence(
        withTiming(height * (0.1 + seed(5) * 0.2), { duration: 350, easing: Easing.out(Easing.quad) }),
        withTiming(height + 40, { duration, easing: Easing.in(Easing.quad) }),
      ),
    );
    x.value = withDelay(delay, withTiming(x1, { duration: duration + 350, easing: Easing.out(Easing.quad) }));
    r.value = withDelay(delay, withTiming(360 * (2 + seed(6) * 3), { duration: duration + 350 }));
    o.value = withDelay(delay + duration, withTiming(0, { duration: 350 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anim = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${r.value}deg` }],
  }));
  const round = i % 3 === 0;
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: round ? 10 : 8 + seed(7) * 6,
          height: round ? 10 : 12 + seed(8) * 6,
          borderRadius: round ? 5 : 2,
          backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        },
        anim,
      ]}
    />
  );
}

// One-shot confetti burst (Mission complete only — never in mocks). Renders
// nothing when Reduce motion is on.
export function Confetti(props: { count?: number }) {
  const { reduce } = useMotion();
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => Array.from({ length: props.count ?? 44 }, (_, i) => i), [props.count]);
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      {pieces.map((i) => (
        <Piece key={i} i={i} width={width} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0 },
});
