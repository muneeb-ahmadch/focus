// expo-font pulls in expo-modules-core, which expects the RN `__DEV__` global
// that plain Node under Vitest does not define. Fonts are cosmetic in tests.
export function useFonts(): [boolean, Error | null] {
  return [true, null];
}
