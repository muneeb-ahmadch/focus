import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Band } from "@focus/engine";
import { Badger } from "@/components/Badger";
import { BandChip } from "@/components/BandChip";
import { MasteryBar } from "@/components/MasteryBar";
import { CountUp, Flicker, RiseIn } from "@/components/motion";
import { ReadinessRing } from "@/components/ReadinessRing";
import { TabScreen } from "@/components/TabScreen";
import { getDb } from "@/db";
import { getActivity } from "@/db/repo/activity";
import { formatHumanDay } from "@/lib/clock";
import { buildStats, testDateLine } from "@/lib/stats";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const UNLOCK_AT = 20;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

const BAND_LINE: Record<Band, string> = {
  low: "Every mission moves this up. Keep going.",
  medium: "Getting there. Reviews and mocks push you over.",
  high: "Test-ready territory. Keep it warm.",
};

const plural = (n: number, word: string) => ` ${word}${n === 1 ? "" : "s"}`;

export default function ProgressScreen() {
  const styles = useThemedStyles(makeStyles);
  const isPremium = usePremiumStore((s) => s.isPremium);
  const t = useTheme();
  const { data } = useQuery({
    queryKey: ["progress"],
    queryFn: () => {
      const db = getDb();
      const stats = buildStats(db);
      const activity = getActivity(db);
      return {
        stats,
        totals: {
          missions: activity.reduce((a, r) => a + r.missions_completed, 0),
          reviews: activity.reduce((a, r) => a + r.reviews_cleared, 0),
          answers: stats.scoredAnswers,
        },
      };
    },
  });
  if (!data) return <View style={styles.screen} />;
  const { stats, totals } = data;
  const { score, band, provisional } = stats.readiness;
  const breakdownLabel = isPremium ? "See breakdown" : "See your exact score";
  const openBreakdown = () =>
    isPremium
      ? router.push("/readiness")
      : router.push({ pathname: "/premium", params: { trigger: "readiness" } });

  // number and unit share one text node so a total never reads as a bare score
  const totalRows: { icon: IconName; color: string; bg: string; value: number; suffix: string; caption: string }[] = [
    { icon: "flash", color: t.colors.xp, bg: t.colors.primarySoft, value: stats.xpTotal, suffix: " XP", caption: "earned" },
    { icon: "flag", color: t.colors.success, bg: t.colors.successSoft, value: totals.missions, suffix: plural(totals.missions, "mission"), caption: "completed" },
    { icon: "refresh", color: t.colors.accent, bg: t.colors.accentSoft, value: totals.reviews, suffix: plural(totals.reviews, "review"), caption: "cleared" },
    { icon: "chatbubbles", color: t.colors.danger, bg: t.colors.dangerSoft, value: totals.answers, suffix: plural(totals.answers, "answer"), caption: "given" },
  ];
  const activeCount = stats.activeDotsLast14.filter(Boolean).length;

  return (
    <TabScreen title="Progress">
      <RiseIn>
        <View style={styles.card}>
          {score !== null && band !== null ? (
            <>
              <View style={styles.readinessRow}>
                <ReadinessRing score={score} band={band} hideScore={!isPremium} />
                <View style={styles.readinessInfo}>
                  <Text style={styles.cardLabel}>Readiness</Text>
                  <View style={styles.bandRow}>
                    <BandChip band={band} />
                    {provisional ? <Text style={styles.provisional}>Provisional</Text> : null}
                  </View>
                  <Text style={styles.muted}>{BAND_LINE[band]}</Text>
                </View>
              </View>
              <Pressable
                onPress={openBreakdown}
                accessibilityRole="button"
                accessibilityLabel={breakdownLabel}
                style={styles.linkRow}
              >
                <Text style={styles.linkText}>{breakdownLabel}</Text>
                <Ionicons name="chevron-forward" size={18} color={t.colors.accent} />
              </Pressable>
            </>
          ) : (
            <View style={styles.lockedRow}>
              <Badger mood="lookout" size={76} />
              <View style={styles.lockedInfo}>
                <Text style={styles.cardLabel}>Readiness</Text>
                <Text style={styles.lockedLine}>
                  Complete your first missions to unlock your readiness estimate.
                </Text>
                <MasteryBar value={Math.min(1, stats.scoredAnswers / UNLOCK_AT)} showLabel={false} />
                <Text style={styles.muted}>
                  {stats.scoredAnswers}/{UNLOCK_AT} answers
                </Text>
              </View>
            </View>
          )}
        </View>
      </RiseIn>

      {stats.daysToTest !== null ? (
        <RiseIn delay={60}>
          <View style={[styles.card, styles.testCard]}>
            <View style={[styles.iconCircle, { backgroundColor: t.colors.primarySoft }]}>
              <Ionicons name="calendar" size={20} color={t.colors.accent} />
            </View>
            <Text style={styles.testLine}>{testDateLine(stats.daysToTest)}</Text>
          </View>
        </RiseIn>
      ) : null}

      <RiseIn delay={120}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.streakTitle}>
              <Flicker size={20} color={t.colors.streak} />
              <Text style={styles.sectionTitle}>
                {stats.streak > 0 ? `${stats.streak}-day streak` : "Start a streak today"}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/activity")}
              accessibilityRole="button"
              accessibilityLabel="Open activity calendar"
              style={styles.linkRow}
            >
              <Text style={styles.linkText}>Calendar</Text>
              <Ionicons name="chevron-forward" size={18} color={t.colors.accent} />
            </Pressable>
          </View>
          <View style={styles.weeks}>
            <View style={styles.week}>
              {WEEKDAYS.map((d, i) => (
                <Text key={i} style={styles.weekday}>
                  {d}
                </Text>
              ))}
            </View>
            {stats.streakWeeks.map((week, w) => (
              <View key={w} style={styles.week}>
                {week.map((d) => (
                  <View
                    key={d.day}
                    style={styles.dayCell}
                    accessible
                    accessibilityLabel={`${formatHumanDay(d.day)}${d.active ? ', practised' : ''}${
                      d.isToday ? ', today' : ''
                    }`}
                  >
                    <View
                      style={[
                        styles.day,
                        d.active && styles.dayActive,
                        d.future && styles.dayFuture,
                        d.isToday && !d.active && styles.dayToday,
                      ]}
                    >
                      {/* no date numbers: next to the readiness score a bare number must never appear */}
                      {d.active ? (
                        <Ionicons name="flame" size={16} color={t.colors.surface} />
                      ) : d.isToday ? (
                        <View style={styles.todayDot} />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
          <Text style={styles.muted}>
            {activeCount === 0
              ? "Finish a mission or review to light up today."
              : `${activeCount} active ${activeCount === 1 ? "day" : "days"} in the last 2 weeks`}
          </Text>
        </View>
      </RiseIn>

      <RiseIn delay={180}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Totals</Text>
          {totalRows.map((row) => (
            <View key={row.icon} style={styles.totalRow}>
              <View style={[styles.iconCircle, { backgroundColor: row.bg }]}>
                <Ionicons name={row.icon} size={20} color={row.color} />
              </View>
              <CountUp value={row.value} suffix={row.suffix} style={styles.totalValue} />
              <Text style={styles.muted}>{row.caption}</Text>
            </View>
          ))}
        </View>
      </RiseIn>
    </TabScreen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    cardLabel: {
      ...t.text(t.font.xs, "bold"),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    readinessRow: { flexDirection: "row", alignItems: "center", gap: t.space.lg },
    readinessInfo: { flex: 1, gap: t.space.sm },
    bandRow: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
    provisional: { ...t.text(t.font.xs), color: t.colors.textMuted },
    muted: { ...t.text(t.font.sm), color: t.colors.textMuted },
    linkRow: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" },
    linkText: { ...t.text(t.font.sm, "bold"), color: t.colors.accent },
    lockedRow: { flexDirection: "row", alignItems: "center", gap: t.space.md },
    lockedInfo: { flex: 1, gap: t.space.sm },
    lockedLine: { ...t.text(t.font.sm), color: t.colors.text },
    testCard: { flexDirection: "row", alignItems: "center" },
    testLine: { ...t.text(t.font.md, "bold"), color: t.colors.text, flex: 1 },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    streakTitle: { flexDirection: "row", alignItems: "center", gap: t.space.sm, flexShrink: 1 },
    sectionTitle: { ...t.display(t.font.md, "bold"), color: t.colors.text },
    weeks: { gap: t.space.sm },
    week: { flexDirection: "row" },
    weekday: {
      flex: 1,
      textAlign: "center",
      ...t.text(t.font.xs, "bold"),
      color: t.colors.textMuted,
    },
    dayCell: { flex: 1, alignItems: "center" },
    day: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.lockedBg,
      alignItems: "center",
      justifyContent: "center",
    },
    dayActive: { backgroundColor: t.colors.streak },
    dayFuture: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: t.colors.border, borderStyle: "dashed" },
    dayToday: { backgroundColor: "transparent", borderWidth: 2, borderColor: t.colors.primary },
    todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.primary },
    totalRow: { flexDirection: "row", alignItems: "center", gap: t.space.md },
    totalValue: { ...t.display(t.font.lg, "bold"), color: t.colors.text },
  });
