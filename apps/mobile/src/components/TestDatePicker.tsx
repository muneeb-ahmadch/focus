import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { haptics } from "@/lib/haptics";
import { dayNumber, todayLocal } from "@/lib/clock";
import { type Theme } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/useTheme";

type Props = {
  value: string | null;
  min: string;
  onChange: (day: string) => void;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function monthOf(day: string): { y: number; m: number } {
  const [y, m] = day.split("-").map(Number);
  return { y: y!, m: m! - 1 };
}

function shift(cur: { y: number; m: number }, by: number) {
  const n = cur.y * 12 + cur.m + by;
  return { y: Math.floor(n / 12), m: n % 12 };
}

// UK calendars start on Monday; 1970-01-01 (day 0) was a Thursday
const weekdayOf = (day: string) => (dayNumber(day) + 3) % 7;

function daysIn(cur: { y: number; m: number }) {
  const next = shift(cur, 1);
  return dayNumber(dayOf(next.y, next.m, 1)) - dayNumber(dayOf(cur.y, cur.m, 1));
}

export function TestDatePicker({ value, min, onChange }: Props) {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const [view, setView] = useState(() => monthOf(value ?? min));
  const today = todayLocal();

  const minMonth = monthOf(min);
  const canGoBack = view.y * 12 + view.m > minMonth.y * 12 + minMonth.m;
  const first = dayOf(view.y, view.m, 1);
  const lead = weekdayOf(first);
  const count = daysIn(view);
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => dayOf(view.y, view.m, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const go = (by: number) => {
    haptics.tap();
    setView((v) => shift(v, by));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable
          onPress={() => canGoBack && go(-1)}
          disabled={!canGoBack}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={8}
          style={[styles.arrow, !canGoBack && styles.arrowOff]}
        >
          <Ionicons name="chevron-back" size={20} color={canGoBack ? t.colors.text : t.colors.textMuted} />
        </Pressable>
        <Text style={styles.month} accessibilityRole="header">
          {MONTHS[view.m]} {view.y}
        </Text>
        <Pressable
          onPress={() => go(1)}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={8}
          style={styles.arrow}
        >
          <Ionicons name="chevron-forward" size={20} color={t.colors.text} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekday} importantForAccessibility="no">
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.row}>
          {week.map((day, di) => {
            if (!day) return <View key={di} style={styles.cell} />;
            const disabled = day < min;
            const selected = day === value;
            const isToday = day === today;
            const n = Number(day.slice(8));
            return (
              <Pressable
                key={di}
                disabled={disabled}
                onPress={() => {
                  haptics.tap();
                  onChange(day);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={`${WEEKDAY_NAMES[weekdayOf(day)]} ${n} ${MONTHS[view.m]}`}
                style={styles.cell}
              >
                <View style={[styles.dot, isToday && styles.today, selected && styles.selected]}>
                  <Text
                    style={[
                      styles.num,
                      disabled && styles.numOff,
                      selected && styles.numSelected,
                    ]}
                  >
                    {n}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { padding: t.space.sm, gap: t.space.xs },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingBottom: t.space.sm,
    },
    month: { ...t.display(t.font.md, "bold"), color: t.colors.text },
    arrow: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.colors.lockedBg,
    },
    arrowOff: { opacity: 0.4 },
    row: { flexDirection: "row" },
    weekday: {
      ...t.text(t.font.xs, "bold"),
      flex: 1,
      textAlign: "center",
      color: t.colors.textMuted,
      paddingBottom: t.space.xs,
    },
    cell: { flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
    dot: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    today: { borderWidth: 2, borderColor: t.colors.border },
    selected: { backgroundColor: t.colors.primary, borderWidth: 0 },
    num: { ...t.text(t.font.md, "bold"), color: t.colors.text },
    numOff: { color: t.colors.textMuted, opacity: 0.45 },
    numSelected: { color: t.colors.onPrimary },
  });
