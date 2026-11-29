import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SettingRow } from '@/components/SettingRow';
import { useSettingsStore } from '@/stores/settingsStore';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

export default function AccessibilitySettingsScreen() {
  const styles = useThemedStyles(makeStyles);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const highContrast = useSettingsStore((s) => s.highContrast);
  const dyslexiaFont = useSettingsStore((s) => s.dyslexiaFont);
  const setSetting = useSettingsStore((s) => s.setSetting);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>Tune how lessons look and feel.</Text>

        <SettingRow
          label="Reduce motion"
          icon="pause-circle"
          description="Minimise animations"
          value={reduceMotion}
          onToggle={(next) => setSetting('reduceMotion', next)}
        />
        <SettingRow
          label="High contrast"
          icon="contrast"
          description="Stronger colours for readability"
          value={highContrast}
          onToggle={(next) => setSetting('highContrast', next)}
        />
        <SettingRow
          label="Dyslexia-friendly text"
          icon="text"
          description="Wider spacing and taller lines"
          value={dyslexiaFont}
          onToggle={(next) => setSetting('dyslexiaFont', next)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.lg, gap: t.space.md },
    intro: { ...t.text(t.font.md), color: t.colors.textMuted, paddingHorizontal: t.space.xs },
  });
