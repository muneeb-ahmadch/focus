import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Flicker } from '@/components/motion';
import { computeStreak } from '@focus/engine';
import { getActiveDays, getTotalXp } from '@/db/repo/activity';
import { getDb } from '@/db';
import { dayNumber, formatHumanDay, localDayToDate, todayLocal } from '@/lib/clock';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
const isoWeekday = (day: string) => {
  const js = localDayToDate(day).getDay(); // Sun=0
  return js === 0 ? 7 : js; // Mon=1..Sun=7
};

// current month + `offset` months, as {year, month(1-12)} — pure integer math off
// today's local day, so no raw Date construction (APP TIME SOURCE tripwire).
function monthOf(today: string, offset: number): { year: number; month: number } {
  const [y, m] = today.split('-').map(Number);
  const idx = y * 12 + (m - 1) + offset;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

function daysInMonth(year: number, month: number): number {
  const first = `${year}-${pad(month)}-01`;
  const nextFirst = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
  return dayNumber(nextFirst) - dayNumber(first);
}

export default function ActivityScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const [offset, setOffset] = useState(0);

  const { activeSet, streak, xpTotal, today } = useMemo(() => {
    const db = getDb();
    const days = getActiveDays(db);
    const now = todayLocal();
    return {
      activeSet: new Set(days),
      streak: computeStreak(days.map(dayNumber), dayNumber(now)),
      xpTotal: getTotalXp(db),
      today: now,
    };
  }, []);

  const { year, month } = monthOf(today, offset);
  const weeks = useMemo(() => {
    const total = daysInMonth(year, month);
    const lead = isoWeekday(`${year}-${pad(month)}-01`) - 1;
    const cells: (number | null)[] = [...Array(lead).fill(null)];
    for (let d = 1; d <= total; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [year, month]);

  const atCurrentMonth = offset >= 0;
  const monthPrefix = `${year}-${pad(month)}-`;
  let monthActive = 0;
  for (const day of activeSet) if (day.startsWith(monthPrefix)) monthActive += 1;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <View style={styles.stat} accessible accessibilityLabel={`${streak}-day streak`}>
            <View style={styles.statTop}>
              <Flicker size={20} color={t.colors.streak} />
              <Text style={styles.statValue}>{streak}</Text>
            </View>
            <Text style={styles.statLabel}>day streak</Text>
          </View>
          <View style={styles.stat} accessible accessibilityLabel={`${xpTotal} total XP`}>
            <View style={styles.statTop}>
              <Ionicons name="flash" size={20} color={t.colors.xp} />
              <Text style={styles.statValue}>{xpTotal}</Text>
            </View>
            <Text style={styles.statLabel}>total XP</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{activeSet.size}</Text>
            <Text style={styles.statLabel}>active days</Text>
          </View>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <Pressable
              onPress={() => setOffset((o) => o - 1)}
              hitSlop={12}
              style={styles.navBtn}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={20} color={t.colors.text} />
            </Pressable>
            <View style={styles.monthTitle}>
              <Text style={styles.monthLabel}>
                {MONTHS[month - 1]} {year}
              </Text>
              <Text style={styles.monthSub}>
                {monthActive === 0
                  ? 'No active days'
                  : `${monthActive} active ${monthActive === 1 ? 'day' : 'days'}`}
              </Text>
            </View>
            <Pressable
              onPress={() => setOffset((o) => Math.min(0, o + 1))}
              disabled={atCurrentMonth}
              hitSlop={12}
              style={[styles.navBtn, atCurrentMonth && styles.navBtnOff]}
              accessibilityRole="button"
              accessibilityLabel="Next month"
            >
              <Ionicons
                name="chevron-forward"
                size={20}
                color={atCurrentMonth ? t.colors.textMuted : t.colors.text}
              />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={styles.weekday}>
                {d}
              </Text>
            ))}
          </View>

          {/* keyed by the real date, so a month change mounts fresh cells: Android dropped the
            rounded corners when it reused a cell whose style changed */}
          {weeks.map((row, ri) => (
            <View key={`${year}-${month}-${ri}`} style={styles.weekRow}>
              {row.map((d, ci) => {
                if (d === null) return <View key={`${year}-${month}-${ri}-${ci}`} style={styles.cell} />;
                const dayStr = `${year}-${pad(month)}-${pad(d)}`;
                const active = activeSet.has(dayStr);
                const isToday = dayStr === today;
                const future = dayStr > today;
                return (
                  <View
                    key={dayStr}
                    style={styles.cell}
                    accessible
                    accessibilityLabel={`${formatHumanDay(dayStr)}${active ? ', active' : ''}${
                      isToday ? ', today' : ''
                    }`}
                  >
                    <View
                      style={
                        active
                          ? styles.dayActive
                          : isToday
                            ? styles.dayToday
                            : styles.dayPlain
                      }
                    >
                      <Text
                        style={[
                          styles.dayNum,
                          future && styles.dayNumFuture,
                          (active || isToday) && styles.dayNumStrong,
                          active && styles.dayNumActive,
                        ]}
                      >
                        {d}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.colors.streak }]} />
              <Text style={styles.legendText}>Practised</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, styles.legendToday]} />
              <Text style={styles.legendText}>Today</Text>
            </View>
          </View>
        </View>

        {activeSet.size === 0 ? (
          <Text style={styles.empty}>
            No activity yet — finish a mission to light up your first day.
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    summary: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.card,
      borderRadius: t.radius.card,
      paddingVertical: t.space.lg,
    },
    stat: { alignItems: 'center', gap: t.space.xs },
    statTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    statValue: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    statLabel: { ...t.text(t.font.xs), color: t.colors.textMuted },
    calendarCard: {
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.card,
      borderRadius: t.radius.card,
      padding: t.space.md,
      gap: t.space.xs,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: t.space.sm,
    },
    navBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.lockedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    navBtnOff: { opacity: 0.4 },
    monthTitle: { alignItems: 'center', gap: 2 },
    monthLabel: { ...t.display(t.font.md, 'bold'), color: t.colors.text },
    monthSub: { ...t.text(t.font.xs), color: t.colors.textMuted },
    weekRow: { flexDirection: 'row' },
    weekday: {
      flex: 1,
      textAlign: 'center',
      ...t.text(t.font.xs, 'bold'),
      color: t.colors.textMuted,
      paddingVertical: t.space.xs,
    },
    cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
    dayPlain: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    dayActive: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.streak,
    },
    dayToday: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: t.colors.primary,
    },
    dayNum: { ...t.text(t.font.sm), color: t.colors.text },
    dayNumFuture: { color: t.colors.textMuted },
    dayNumStrong: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    dayNumActive: { color: t.colors.surface },
    legend: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: t.space.lg,
      marginTop: t.space.sm,
      paddingTop: t.space.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.colors.border,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs },
    legendDot: { width: 12, height: 12, borderRadius: 6 },
    legendToday: { borderWidth: 2, borderColor: t.colors.primary },
    legendText: { ...t.text(t.font.xs), color: t.colors.textMuted },
    empty: {
      ...t.text(t.font.sm),
      color: t.colors.textMuted,
      textAlign: 'center',
      marginTop: t.space.md,
    },
  });
