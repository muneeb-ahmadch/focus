import type { ReactNode } from 'react';
import { View } from 'react-native';

// react-native-svg ships native-only entry points that Node under Vitest cannot
// load. Drawings are decorative (hidden from accessibility), so tests only need
// the tree to mount.
function Node(props: { children?: ReactNode }) {
  return <View>{props.children}</View>;
}
export default Node;
export const G = Node;
export const Path = Node;
export const Circle = Node;
export const Ellipse = Node;
export const Rect = Node;
export const Text = Node;
export const Polygon = Node;
export const Defs = Node;
export const LinearGradient = Node;
export const Stop = Node;
