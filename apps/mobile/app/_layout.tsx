import { AtkinsonHyperlegible_400Regular } from "@expo-google-fonts/atkinson-hyperlegible/400Regular";
import { AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible/700Bold";
import { BricolageGrotesque_600SemiBold } from "@expo-google-fonts/bricolage-grotesque/600SemiBold";
import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { router, Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, useColorScheme, View } from "react-native";
import { AppDialogHost } from "@/components/AppDialog";
import { BootError } from "@/components/BootError";
import { SplashIntro } from "@/components/SplashIntro";
import { getDb, initDb } from "@/db";
import { getProfile } from "@/db/repo/profile";
import { bootAnalytics } from "@/lib/analytics";
import { queryClient } from "@/lib/queryClient";
import { initNarrationVoice } from "@/lib/speech";
import { warmImages } from "@/lib/warmImages";
import { BENNY_ART } from "@/mascot/art";
import { rescheduleAll } from "@/notifications/scheduler";
import { usePremiumStore } from "@/stores/premiumStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTheme } from "@/theme/useTheme";

// keep the native splash up until the intro animation has drawn its first frame
void SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const segments = useSegments();
  const t = useTheme();
  const { data: profile, isPending } = useQuery({
    queryKey: ["profile"],
    queryFn: () => getProfile(getDb()) ?? null,
  });
  const first: string = segments[0] ?? "";
  const needsOnboarding = !isPending && !profile && first !== "onboarding";
  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding]);
  if (isPending) return null;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: t.colors.bg },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        headerTitleStyle: { ...t.display(t.font.md, "bold"), color: t.colors.text },
        headerTintColor: t.colors.text,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen
        name="player"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="mission-complete"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen name="route/[routeId]" options={{ title: "" }} />
      <Stack.Screen name="settings/accessibility" options={{ title: "Accessibility" }} />
      <Stack.Screen name="settings/schedule" options={{ title: "Schedule" }} />
      <Stack.Screen name="settings/test-date" options={{ title: "Test date" }} />
      <Stack.Screen name="settings/audio" options={{ title: "Audio" }} />
      <Stack.Screen name="settings/reset" options={{ title: "Reset app" }} />
      <Stack.Screen name="activity" options={{ title: "Activity" }} />
      <Stack.Screen name="plan" options={{ title: "Your plan" }} />
      <Stack.Screen
        name="practice/config"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="practice/mini-mock"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="premium"
        options={{ headerShown: false, presentation: "modal" }}
      />
      <Stack.Screen
        name="premium-success"
        options={{ headerShown: false, presentation: "modal", gestureEnabled: false }}
      />
      <Stack.Screen name="review-queue" options={{ title: "Review queue" }} />
      <Stack.Screen name="readiness" options={{ title: "Readiness" }} />
      <Stack.Screen
        name="mock/index"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="mock/runner"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="mock/review"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="mock/results"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="mock/mistakes"
        options={{ headerShown: false, gestureEnabled: false }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [bootFailed, setBootFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [intro, setIntro] = useState(true);
  const scheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  useEffect(() => {
    let cancelled = false;
    initDb()
      .then(() => {
        if (cancelled) return;
        useSettingsStore.getState().hydrate();
        usePremiumStore.getState().hydrate();
        void usePremiumStore.getState().connect();
        bootAnalytics();
        setReady(true); // open + migrate + sync route content + settings before first render
      })
      .catch(() => {
        if (!cancelled) setBootFailed(true); // corrupt/locked DB: show recovery, not a blank splash
      });
    void initNarrationVoice();
    // Benny appears on most screens; load every pose while the intro plays, not on first show
    warmImages(Object.values(BENNY_ART).map((art) => art.source));
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void rescheduleAll(getDb());
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [attempt]);

  // a font that fails to load falls back to the system face rather than blocking boot
  const fontsReady = fontsLoaded || !!fontError;
  const appReady = ready && fontsReady;
  return (
    <View style={{ flex: 1 }}>
      {bootFailed ? (
        <BootError
          onRetry={() => {
            setBootFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : appReady ? (
        <QueryClientProvider client={queryClient}>
          <Gate />
          <AppDialogHost />
          <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        </QueryClientProvider>
      ) : null}
      {intro && fontsReady ? (
        <SplashIntro canFinish={appReady || bootFailed} onDone={() => setIntro(false)} />
      ) : null}
    </View>
  );
}
