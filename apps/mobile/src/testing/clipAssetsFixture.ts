// Stand-in for the git-excluded clip map: every clipId resolves to a fake asset number.
export function clipAsset(clipId?: string): number | undefined {
  return clipId ? 1 : undefined;
}
