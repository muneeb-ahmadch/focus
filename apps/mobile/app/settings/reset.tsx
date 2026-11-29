import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getDb } from '@/db';
import { resetDatabase } from '@/db/reset';
import { queryClient } from '@/lib/queryClient';
import { rescheduleAll } from '@/notifications/scheduler';
import { useSettingsStore } from '@/stores/settingsStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

const LOSES = [
  'Your streak, XP and all mission progress',
  'Your review queue and mock history',
  'Your test date, schedule and settings',
];

export default function ResetConfirmScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const doneRef = useRef(false);

  const onReset = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    resetDatabase(getDb());
    // back to a fresh install: settings to defaults, no reminders, caches dropped
    // so the Gate re-reads a null profile, then straight into onboarding.
    useSettingsStore.getState().hydrate();
    void rescheduleAll(getDb());
    void queryClient.invalidateQueries();
    router.replace('/onboarding');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <View style={styles.content}>
        <View style={styles.warnIcon}>
          <Ionicons name="warning" size={36} color={t.colors.danger} />
        </View>
        <Text style={styles.headline}>Reset the app?</Text>
        <Text style={styles.body}>
          This permanently deletes everything on this device and starts you over from onboarding.
          It can&apos;t be undone.
        </Text>
        <View style={styles.list}>
          {LOSES.map((line) => (
            <View key={line} style={styles.listRow}>
              <Ionicons name="close-circle" size={20} color={t.colors.danger} />
              <Text style={styles.listItem}>{line}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.footer}>
        <PrimaryButton title="Delete everything" variant="danger" onPress={onReset} />
        <PrimaryButton title="Cancel" variant="secondary" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { flex: 1, padding: t.space.lg, gap: t.space.md, justifyContent: 'center' },
    warnIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: t.colors.dangerSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headline: { ...t.display(t.font.xxl, 'extrabold'), color: t.colors.text },
    body: { ...t.text(t.font.md), color: t.colors.textMuted, lineHeight: 24 },
    list: {
      gap: t.space.md,
      marginTop: t.space.sm,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
    },
    listRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    listItem: { ...t.text(t.font.md), color: t.colors.text, flex: 1 },
    footer: { padding: t.space.lg, gap: t.space.sm },
  });
