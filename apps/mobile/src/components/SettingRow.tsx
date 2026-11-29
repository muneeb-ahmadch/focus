import { Ionicons } from '@expo/vector-icons';
import { useEffect, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptics } from '@/lib/haptics';
import { FIXED, type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';
import { useMotion } from '@/theme/useMotion';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TRACK_WIDTH = 50;
const TRACK_HEIGHT = 30;
const KNOB_SIZE = 24;
const KNOB_INSET = (TRACK_HEIGHT - KNOB_SIZE) / 2;
const KNOB_TRAVEL = TRACK_WIDTH - KNOB_SIZE - KNOB_INSET * 2;

export function SettingRow(props: {
  label: string;
  description?: string;
  icon?: IconName;
  value: boolean;
  onToggle: (next: boolean) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { ms } = useMotion();
  const x = useSharedValue(props.value ? KNOB_TRAVEL : 0);
  useEffect(() => {
    x.value = withTiming(props.value ? KNOB_TRAVEL : 0, { duration: ms(t.motion.fast) });
  }, [props.value, x, ms, t]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Pressable
      style={styles.row}
      accessibilityRole="switch"
      accessibilityLabel={props.label}
      accessibilityState={{ checked: props.value }}
      aria-checked={props.value}
      onPress={() => {
        haptics.tap();
        props.onToggle(!props.value);
      }}
    >
      {props.icon ? (
        <View style={styles.icon}>
          <Ionicons name={props.icon} size={20} color={t.colors.accent} />
        </View>
      ) : null}
      <View style={styles.textCol}>
        <Text style={styles.label}>{props.label}</Text>
        {props.description ? <Text style={styles.description}>{props.description}</Text> : null}
      </View>
      <View style={[styles.track, props.value && styles.trackOn]}>
        <Animated.View style={[styles.knob, knob]} />
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      boxShadow: t.shadow.card,
      gap: t.space.md,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textCol: { flex: 1, gap: 2 },
    label: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    description: { ...t.text(t.font.xs), color: t.colors.textMuted },
    track: {
      width: TRACK_WIDTH,
      height: TRACK_HEIGHT,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.lockedBg,
      padding: KNOB_INSET,
      justifyContent: 'center',
    },
    trackOn: { backgroundColor: t.colors.success },
    knob: {
      width: KNOB_SIZE,
      height: KNOB_SIZE,
      borderRadius: t.radius.pill,
      backgroundColor: FIXED.knob,
      boxShadow: FIXED.knobShadow,
    },
  });
