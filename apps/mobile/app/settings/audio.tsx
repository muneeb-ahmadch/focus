import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SettingRow } from '@/components/SettingRow';
import { speak, stopSpeech } from '@/lib/speech';
import { useSettingsStore } from '@/stores/settingsStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

const SAMPLE = 'This is how your lessons will sound. Give way to traffic on the major road.';

export default function AudioSettingsScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const autoPlayAudio = useSettingsStore((s) => s.autoPlayAudio);
  const setSetting = useSettingsStore((s) => s.setSetting);

  useEffect(() => () => stopSpeech(), []);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          Every lesson card and answer can be read aloud in a UK voice.
        </Text>

        <SettingRow
          label="Auto-play audio"
          icon="volume-high"
          description="Read each card aloud as it appears"
          value={autoPlayAudio}
          onToggle={(next) => setSetting('autoPlayAudio', next)}
        />

        <View style={styles.sampleCard}>
          <View style={styles.sampleHeader}>
            <View style={styles.sampleIcon}>
              <Ionicons name="musical-notes" size={20} color={t.colors.onPrimary} />
            </View>
            <Text style={styles.sampleTitle}>UK English voice</Text>
          </View>
          <Text style={styles.sampleQuote}>“{SAMPLE}”</Text>
          <PrimaryButton title="Hear a sample" variant="secondary" onPress={() => speak(SAMPLE)} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    intro: { ...t.text(t.font.md), color: t.colors.textMuted, paddingHorizontal: t.space.xs },
    sampleCard: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    sampleHeader: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    sampleIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sampleTitle: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    sampleQuote: { ...t.text(t.font.sm), color: t.colors.textMuted, fontStyle: 'italic' },
  });
