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
import { PrimaryButton } from "@/components/PrimaryButton";
import { getRouteMissions, ROUTES } from "@/content";
import { getDb } from "@/db";
import { getMissionState } from "@/db/repo/missions";
import { openAutoOffer } from "@/lib/premiumOffer";
import { buildStats, testDateLine } from "@/lib/stats";
import { usePlayerStore } from "@/stores/playerStore";
import { usePremiumStore } from "@/stores/premiumStore";
import { FIXED, type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";
import type { PlanItem, ReadinessComponentKey } from "@focus/engine";

function resolveResumeLabel(db: ReturnType<typeof getDb>, resumeMissionId: string | null): string {
  if (!resumeMissionId) return "Continue your mission";
  const mission = getMissionState(db, resumeMissionId);
  if (!mission) return "Continue your mission";
  const idx = getRouteMissions(mission.route_id).findIndex((m) => m.missionId === resumeMissionId);
  return idx >= 0 ? `Continue Mission ${idx + 1} · ${routeTitle(mission.route_id)}` : "Continue your mission";
}

// two routes can both have a "Mission 1" in progress; the route name tells them apart
function routeTitle(routeId: string): string {
  return ROUTES.find((r) => r.routeId === routeId)?.title ?? "";
}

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

interface ResolvedMission {
  missionId: string;
  title: string;
}

function resolveMissionByRoute(
  db: ReturnType<typeof getDb>,
  plan: PlanItem[],
): Record<string, ResolvedMission | null> {
  const byRoute: Record<string, ResolvedMission | null> = {};
  for (const item of plan) {
    if (item.kind !== "mission" || !item.routeId) continue;
    const missions = getRouteMissions(item.routeId);
    const nextIdx = missions.findIndex(
      (m) => getMissionState(db, m.missionId)?.status !== "completed",
    );
    if (nextIdx < 0) {
      byRoute[item.routeId] = null;
      continue;
    }
    const next = missions[nextIdx]!;
    const state = getMissionState(db, next.missionId);
    // a mission with saved progress is never offered as "Start" (QA V9-Q3)
    const inProgress = state?.status === "in_progress" && state.resume_payload_json;
    byRoute[item.routeId] = {
      missionId: next.missionId,
      title: inProgress
        ? `Continue Mission ${nextIdx + 1} · ${routeTitle(item.routeId)}`
        : "Start today's mission",
    };
  }
  return byRoute;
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
      const resumeLabel = resolveResumeLabel(db, stats.resumeMissionId);
      const missionByRoute = resolveMissionByRoute(db, stats.plan);
      return { stats, resumeLabel, missionByRoute };
    },
  });
  if (!data) return <View style={styles.screen} />;
  const { stats, resumeLabel, missionByRoute } = data;
  // one amber call to action per plan; the rest step back to outlined so the first reads as "start here"
  let planButtons = 0;
  const nextVariant = () => (planButtons++ === 0 ? "primary" : "secondary");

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
      <View style={styles.card}>
        <Text style={styles.planHeading}>Today&apos;s plan</Text>
        {stats.plan.length === 0 ? (
          <Text style={styles.lockedLine}>All caught up — nothing due today.</Text>
        ) : (
          stats.plan.map((item, i) => {
            if (item.kind === "resume") {
              return (
                <PrimaryButton
                  variant={nextVariant()}
                  key={i}
                  title={resumeLabel}
                  onPress={() => {
                    if (stats.resumeMissionId) {
                      router.push({
                        pathname: "/player",
                        params: { mode: "mission", missionId: stats.resumeMissionId },
                      });
                    }
                  }}
                />
              );
            }
            if (item.kind === "reviews") {
              // one tap runs every due review as a single session; the list stays one link away
              return (
                <View key={i} style={styles.missionItem}>
                  <PrimaryButton
                    variant={nextVariant()}
                    title={`Clear ${stats.dueCount} review${stats.dueCount === 1 ? "" : "s"}`}
                    onPress={() => {
                      usePlayerStore.getState().startDrill();
                      router.push("/player");
                    }}
                  />
                  <Pressable
                    onPress={() => router.push("/review-queue")}
                    accessibilityRole="button"
                    accessibilityLabel="See the review list"
                    hitSlop={8}
                    style={styles.listLink}
                  >
                    <Text style={styles.listLinkText}>See the list</Text>
                  </Pressable>
                </View>
              );
            }
            if (item.kind === "drill") {
              return (
                <View key={i} style={styles.missionItem}>
                  <Text style={styles.subLabel}>Mixed review from earlier missions</Text>
                  <PrimaryButton
                    variant={nextVariant()}
                    title="Quick drill"
                    onPress={() => {
                      usePlayerStore.getState().startQuickDrill();
                      router.push("/player");
                    }}
                  />
                </View>
              );
            }
            if (item.kind === "mission") {
              const resolved = item.routeId ? missionByRoute[item.routeId] : null;
              // the resume CTA already owns this mission — never offer it twice
              if (!resolved || resolved.missionId === stats.resumeMissionId) return null;
              return (
                <View key={i} style={styles.missionItem}>
                  <Text style={styles.subLabel}>~6 minutes</Text>
                  <PrimaryButton
                    variant={nextVariant()}
                    title={resolved.title}
                    onPress={() =>
                      router.push({
                        pathname: "/player",
                        params: { mode: "mission", missionId: resolved.missionId },
                      })
                    }
                  />
                </View>
              );
            }
            if (item.kind === "mock") {
              return (
                <PrimaryButton
                  key={i}
                  variant={nextVariant()}
                  title="Sit a mock"
                  onPress={() => router.push("/mock")}
                />
              );
            }
            return null;
          })
        )}
      </View>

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
