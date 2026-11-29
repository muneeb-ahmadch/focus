import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function CloseButton(props: { onPress?: () => void }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  return (
    <Pressable
      onPress={props.onPress ?? (() => router.back())}
      hitSlop={12}
      style={styles.close}
      accessibilityRole="button"
      accessibilityLabel="Close"
    >
      <Ionicons name="close" size={24} color={t.colors.text} />
    </Pressable>
  );
}

// The centred "what you're about to start" panel: icon badge, title, fact
// chips and a short explainer.
export function IntroPanel(props: {
  icon: IconName;
  tone?: 'primary' | 'muted';
  title: string;
  facts?: { icon: IconName; label: string }[];
  body: string;
  error?: string | null;
}) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const muted = props.tone === 'muted';
  return (
    <View style={styles.body}>
      <View style={[styles.badge, muted && styles.badgeMuted]}>
        <Ionicons name={props.icon} size={44} color={muted ? t.colors.textMuted : t.colors.onPrimary} />
      </View>
      <Text style={styles.title}>{props.title}</Text>
      {props.facts ? (
        <View style={styles.facts}>
          {props.facts.map((f) => (
            <View key={f.label} style={styles.fact}>
              <Ionicons name={f.icon} size={16} color={t.colors.accent} />
              <Text style={styles.factText}>{f.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={styles.explainer}>{props.body}</Text>
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    close: {
      alignSelf: 'flex-start',
      marginHorizontal: t.space.lg,
      marginTop: t.space.sm,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: t.space.xl,
      gap: t.space.md,
    },
    badge: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: t.colors.primary,
      boxShadow: t.shadow.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: t.space.sm,
    },
    badgeMuted: { backgroundColor: t.colors.lockedBg, boxShadow: '0px 0px 0px 0px transparent' },
    title: { ...t.display(t.font.xxl, 'extrabold'), color: t.colors.text, textAlign: 'center' },
    facts: { flexDirection: 'row', gap: t.space.sm, flexWrap: 'wrap', justifyContent: 'center' },
    fact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.md,
      paddingVertical: 6,
      boxShadow: t.shadow.card,
    },
    factText: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    explainer: {
      ...t.text(t.font.md),
      color: t.colors.textMuted,
      textAlign: 'center',
      lineHeight: 24,
      marginTop: t.space.xs,
    },
    error: { ...t.text(t.font.sm, 'bold'), color: t.colors.danger, textAlign: 'center' },
  });
