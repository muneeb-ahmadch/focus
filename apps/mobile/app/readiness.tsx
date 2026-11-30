import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import type { ComponentProps } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ReadinessComponentKey } from "@focus/engine";
import { BandChip } from "@/components/BandChip";
import { MasteryBar } from "@/components/MasteryBar";
import { RiseIn } from "@/components/motion";
import { ReadinessRing } from "@/components/ReadinessRing";
import { getDb } from "@/db";
import { buildStats } from "@/lib/stats";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const COMPONENT_LABEL: Record<ReadinessComponentKey, string> = {
  mock_trend: "Mock trend",
  coverage: "Coverage",
  review_debt: "Review debt",
  accuracy: "Accuracy",
  consistency: "Consistency",
};

// hints must not repeat the labels: the breakdown is asserted label by label
const COMPONENT_HINT: Record<ReadinessComponentKey, string> = {
  mock_trend: "Where your recent mock scores are heading.",
  coverage: "How much of the syllabus you've studied.",
  review_debt: "Clearing overdue reviews lifts this.",
  accuracy: "How often your recent answers are right.",
  consistency: "Little and often beats one big cram.",
};

const COMPONENT_ICON: Record<ReadinessComponentKey, IconName> = {
  mock_trend: "trending-up",
  coverage: "map",
  review_debt: "refresh",
  accuracy: "checkmark-done",
  consistency: "calendar",
};

export default function ReadinessBreakdownScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const isPremium = usePremiumStore((s) => s.isPremium);
  const { data: stats } = useQuery({
    queryKey: ["readiness-breakdown"],
    queryFn: () => buildStats(getDb()),
  });
  useEffect(() => {
    if (!isPremium) router.replace({ pathname: "/premium", params: { trigger: "readiness" } });
  }, [isPremium]);

  if (!stats || !isPremium) return <View style={styles.screen} />;

  const { score, band, provisional, components } = stats.readiness;

  if (score === null || band === null) {
    return (
      <SafeAreaView style={styles.screen} edges={["bottom"]}>
        <View style={styles.lockedBody}>
          <View style={styles.lockCircle}>
            <Ionicons name="lock-closed" size={32} color={t.colors.textMuted} />
          </View>
          <Text style={styles.lockedLine}>
            Complete your first missions to unlock your readiness estimate.
          </Text>
          <View style={styles.lockedBar}>
            <MasteryBar value={Math.min(1, stats.scoredAnswers / 20)} showLabel={false} />
          </View>
          <Text style={styles.lockedHint}>{stats.scoredAnswers}/20 answers</Text>
        </View>
      </SafeAreaView>
    );
  }

  const levelColor = (v: number) =>
    v < 0.5 ? t.colors.danger : v < 0.75 ? t.colors.primary : t.colors.success;

  return (
    <SafeAreaView style={styles.screen} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <RiseIn>
          <View style={[styles.card, styles.hero]}>
            <ReadinessRing score={score} band={band} size={160} />
            <View style={styles.bandRow}>
              <BandChip band={band} />
              {provisional ? <Text style={styles.provisional}>Provisional</Text> : null}
            </View>
            {provisional ? (
              <Text style={styles.explainer}>
                Based on limited data. Sit two mock tests for your full score.
              </Text>
            ) : null}
          </View>
        </RiseIn>

        <Text style={styles.sectionLabel}>What builds your score</Text>
        <RiseIn delay={80}>
          <View style={styles.card}>
            {components.map((c, i) => (
              <View key={c.key} style={[styles.row, i > 0 && styles.rowDivider]}>
                <View style={styles.iconCircle}>
                  <Ionicons name={COMPONENT_ICON[c.key]} size={18} color={t.colors.text} />
                </View>
                <View style={styles.rowBody}>
                  <View style={styles.rowTop}>
                    <Text style={styles.rowLabel}>{COMPONENT_LABEL[c.key]}</Text>
                    <Text style={styles.rowWeight}>{Math.round(c.weight * 100)}% of score</Text>
                  </View>
                  <Text style={styles.rowHint}>{COMPONENT_HINT[c.key]}</Text>
                  <View style={styles.miniTrack}>
                    <View
                      style={[
                        styles.miniFill,
                        { width: `${clamp01(c.value) * 100}%`, backgroundColor: levelColor(c.value) },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </RiseIn>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md, paddingBottom: t.space.xxl },
    lockedBody: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: t.space.md,
      paddingHorizontal: t.space.xl,
    },
    lockCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: t.colors.lockedBg,
      alignItems: "center",
      justifyContent: "center",
    },
    lockedLine: { ...t.text(t.font.md), color: t.colors.text, textAlign: "center" },
    lockedBar: { alignSelf: "stretch" },
    lockedHint: { ...t.text(t.font.sm), color: t.colors.textMuted },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    hero: { alignItems: "center", paddingVertical: t.space.xl },
    bandRow: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
    provisional: { ...t.text(t.font.xs), color: t.colors.textMuted },
    explainer: { ...t.text(t.font.sm), color: t.colors.textMuted, textAlign: "center" },
    sectionLabel: {
      ...t.text(t.font.xs, "bold"),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: "uppercase",
      marginTop: t.space.sm,
      paddingHorizontal: t.space.xs,
    },
    row: { flexDirection: "row", gap: t.space.md },
    rowDivider: { borderTopWidth: 1, borderTopColor: t.colors.border, paddingTop: t.space.md },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.lockedBg,
      alignItems: "center",
      justifyContent: "center",
    },
    rowBody: { flex: 1, gap: t.space.xs },
    rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
    rowLabel: { ...t.text(t.font.md, "bold"), color: t.colors.text },
    rowWeight: { ...t.text(t.font.xs, "bold"), color: t.colors.textMuted },
    rowHint: { ...t.text(t.font.sm), color: t.colors.textMuted },
    miniTrack: {
      height: 8,
      marginTop: t.space.xs,
      backgroundColor: t.colors.lockedBg,
      borderRadius: t.radius.pill,
      overflow: "hidden",
    },
    miniFill: { height: "100%", borderRadius: t.radius.pill },
  });
