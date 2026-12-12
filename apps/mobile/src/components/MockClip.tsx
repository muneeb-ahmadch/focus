import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { clipAsset } from '@/content/clipAssets';
import { FIXED, type Theme } from '@/theme/tokens';
import { useTheme, useThemedStyles } from '@/theme/useTheme';

// A mock video question's DVSA clip. Like the real test it is silent and plays on its own;
// the controls let the learner watch it again as often as they like.
export function MockClip(props: { clipId?: string }) {
  const source = clipAsset(props.clipId);
  return source === undefined ? <ClipMissing /> : <ClipPlayer key={props.clipId} source={source} />;
}

function ClipPlayer(props: { source: number }) {
  const styles = useThemedStyles(makeStyles);
  const player = useVideoPlayer(props.source, (p) => {
    p.muted = true;
    p.loop = false;
    p.play();
  });
  // play() before the clip has loaded is ignored on some platforms; start it once it is ready
  useEffect(() => {
    let started = false;
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status !== 'readyToPlay' || started) return;
      started = true;
      if (!player.playing) player.play();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View style={styles.frame}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
        allowsPictureInPicture={false}
        accessibilityLabel="Silent video clip"
      />
    </View>
  );
}

// only on a build without the licensed clips copied in
function ClipMissing() {
  const styles = useThemedStyles(makeStyles);
  const t = useTheme();
  return (
    <View style={[styles.frame, styles.missing]} accessible accessibilityLabel="Video clip unavailable">
      <Ionicons name="videocam-off" size={28} color={t.colors.heroMuted} />
      <Text style={styles.missingText}>Video clip unavailable</Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    frame: {
      aspectRatio: 16 / 9,
      backgroundColor: FIXED.videoBg,
      borderRadius: t.radius.card,
      overflow: 'hidden',
    },
    video: { width: '100%', height: '100%' },
    missing: {
      backgroundColor: t.colors.hero,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.sm,
    },
    missingText: { ...t.text(t.font.sm), color: t.colors.heroMuted },
  });
