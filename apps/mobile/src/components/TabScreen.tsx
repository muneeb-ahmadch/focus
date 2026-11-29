import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

// Tabs carry their own large title instead of the navigator header (which
// doubled up with in-page titles).
export function TabScreen(props: { title: string; subtitle?: string; children: ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {props.title}
          </Text>
          {props.subtitle ? <Text style={styles.subtitle}>{props.subtitle}</Text> : null}
        </View>
        {props.children}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    content: {
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.md,
      paddingBottom: t.space.xxl,
      gap: t.space.lg,
    },
    header: { gap: t.space.xs, paddingHorizontal: t.space.xs },
    title: { ...t.display(t.font.xxl, 'extrabold'), color: t.colors.text },
    subtitle: { ...t.text(t.font.sm), color: t.colors.textMuted },
  });
