// The DVSA video clips live in the git-excluded apps/mobile/assets/clips/ (licensed, tripwire 7).
// `pnpm content bank-build` writes clipMap.js there, mapping each clipId to its Metro require()
// so the clips bundle offline. Required (not imported) so a clean clone without the clips still
// type-checks; there the mock falls back to a stand-in frame. Tests alias this module.
type ClipMap = Record<string, number>;

function loadClipMap(): ClipMap {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('../../assets/clips/clipMap.js') as ClipMap;
  } catch {
    return {};
  }
}

const CLIPS = loadClipMap();

export function clipAsset(clipId?: string): number | undefined {
  return clipId ? CLIPS[clipId] : undefined;
}
