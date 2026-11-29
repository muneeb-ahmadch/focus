import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SettingRow } from '@/components/SettingRow';
import { getNarrationVoice, initNarrationVoice, speak, stopSpeech } from '@/lib/speech';
import { useSettingsStore } from '@/stores/settingsStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

const SAMPLE = 'This is how your lessons will sound. Give way to traffic on the major road.';

export default function AudioSettingsScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const autoPlayAudio = useSettingsStore((s) => s.autoPlayAudio);
  const setSetting = useSettingsStore((s) => s.setSetting);

  const [voice, setVoice] = useState(getNarrationVoice);

  useEffect(() => {
    // re-scan: the learner may have just downloaded a better voice in iOS Settings
    let live = true;
    void initNarrationVoice().then(() => live && setVoice(getNarrationVoice()));
    return () => {
      live = false;
      stopSpeech();
    };
  }, []);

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
          {voice ? (
            <Text style={styles.voiceName}>
              Voice: {voice.name.replace(/\s*\((Enhanced|Premium)\)/, '')}
              {voice.tier === 'basic' ? ' (basic)' : ` (${voice.tier === 'premium' ? 'Premium' : 'Enhanced'})`}
            </Text>
          ) : null}
          <Text style={styles.sampleQuote}>“{SAMPLE}”</Text>
          <PrimaryButton title="Hear a sample" variant="secondary" onPress={() => speak(SAMPLE)} />
        </View>

        {Platform.OS === 'ios' && voice?.tier !== 'premium' ? (
          <View style={styles.tipCard}>
            <Text style={styles.tipTitle}>Want a more natural voice?</Text>
            <Text style={styles.tipBody}>
              Your iPhone can download free, human-sounding voices. Open Settings, then
              Accessibility, then Spoken Content (or Read &amp; Speak), then Voices, then English.
              Pick a UK voice marked Premium or Enhanced and download it. Come back here and Focus
              will use it.
            </Text>
          </View>
        ) : null}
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
    voiceName: { ...t.text(t.font.sm, 'bold'), color: t.colors.text },
    tipCard: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      padding: t.space.lg,
      gap: t.space.sm,
      borderLeftWidth: 4,
      borderLeftColor: t.colors.accent,
    },
    tipTitle: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    tipBody: { ...t.text(t.font.sm), color: t.colors.textMuted },
  });
