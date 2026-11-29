import type { ImageSourcePropType } from 'react-native';

// Stand-in for src/mascot/art.ts, whose require() of PNG files only Metro can
// resolve. Same keys and pixel sizes as the real map, with fake sources.
// The vitest config aliases @/mascot/art to this module.
export type BennyArt =
  | 'car'
  | 'thumbsUp'
  | 'quizMaster'
  | 'roadHero'
  | 'hazardSpotter'
  | 'oops'
  | 'thinking'
  | 'celebrating'
  | 'explainer';

const fake = (key: BennyArt, width: number, height: number) => ({
  source: { uri: `benny://${key}` } as ImageSourcePropType,
  width,
  height,
});

export const BENNY_ART: Record<BennyArt, { source: ImageSourcePropType; width: number; height: number }> = {
  car: fake('car', 524, 338),
  thumbsUp: fake('thumbsUp', 348, 464),
  quizMaster: fake('quizMaster', 307, 349),
  roadHero: fake('roadHero', 305, 362),
  hazardSpotter: fake('hazardSpotter', 331, 366),
  oops: fake('oops', 718, 977),
  thinking: fake('thinking', 669, 1000),
  celebrating: fake('celebrating', 673, 1002),
  explainer: fake('explainer', 792, 1001),
};
