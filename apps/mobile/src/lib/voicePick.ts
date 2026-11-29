export interface VoiceInfo {
  identifier: string;
  name: string;
  language: string;
  quality?: string;
}

export type VoiceTier = 'premium' | 'enhanced' | 'basic';

export interface PickedVoice {
  identifier: string;
  name: string;
  tier: VoiceTier;
}

// Natural-sounding UK voices first; the rest of each tier keeps the device order.
const FAVOURITES = ['Stephanie', 'Serena', 'Kate', 'Jamie', 'Daniel', 'Arthur', 'Martha'];
// Android Google TTS local variants that sound closest to human.
const ANDROID_LOCAL = ['en-gb-x-gbb-local', 'en-gb-x-rjs-local', 'en-gb-x-gba-local'];

function tierOf(v: VoiceInfo): VoiceTier {
  const id = v.identifier.toLowerCase();
  if (id.includes('.premium.')) return 'premium';
  if (id.includes('.enhanced.') || v.quality === 'Enhanced' || ANDROID_LOCAL.includes(id)) {
    return 'enhanced';
  }
  return 'basic';
}

const TIER_RANK: Record<VoiceTier, number> = { premium: 0, enhanced: 1, basic: 2 };

function favouriteRank(v: VoiceInfo): number {
  const android = ANDROID_LOCAL.indexOf(v.identifier.toLowerCase());
  if (android >= 0) return android;
  const i = FAVOURITES.findIndex((f) => v.name.includes(f));
  return i < 0 ? FAVOURITES.length : i;
}

// Best on-device en-GB voice: premium > enhanced > basic. Novelty voices
// (Eloquence, the old speech-synthesis set) and network-only Android voices are
// left out: the first sound robotic on purpose, the second break offline use.
export function pickVoice(voices: VoiceInfo[]): PickedVoice | undefined {
  const candidates = voices.filter((v) => {
    const id = v.identifier.toLowerCase();
    return (
      v.language.replace('_', '-') === 'en-GB' &&
      !id.includes('eloquence') &&
      !id.includes('speech.synthesis') &&
      !id.includes('-network')
    );
  });
  const best = candidates
    .map((v, order) => ({ v, order, tier: tierOf(v) }))
    .sort(
      (a, b) =>
        TIER_RANK[a.tier] - TIER_RANK[b.tier] ||
        favouriteRank(a.v) - favouriteRank(b.v) ||
        a.order - b.order,
    )[0];
  return best ? { identifier: best.v.identifier, name: best.v.name, tier: best.tier } : undefined;
}
