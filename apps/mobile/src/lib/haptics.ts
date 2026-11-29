import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Fire-and-forget: a device without a Taptic engine (or web) just stays quiet.
function run(fn: () => Promise<void>): void {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
}

export const haptics = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  correct: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  wrong: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  celebrate: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
