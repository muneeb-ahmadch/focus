import { useQuery } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Badger } from "@/components/Badger";
import { MasteryBar } from "@/components/MasteryBar";
import { getRouteMissions, ROUTES } from "@/content";
import { getDb } from "@/db";
import { getMissionState, type MissionState } from "@/db/repo/missions";
import { getRouteState } from "@/db/repo/routes";
import { showDialog } from "@/components/AppDialog";
import { canOpenMission } from "@/lib/premium";
import { useDevStore } from "@/stores/devStore";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";
import { useMotion } from "@/theme/useMotion";

type IconName = ComponentProps<typeof Ionicons>["name"];
type NodeKind = "done" | "retry" | "current" | "locked" | "premium";

// Missions sit as stops along a winding road, zig-zagging down the screen.
const X_PATTERN = [0.5, 0.27, 0.73, 0.3, 0.7, 0.5, 0.27, 0.73];
const STEP_Y = 132;
const TOP_Y = 56;

function roadPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  let d = `M${points[0]!.x} ${points[0]!.y - 40}`;
  d += ` L${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const my = (a.y + b.y) / 2;
    d += ` C${a.x} ${my} ${b.x} ${my} ${b.x} ${b.y}`;
  }
  const last = points[points.length - 1]!;
  d += ` L${last.x} ${last.y + 50}`;
  return d;
}

function PulseRing(props: { size: number; color: string }) {
  const { reduce } = useMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.value = withRepeat(withTiming(1, { duration: 1800 }), -1, false);
  }, [reduce, v]);
  const anim = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - v.value),
    transform: [{ scale: 1 + 0.5 * v.value }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: props.size,
          height: props.size,
          borderRadius: props.size / 2,
          borderWidth: 4,
          borderColor: props.color,
        },
        anim,
      ]}
    />
  );
}

export default function RouteOverviewScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const window = useWindowDimensions();
  const [measured, setWidth] = useState(0);
  // first frame uses the window estimate; onLayout then gives the exact width
  const width = measured || Math.max(window.width - t.space.lg * 2, 320);
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const isPremium = usePremiumStore((s) => s.isPremium);
  const devOpenAll = useDevStore((s) => s.openAllMissions) && __DEV__;
  const route = ROUTES.find((r) => r.routeId === routeId);
  const { data } = useQuery({
    queryKey: ["route", routeId],
    queryFn: () => {
      const db = getDb();
      const missions = getRouteMissions(routeId!);
      return {
        state: getRouteState(db, routeId!),
        states: missions.map((m) => getMissionState(db, m.missionId)),
        missions,
      };
    },
    enabled: !!route,
  });

  if (!route) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: "Route" }} />
        <Text style={styles.notFound}>This route isn&apos;t available.</Text>
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: route.title }} />
      </View>
    );
  }

  const firstIncomplete = data.missions.findIndex(
    (_, i) => data.states[i]?.status !== "completed",
  );
  const weak = data.state?.weak_concept_count ?? 0;
  const due = data.state?.due_review_count ?? 0;

  const nodeFor = (state: MissionState | undefined, i: number): { kind: NodeKind; locked: boolean } => {
    const status = state?.status ?? "not_started";
    if (!canOpenMission(isPremium, routeId!, i)) return { kind: "premium", locked: true };
    if (status === "completed") return { kind: "done", locked: false };
    if (status === "failed_checkpoint") return { kind: "retry", locked: false };
    if (i === firstIncomplete) return { kind: "current", locked: false };
    return { kind: "locked", locked: true };
  };
  const look: Record<NodeKind, { bg: string; fg: string; icon: IconName }> = {
    done: { bg: t.colors.success, fg: t.colors.surface, icon: "checkmark" },
    retry: { bg: t.colors.danger, fg: t.colors.surface, icon: "refresh" },
    current: { bg: t.colors.primary, fg: t.colors.onPrimary, icon: "play" },
    locked: { bg: t.colors.lockedBg, fg: t.colors.textMuted, icon: "lock-closed" },
    premium: { bg: t.colors.lockedBg, fg: t.colors.accent, icon: "star" },
  };
  const points = data.missions.map((_, i) => ({
    x: (X_PATTERN[i % X_PATTERN.length] ?? 0.5) * width,
    y: TOP_Y + i * STEP_Y,
  }));
  const mapHeight = TOP_Y + Math.max(0, data.missions.length - 1) * STEP_Y + 110;
  const road = roadPath(points);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: route.title }} />
      <View style={styles.header}>
        <MasteryBar value={data.state?.mastery ?? 0} />
        <View style={styles.statsRow}>
          <Text style={styles.stat}>
            {data.state?.completed_missions ?? 0}/{data.missions.length} missions
          </Text>
          {weak > 0 ? (
            <Text style={styles.statWarn}>
              {weak} weak concept{weak === 1 ? "" : "s"}
            </Text>
          ) : null}
          {due > 0 ? (
            <Text style={styles.statWarn}>
              {due} review{due === 1 ? "" : "s"} due
            </Text>
          ) : null}
        </View>
      </View>

      <View
        style={[styles.map, { height: mapHeight }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={mapHeight} style={StyleSheet.absoluteFill}>
            <Path d={road} fill="none" stroke={t.colors.lockedBg} strokeWidth={38} strokeLinecap="round" />
            <Path
              d={road}
              fill="none"
              stroke={t.colors.primary}
              strokeWidth={3}
              strokeDasharray="12 12"
              strokeLinecap="round"
            />
          </Svg>
        ) : null}
        {width > 0
          ? data.missions.map((mission, i) => {
              const node = nodeFor(data.states[i], i);
              const l = look[node.kind];
              const p = points[i]!;
              const size = node.kind === "current" ? 76 : 64;
              const leftSide = p.x > width / 2;
              return (
                <View key={mission.missionId}>
                  {node.kind === "current" ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.badgerSpot,
                        // level with the node so he clears the label above and below
                        { top: p.y - 46, left: leftSide ? p.x - 140 : p.x + 60 },
                      ]}
                    >
                      <Badger size={76} />
                    </View>
                  ) : null}
                  <Pressable
                    onPress={() => {
                      if (node.kind === "premium") {
                        router.push({ pathname: "/premium", params: { trigger: "locked_mission" } });
                        return;
                      }
                      if (node.locked && !devOpenAll) {
                        const next = canOpenMission(isPremium, routeId!, firstIncomplete)
                          ? data.missions[firstIncomplete]
                          : undefined;
                        showDialog({
                          icon: "lock-closed",
                          title: `Mission ${i + 1} is locked`,
                          message: `Finish Mission ${firstIncomplete + 1} first. Missions open one at a time.`,
                          actions: next
                            ? [
                                {
                                  label: `Start Mission ${firstIncomplete + 1}`,
                                  onPress: () =>
                                    router.push({
                                      pathname: "/player",
                                      params: { mode: "mission", missionId: next.missionId },
                                    }),
                                },
                                { label: "Not now" },
                              ]
                            : undefined,
                        });
                        return;
                      }
                      router.push({
                        pathname: "/player",
                        params: { mode: "mission", missionId: mission.missionId },
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Mission ${i + 1}, ${mission.title}${
                      node.kind === "premium" ? ", part of Focus Lifetime" : ""
                    }`}
                    style={[
                      styles.node,
                      {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        left: p.x - size / 2,
                        top: p.y - size / 2,
                        backgroundColor: l.bg,
                      },
                    ]}
                  >
                    {node.kind === "current" ? <PulseRing size={size} color={t.colors.primary} /> : null}
                    <Ionicons name={l.icon} size={node.kind === "current" ? 32 : 26} color={l.fg} />
                  </Pressable>
                  <View
                    pointerEvents="none"
                    style={[styles.label, { left: p.x - 80, top: p.y + size / 2 + 6 }]}
                  >
                    <View style={styles.labelChip}>
                      <Text style={styles.labelKicker}>Mission {i + 1}</Text>
                      <Text
                        style={[styles.labelTitle, node.locked && styles.mutedText]}
                        numberOfLines={2}
                      >
                        {mission.title}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
          : null}
      </View>
    </ScrollView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.lg },
    notFound: { ...t.text(t.font.md), color: t.colors.textMuted, padding: t.space.xl },
    header: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      gap: t.space.md,
      boxShadow: t.shadow.card,
    },
    statsRow: { flexDirection: "row", gap: t.space.md },
    stat: { ...t.text(t.font.xs), color: t.colors.textMuted },
    statWarn: { ...t.text(t.font.xs, "bold"), color: t.colors.warning },
    map: { position: "relative" },
    node: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
      boxShadow: t.shadow.raised,
      borderWidth: 4,
      borderColor: t.colors.bg,
    },
    badgerSpot: { position: "absolute" },
    label: { position: "absolute", width: 160, alignItems: "center" },
    labelChip: {
      alignItems: "center",
      backgroundColor: t.colors.bg,
      borderRadius: t.radius.control,
      paddingHorizontal: t.space.sm,
      paddingVertical: 2,
    },
    labelKicker: {
      ...t.text(11, "bold"),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    labelTitle: { ...t.text(t.font.sm, "bold"), color: t.colors.text, textAlign: "center" },
    mutedText: { color: t.colors.textMuted },
  });
