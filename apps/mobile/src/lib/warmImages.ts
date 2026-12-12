import { Image, type ImageSourcePropType } from 'react-native';

const warmed = new Set<string>();

// Expo Go fetches each bundled image from the dev server the first time it is drawn, and a
// release build still decodes it on first draw; warming ahead of time means a picture (or
// Benny on a celebration screen) is ready the moment its screen appears.
export function warmImages(sources: (ImageSourcePropType | undefined)[]): void {
  for (const source of sources) {
    if (source == null || Array.isArray(source)) continue;
    // web has no resolveAssetSource; there a bundled image is already a plain { uri }
    const uri =
      typeof Image.resolveAssetSource === 'function'
        ? Image.resolveAssetSource(source)?.uri
        : typeof source === 'object' && 'uri' in source
          ? source.uri
          : undefined;
    if (!uri || warmed.has(uri)) continue;
    warmed.add(uri);
    Image.prefetch(uri).catch(() => warmed.delete(uri));
  }
}
