import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FIXED, type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function StatPill(props: {
  icon: IconName;
  iconColor: string;
  label: string;
  accessibilityLabel?: string;
  onHero?: boolean;
}) {
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[styles.pill, props.onHero && styles.pillOnHero]}
      accessible
      accessibilityLabel={props.accessibilityLabel ?? props.label}
    >
      <Ionicons name={props.icon} size={18} color={props.iconColor} />
      <Text style={[styles.label, { color: props.onHero ? t.colors.onHero : t.colors.text }]}>
        {props.label}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    pillOnHero: { backgroundColor: FIXED.heroTint, borderColor: 'transparent' },
    label: { ...t.display(t.font.sm, 'bold'), color: t.colors.text },
  });
