import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

// react-native-safe-area-context ships Flow-typed source Node can't parse.
// Tests render without a notch, so insets are zero.
export function SafeAreaView(props: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={props.style}>{props.children}</View>;
}
export function SafeAreaProvider(props: { children?: ReactNode }) {
  return <>{props.children}</>;
}
export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}
