import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badger } from "@/components/Badger";
import { PrimaryButton } from "@/components/PrimaryButton";
import { CloseButton } from "@/components/ScreenIntro";
import { getDb } from "@/db";
import { markAutoTriggerShown } from "@/db/repo/premium";
import { now } from "@/lib/clock";
import {
  AUTO_TRIGGERS,
  PAYWALL_COPY,
  PREMIUM_BENEFITS,
  type AutoTrigger,
  type PaywallTrigger,
} from "@/lib/premium";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

const isTrigger = (v: string | undefined): v is PaywallTrigger => !!v && v in PAYWALL_COPY;

export default function PremiumGateSheet() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const params = useLocalSearchParams<{ trigger?: string }>();
  const trigger: PaywallTrigger = isTrigger(params.trigger) ? params.trigger : "profile";
  const copy = PAYWALL_COPY[trigger];
  const isPremium = usePremiumStore((s) => s.isPremium);
  const price = usePremiumStore((s) => s.price);
  const preview = usePremiumStore((s) => s.providerKind === "preview");
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [priceTried, setPriceTried] = useState(price !== null);
  const doneRef = useRef(false);

  useEffect(() => {
    if ((AUTO_TRIGGERS as readonly string[]).includes(trigger)) {
      markAutoTriggerShown(getDb(), trigger as AutoTrigger, now().toISOString());
    }
  }, [trigger]);

  useEffect(() => {
    if (price !== null) return;
    void usePremiumStore
      .getState()
      .refreshPrice()
      .finally(() => setPriceTried(true));
  }, [price]);

  // also covers an approval (Ask to Buy, a slow card) landing while this is open
  useEffect(() => {
    if (!isPremium || doneRef.current) return;
    doneRef.current = true;
    router.replace("/premium-success");
  }, [isPremium]);

  const onBuy = async () => {
    if (busy) return;
    setBusy("buy");
    setMessage(null);
    const result = await usePremiumStore.getState().buy();
    setBusy(null);
    if (result.status === "pending") {
      setMessage("Waiting for the payment to be approved. Focus unlocks as soon as it is.");
    } else if (result.status === "failed") {
      setMessage(result.message || "Something went wrong. You haven't been charged.");
    }
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy("restore");
    setMessage(null);
    const result = await usePremiumStore.getState().restore();
    setBusy(null);
    if (result === "nothing") setMessage("We couldn't find an earlier purchase on this account.");
    if (result === "unavailable") {
      setMessage(
        preview
          ? "Restoring only works in the installed app, not in Expo Go."
          : "Couldn't reach the store. Check your connection and try again.",
      );
    }
  };

  const priceLabel = price
    ? `Unlock for ${price}`
    : priceTried
      ? "Price unavailable"
      : "Loading price…";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <CloseButton />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <Badger mood={trigger === "route1_complete" || trigger === "streak_7" ? "celebrate" : "hero"} size={130} />
        </View>
        <Text style={styles.kicker}>Focus Lifetime</Text>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.lead}>{copy.body}</Text>

        <View style={styles.card}>
          {PREMIUM_BENEFITS.map((b) => (
            <View key={b} style={styles.benefit}>
              <View style={styles.tick}>
                <Ionicons name="checkmark" size={16} color={t.colors.onPrimary} />
              </View>
              <Text style={styles.benefitText}>{b}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.small}>One payment. Yours to keep. No subscription.</Text>
        {preview ? (
          <Text style={styles.small}>Test mode: no real payment happens in Expo Go.</Text>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {message ? (
          <Text style={styles.message} accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        <PrimaryButton
          title={busy === "buy" ? "Opening the store…" : priceLabel}
          onPress={() => void onBuy()}
          disabled={!price || busy !== null}
        />
        {!price && priceTried ? (
          <PrimaryButton
            title="Try again"
            variant="secondary"
            onPress={() => {
              setPriceTried(false);
              void usePremiumStore
                .getState()
                .refreshPrice()
                .finally(() => setPriceTried(true));
            }}
          />
        ) : null}
        <Pressable
          onPress={() => void onRestore()}
          disabled={busy !== null}
          accessibilityRole="button"
          hitSlop={8}
          style={styles.restore}
        >
          <Text style={styles.restoreText}>
            {busy === "restore" ? "Checking…" : "Restore purchase"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    body: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg, gap: t.space.md },
    hero: { alignItems: "center" },
    kicker: {
      ...t.text(t.font.xs, "bold"),
      color: t.colors.accent,
      letterSpacing: 1,
      textTransform: "uppercase",
      textAlign: "center",
    },
    title: { ...t.display(t.font.xl, "extrabold"), color: t.colors.text, textAlign: "center" },
    lead: { ...t.text(t.font.md), color: t.colors.textMuted, textAlign: "center" },
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
      marginTop: t.space.sm,
    },
    benefit: { flexDirection: "row", alignItems: "center", gap: t.space.md },
    tick: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    benefitText: { ...t.text(t.font.md, "bold"), color: t.colors.text, flex: 1 },
    small: { ...t.text(t.font.sm), color: t.colors.textMuted, textAlign: "center" },
    footer: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg, gap: t.space.sm },
    message: { ...t.text(t.font.sm), color: t.colors.text, textAlign: "center" },
    restore: { alignSelf: "center", paddingVertical: t.space.sm },
    restoreText: { ...t.text(t.font.sm, "bold"), color: t.colors.accent },
  });
