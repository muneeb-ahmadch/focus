import { useState, type ComponentType } from 'react';
import { Image, Text, View } from 'react-native';

// react-native-reanimated's ESM build uses directory imports that Node under
// Vitest rejects. Tests assert on final layout and content, so animations
// resolve instantly: every with*() returns its target value.
type Anim = number | string;

type Shared<T> = { value: T; get(): T; set(v: T): void };
export function useSharedValue<T>(initial: T): Shared<T> {
  const [sv] = useState<Shared<T>>(() => ({
    value: initial,
    get() {
      return this.value;
    },
    set(v: T) {
      this.value = v;
    },
  }));
  return sv;
}
export function useAnimatedStyle<T>(fn: () => T): T {
  return fn();
}
export const withTiming = (to: Anim) => to;
export const withSpring = (to: Anim) => to;
export const withDelay = (_ms: number, anim: Anim) => anim;
export const withRepeat = (anim: Anim) => anim;
export const withSequence = (...anims: Anim[]) => anims[anims.length - 1];
export function cancelAnimation(): void {}
export const useReducedMotion = () => false;
export type SharedValue<T> = Shared<T>;
export function runOnJS<A extends unknown[]>(fn: (...args: A) => void) {
  return fn;
}
const ease = (x: number) => x;
export const Easing = {
  linear: ease,
  sin: ease,
  quad: ease,
  cubic: ease,
  bezier: () => ease,
  in: () => ease,
  out: () => ease,
  inOut: () => ease,
};
function createAnimatedComponent<P>(c: ComponentType<P>): ComponentType<P> {
  return c;
}
const Animated = { View, Text, Image, createAnimatedComponent };
export default Animated;
