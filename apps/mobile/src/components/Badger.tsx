import { useEffect, useState, type ReactNode } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MASCOT } from '@/theme/tokens';
import { useMotion } from '@/theme/useMotion';

export type BadgerMood = 'happy' | 'cheer' | 'think' | 'oops' | 'sleepy';
export type BadgerPose = 'stand' | 'drive' | 'jump' | 'think';

const POSE_FOR_MOOD: Partial<Record<BadgerMood, BadgerPose>> = { cheer: 'jump', think: 'think' };

// Fixed character palette (MASCOT in tokens.ts): Badger looks the same in every theme.
const OUT = MASCOT.outline;
const FUR = MASCOT.fur;
const FUR_D = MASCOT.furDark;
const SOFT = MASCOT.soft;
const STRIPE = MASCOT.stripe;
const WHITE = MASCOT.white;
const MUZ = MASCOT.muzzle;
const TOE = MASCOT.toe;
const PINK = MASCOT.pink;
const TONGUE = MASCOT.tongue;
const MOUTH = MASCOT.mouth;
const AMB = MASCOT.amber;
const AMB_D = MASCOT.amberDark;
const HIVIS = MASCOT.hivis;
const L_RED = MASCOT.plateRed;
const SW = 4.5;
const VB_W = 240;
const VB_H = 290;

type Shape =
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number; rot?: number }
  | { k: 'c'; cx: number; cy: number; r: number }
  | { k: 'p'; d: string; tr?: string };
type Part = { s: Shape; fill: string; soft?: boolean };

const E = (cx: number, cy: number, rx: number, ry: number, rot?: number): Shape => ({ k: 'e', cx, cy, rx, ry, rot });
const C = (cx: number, cy: number, r: number): Shape => ({ k: 'c', cx, cy, r });
const P = (d: string, tr?: string): Shape => ({ k: 'p', d, tr });

type Paint = { fill: string; stroke?: string; strokeWidth?: number; strokeOpacity?: number };

function shape(s: Shape, paint: Paint, key: string): ReactNode {
  const common = { ...paint, strokeLinejoin: 'round' as const };
  if (s.k === 'e') {
    const tr = s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined;
    return <Ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={tr} {...common} />;
  }
  if (s.k === 'c') return <Circle key={key} cx={s.cx} cy={s.cy} r={s.r} {...common} />;
  return <Path key={key} d={s.d} transform={s.tr} {...common} />;
}

// One silhouette: every outline first, then every fill, so overlapping parts
// merge with no inner outline (a single outer line around the whole body).
function Group(props: { parts: Part[]; children?: ReactNode }) {
  return (
    <G>
      {props.parts.map((p, i) => shape(p.s, { fill: OUT, stroke: OUT, strokeWidth: SW * 2 }, `o${i}`))}
      {props.parts.map((p, i) =>
        shape(p.s, p.soft ? { fill: p.fill, stroke: SOFT, strokeWidth: 2, strokeOpacity: 0.5 } : { fill: p.fill }, `f${i}`),
      )}
      {props.children}
    </G>
  );
}

function Line(props: { d: string; color: string; w: number }) {
  return (
    <Path d={props.d} fill="none" stroke={props.color} strokeWidth={props.w} strokeLinecap="round" strokeLinejoin="round" />
  );
}

function Toes(props: { cx: number; cy: number; rot?: number }) {
  const { cx, cy } = props;
  return (
    <Path
      d={`M${cx - 4} ${cy + 1} V${cy + 6} M${cx + 4} ${cy + 1} V${cy + 6}`}
      stroke={TOE}
      strokeWidth={2.6}
      strokeLinecap="round"
      transform={props.rot ? `rotate(${props.rot} ${cx} ${cy})` : undefined}
    />
  );
}

// ---------- head ----------

const HEAD_D =
  'M120 40 C152 40 178 52 190 76 C198 92 202 108 200 122 L209 132 L197 136 L205 148 L190 150 ' +
  'C178 164 152 172 120 172 C88 172 62 164 50 150 L35 148 L43 136 L31 132 L40 122 C38 108 42 92 50 76 ' +
  'C62 52 88 40 120 40 Z';
const TUFT_D = 'M102 48 C106 40 110 34 113 28 C116 34 118 38 120 41 C123 35 127 31 131 29 C131 36 134 42 138 48 Z';
const STRIPE_L =
  'M74 58 C84 48 98 44 106 46 C110 70 112 100 112 128 C112 138 106 144 100 142 C84 132 70 108 66 86 C64 74 68 64 74 58 Z';
const STRIPE_R =
  'M166 58 C156 48 142 44 134 46 C130 70 128 100 128 128 C128 138 134 144 140 142 C156 132 170 108 174 86 C176 74 172 64 166 58 Z';

function Eye(props: { cx: number; dy?: number; hx?: number; hy?: number; closed?: boolean }) {
  const { cx, dy = 0, hx = 4, hy = -4 } = props;
  const y = 112 + dy;
  if (props.closed) return <Line d={`M${cx - 10} ${y} Q${cx} ${y + 6} ${cx + 10} ${y}`} color={WHITE} w={4.5} />;
  return (
    <G>
      <Ellipse cx={cx} cy={y} rx={11.5} ry={13} fill={MASCOT.eye} stroke={WHITE} strokeWidth={2.5} />
      <Circle cx={cx + hx} cy={y + hy} r={4.2} fill={WHITE} />
      <Circle cx={cx - 4} cy={y + 5} r={1.8} fill={WHITE} />
    </G>
  );
}

function Face(props: { mood: BadgerMood; blink: boolean }) {
  const { mood, blink } = props;
  if (mood === 'cheer') {
    return (
      <G>
        <Line d="M78 116 Q89 101 100 116" color={WHITE} w={5.5} />
        <Line d="M140 116 Q151 101 162 116" color={WHITE} w={5.5} />
        <Line d="M76 90 L100 86" color={WHITE} w={5.5} />
        <Line d="M164 90 L140 86" color={WHITE} w={5.5} />
      </G>
    );
  }
  if (mood === 'oops') {
    return (
      <G>
        <Eye cx={89} closed={blink} />
        <Eye cx={151} closed={blink} />
        <Line d="M76 97 L100 89" color={WHITE} w={5.5} />
        <Line d="M164 97 L140 89" color={WHITE} w={5.5} />
        <Path
          d="M208 98 C202 110 200 116 205 121 C211 124 216 118 214 110 Z"
          fill={MASCOT.goggleLens}
          stroke={OUT}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </G>
    );
  }
  if (mood === 'think') {
    return (
      <G>
        <Eye cx={89} dy={-2} hx={5} hy={-6} closed={blink} />
        <Eye cx={151} dy={-2} hx={5} hy={-6} closed={blink} />
        <Path d="M134 96 L166 96 L166 101 L134 107 Z" fill={STRIPE} />
        <Line d="M136 106 L164 101" color={OUT} w={3} />
        <Line d="M76 90 L100 84" color={WHITE} w={5.5} />
        <Line d="M164 94 L140 99" color={WHITE} w={5.5} />
      </G>
    );
  }
  if (mood === 'sleepy') {
    return (
      <G>
        <Eye cx={89} />
        <Eye cx={151} />
        <Path d="M74 96 L106 96 L106 113 L74 113 Z" fill={STRIPE} />
        <Path d="M134 96 L166 96 L166 113 L134 113 Z" fill={STRIPE} />
        <Line d="M78 113 H101" color={OUT} w={3} />
        <Line d="M139 113 H162" color={OUT} w={3} />
        <Line d="M77 95 L100 95" color={WHITE} w={5} />
        <Line d="M163 95 L140 95" color={WHITE} w={5} />
      </G>
    );
  }
  // determined: flattened, angled upper lids and brows
  return (
    <G>
      <Eye cx={89} closed={blink} />
      <Eye cx={151} closed={blink} />
      {blink ? null : (
        <G>
          <Path d="M74 96 L106 96 L106 108 L74 101 Z" fill={STRIPE} />
          <Path d="M166 96 L134 96 L134 108 L166 101 Z" fill={STRIPE} />
          <Line d="M77 102 L104 108" color={OUT} w={3} />
          <Line d="M163 102 L136 108" color={OUT} w={3} />
        </G>
      )}
      <Line d="M76 91 L101 98" color={WHITE} w={5.5} />
      <Line d="M164 91 L139 98" color={WHITE} w={5.5} />
    </G>
  );
}

function Mouth(props: { mood: BadgerMood }) {
  switch (props.mood) {
    case 'cheer':
      return (
        <G>
          <Path
            d="M102 148 C104 176 136 176 138 148 C128 152 112 152 102 148 Z"
            fill={MOUTH}
            stroke={OUT}
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          <Path d="M106 150.5 C114 153.5 126 153.5 134 150.5 L133 156 C125 158 115 158 107 156 Z" fill={WHITE} />
          <Ellipse cx={120} cy={167} rx={8} ry={4} fill={TONGUE} />
        </G>
      );
    case 'oops':
      return (
        <G>
          <Rect x={106} y={149} width={28} height={11} rx={5.5} fill={WHITE} stroke={OUT} strokeWidth={3.5} />
          <Line d="M108 154.5 H132" color={OUT} w={2} />
          <Line d="M115 150 V159 M120 150 V159 M125 150 V159" color={OUT} w={1.6} />
        </G>
      );
    case 'think':
      return <Line d="M111 157 Q122 159 131 152" color={OUT} w={4} />;
    case 'sleepy':
      return <Ellipse cx={120} cy={156} rx={6} ry={5} fill={MOUTH} stroke={OUT} strokeWidth={3} />;
    default:
      return (
        <G>
          <Path
            d="M101 151 Q117 168 141 147 Q121 157 101 151 Z"
            fill={MOUTH}
            stroke={OUT}
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          <Path d="M106 153 Q121 157.5 136.5 150 L135 153.5 Q121 160.5 107.5 155.5 Z" fill={WHITE} />
        </G>
      );
  }
}

function Goggles() {
  return (
    <G>
      <Line d="M42 86 C52 58 86 50 120 50 C154 50 188 58 198 86" color={OUT} w={12} />
      <Line d="M43 85 C53 60 86 52 120 52 C154 52 187 60 197 85" color={MASCOT.goggleStrap} w={6} />
      <Rect x={110} y={52} width={20} height={12} rx={5} fill={OUT} />
      {[92, 148].map((cx) => (
        <G key={cx}>
          <Circle cx={cx} cy={60} r={23} fill={AMB_D} stroke={OUT} strokeWidth={SW} />
          <Circle cx={cx} cy={60} r={16} fill={AMB} stroke={OUT} strokeWidth={3} />
          <Line d={`M${cx - 8} 55 Q${cx - 5} 50 ${cx + 1} 49`} color={WHITE} w={3.5} />
          <Circle cx={cx + 6} cy={66} r={2} fill={WHITE} opacity={0.8} />
        </G>
      ))}
    </G>
  );
}

const HEAD_PARTS: Part[] = [
  { s: C(58, 62, 20), fill: STRIPE },
  { s: C(182, 62, 20), fill: STRIPE },
  { s: P(TUFT_D), fill: WHITE },
  { s: P(HEAD_D), fill: WHITE },
];

function Head(props: { mood: BadgerMood; blink: boolean }) {
  const { mood } = props;
  return (
    <Group parts={HEAD_PARTS}>
      <Circle cx={58} cy={60} r={9} fill={PINK} />
      <Circle cx={182} cy={60} r={9} fill={PINK} />
      <Path d={HEAD_D} fill={WHITE} />
      <Path d={STRIPE_L} fill={STRIPE} />
      <Path d={STRIPE_R} fill={STRIPE} />
      <Ellipse cx={120} cy={151} rx={25} ry={15} fill={MUZ} />
      {mood === 'happy' || mood === 'cheer' ? (
        <G>
          <Ellipse cx={66} cy={138} rx={8} ry={4.5} fill={PINK} opacity={0.45} />
          <Ellipse cx={174} cy={138} rx={8} ry={4.5} fill={PINK} opacity={0.45} />
        </G>
      ) : null}
      <Face mood={mood} blink={props.blink} />
      <Path d="M109 133 C109 126 131 126 131 133 C131 139 124 144 120 144 C116 144 109 139 109 133 Z" fill={OUT} />
      <Ellipse cx={115} cy={131} rx={3.5} ry={2} fill={WHITE} opacity={0.7} />
      <Mouth mood={mood} />
      <Goggles />
      {mood === 'sleepy' ? (
        <G>
          <SvgText x={200} y={118} fontWeight="800" fontSize={20} fill={OUT}>
            z
          </SvgText>
          <SvgText x={214} y={100} fontWeight="800" fontSize={14} fill={OUT}>
            z
          </SvgText>
        </G>
      ) : null}
    </Group>
  );
}

// ---------- body ----------

const TAIL_D = 'M152 196 C168 196 184 184 188 164 C200 168 204 184 196 194 C206 198 202 214 188 214 C174 218 158 210 152 196 Z';
const BODY_D = 'M74 196 C68 172 94 163 120 163 C146 163 172 172 166 196 C177 224 163 253 138 257 L102 257 C77 253 63 224 74 196 Z';
const BIB_D = 'M96 175 C108 183 132 183 144 175 C151 200 145 240 120 244 C95 240 89 200 96 175 Z';
const VEST_D =
  'M86 172 C74 184 70 204 72 226 C74 244 88 254 104 256 L136 256 C152 254 166 244 168 226 ' +
  'C170 204 166 184 154 172 L138 168 L120 206 L102 168 Z';

const LEFT_HIP: Part[] = [
  { s: E(69, 196, 11, 15, 48), fill: FUR_D, soft: true },
  { s: E(66, 217, 11, 14, -36), fill: FUR_D, soft: true },
  { s: E(76, 230, 11.5, 10), fill: WHITE },
];
const RIGHT_HIP: Part[] = [
  { s: E(171, 196, 11, 15, -48), fill: FUR_D, soft: true },
  { s: E(174, 217, 11, 14, 36), fill: FUR_D, soft: true },
  { s: E(164, 230, 11.5, 10), fill: WHITE },
];
const BODY_BASE: Part[] = [
  { s: P(TAIL_D, 'translate(8 34)'), fill: FUR },
  { s: E(100, 258, 17, 14), fill: FUR },
  { s: E(140, 258, 17, 14), fill: FUR },
  { s: E(96, 271, 21, 10), fill: WHITE },
  { s: E(144, 271, 21, 10), fill: WHITE },
  { s: P(BODY_D), fill: FUR },
];

function Vest() {
  return (
    <G>
      <Path d={VEST_D} fill={AMB} />
      <Path d="M72 225 L168 225 L166.5 235 L73.5 235 Z" fill={HIVIS} />
      <Line d="M96 176 V225 M144 176 V225" color={HIVIS} w={8} />
      <Line d="M120 206 V256" color={AMB_D} w={3} />
      <Rect x={128} y={240} width={17} height={11} rx={3} fill={AMB_D} stroke={OUT} strokeWidth={2.5} />
      <Path d={VEST_D} fill="none" stroke={OUT} strokeWidth={3.5} strokeLinejoin="round" />
      <G transform="rotate(-6 99 192)">
        <Rect x={90} y={184} width={18} height={16} rx={3} fill={WHITE} stroke={OUT} strokeWidth={2.5} />
        <Path d="M96 187.5 V196 H103" fill="none" stroke={L_RED} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </G>
  );
}

function Body(props: { leftHip?: boolean; rightHip?: boolean }) {
  const left = props.leftHip !== false;
  const right = props.rightHip !== false;
  const arms = [...(left ? LEFT_HIP : []), ...(right ? RIGHT_HIP : [])];
  return (
    <Group parts={[...BODY_BASE, ...arms]}>
      <Path d={BIB_D} fill={WHITE} />
      <Vest />
      <Toes cx={96} cy={266} />
      <Toes cx={144} cy={266} />
      {/* arms sit in front of the vest, so their fills are repainted on top */}
      {arms.map((p, i) =>
        shape(p.s, p.soft ? { fill: p.fill, stroke: SOFT, strokeWidth: 2, strokeOpacity: 0.5 } : { fill: p.fill }, `a${i}`),
      )}
      {left ? <Toes cx={76} cy={226} /> : null}
      {right ? <Toes cx={164} cy={226} /> : null}
    </Group>
  );
}

function Wheel() {
  const spokes = 'M120 216 L94 226 M120 216 L146 226 M120 216 V245';
  return (
    <G>
      <Circle cx={120} cy={216} r={30} fill="none" stroke={OUT} strokeWidth={15} />
      <Circle cx={120} cy={216} r={30} fill="none" stroke={MASCOT.wheel} strokeWidth={7} />
      <Line d={spokes} color={OUT} w={9} />
      <Line d={spokes} color={MASCOT.wheel} w={4} />
      <Circle cx={120} cy={216} r={9} fill={AMB} stroke={OUT} strokeWidth={3.5} />
    </G>
  );
}

function Figure(props: { pose: BadgerPose; mood: BadgerMood; blink: boolean }) {
  const { pose, mood, blink } = props;
  if (pose === 'jump') {
    return (
      <G transform="translate(0 -14)">
        <Body rightHip={false} />
        <Head mood={mood} blink={blink} />
        <Group
          parts={[
            { s: E(178, 176, 11, 20, 22), fill: FUR_D, soft: true },
            { s: C(186, 152, 13), fill: WHITE },
          ]}
        />
        <Line d="M200 130 L210 120 M206 144 L220 140 M184 124 L186 110" color={OUT} w={3.5} />
      </G>
    );
  }
  if (pose === 'drive') {
    return (
      <G>
        <Body leftHip={false} rightHip={false} />
        <Wheel />
        <Group parts={[{ s: E(88, 190, 10, 14, -10), fill: FUR_D, soft: true }, { s: E(93, 202, 11, 10), fill: WHITE }]} />
        <Group parts={[{ s: E(152, 190, 10, 14, 10), fill: FUR_D, soft: true }, { s: E(147, 202, 11, 10), fill: WHITE }]} />
        <Head mood={mood} blink={blink} />
      </G>
    );
  }
  if (pose === 'think') {
    return (
      <G>
        <Body rightHip={false} />
        <Head mood={mood} blink={blink} />
        <Group
          parts={[
            { s: E(152, 194, 10, 16, -35), fill: FUR_D, soft: true },
            { s: E(140, 176, 11, 10, -15), fill: WHITE },
          ]}
        >
          <Toes cx={140} cy={171} rot={-15} />
        </Group>
      </G>
    );
  }
  return (
    <G>
      <Body />
      <Head mood={mood} blink={blink} />
    </G>
  );
}

export function Badger(props: {
  mood?: BadgerMood;
  pose?: BadgerPose;
  size?: number;
  ground?: string;
  // ambient breathing + blinking; off automatically when Reduce motion is on
  alive?: boolean;
}) {
  const mood = props.mood ?? 'happy';
  const pose = props.pose ?? POSE_FOR_MOOD[mood] ?? 'stand';
  const size = props.size ?? 120;
  const { reduce } = useMotion();
  const alive = props.alive !== false && !reduce;
  const [blink, setBlink] = useState(false);
  const breath = useSharedValue(0);

  useEffect(() => {
    if (!alive) return;
    breath.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    const blinkTimer = setInterval(() => {
      setBlink(true);
      closeTimer = setTimeout(() => setBlink(false), 130);
    }, 4200);
    return () => {
      cancelAnimation(breath);
      breath.value = 0;
      clearInterval(blinkTimer);
      if (closeTimer) clearTimeout(closeTimer);
    };
  }, [alive, breath]);

  const breathStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (size * 0.01) * breath.value },
      { scaleX: 1 + 0.012 * breath.value },
      { scaleY: 1 - 0.012 * breath.value },
    ],
  }));

  const height = Math.round((size * VB_H) / VB_W);
  return (
    <Animated.View
      style={[{ width: size, height, transformOrigin: 'bottom' }, breathStyle]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Svg width={size} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {props.ground ? (
          pose === 'jump' ? (
            <Ellipse cx={120} cy={282} rx={56} ry={7} fill={props.ground} />
          ) : (
            <Ellipse cx={120} cy={276} rx={78} ry={9} fill={props.ground} />
          )
        ) : null}
        <Figure pose={pose} mood={mood} blink={alive && blink} />
      </Svg>
    </Animated.View>
  );
}
