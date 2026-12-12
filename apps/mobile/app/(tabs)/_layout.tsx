import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ComponentProps } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONT_FAMILY } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

type IconName = ComponentProps<typeof Ionicons>["name"];

const TABS: {
  name: string;
  title: string;
  icon: IconName;
  iconActive: IconName;
}[] = [
  { name: "index", title: "Home", icon: "home-outline", iconActive: "home" },
  { name: "learn", title: "Learn", icon: "map-outline", iconActive: "map" },
  { name: "practice", title: "Practice", icon: "barbell-outline", iconActive: "barbell" },
  { name: "progress", title: "Progress", icon: "stats-chart-outline", iconActive: "stats-chart" },
  { name: "profile", title: "Profile", icon: "person-circle-outline", iconActive: "person-circle" },
];

export default function TabsLayout() {
  const t = useTheme();
  // Android draws edge to edge, so the bar must sit above the phone's own home/back buttons
  const inset = useSafeAreaInsets().bottom;
  // Android's ◁ ○ ||| bar has no gap of its own (unlike iPhone's home line), so add breathing room
  // (also when Android isn't edge to edge and the inset is 0, the labels would otherwise touch that bar)
  const bottom = Platform.OS === "android" ? inset + 12 : Math.max(inset, 8);
  // Which tab is on screen; null while a stack screen (player, settings…) covers the tabs.
  const [focused, setFocused] = useState<string | null>(null);
  return (
    <>
      {/* Home sits on a navy band in every theme, so its clock/battery must be light.
        Declarative, so it outranks the root bar for as long as Home is showing;
        an imperative set was overwritten whenever the root re-rendered. */}
      {focused === "index" ? <StatusBar style="light" /> : null}
      <Tabs
        screenListeners={({ route }) => ({
          focus: () => setFocused(route.name),
          blur: () => setFocused((prev) => (prev === route.name ? null : prev)),
        })}
        screenOptions={{
          tabBarActiveTintColor: t.colors.accent,
          tabBarInactiveTintColor: t.colors.textMuted,
          tabBarStyle: {
            backgroundColor: t.colors.surface,
            borderTopWidth: 0,
            boxShadow: t.shadow.sheet,
            // 8 top padding + 30 icon + 14 label + the navigator's own 5pt item padding, with room to spare
            height: 64 + bottom,
            paddingTop: 8,
            paddingBottom: bottom,
          },
          tabBarLabelStyle: {
            fontFamily: FONT_FAMILY.body.bold,
            fontSize: 11,
            lineHeight: 14,
          },
          // the navigator gives icons a fixed 31pt slot; widen it so the active pill fits
          tabBarIconStyle: { width: 56, height: 30 },
          headerStyle: { backgroundColor: t.colors.bg },
          headerShadowVisible: false,
          headerTitleStyle: {
            ...t.display(t.font.md, "bold"),
            color: t.colors.text,
          },
          headerTintColor: t.colors.text,
        }}
      >
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              headerShown: false,
              tabBarIcon: ({ focused }) => (
                <View
                  style={{
                    width: 56,
                    height: 30,
                    borderRadius: t.radius.pill,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: focused ? t.colors.primarySoft : "transparent",
                  }}
                >
                  <Ionicons
                    name={focused ? tab.iconActive : tab.icon}
                    size={22}
                    color={focused ? t.colors.accent : t.colors.textMuted}
                  />
                </View>
              ),
            }}
          />
        ))}
      </Tabs>
    </>
  );
}
