import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badger } from "@/components/Badger";
import { PlayerProgressBar } from "@/components/player/PlayerProgressBar";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScheduleFields } from "@/components/ScheduleFields";
import { SettingRow } from "@/components/SettingRow";
import { TestDatePicker } from "@/components/TestDatePicker";
import { getDb } from "@/db";
import { createProfile, getProfile } from "@/db/repo/profile";
import { flush, track } from "@/lib/analytics";
import { addDaysLocal, diffDaysLocal, todayLocal } from "@/lib/clock";
import { queryClient } from "@/lib/queryClient";
import { useSettingsStore } from "@/stores/settingsStore";
import { PlanInsightCard } from "@/components/PlanInsightCard";
import { PlanSummary, PlanWeek } from "@/components/PlanParts";
import { planFor, planInsight } from "@/lib/studyPlan";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

const PITCH = [
  { icon: "map" as const, text: "Learn through route missions, not question dumps" },
  { icon: "refresh" as const, text: "Fix the mistakes that keep costing you marks" },
  { icon: "trending-up" as const, text: "Know when you're actually ready for the test" },
];

type OnboardingStep = "welcome" | "date" | "schedule" | "plan" | "accessibility";

export default function OnboardingScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const tomorrow = addDaysLocal(todayLocal(), 1);
  const [step, setStep] = useState<OnboardingStep>("welcome");
  const [testDate, setTestDate] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(10);
  const [studyDays, setStudyDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [autoPlayAudio, setAutoPlayAudio] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [dyslexiaFont, setDyslexiaFont] = useState(false);

  const started = useRef(false);

  const toggleDay = (day: number) => {
    setStudyDays((days) =>
      days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b),
    );
  };

  const start = () => {
    if (!testDate || started.current) return;
    started.current = true;
    createProfile(getDb(), {
      testDate,
      dailyMinutesTarget: minutes,
      studyDays,
      accessibility: { autoPlayAudio, reduceMotion, highContrast, dyslexiaFont },
    });
    track('onboarding_completed');
    void flush();
    useSettingsStore.getState().hydrate();
    // seed the cache before navigating so the Gate doesn't bounce back here
    // while the invalidated profile query is still refetching
    queryClient.setQueryData(["profile"], getProfile(getDb()) ?? null);
    void queryClient.invalidateQueries();
    router.replace("/(tabs)");
  };

  // the three set-up steps share a frame: back + progress up top, footer pinned
  const frame = (
    index: number,
    backTo: OnboardingStep,
    headline: string,
    sub: string,
    body: ReactNode,
    footer: ReactNode,
  ) => (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setStep(backTo)}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={18} color={t.colors.text} />
          <Text style={styles.backLink}>Back</Text>
        </Pressable>
        <View style={styles.progress}>
          <PlayerProgressBar progress={index / 4} />
        </View>
        <Text style={styles.stepCount}>{index}/4</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headline}>{headline}</Text>
        <Text style={styles.sub}>{sub}</Text>
        {body}
      </ScrollView>
      <View style={styles.footer}>{footer}</View>
    </SafeAreaView>
  );

  if (step === "welcome") {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.welcomeBody}>
          <Badger pose="drive" size={150} />
          <Text style={styles.headline}>Pass your theory test with judgment, not memorisation</Text>
          <View style={styles.pitchList}>
            {PITCH.map((p) => (
              <View key={p.text} style={styles.pitchRow}>
                <View style={styles.pitchIcon}>
                  <Ionicons name={p.icon} size={18} color={t.colors.onPrimary} />
                </View>
                <Text style={styles.pitchItem}>{p.text}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.footer}>
          <PrimaryButton title="Get started" onPress={() => setStep("date")} />
        </View>
      </SafeAreaView>
    );
  }

  if (step === "schedule") {
    return frame(
      2,
      "date",
      "Set your study rhythm",
      "Short, regular sessions beat cramming.",
      <ScheduleFields
        minutes={minutes}
        onMinutes={setMinutes}
        studyDays={studyDays}
        onToggleDay={toggleDay}
      />,
      <>
        {studyDays.length === 0 ? (
          <Text style={styles.hint}>Pick at least one study day</Text>
        ) : null}
        <PrimaryButton
          title="Continue"
          onPress={() => studyDays.length > 0 && setStep("plan")}
          disabled={studyDays.length === 0}
        />
      </>,
    );
  }

  if (step === "plan" && testDate) {
    const plan = planFor(getDb(), { testDate, minutesPerDay: minutes, studyDays });
    const today = todayLocal();
    const daysToTest = diffDaysLocal(today, testDate);
    return frame(
      3,
      "schedule",
      "Here's your plan",
      "Focus sets your tasks for each day. You just open the app and press Start.",
      <View style={styles.settingsGroup}>
        <PlanInsightCard
          insight={planInsight(plan.fit, daysToTest, today)}
          fit={plan.fit}
          onMinutes={setMinutes}
          onEveryDay={() => setStudyDays([1, 2, 3, 4, 5, 6, 7])}
          onChangeDate={() => setStep("date")}
        />
        <PlanSummary plan={plan} today={today} />
        <PlanWeek plan={plan} today={today} />
      </View>,
      <PrimaryButton title="Continue" onPress={() => setStep("accessibility")} />,
    );
  }

  if (step === "accessibility") {
    return frame(
      4,
      "plan",
      "Make it yours",
      "You can change these any time in Profile.",
      <View style={styles.settingsGroup}>
        <SettingRow
          label="Auto-play audio"
          icon="volume-high"
          description="Read each card aloud as it appears"
          value={autoPlayAudio}
          onToggle={setAutoPlayAudio}
        />
        <SettingRow
          label="Reduce motion"
          icon="pause-circle"
          description="Minimise animations"
          value={reduceMotion}
          onToggle={setReduceMotion}
        />
        <SettingRow
          label="High contrast"
          icon="contrast"
          description="Stronger colours for readability"
          value={highContrast}
          onToggle={setHighContrast}
        />
        <SettingRow
          label="Dyslexia-friendly text"
          icon="text"
          description="Wider spacing and taller lines"
          value={dyslexiaFont}
          onToggle={setDyslexiaFont}
        />
      </View>,
      <PrimaryButton title="Start" onPress={start} />,
    );
  }

  return frame(
    1,
    "welcome",
    "When is your theory test?",
    "We'll pace your missions and reviews so you're ready on the day.",
    <View style={styles.pickerWrap}>
      <TestDatePicker value={testDate ?? tomorrow} min={tomorrow} onChange={setTestDate} />
    </View>,
    <>
      {!testDate ? <Text style={styles.hint}>Pick your test date to continue</Text> : null}
      <PrimaryButton
        title="Continue"
        onPress={() => testDate && setStep("schedule")}
        disabled={!testDate}
      />
    </>,
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    welcomeBody: { flex: 1, justifyContent: "center", gap: t.space.xl, paddingHorizontal: t.space.xl },
    pitchList: { gap: t.space.md },
    pitchRow: { flexDirection: "row", alignItems: "center", gap: t.space.md },
    pitchIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    pitchItem: { ...t.text(t.font.md), color: t.colors.text, lineHeight: 24, flex: 1 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.space.md,
      paddingHorizontal: t.space.lg,
      paddingVertical: t.space.sm,
    },
    backButton: { flexDirection: "row", alignItems: "center", gap: 2 },
    backLink: { ...t.text(t.font.sm, "bold"), color: t.colors.text },
    progress: { flex: 1, flexDirection: "row" },
    stepCount: { ...t.text(t.font.xs, "bold"), color: t.colors.textMuted },
    scroll: { flex: 1 },
    scrollContent: { padding: t.space.xl, paddingTop: t.space.lg, gap: t.space.md },
    headline: { ...t.display(t.font.xxl, "extrabold"), color: t.colors.text },
    sub: { ...t.text(t.font.md), color: t.colors.textMuted, marginBottom: t.space.sm },
    pickerWrap: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.sm,
    },
    footer: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg, gap: t.space.sm },
    hint: { ...t.text(t.font.sm, "bold"), color: t.colors.textMuted, textAlign: "center" },
    settingsGroup: { gap: t.space.md },
  });
