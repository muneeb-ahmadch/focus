import { Image, StyleSheet, Text, View } from 'react-native';
import type { SignShape } from '@focus/shared';
import { bankAsset } from '@/content/bankAssets';
import { FIXED, type Theme } from '@/theme/tokens';
import { useThemedStyles } from '@/theme/useTheme';

export function SignView(props: { shape: SignShape; glyph?: string; label?: string; imageRef?: string }) {
  const styles = useThemedStyles(makeStyles);
  const image = bankAsset(props.imageRef);
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.label ?? 'Road sign'}
    >
      {image ? (
        <View style={styles.imageFrame}>
          <Image fadeDuration={0} source={image} resizeMode="contain" style={styles.image} />
        </View>
      ) : null}
      {!image && props.shape === 'warning-triangle' && (
        <View style={styles.triangleOuter}>
          <View style={styles.triangleInner} />
          {props.glyph ? <Text style={styles.triangleGlyph}>{props.glyph}</Text> : null}
        </View>
      )}
      {!image && props.shape === 'order-red-ring' && (
        <View style={styles.redRing}>
          <Text style={styles.darkGlyph}>{props.glyph ?? ''}</Text>
        </View>
      )}
      {!image && props.shape === 'mandatory-blue' && (
        <View style={styles.blueCircle}>
          <Text style={styles.lightGlyph}>{props.glyph ?? ''}</Text>
        </View>
      )}
      {!image && props.shape === 'info-rect' && (
        <View style={styles.infoRect}>
          <Text style={styles.lightGlyph}>{props.glyph ?? ''}</Text>
        </View>
      )}
      {!image && props.shape === 'nsl-white' && (
        <View style={styles.nslCircle}>
          <View style={styles.nslBar} />
        </View>
      )}
      {!image && props.shape === 'no-stopping' && (
        <View style={styles.noStopping}>
          <View style={[styles.crossBar, { transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.crossBar, { transform: [{ rotate: '-45deg' }] }]} />
        </View>
      )}
      {!image && (props.shape === 'crossing-countdown' || props.shape === 'exit-countdown') && (
        <View style={styles.countdownRow}>
          {[3, 2, 1].map((n) => (
            <View
              key={n}
              style={[styles.countdownBoard, props.shape === 'exit-countdown' && styles.countdownBoardBlue]}
            >
              {Array.from({ length: n }, (_, i) => (
                <View
                  key={i}
                  style={[
                    styles.countdownBar,
                    { top: COUNTDOWN_H * ((i + 1) / (n + 1)) - 5 },
                    props.shape === 'exit-countdown' && styles.countdownBarWhite,
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      )}
      {props.label ? <Text style={styles.label}>{props.label}</Text> : null}
    </View>
  );
}

const SIZE = 120;
const COUNTDOWN_H = 104;
const SIGN_WHITE = FIXED.signFace;
const SIGN_BLACK = FIXED.signInk;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: t.space.sm },
    // official sign artwork has a pale background; a white frame keeps it clean on dark cards
    imageFrame: { backgroundColor: FIXED.imageFrame, borderRadius: t.radius.control, padding: t.space.sm },
    image: { width: SIZE + 20, height: SIZE + 20 },
    triangleOuter: {
      width: 0,
      height: 0,
      borderLeftWidth: SIZE / 2,
      borderRightWidth: SIZE / 2,
      borderBottomWidth: SIZE,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: t.colors.signRed,
      alignItems: 'center',
    },
    triangleInner: {
      position: 'absolute',
      top: 18,
      left: -SIZE / 2 + 14,
      width: 0,
      height: 0,
      borderLeftWidth: SIZE / 2 - 14,
      borderRightWidth: SIZE / 2 - 14,
      borderBottomWidth: SIZE - 28,
      borderLeftColor: 'transparent',
      borderRightColor: 'transparent',
      borderBottomColor: SIGN_WHITE,
    },
    triangleGlyph: {
      position: 'absolute',
      top: SIZE / 2,
      left: -14,
      width: 28,
      textAlign: 'center',
      ...t.text(t.font.lg),
      color: SIGN_BLACK,
    },
    redRing: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      borderWidth: 14,
      borderColor: t.colors.signRed,
      backgroundColor: SIGN_WHITE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    blueCircle: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      backgroundColor: t.colors.signBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoRect: {
      width: SIZE * 1.2,
      height: SIZE * 0.8,
      borderRadius: 10,
      backgroundColor: t.colors.signBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },
    nslCircle: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      borderWidth: 3,
      borderColor: t.colors.border,
      backgroundColor: SIGN_WHITE,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    nslBar: {
      width: SIZE * 1.1,
      height: 14,
      backgroundColor: SIGN_BLACK,
      transform: [{ rotate: '-45deg' }],
    },
    noStopping: {
      width: SIZE,
      height: SIZE,
      borderRadius: SIZE / 2,
      borderWidth: 14,
      borderColor: t.colors.signRed,
      backgroundColor: t.colors.signBlue,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    crossBar: { position: 'absolute', width: SIZE, height: 14, backgroundColor: t.colors.signRed },
    countdownRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 18, height: SIZE },
    countdownBoard: {
      width: 30,
      height: COUNTDOWN_H,
      borderRadius: 3,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: SIGN_WHITE,
      overflow: 'hidden',
    },
    countdownBoardBlue: { backgroundColor: t.colors.signBlue, borderColor: t.colors.signBlue },
    countdownBar: {
      position: 'absolute',
      left: -10,
      width: 50,
      height: 10,
      backgroundColor: t.colors.signRed,
      transform: [{ rotate: '-35deg' }],
    },
    countdownBarWhite: { backgroundColor: SIGN_WHITE },
    darkGlyph: { ...t.display(t.font.xl, 'bold'), color: SIGN_BLACK },
    lightGlyph: { ...t.display(t.font.xl, 'bold'), color: SIGN_WHITE },
    label: { ...t.text(t.font.xs), color: t.colors.textMuted },
  });
