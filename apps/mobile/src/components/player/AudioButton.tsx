import { Ionicons } from '@expo/vector-icons';
import type { GestureResponderEvent } from 'react-native';
import { StyleSheet } from 'react-native';
import { PressableScale } from '@/components/motion';
import { speak } from '@/lib/speech';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

export function AudioButton(props: { text: string; small?: boolean }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();

  const onPress = (e: GestureResponderEvent) => {
    e.stopPropagation();
    speak(props.text);
  };

  return (
    <PressableScale
      onPress={onPress}
      hitSlop={8}
      style={[styles.button, props.small && styles.small]}
      accessibilityRole="button"
      accessibilityLabel="Play audio"
    >
      <Ionicons name="volume-medium" size={props.small ? 16 : 20} color={t.colors.accent} />
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    button: {
      width: 44,
      height: 44,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    small: { width: 32, height: 32, borderWidth: 0, backgroundColor: 'transparent' },
  });
