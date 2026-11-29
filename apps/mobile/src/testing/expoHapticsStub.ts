// expo-haptics is native-only; tests don't feel vibrations.
export const ImpactFeedbackStyle = { Light: 'light', Medium: 'medium', Heavy: 'heavy' };
export const NotificationFeedbackType = { Success: 'success', Warning: 'warning', Error: 'error' };
export async function impactAsync(): Promise<void> {}
export async function notificationAsync(): Promise<void> {}
