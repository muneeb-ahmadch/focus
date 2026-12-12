import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', '__acceptance__/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
  resolve: {
    alias: [
      // Must precede the general '@' alias: the real loaders require() git-excluded
      // generated artifacts; tests use synthetic fixtures instead.
      { find: '@/content/bank', replacement: path.resolve(__dirname, 'src/testing/bankFixture.ts') },
      { find: '@/content/bankAssets', replacement: path.resolve(__dirname, 'src/testing/bankAssetsFixture.ts') },
      { find: '@/content/clipAssets', replacement: path.resolve(__dirname, 'src/testing/clipAssetsFixture.ts') },
      { find: '@/mascot/splashBadge', replacement: path.resolve(__dirname, 'src/testing/splashBadgeFixture.ts') },
      { find: '@/mascot/art', replacement: path.resolve(__dirname, 'src/testing/mascotArtFixture.ts') },
      { find: /^@expo-google-fonts\/.*$/, replacement: path.resolve(__dirname, 'src/testing/googleFontStub.ts') },
      { find: '@expo/vector-icons', replacement: path.resolve(__dirname, 'src/testing/vectorIconsStub.tsx') },
      { find: '@', replacement: path.resolve(__dirname, 'src') },
      { find: 'react-native', replacement: 'react-native-web' },
      { find: 'expo-crypto', replacement: path.resolve(__dirname, 'src/testing/expoCryptoStub.ts') },
      { find: 'expo-constants', replacement: path.resolve(__dirname, 'src/testing/expoConstantsStub.ts') },
      { find: 'expo-font', replacement: path.resolve(__dirname, 'src/testing/expoFontStub.ts') },
      { find: 'react-native-reanimated', replacement: path.resolve(__dirname, 'src/testing/reanimatedStub.tsx') },
      { find: 'react-native-safe-area-context', replacement: path.resolve(__dirname, 'src/testing/safeAreaStub.tsx') },
      { find: 'expo-video', replacement: path.resolve(__dirname, 'src/testing/expoVideoStub.tsx') },
      { find: 'expo-audio', replacement: path.resolve(__dirname, 'src/testing/expoAudioStub.ts') },
      { find: 'expo-haptics', replacement: path.resolve(__dirname, 'src/testing/expoHapticsStub.ts') },
      { find: 'expo-splash-screen', replacement: path.resolve(__dirname, 'src/testing/expoSplashScreenStub.ts') },
      { find: 'react-native-svg', replacement: path.resolve(__dirname, 'src/testing/svgStub.tsx') },
    ],
  },
});
