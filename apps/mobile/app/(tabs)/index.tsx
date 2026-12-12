import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badger } from "@/components/Badger";
import { BandChip } from "@/components/BandChip";
import { DevPanel } from "@/components/DevPanel";
import { Flicker } from "@/components/motion";
import { TodayCard } from "@/components/TodayCard";
import { WeeklyCheckInCard } from "@/components/WeeklyCheckInCard";
import { getDb } from "@/db";
import { openAutoOffer } from "@/lib/premiumOffer";
import { buildStats, testDateLine } from "@/lib/stats";
import { buildToday } from "@/lib/studyPlan";
import { buildCheckIn, logReadiness } from "@/lib/weeklyCheckIn";
import { usePremiumStore } from "@/stores/premiumStore";
import { FIXED, type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";
import type { ReadinessComponentKey } from "@focus/engine";

const LEVER_TIP: Record<ReadinessComponentKey, string> = {
  mock_trend: "Sit a mock test to firm this up.",
  coverage: "Finish your next mission to lift this most.",
  review_debt: "Clear your due reviews to lift this most.",
  accuracy: "Take your time on each answer to lift this most.",
  consistency: "A few minutes every day lifts this most.",
};

// the component with the most headroom, weighted by how much it counts
function biggestLever(components: { key: ReadinessComponentKey; weight: number; value: number }[]): string {
  let best = components[0];
  for (const c of components) {
    if (best && c.weight * (1 - c.value) > best.weight * (1 - best.value)) best = c;
  }
  return best ? LEVER_TIP[best.key] : LEVER_TIP.coverage;
}

// Home is the first screen of a launch: offers due since last time (a 7-day
// streak, the test getting close) get one look per launch, after Home settles
let offeredThisLaunch = false;

export default function HomeScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const isPremium = usePremiumStore((s) => s.isPremium);
  useEffect(() => {
    if (offeredThisLaunch) return undefined;
    offeredThisLaunch = true;
    return openAutoOffer(getDb(), usePremiumStore.getState().isPremium, 1200);
  }, []);
  const { data } = useQuery({
    queryKey: ["home"],
    queryFn: () => {
      const db = getDb();
      const stats = buildStats(db);
      logReadiness(db, stats.today, stats.readiness);
      return {
        stats,
        today: buildToday(db),
        checkIn: buildCheckIn(db, stats.today, stats.readiness, usePremiumStore.getState().isPremium),
      };
    },
  });
  if (!data) return <View style={styles.screen} />;
  const { stats, today, checkIn } = data;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <SafeAreaView edges={["top"]} />
        <View style={styles.pillRow}>
          <View style={styles.pill} accessible accessibilityLabel={`${stats.streak}-day streak`}>
            <Flicker size={18} color={t.colors.streak} />
            <Text style={styles.pillText}>{stats.streak}</Text>
          </View>
          <View style={styles.pill}>
            <Ionicons name="flash" size={18} color={t.colors.xp} />
            <Text style={styles.pillText}>{stats.xpTotal} XP</Text>
          </View>
        </View>
        <View style={styles.heroRow}>
          <View style={styles.heroText}>
            <Text style={styles.greetingSmall}>Hi there</Text>
            <Text style={styles.headline}>
              {stats.streak > 0
                ? `${stats.streak}-day streak. Keep it rolling.`
                : "Let's start your streak today."}
            </Text>
            {stats.daysToTest !== null ? (
              <Text style={styles.testLine}>{testDateLine(stats.daysToTest)}</Text>
            ) : null}
          </View>
          <View style={styles.heroBadger}>
            <Badger mood="hero" size={112} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
      {checkIn ? <WeeklyCheckInCard checkIn={checkIn} isPremium={isPremium} /> : null}
      {today ? <TodayCard view={today} isPremium={isPremium} /> : null}

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Readiness</Text>
        <View style={styles.readinessRow}>
          {stats.readiness.score !== null && stats.readiness.band !== null ? (
            <>
              <BandChip band={stats.readiness.band} />
              {stats.readiness.provisional ? (
                <Text style={styles.provisional}>Provisional</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.lockedLine}>
              Complete your first missions to unlock your readiness estimate.
            </Text>
          )}
        </View>
        {stats.readiness.score !== null && stats.readiness.band !== null ? (
          <>
            {/* a band alone says nothing early on; name the one thing that moves it most */}
            <View style={styles.tipRow}>
              <Ionicons name="trending-up" size={18} color={t.colors.accent} />
              <Text style={styles.tipText}>{biggestLever(stats.readiness.components)}</Text>
            </View>
            <Pressable
              onPress={() =>
                isPremium
                  ? router.push("/readiness")
                  : router.push({ pathname: "/premium", params: { trigger: "readiness" } })
              }
              accessibilityRole="button"
              accessibilityLabel={isPremium ? "See readiness breakdown" : "See your exact readiness score"}
              hitSlop={8}
              style={styles.breakdownLink}
            >
              <Text style={styles.listLinkText}>{isPremium ? "See breakdown" : "See your exact score"}</Text>
              <Ionicons name="chevron-forward" size={16} color={t.colors.accent} />
            </Pressable>
          </>
        ) : null}
      </View>

      <DevPanel />
      </View>
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { paddingBottom: t.space.xl },
    hero: {
      backgroundColor: t.colors.hero,
      paddingTop: t.space.lg,
      paddingHorizontal: t.space.xl,
      paddingBottom: t.space.xxl + t.space.lg,
      gap: t.space.lg,
    },
    pillRow: { flexDirection: "row", gap: t.space.sm },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: t.space.md,
      borderRadius: t.radius.pill,
      backgroundColor: FIXED.heroTint,
    },
    pillText: { ...t.display(t.font.sm, "bold"), color: t.colors.onHero },
    heroRow: { flexDirection: "row", alignItems: "flex-end", gap: t.space.sm },
    heroText: { flex: 1, gap: t.space.xs },
    heroBadger: { marginBottom: -(t.space.xxl + t.space.lg + 8) },
    greetingSmall: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    headline: { ...t.display(t.font.xl, "extrabold"), color: t.colors.onHero },
    testLine: { ...t.text(t.font.sm), color: t.colors.heroMuted },
    body: { marginTop: -t.space.xl, paddingHorizontal: t.space.lg, gap: t.space.lg },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      gap: t.space.md,
      boxShadow: t.shadow.card,
    },
    cardLabel: {
      ...t.text(t.font.xs, "bold"),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    readinessRow: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
    tipRow: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
    tipText: { ...t.text(t.font.sm), color: t.colors.text, flex: 1 },
    breakdownLink: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
    provisional: { ...t.text(t.font.xs), color: t.colors.textMuted },
    lockedLine: { ...t.text(t.font.sm), color: t.colors.textMuted, flex: 1 },
    planHeading: { ...t.display(t.font.lg, "bold"), color: t.colors.text },
    missionItem: { gap: t.space.sm },
    listLink: { alignSelf: "center", paddingVertical: 2 },
    listLinkText: { ...t.text(t.font.sm, "bold"), color: t.colors.accent },
    subLabel: { ...t.text(t.font.sm), color: t.colors.textMuted },
  });
