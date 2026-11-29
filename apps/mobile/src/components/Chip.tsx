import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { PressableScale } from '@/components/motion';
import { haptics } from '@/lib/haptics';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

// A pick-one / pick-many choice. Selected fills navy (amber in dark) with a tick,
// so the state never rests on colour alone.
export function Chip(props: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  tick?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const on = props.selected;
  return (
    <PressableScale
      onPress={() => {
        haptics.tap();
        props.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ selected: on }}
      aria-checked={on}
      style={[styles.chip, props.style, on && styles.chipOn]}
    >
      {props.children ?? (
        <View style={styles.row}>
          {on && props.tick !== false ? (
            <Ionicons name="checkmark-circle" size={18} color={t.colors.onAccent} />
          ) : null}
          <View style={styles.textCol}>
            <Text style={[styles.label, on && styles.labelOn]}>{props.label}</Text>
            {props.sublabel ? (
              <Text style={[styles.sublabel, on && styles.sublabelOn]}>{props.sublabel}</Text>
            ) : null}
          </View>
        </View>
      )}
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chip: {
      borderRadius: t.radius.pill,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      paddingVertical: t.space.sm + 2,
      paddingHorizontal: t.space.lg,
      justifyContent: 'center',
    },
    chipOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    textCol: { gap: 1 },
    label: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    labelOn: { color: t.colors.onAccent },
    sublabel: { ...t.text(t.font.xs), color: t.colors.textMuted },
    sublabelOn: { color: t.colors.onAccent, opacity: 0.8 },
  });
