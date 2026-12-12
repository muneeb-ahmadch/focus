import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badger } from "@/components/Badger";
import { MasteryBar } from "@/components/MasteryBar";
import { NextUpCard } from "@/components/NextUpCard";
import { Confetti, CountUp, Flicker, RiseIn } from "@/components/motion";
import { PrimaryButton } from "@/components/PrimaryButton";
import { getMission } from "@/content";
import { getDb } from "@/db";
import { haptics } from "@/lib/haptics";
import { getMeta } from "@/db/repo/meta";
import { openAutoOffer } from "@/lib/premiumOffer";
import { requestPermissionOnce } from "@/notifications/scheduler";
import { usePlayerStore } from "@/stores/playerStore";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

export default function MissionCompleteRoute() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const params = useLocalSearchParams<{
    missionId?: string;
    score?: string;
    streak?: string;
    milestone?: string;
    masteryBefore?: string;
    masteryAfter?: string;
    newReviews?: string;
    missed?: string;
    xp?: string;
    repaired?: string;
  }>();

  const score = Number(params.score ?? 0);
  const repaired = params.repaired === "1";
  const streak = Number(params.streak ?? 0);
  const milestone = params.milestone ? Number(params.milestone) : null;
  const masteryBefore = Number(params.masteryBefore ?? 0);
  const masteryAfter = Number(params.masteryAfter ?? 0);
  const newReviews = Number(params.newReviews ?? 0);
  const missed = (params.missed ?? "").split(",").filter(Boolean);
  const xp = Number(params.xp ?? 0);
  const missionTitle = params.missionId ? getMission(params.missionId)?.title : undefined;

  const navGuardRef = useRef(false);
  const guardedNav = (fn: () => void) => {
    if (navGuardRef.current) return;
    navGuardRef.current = true;
    fn();
  };
  const onFixThemNow = () =>
    guardedNav(() => {
      usePlayerStore.getState().startDrill(missed);
      router.replace("/player");
    });
  // finishing Route 1 or reaching a 7-day streak happens here: offer once, on the way home
  const goHome = () =>
    guardedNav(() => {
      router.replace("/(tabs)");
      openAutoOffer(getDb(), usePremiumStore.getState().isPremium, 400);
    });
  const onLater = goHome;
  const onContinue = goHome;

  useEffect(() => {
    haptics.celebrate();
  }, []);

  useEffect(() => {
    const db = getDb();
    if (getMeta(db, "notif_asked") !== "1") {
      const timer = setTimeout(() => {
        void requestPermissionOnce(db);
      }, 1000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <Badger mood="celebrate" size={170} />
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>Mission complete!</Text>
          {missionTitle ? <Text style={styles.subtitle}>{missionTitle}</Text> : null}
        </View>

        <View style={styles.tiles}>
          <RiseIn delay={150} style={styles.tile}>
            <Ionicons name="flash" size={24} color={t.colors.xp} />
            <CountUp value={xp} style={styles.tileValue} />
            <Text style={styles.tileLabel}>XP earned</Text>
          </RiseIn>
          <RiseIn delay={250} style={styles.tile}>
            <Ionicons name="checkmark-circle" size={24} color={t.colors.success} />
            <Text style={styles.tileValue}>{Math.round(score * 5)}/5</Text>
            <Text style={styles.tileLabel}>{repaired ? "Repaired" : "Checkpoint"}</Text>
          </RiseIn>
          <RiseIn delay={350} style={styles.tile}>
            <Flicker size={24} color={t.colors.streak} />
            <Text style={styles.tileValue}>{milestone ?? streak}</Text>
            <Text style={styles.tileLabel}>{milestone !== null ? "day milestone!" : "day streak"}</Text>
          </RiseIn>
        </View>

        <RiseIn delay={450} style={styles.masteryBlock}>
          <Text style={styles.masteryLabel}>Route mastery</Text>
          <MasteryBar value={masteryAfter} animateFrom={masteryBefore} />
        </RiseIn>

        {newReviews > 0 ? (
          <Text style={styles.reviewLine}>
            {repaired
              ? `${newReviews === 1 ? "This" : "These"} ${newReviews} concept${
                  newReviews === 1 ? " is" : "s are"
                } in tomorrow's review`
              : `${newReviews} item${newReviews === 1 ? "" : "s"} added to review`}
          </Text>
        ) : null}

        <RiseIn delay={550}>
          <NextUpCard quiet={newReviews > 0} onLeave={() => (navGuardRef.current = true)} />
        </RiseIn>
      </ScrollView>

      {newReviews > 0 ? (
        <View style={styles.actions}>
          <PrimaryButton title="Fix them now" onPress={onFixThemNow} />
          <PrimaryButton title="Later" variant="secondary" onPress={onLater} />
        </View>
      ) : (
        <View style={styles.actions}>
          <PrimaryButton title="Continue" onPress={onContinue} />
        </View>
      )}
      <Confetti />
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    body: { flexGrow: 1, justifyContent: "center", padding: t.space.xl, gap: t.space.xl },
    hero: { alignItems: "center" },
    titleBlock: { alignItems: "center", gap: t.space.xs },
    title: { ...t.display(t.font.xxl, "extrabold"), color: t.colors.text, textAlign: "center" },
    subtitle: { ...t.text(t.font.md), color: t.colors.textMuted, textAlign: "center" },
    tiles: { flexDirection: "row", gap: t.space.sm },
    tile: {
      flex: 1,
      alignItems: "center",
      gap: 2,
      paddingVertical: t.space.md,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
    },
    tileValue: { ...t.display(t.font.lg, "extrabold"), color: t.colors.text },
    tileLabel: { ...t.text(t.font.xs), color: t.colors.textMuted, textAlign: "center" },
    masteryBlock: { gap: t.space.sm },
    masteryLabel: { ...t.text(t.font.sm, "bold"), color: t.colors.text },
    reviewLine: { ...t.text(t.font.sm), color: t.colors.textMuted, textAlign: "center" },
    actions: { gap: t.space.sm, paddingHorizontal: t.space.xl, paddingBottom: t.space.lg },
  });
