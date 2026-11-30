import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { Band } from '@focus/engine';
import { bandColors } from '@/components/BandChip';
import { CountUp } from '@/components/motion';
import { type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

const STROKE = 14;
// free learners see the band, not the number, so the arc stops at a fixed
// point inside the band rather than giving the score away
const BAND_FILL: Record<Band, number> = { low: 30, medium: 62, high: 87 };
const BAND_WORD: Record<Band, string> = { low: 'Low', medium: 'Medium', high: 'High' };

// Readiness as a dial: the arc fills in the band's colour with a dashed centre
// line like the road bars, and the score rolls up in the middle.
export function ReadinessRing(props: { score: number; band: Band; size?: number; hideScore?: boolean }) {
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  const size = props.size ?? 132;
  const r = (size - STROKE) / 2;
  const c = 2 * Math.PI * r;
  const shown = props.hideScore ? BAND_FILL[props.band] : props.score;
  const filled = (c * Math.max(0, Math.min(100, shown))) / 100;
  const ring = { cx: size / 2, cy: size / 2, r, fill: 'none' };
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}
      >
        <Circle {...ring} stroke={t.colors.lockedBg} strokeWidth={STROKE} />
        <Circle
          {...ring}
          stroke={bandColors(t, props.band).dot}
          strokeWidth={STROKE}
          strokeDasharray={`${filled} ${c}`}
          strokeLinecap="round"
        />
        <Circle {...ring} stroke={t.colors.surface} strokeOpacity={0.6} strokeWidth={2} strokeDasharray="6 9" />
      </Svg>
      {props.hideScore ? (
        <>
          <Text style={styles.bandWord}>{BAND_WORD[props.band]}</Text>
          <Text style={styles.outOf}>readiness</Text>
        </>
      ) : (
        <>
          <CountUp value={props.score} style={styles.score} />
          <Text style={styles.outOf}>out of 100</Text>
        </>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center' },
    score: { ...t.display(t.font.xxl, 'extrabold'), color: t.colors.text },
    bandWord: { ...t.display(t.font.lg, 'extrabold'), color: t.colors.text },
    outOf: { ...t.text(t.font.xs), color: t.colors.textMuted, marginTop: -4 },
  });
