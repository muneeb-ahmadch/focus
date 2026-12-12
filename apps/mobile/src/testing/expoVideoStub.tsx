// expo-video is native-only; tests render a plain box with the same accessibility label.
import { View } from 'react-native';

export function useVideoPlayer(_source: unknown, setup?: (p: Record<string, unknown>) => void) {
  const player = {
    muted: false,
    loop: true,
    playing: false,
    play: () => {},
    pause: () => {},
    replay: () => {},
    addListener: () => ({ remove: () => {} }),
  };
  setup?.(player);
  return player;
}

export function VideoView(props: { accessibilityLabel?: string; testID?: string }) {
  return <View accessibilityLabel={props.accessibilityLabel} testID={props.testID} />;
}
