import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMockPool } from '@/lib/mockPool';
import { useMockStore } from '@/stores/mockStore';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

export default function MistakeReviewScreen() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  const wrongQuestionIds = useMockStore((s) => s.wrongQuestionIds);
  const answers = useMockStore((s) => s.answers);
  const { questionById } = getMockPool();

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={22} color={t.colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Mistakes</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {wrongQuestionIds.map((id) => {
          const question = questionById.get(id);
          if (!question) return null;
          const chosen = question.options.find((o) => o.id === answers[id]);
          const correctOption = question.options.find((o) => o.correct);
          return (
            <View key={id} style={styles.item}>
              <Text style={styles.prompt}>{question.prompt}</Text>
              <View style={styles.answerBlock}>
                <Text style={styles.answerLabel}>Your answer</Text>
                <View style={[styles.answer, styles.wrong]}>
                  <Ionicons name="close-circle" size={20} color={t.colors.danger} />
                  <Text style={styles.answerText}>{chosen?.text ?? chosen?.altText ?? '—'}</Text>
                </View>
              </View>
              <View style={styles.answerBlock}>
                <Text style={styles.answerLabel}>Correct answer</Text>
                <View style={[styles.answer, styles.right]}>
                  <Ionicons name="checkmark-circle" size={20} color={t.colors.success} />
                  <Text style={styles.answerText}>
                    {correctOption?.text ?? correctOption?.altText ?? '—'}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      paddingHorizontal: t.space.lg,
      paddingTop: t.space.sm,
      paddingBottom: t.space.md,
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
    headerTitle: { ...t.display(t.font.lg, 'bold'), color: t.colors.text },
    content: { paddingHorizontal: t.space.lg, paddingBottom: t.space.xl, gap: t.space.md },
    item: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.card,
      boxShadow: t.shadow.card,
      padding: t.space.lg,
      gap: t.space.md,
    },
    prompt: { ...t.text(t.font.md, 'bold'), color: t.colors.text },
    answerBlock: { gap: t.space.xs },
    answerLabel: {
      ...t.text(t.font.xs, 'bold'),
      color: t.colors.textMuted,
      letterSpacing: 1,
      textTransform: 'uppercase',
    },
    answer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.sm,
      borderRadius: t.radius.control,
      padding: t.space.md,
    },
    wrong: { backgroundColor: t.colors.dangerSoft },
    right: { backgroundColor: t.colors.successSoft },
    answerText: { ...t.text(t.font.sm), color: t.colors.text, flex: 1 },
  });
