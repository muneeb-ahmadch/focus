import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { BENNY_ART } from '@/mascot/art';
import { SPLASH_BADGE } from '@/mascot/splashBadge';
import { FONT_FAMILY, SPLASH } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';

const NAVY = SPLASH.navy;
const NAVY_DEEP = SPLASH.navyDeep;
const SKYLINE = SPLASH.skyline;
const KERB = SPLASH.kerb;
const AMBER = SPLASH.amber;
const PAPER = SPLASH.paper;
const MUTED = SPLASH.muted;
const MOONLIGHT = SPLASH.moonlight;

// Must match the native splash in app.json: assets/splash.png drawn at imageWidth,
// with the amber disc taking 680 of its 1024 px.
const BADGE = 220;
const DISC = (BADGE * 680) / 1024;
const MOON = 64;

const TITLE = 'Focus';
const HOLD_MS = 2300;

function seeded(n: number) {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function Star(props: { x: number; y: number; r: number; i: number; on: SharedValue<number> }) {
  const twinkle = useSharedValue(1);
  useEffect(() => {
    twinkle.set(withDelay(
      props.i * 90,
      withRepeat(withTiming(0.35, { duration: 700 + (props.i % 5) * 180, easing: Easing.inOut(Easing.sin) }), -1, true),
    ));
  }, [props.i, twinkle]);
  const style = useAnimatedStyle(() => ({ opacity: props.on.value * twinkle.value }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: props.x, top: props.y, width: props.r * 2, height: props.r * 2, borderRadius: props.r, backgroundColor: PAPER },
        style,
      ]}
    />
  );
}

function Skyline(props: { width: number; height: number }) {
  const blocks = useMemo(() => {
    const out: { x: number; w: number; h: number; lit: { x: number; y: number }[] }[] = [];
    let x = 0;
    let i = 0;
    while (x < props.width) {
      const w = Math.min(28 + seeded(i) * 46, props.width - x);
      const h = props.height * (0.3 + seeded(i + 50) * 0.7);
      const lit: { x: number; y: number }[] = [];
      for (let k = 0; k < 4; k++) {
        if (seeded(i * 7 + k) > 0.55 && w > 16) lit.push({ x: x + 6 + seeded(i + k * 3) * (w - 14), y: props.height - h + 8 + seeded(i * 3 + k) * (h - 18) });
      }
      out.push({ x, w, h, lit });
      x += w + 2;
      i++;
    }
    return out;
  }, [props.width, props.height]);
  return (
    <Svg width={props.width} height={props.height}>
      {blocks.map((b, i) => (
        <Rect key={i} x={b.x} y={props.height - b.h} width={b.w} height={b.h} fill={SKYLINE} />
      ))}
      {blocks.flatMap((b, i) =>
        b.lit.map((l, k) => <Rect key={`${i}-${k}`} x={l.x} y={l.y} width={5} height={6} fill={AMBER} opacity={0.55} />),
      )}
    </Svg>
  );
}

// a strip that scrolls left forever; `period` is one tile, so the loop is seamless
function useScroll(period: number, pxPerSec: number, run: boolean) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!run) return;
    x.set(withRepeat(withTiming(-period, { duration: (period / pxPerSec) * 1000, easing: Easing.linear }), -1, false));
  }, [period, pxPerSec, run, x]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
}

function Letter(props: { ch: string; i: number; size: number; start: number; play: boolean }) {
  const v = useSharedValue(props.play ? 0 : 1);
  useEffect(() => {
    if (props.play) v.set(withDelay(props.start + props.i * 70, withSpring(1, { damping: 11, stiffness: 170, mass: 0.8 })));
  }, [props.i, props.play, props.start, v]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 1.6),
    transform: [{ translateY: (1 - v.value) * props.size * 0.6 }, { scale: 0.6 + 0.4 * v.value }],
  }));
  return (
    <Animated.Text style={[{ fontFamily: FONT_FAMILY.display.extrabold, fontSize: props.size, color: PAPER, letterSpacing: -1 }, style]}>
      {props.ch}
    </Animated.Text>
  );
}

// Plays once on cold start, over the app while it boots: the native splash badge
// turns into the moon, the road lights up and Benny drives in, then off again.
export function SplashIntro(props: { canFinish: boolean; onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const osReduce = useReducedMotion();
  const { reduce: appReduce } = useMotion();
  const [reduce] = useState(osReduce || appReduce);
  const play = !reduce;

  const roadTop = H * 0.74;
  const roadH = Math.min(120, H * 0.14);
  const car = BENNY_ART.car;
  const carW = Math.min(W * 0.8, 380);
  const carH = (carW * car.height) / car.width;
  const carLeft = W / 2 - carW / 2 - W * 0.06;
  const carTop = roadTop + roadH * 0.62 - carH;
  const titleSize = Math.min(W * 0.22, 88);
  const moonX = W * 0.78;
  const moonY = H * 0.12;

  const stars = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x: seeded(i + 1) * W,
        y: seeded(i + 101) * roadTop * 0.62,
        r: 0.8 + seeded(i + 201) * 1.2,
      })),
    [W, roadTop],
  );

  const head = useSharedValue(1);
  const moon = useSharedValue(0);
  const scene = useSharedValue(play ? 0 : 1);
  const carX = useSharedValue(play ? -(carLeft + carW + W * 0.3) : 0);
  const bob = useSharedValue(0);
  const tilt = useSharedValue(0);
  const beam = useSharedValue(play ? 0 : 0.8);
  const streak = useSharedValue(0);
  const underline = useSharedValue(play ? 0 : 1);
  const tagline = useSharedValue(play ? 0 : 1);
  const overlay = useSharedValue(1);

  const dashes = useScroll(72, 620, play);
  const lamps = useScroll(200, 460, play);
  const city = useScroll(W, 40, play);

  const [skipped, setSkipped] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const exiting = props.canFinish && (minDone || skipped);
  const done = useRef(props.onDone);
  useEffect(() => {
    done.current = props.onDone;
  });

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
    const out = Easing.out(Easing.cubic);
    if (!play) {
      head.set(withTiming(0, { duration: 300 }));
      moon.set(withTiming(1, { duration: 300 }));
      const t = setTimeout(() => setMinDone(true), 900);
      return () => clearTimeout(t);
    }
    head.set(withDelay(120, withTiming(0, { duration: 380, easing: out })));
    moon.set(withDelay(80, withTiming(1, { duration: 750, easing: Easing.inOut(Easing.cubic) })));
    scene.set(withDelay(250, withTiming(1, { duration: 600, easing: out })));
    carX.set(withDelay(350, withTiming(0, { duration: 950, easing: out })));
    streak.set(withDelay(350, withSequence(withTiming(1, { duration: 150 }), withDelay(450, withTiming(0, { duration: 350 })))));
    bob.set(withDelay(350, withRepeat(withSequence(withTiming(-2.5, { duration: 130 }), withTiming(0, { duration: 130 })), -1, false)));
    tilt.set(withSequence(
      withDelay(350, withTiming(-2, { duration: 200 })),
      withDelay(620, withTiming(2.5, { duration: 150 })),
      withSpring(0, { damping: 6, stiffness: 160 }),
    ));
    beam.set(withDelay(650, withSequence(withTiming(0.9, { duration: 90 }), withTiming(0.3, { duration: 70 }), withTiming(0.8, { duration: 160 }))));
    underline.set(withDelay(1450, withTiming(1, { duration: 450, easing: out })));
    tagline.set(withDelay(1600, withTiming(1, { duration: 400 })));
    const t = setTimeout(() => setMinDone(true), HOLD_MS);
    return () => clearTimeout(t);
  }, [beam, bob, carX, head, moon, play, scene, streak, tagline, tilt, underline]);

  useEffect(() => {
    if (!exiting) return;
    if (play) {
      carX.set(withTiming(W + W * 0.4, { duration: 520, easing: Easing.in(Easing.cubic) }));
      streak.set(withTiming(1, { duration: 200 }));
    }
    overlay.set(withDelay(play ? 280 : 0, withTiming(0, { duration: 350 })));
    const t = setTimeout(() => done.current(), (play ? 280 : 0) + 380);
    return () => clearTimeout(t);
  }, [W, carX, exiting, overlay, play, streak]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlay.value }));
  const headStyle = useAnimatedStyle(() => ({ opacity: head.value, transform: [{ scale: 0.7 + 0.3 * head.value }] }));
  const discStyle = useAnimatedStyle(() => {
    const scale = 1 + (MOON / DISC - 1) * moon.value;
    return {
      transform: [
        { translateX: (moonX - W / 2) * moon.value },
        { translateY: (moonY - H / 2) * moon.value },
        { scale },
      ],
      backgroundColor: moon.value > 0.6 ? SPLASH.lamp : AMBER,
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, moon.value - 0.5) * 2,
    transform: [
      { translateX: (moonX - W / 2) * moon.value },
      { translateY: (moonY - H / 2) * moon.value },
      { scale: 1 + (MOON / DISC - 1) * moon.value },
    ],
  }));
  const craterStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, moon.value - 0.6) * 2.5 }));
  const sceneStyle = useAnimatedStyle(() => ({ opacity: scene.value, transform: [{ translateY: (1 - scene.value) * 40 }] }));
  const roadStyle = useAnimatedStyle(() => ({ opacity: scene.value }));
  const carStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: carX.value }, { translateY: bob.value }, { rotate: `${tilt.value}deg` }],
  }));
  const beamStyle = useAnimatedStyle(() => ({ opacity: beam.value }));
  const streakStyle = useAnimatedStyle(() => ({ opacity: streak.value, transform: [{ scaleX: 0.4 + 0.6 * streak.value }] }));
  const underlineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: underline.value }] }));
  const taglineStyle = useAnimatedStyle(() => ({ opacity: tagline.value, transform: [{ translateY: (1 - tagline.value) * 8 }] }));

  const skyH = H * 0.2;
  const lampCount = Math.ceil((W * 2) / 200) + 1;
  const dashCount = Math.ceil((W * 2) / 72) + 1;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: NAVY }, overlayStyle]} pointerEvents={exiting ? 'none' : 'auto'}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setSkipped(true)}
        accessibilityRole="image"
        accessibilityLabel="Focus"
      >
        {stars.map((s, i) => (
          <Star key={i} x={s.x} y={s.y} r={s.r} i={i} on={scene} />
        ))}

        <Animated.View style={[{ position: 'absolute', left: 0, top: roadTop - skyH, width: W * 2, height: skyH, flexDirection: 'row' }, sceneStyle, city]}>
          <Skyline width={W} height={skyH} />
          <Skyline width={W} height={skyH} />
        </Animated.View>

        <Animated.View style={[{ position: 'absolute', left: 0, top: roadTop, width: W, height: H - roadTop, backgroundColor: NAVY_DEEP }, roadStyle]}>
          <View style={{ height: 3, backgroundColor: KERB }} />
          <Animated.View style={[{ position: 'absolute', top: roadH * 0.55 - 3, left: 0, flexDirection: 'row' }, dashes]}>
            {Array.from({ length: dashCount }, (_, i) => (
              <View key={i} style={{ width: 44, height: 6, borderRadius: 3, marginRight: 28, backgroundColor: AMBER }} />
            ))}
          </Animated.View>
          <View style={{ position: 'absolute', top: roadH, left: 0, right: 0, height: 3, backgroundColor: KERB }} />
        </Animated.View>

        <Animated.View style={[{ position: 'absolute', left: 0, top: roadTop - 118, flexDirection: 'row' }, roadStyle, lamps]}>
          {Array.from({ length: lampCount }, (_, i) => (
            <View key={i} style={{ width: 200, height: 120 }}>
              <Svg width={200} height={120} style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient id={`pool${i}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={SPLASH.lamp} stopOpacity="0.32" />
                    <Stop offset="1" stopColor={SPLASH.lamp} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Polygon points="104,12 82,120 130,120" fill={`url(#pool${i})`} />
              </Svg>
              <View style={{ position: 'absolute', left: 78, top: 4, width: 4, height: 116, backgroundColor: KERB }} />
              <View style={{ position: 'absolute', left: 78, top: 4, width: 28, height: 4, borderRadius: 2, backgroundColor: KERB }} />
              <View style={{ position: 'absolute', left: 96, top: 6, width: 16, height: 6, borderRadius: 3, backgroundColor: SPLASH.lamp }} />
            </View>
          ))}
        </Animated.View>

        <Animated.View style={[{ position: 'absolute', left: carLeft, top: carTop, width: carW, height: carH }, carStyle]}>
          <Animated.View style={[{ position: 'absolute', left: carW * 0.86, top: carH * 0.42, width: W * 0.7, height: carH * 0.5 }, beamStyle]}>
            <Svg width={W * 0.7} height={carH * 0.5}>
              <Defs>
                <LinearGradient id="beam" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={SPLASH.lamp} stopOpacity="0.75" />
                  <Stop offset="1" stopColor={SPLASH.lamp} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Polygon points={`0,${carH * 0.12} ${W * 0.7},0 ${W * 0.7},${carH * 0.5} 0,${carH * 0.2}`} fill="url(#beam)" />
            </Svg>
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', right: carW * 0.96, top: carH * 0.3, width: carW * 0.6, height: carH * 0.5, transformOrigin: 'right' }, streakStyle]}>
            {[0.1, 0.38, 0.66].map((y, i) => (
              <View key={i} style={{ position: 'absolute', right: i * 14, top: carH * 0.5 * y, width: carW * (0.5 - i * 0.1), height: 4, borderRadius: 2, backgroundColor: PAPER, opacity: 0.35 }} />
            ))}
          </Animated.View>
          <Image fadeDuration={0} source={car.source} style={{ width: carW, height: carH }} resizeMode="contain" />
        </Animated.View>

        <View style={{ position: 'absolute', left: 0, right: 0, top: H * 0.27, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row' }}>
            {TITLE.split('').map((ch, i) => (
              <Letter key={i} ch={ch} i={i} size={titleSize} start={900} play={play} />
            ))}
          </View>
          <Animated.View style={[{ width: titleSize * 1.6, height: 6, borderRadius: 3, backgroundColor: AMBER, marginTop: 4 }, underlineStyle]} />
          <Animated.Text style={[{ fontFamily: FONT_FAMILY.body.regular, fontSize: 17, color: MUTED, marginTop: 14 }, taglineStyle]}>
            UK driving theory, made simple
          </Animated.Text>
        </View>

        <View style={{ position: 'absolute', left: W / 2 - BADGE / 2, top: H / 2 - BADGE / 2, width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', alignItems: 'center', justifyContent: 'center', width: DISC * 2.6, height: DISC * 2.6 }, glowStyle]}>
            <View style={{ position: 'absolute', width: DISC * 2.6, height: DISC * 2.6, borderRadius: DISC * 1.3, backgroundColor: MOONLIGHT, opacity: 0.07 }} />
            <View style={{ position: 'absolute', width: DISC * 1.7, height: DISC * 1.7, borderRadius: DISC * 0.85, backgroundColor: MOONLIGHT, opacity: 0.13 }} />
          </Animated.View>
          <Animated.View style={[{ width: DISC, height: DISC, borderRadius: DISC / 2, overflow: 'hidden' }, discStyle]}>
            <Animated.View style={[StyleSheet.absoluteFill, craterStyle]}>
              <View style={{ position: 'absolute', left: DISC * 0.22, top: DISC * 0.28, width: DISC * 0.22, height: DISC * 0.22, borderRadius: DISC, backgroundColor: SPLASH.crater, opacity: 0.55 }} />
              <View style={{ position: 'absolute', left: DISC * 0.56, top: DISC * 0.55, width: DISC * 0.16, height: DISC * 0.16, borderRadius: DISC, backgroundColor: SPLASH.crater, opacity: 0.55 }} />
              <View style={{ position: 'absolute', left: DISC * 0.6, top: DISC * 0.2, width: DISC * 0.09, height: DISC * 0.09, borderRadius: DISC, backgroundColor: SPLASH.crater, opacity: 0.55 }} />
            </Animated.View>
          </Animated.View>
          <Animated.Image source={SPLASH_BADGE} style={[StyleSheet.absoluteFill, { width: BADGE, height: BADGE }, headStyle]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}
