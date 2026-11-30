import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Badger } from "@/components/Badger";
import { Confetti } from "@/components/motion";
import { PrimaryButton } from "@/components/PrimaryButton";
import { haptics } from "@/lib/haptics";
import { PREMIUM_BENEFITS } from "@/lib/premium";
import { type Theme } from "@/theme/tokens";
import { useThemedStyles } from "@/theme/useTheme";

export default function PremiumSuccessScreen() {
  const styles = useThemedStyles(makeStyles);

  useEffect(() => {
    haptics.celebrate();
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <View style={styles.body}>
        <Badger mood="celebrate" size={170} />
        <Text style={styles.title}>Everything&apos;s unlocked!</Text>
        <Text style={styles.lead}>Thanks for backing Focus. Here&apos;s what&apos;s yours now:</Text>
        <View style={styles.list}>
          {PREMIUM_BENEFITS.map((b) => (
            <Text key={b} style={styles.item}>
              • {b}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.footer}>
        <PrimaryButton title="Let's go" onPress={() => router.back()} />
      </View>
      <Confetti />
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    body: { flex: 1, justifyContent: "center", alignItems: "center", padding: t.space.xl, gap: t.space.md },
    title: { ...t.display(t.font.xxl, "extrabold"), color: t.colors.text, textAlign: "center" },
    lead: { ...t.text(t.font.md), color: t.colors.textMuted, textAlign: "center" },
    list: { alignSelf: "stretch", gap: t.space.xs, paddingHorizontal: t.space.md },
    item: { ...t.text(t.font.md, "bold"), color: t.colors.text },
    footer: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg },
  });
