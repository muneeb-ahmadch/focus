import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { showDialog } from "@/components/AppDialog";
import { TabScreen } from "@/components/TabScreen";
import { usePremiumStore } from "@/stores/premiumStore";
import { type Theme } from "@/theme/tokens";
import { useThemedStyles, useTheme } from "@/theme/useTheme";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Row = {
  label: string;
  hint: string;
  icon: IconName;
  route?: string;
  onPress?: () => void;
  danger?: boolean;
};

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Your plan",
    rows: [
      { label: "Schedule", hint: "Study days and daily time", icon: "time", route: "/settings/schedule" },
      { label: "Test date", hint: "When you sit your theory test", icon: "calendar", route: "/settings/test-date" },
    ],
  },
  {
    title: "Preferences",
    rows: [
      { label: "Audio", hint: "Read-aloud and voice", icon: "volume-high", route: "/settings/audio" },
      { label: "Accessibility", hint: "Text, contrast and motion", icon: "accessibility", route: "/settings/accessibility" },
    ],
  },
  {
    title: "Progress",
    rows: [{ label: "Activity", hint: "Your streak and XP calendar", icon: "flame", route: "/activity" }],
  },
  {
    title: "Data",
    rows: [
      { label: "Reset app", hint: "Delete all progress on this phone", icon: "trash", route: "/settings/reset", danger: true },
    ],
  },
];

export default function ProfileScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const version = Constants.expoConfig?.version ?? "";
  const isPremium = usePremiumStore((s) => s.isPremium);
  const preview = usePremiumStore((s) => s.providerKind === "preview");
  const [restoring, setRestoring] = useState(false);

  const onRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    const result = await usePremiumStore.getState().restore();
    setRestoring(false);
    if (result === "restored")
      showDialog({ icon: "star", tone: "success", title: "Restored", message: "Focus Lifetime is unlocked on this phone." });
    else if (result === "nothing")
      showDialog({ icon: "search", title: "Nothing to restore", message: "We couldn't find an earlier purchase on this account." });
    else
      showDialog({
        icon: "cloud-offline",
        tone: "danger",
        title: "Couldn't restore",
        message: preview
          ? "Restoring only works in the installed app, not in Expo Go."
          : "Couldn't reach the store. Check your connection and try again.",
      });
  };

  const lifetime: { title: string; rows: Row[] } = {
    title: "Focus Lifetime",
    rows: isPremium
      ? [{ label: "Unlocked", hint: "Every route, unlimited mocks, full readiness", icon: "star" }]
      : [
          {
            label: "Unlock everything",
            hint: "All routes, unlimited mocks, exact readiness",
            icon: "star",
            route: "/premium?trigger=profile",
          },
          {
            label: restoring ? "Checking…" : "Restore purchase",
            hint: "Bought Focus before? Get it back here",
            icon: "refresh",
            onPress: () => void onRestore(),
          },
        ],
  };

  return (
    <TabScreen title="Profile">
      {[lifetime, ...SECTIONS].map((section) => (
        <View key={section.title} style={styles.section}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <View style={styles.group}>
            {section.rows.map((row, i) => {
              const fg = row.danger ? t.colors.danger : t.colors.accent;
              return (
                <Pressable
                  key={row.label}
                  style={({ pressed }) => [
                    styles.row,
                    i > 0 && styles.rowDivider,
                    pressed && styles.rowPressed,
                    // round the pressed highlight to the card instead of clipping (clipping hides the shadow)
                    i === 0 && styles.rowFirst,
                    i === section.rows.length - 1 && styles.rowLast,
                  ]}
                  accessibilityRole={row.route || row.onPress ? "button" : "text"}
                  disabled={!row.route && !row.onPress}
                  onPress={() => {
                    if (row.onPress) row.onPress();
                    else if (row.route) router.push(row.route);
                  }}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: row.danger ? t.colors.dangerSoft : t.colors.primarySoft },
                    ]}
                  >
                    <Ionicons name={row.icon} size={20} color={fg} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowLabel, row.danger && styles.dangerLabel]}>{row.label}</Text>
                    <Text style={styles.rowHint}>{row.hint}</Text>
                  </View>
                  {row.route ? (
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={row.danger ? t.colors.danger : t.colors.textMuted}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      {version ? <Text style={styles.version}>Focus v{version}</Text> : null}
    </TabScreen>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: t.space.sm },
    sectionTitle: {
      ...t.text(t.font.xs, "bold"),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: "uppercase",
      paddingHorizontal: t.space.xs,
    },
    group: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: t.space.md,
      paddingHorizontal: t.space.lg,
      paddingVertical: t.space.md,
      minHeight: 64,
    },
    rowDivider: { borderTopWidth: 1, borderTopColor: t.colors.border },
    rowPressed: { backgroundColor: t.colors.lockedBg },
    rowFirst: { borderTopLeftRadius: t.radius.card, borderTopRightRadius: t.radius.card },
    rowLast: { borderBottomLeftRadius: t.radius.card, borderBottomRightRadius: t.radius.card },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    rowText: { flex: 1, gap: 2 },
    rowLabel: { ...t.text(t.font.md, "bold"), color: t.colors.text },
    rowHint: { ...t.text(t.font.xs), color: t.colors.textMuted },
    dangerLabel: { color: t.colors.danger },
    version: {
      ...t.text(t.font.xs),
      color: t.colors.textMuted,
      textAlign: "center",
      marginTop: t.space.sm,
    },
  });
