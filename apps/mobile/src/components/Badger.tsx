import { useEffect } from 'react';
import { Image } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { BENNY_ART, type BennyArt } from '@/mascot/art';
import { useMotion } from '@/theme/useMotion';

// Benny the Badger. The artwork is the hand-drawn character sheet, cut into
// one transparent PNG per pose (scripts/benny/cut.py), so he looks exactly
// like the sheet in every theme.
export type BadgerMood = 'happy' | 'cheer' | 'think' | 'oops' | 'hero';
export type BadgerPose = 'stand' | 'drive';

const ART_FOR_MOOD: Record<BadgerMood, BennyArt> = {
  happy: 'thumbsUp', // warning triangle + thumbs up
  cheer: 'quizMaster', // clipboard + rosette: correct answers, mission complete
  think: 'hazardSpotter', // binoculars: looking ahead
  oops: 'thumbsUp', // no "oops" art yet: a kind thumbs-up keeps stress down
  hero: 'roadHero', // flexing: streaks and motivation
};

// Standing art is drawn about 1.2× taller than `size`; the car is wide, so it
// is sized by width instead and gets the same visual weight.
const STAND_HEIGHT = 1.2;
const CAR_WIDTH = 1.7;

export function bennyArtFor(mood: BadgerMood, pose?: BadgerPose): BennyArt {
  return pose === 'drive' ? 'car' : ART_FOR_MOOD[mood];
}

export function Badger(props: {
  mood?: BadgerMood;
  pose?: BadgerPose;
  size?: number;
  // gentle breathing; off automatically when Reduce motion is on
  alive?: boolean;
}) {
  const art = BENNY_ART[bennyArtFor(props.mood ?? 'happy', props.pose)];
  const size = props.size ?? 120;
  const { reduce } = useMotion();
  const alive = props.alive !== false && !reduce;
  const breath = useSharedValue(0);

  useEffect(() => {
    if (!alive) return;
    breath.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(breath);
      breath.value = 0;
    };
  }, [alive, breath]);

  const breathStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: size * 0.01 * breath.value },
      { scaleX: 1 + 0.012 * breath.value },
      { scaleY: 1 - 0.012 * breath.value },
    ],
  }));

  const aspect = art.width / art.height;
  const isCar = props.pose === 'drive';
  const width = Math.round(isCar ? size * CAR_WIDTH : size * STAND_HEIGHT * aspect);
  const height = Math.round(width / aspect);

  return (
    <Animated.View
      style={[{ width, height, transformOrigin: 'bottom' }, breathStyle]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Image source={art.source} style={{ width, height }} resizeMode="contain" />
    </Animated.View>
  );
}
