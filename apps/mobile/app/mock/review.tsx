import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useMockStore } from '@/stores/mockStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

export default function MockReviewGridScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const phase = useMockStore((s) => s.phase);
  const paper = useMockStore((s) => s.paper);
  const answers = useMockStore((s) => s.answers);
  const flags = useMockStore((s) => s.flags);

  if (phase !== 'running' || !paper) {
    // never a dead end: if the paper isn't live, offer the way back
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Back to question"
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={22} color={t.colors.text} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const onCellPress = (i: number) => {
    useMockStore.getState().goTo(i);
    router.back();
  };

  const onFinish = () => {
    useMockStore.getState().requestSubmit();
    router.back();
  };

  const answeredCount = paper.questionIds.filter((id) => answers[id] !== undefined).length;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back to question"
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>All questions</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>
            {answeredCount} of {paper.questionIds.length} answered
          </Text>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.swatch, styles.cellAnswered]} />
              <Text style={styles.legendText}>Answered</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.swatch} />
              <Text style={styles.legendText}>Not yet</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="flag" size={14} color={t.colors.primary} />
              <Text style={styles.legendText}>Flagged</Text>
            </View>
          </View>
        </View>
        <View style={styles.grid}>
          {paper.questionIds.map((id, i) => {
            const answered = answers[id] !== undefined;
            const flagged = flags.includes(id);
            const label = flagged
              ? `Question ${i + 1}, flagged, ${answered ? 'answered' : 'unanswered'}`
              : `Question ${i + 1}, ${answered ? 'answered' : 'unanswered'}`;
            return (
              <Pressable
                key={id}
                onPress={() => onCellPress(i)}
                accessibilityRole="button"
                accessibilityLabel={label}
                style={[styles.cell, answered && styles.cellAnswered, flagged && styles.cellFlagged]}
              >
                <Text style={[styles.cellText, answered && styles.cellTextAnswered]}>{i + 1}</Text>
                {flagged ? (
                  <View style={styles.flagDot}>
                    <Ionicons name="flag" size={10} color={t.colors.onPrimary} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton title="Finish" onPress={onFinish} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.sm,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: { ...t.display(t.font.md, 'bold'), color: t.colors.text },
    content: { padding: t.space.lg, gap: t.space.lg },
    summary: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    summaryTitle: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.lg },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swatch: {
      width: 14,
      height: 14,
      borderRadius: 4,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    legendText: { ...t.text(t.font.xs, 'bold'), color: t.colors.textMuted },
    // five per row on every phone width (papers are 50 or 10 long)
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: t.space.sm },
    cell: {
      width: '18%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
      borderRadius: 14,
    },
    cellAnswered: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
    cellFlagged: { borderColor: t.colors.primary, borderWidth: 2.5 },
    cellText: { ...t.display(t.font.md, 'bold'), color: t.colors.textMuted },
    cellTextAnswered: { color: t.colors.onAccent },
    flagDot: {
      position: 'absolute',
      top: -6,
      right: -6,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: {
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.md,
      paddingBottom: t.space.lg,
      backgroundColor: t.colors.surface,
      boxShadow: t.shadow.sheet,
    },
  });
