import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/PrimaryButton';
import { IntroPanel } from '@/components/ScreenIntro';
import { type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

const COPY = {
  thin: {
    icon: 'hourglass',
    title: 'Not enough questions yet',
    body: 'There aren’t enough questions in this set to build a fair session yet.',
  },
  'weak-empty': {
    icon: 'checkmark-done',
    title: 'Nothing to fix right now',
    body: 'Your review queue is clear. Keep learning — anything you miss lands here.',
  },
} as const;

export function PoolUnavailable(props: { variant: 'thin' | 'weak-empty' }) {
  const styles = useThemedStyles(makeStyles);
  const copy = COPY[props.variant];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <IntroPanel
        icon={copy.icon}
        tone={props.variant === 'thin' ? 'muted' : 'primary'}
        title={copy.title}
        body={copy.body}
      />
      <View style={styles.footer}>
        <PrimaryButton title="Back" variant="secondary" onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.colors.bg },
    footer: { paddingHorizontal: t.space.xl, paddingBottom: t.space.lg },
  });
