import { Ionicons } from "@expo/vector-icons";
import { useEffect, type ComponentProps } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { create } from "zustand";
import { PrimaryButton } from "@/components/PrimaryButton";
import { type Theme } from "@/theme/tokens";
import { useMotion } from "@/theme/useMotion";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type DialogAction = {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "danger";
};

export type DialogSpec = {
  title: string;
  message?: string;
  icon?: IconName;
  tone?: "neutral" | "success" | "danger";
  actions?: DialogAction[];
};

const useDialogStore = create<{ dialog: DialogSpec | null }>(() => ({ dialog: null }));

// In-app replacement for the native Alert: Night Drive styling, same call shape everywhere.
export function showDialog(spec: DialogSpec) {
  useDialogStore.setState({ dialog: spec });
}

export function hideDialog() {
  useDialogStore.setState({ dialog: null });
}

export function AppDialogHost() {
  const dialog = useDialogStore((s) => s.dialog);
  if (!dialog) return null;
  return <Dialog spec={dialog} />;
}

function Dialog({ spec }: { spec: DialogSpec }) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const { reduce } = useMotion();
  const fade = useSharedValue(reduce ? 1 : 0);
  const pop = useSharedValue(reduce ? 1 : 0.92);
  const actions = spec.actions?.length ? spec.actions : [{ label: "OK" }];

  useEffect(() => {
    if (reduce) return;
    fade.set(withTiming(1, { duration: t.motion.fast, easing: Easing.out(Easing.cubic) }));
    pop.set(withSpring(1, t.motion.spring.pop));
  }, [fade, pop, reduce, t]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      hideDialog();
      return true;
    });
    return () => sub.remove();
  }, []);

  const backdrop = useAnimatedStyle(() => ({ opacity: fade.value }));
  const card = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: pop.value }] }));

  const tone = spec.tone ?? "neutral";
  const badgeBg = tone === "success" ? t.colors.successSoft : tone === "danger" ? t.colors.dangerSoft : t.colors.primarySoft;
  const badgeFg = tone === "success" ? t.colors.success : tone === "danger" ? t.colors.danger : t.colors.accent;

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={hideDialog}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
      </Animated.View>
      <View style={styles.center} pointerEvents="box-none">
        <Animated.View style={[styles.card, card]} accessibilityRole="alert">
          {spec.icon ? (
            <View style={[styles.badge, { backgroundColor: badgeBg }]}>
              <Ionicons name={spec.icon} size={30} color={badgeFg} />
            </View>
          ) : null}
          <Text style={styles.title} accessibilityRole="header">
            {spec.title}
          </Text>
          {spec.message ? <Text style={styles.message}>{spec.message}</Text> : null}
          <View style={styles.actions}>
            {actions.map((a, i) => (
              <PrimaryButton
                key={a.label}
                title={a.label}
                variant={a.variant ?? (i === 0 ? "primary" : "secondary")}
                onPress={() => {
                  hideDialog();
                  a.onPress?.();
                }}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { backgroundColor: t.colors.overlay },
    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: t.space.xl },
    card: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: t.colors.surface,
      borderRadius: t.corner.sheet,
      padding: t.space.xl,
      alignItems: "center",
      gap: t.space.md,
      boxShadow: t.shadow.sheet,
    },
    badge: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    title: { ...t.display(t.font.lg, "extrabold"), color: t.colors.text, textAlign: "center" },
    message: { ...t.text(t.font.md), color: t.colors.textMuted, textAlign: "center" },
    actions: { alignSelf: "stretch", gap: t.space.sm, marginTop: t.space.sm },
  });
