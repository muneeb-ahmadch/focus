import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale, RiseIn } from '@/components/motion';
import { TabScreen } from '@/components/TabScreen';
import { haptics } from '@/lib/haptics';
import { usePremiumStore } from '@/stores/premiumStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface Tile {
  title: string;
  sublabel: string;
  icon: IconName;
  tint: 'success' | 'accent' | 'danger';
  onPress: () => void;
  paid?: boolean;
}

// the question bank is part of Focus Lifetime; fixing your own weak areas stays free
const openPaywall = () => router.push({ pathname: '/premium', params: { trigger: 'practice' } });

export default function PracticeHubScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const isPremium = usePremiumStore((s) => s.isPremium);
  const tints = {
    success: { fg: t.colors.success, bg: t.colors.successSoft },
    accent: { fg: t.colors.accent, bg: t.colors.accentSoft },
    danger: { fg: t.colors.danger, bg: t.colors.dangerSoft },
  };

  const tiles: Tile[] = [
    {
      title: 'Mini mock',
      sublabel: '10 questions, timed, pass mark 9',
      icon: 'stopwatch',
      tint: 'accent',
      paid: true,
      onPress: () => router.push('/practice/mini-mock'),
    },
    {
      title: 'Topic test',
      sublabel: 'Practice one concept family at a time',
      icon: 'layers',
      tint: 'accent',
      paid: true,
      onPress: () => router.push({ pathname: '/practice/config', params: { kind: 'topic' } }),
    },
    {
      title: 'Route test',
      sublabel: 'Practice questions from one route',
      icon: 'map',
      tint: 'success',
      paid: true,
      onPress: () => router.push({ pathname: '/practice/config', params: { kind: 'route' } }),
    },
    {
      title: 'Fix weak areas',
      sublabel: 'Practice concepts sitting in your review queue',
      icon: 'construct',
      tint: 'danger',
      onPress: () => router.push({ pathname: '/practice/config', params: { kind: 'weak' } }),
    },
  ];

  return (
    <TabScreen title="Practice" subtitle="Short sessions that fit any gap in your day.">
      <RiseIn>
        <PressableScale
          style={styles.featured}
          accessibilityRole="button"
          accessibilityLabel="Mock test. 50 questions, 57 minutes, pass mark 43"
          onPress={() => {
            haptics.tap();
            // the start screen counts free mocks and opens the paywall when they run out
            router.push('/mock');
          }}
        >
          <View style={styles.featuredText}>
            <View style={styles.chip}>
              <Ionicons name="ribbon" size={14} color={t.colors.onPrimary} />
              <Text style={styles.chipText}>Real test format</Text>
            </View>
            <Text style={styles.featuredTitle}>Mock test</Text>
            <Text style={styles.featuredSub}>50 questions, 57 minutes, pass mark 43</Text>
          </View>
          <View style={styles.featuredIcon}>
            <Ionicons name="speedometer" size={36} color={t.colors.onPrimary} />
          </View>
        </PressableScale>
      </RiseIn>

      <Text style={styles.sectionLabel}>Focused practice</Text>
      {tiles.map((tile, i) => (
        <RiseIn key={tile.title} delay={60 * (i + 1)}>
          <PressableScale
            style={styles.tile}
            accessibilityRole="button"
            accessibilityLabel={tile.title}
            onPress={() => {
              haptics.tap();
              if (tile.paid && !isPremium) openPaywall();
              else tile.onPress();
            }}
          >
            <View style={[styles.iconCircle, { backgroundColor: tints[tile.tint].bg }]}>
              <Ionicons name={tile.icon} size={22} color={tints[tile.tint].fg} />
            </View>
            <View style={styles.tileText}>
              <Text style={styles.tileTitle}>{tile.title}</Text>
              <Text style={styles.tileSublabel}>{tile.sublabel}</Text>
            </View>
            <Ionicons
              name={tile.paid && !isPremium ? 'star' : 'chevron-forward'}
              size={20}
              color={tile.paid && !isPremium ? t.colors.accent : t.colors.textMuted}
            />
          </PressableScale>
        </RiseIn>
      ))}
    </TabScreen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    featured: {
      backgroundColor: t.colors.hero,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.raised,
      padding: t.space.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
    },
    featuredText: { flex: 1, gap: t.space.xs },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      alignSelf: 'flex-start',
      backgroundColor: t.colors.primary,
      borderRadius: t.radius.pill,
      paddingHorizontal: t.space.sm,
      paddingVertical: 2,
      marginBottom: t.space.xs,
    },
    chipText: { ...t.text(t.font.xs, 'bold'), color: t.colors.onPrimary },
    featuredTitle: { ...t.display(t.font.xl, 'extrabold'), color: t.colors.onHero },
    featuredSub: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    featuredIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionLabel: {
      ...t.text(t.font.xs, 'bold'),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: 'uppercase',
      marginTop: t.space.sm,
      marginBottom: -t.space.sm,
      paddingHorizontal: t.space.xs,
    },
    tile: {
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.card,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
    },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileText: { flex: 1, gap: 2 },
    tileTitle: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    tileSublabel: { ...t.text(t.font.sm), color: t.colors.textMuted },
  });
