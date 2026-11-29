import { StyleSheet, Text } from 'react-native';
import { PressableScale } from '@/components/motion';
import { haptics } from '@/lib/haptics';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

export function PrimaryButton(props: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'small';
  disabled?: boolean;
}) {
  const variant = props.variant ?? 'primary';
  const styles = useThemedStyles(makeStyles);
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        props.onPress();
      }}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityLabel={props.title}
      style={[
        styles.button,
        props.size === 'small' && styles.small,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        props.disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          props.size === 'small' && styles.smallLabel,
          variant === 'secondary' && styles.secondaryLabel,
          variant === 'danger' && styles.dangerLabel,
          props.disabled && styles.disabledLabel,
        ]}
      >
        {props.title}
      </Text>
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    button: {
      backgroundColor: t.colors.primary,
      borderRadius: t.radius.pill,
      minHeight: 52,
      paddingVertical: t.space.md,
      paddingHorizontal: t.space.xl,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: t.shadow.primary,
    },
    small: { minHeight: 40, paddingVertical: t.space.sm, paddingHorizontal: t.space.lg },
    secondary: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: t.colors.border,
      boxShadow: 'none',
    },
    danger: { backgroundColor: t.colors.danger, boxShadow: 'none' },
    disabled: { backgroundColor: t.colors.lockedBg, boxShadow: 'none' },
    label: { color: t.colors.onPrimary, ...t.display(t.font.md, 'semibold'), lineHeight: 22 },
    smallLabel: { ...t.display(t.font.sm, 'semibold'), color: t.colors.onPrimary, lineHeight: 20 },
    secondaryLabel: { color: t.colors.text },
    dangerLabel: { color: t.colors.surface },
    disabledLabel: { color: t.colors.textMuted },
  });
