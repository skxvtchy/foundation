import { ComponentRef, useRef, useState } from 'react';
import { Image, PixelRatio, Platform, Text, TurboModuleRegistry, View } from 'react-native';
import { createStyles, useTheme } from '../theme';

// The tab bar is the system's own and only takes finished images, so your round picture is drawn once
// behind the app and photographed. Builds made before view-shot was added keep the person symbol.
type ViewShot = typeof import('react-native-view-shot');
const Shot: ViewShot | null =
  Platform.OS !== 'web' && TurboModuleRegistry.get('RNViewShot')
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('react-native-view-shot') as ViewShot)
    : null;

const SIZE = 30;
type Icon = { uri: string; width: number; height: number; scale: number };

/** Your profile picture (or first letter) as a tab icon, with a pink ring when selected. Render `stage` behind the tabs. */
export function useAvatarTabIcon({ uri, name, color }: { uri?: string; name: string; color?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const plain = useRef<ComponentRef<typeof View>>(null);
  const ringed = useRef<ComponentRef<typeof View>>(null);
  const look = [uri, name[0], color].join('|');
  const [made, setMade] = useState<{ look: string; default: Icon; selected: Icon } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const photo = uri && failed !== uri ? uri : null;

  const shoot = () => {
    // A frame later, so what just loaded is on screen.
    requestAnimationFrame(async () => {
      if (!Shot || !plain.current || !ringed.current) return;
      try {
        const [a, b] = await Promise.all([plain, ringed].map((r) => Shot.captureRef(r, { format: 'png', result: 'tmpfile' })));
        const icon = (file: string): Icon => ({ uri: file.startsWith('/') ? `file://${file}` : file, width: SIZE, height: SIZE, scale: PixelRatio.get() });
        setMade({ look, default: icon(a), selected: icon(b) });
      } catch {
        // Keeps the person symbol.
      }
    });
  };

  const face = (last: boolean) =>
    photo ? (
      <Image source={{ uri: photo }} style={styles.fill} fadeDuration={0} onLoad={last ? shoot : undefined} onError={() => setFailed(photo)} />
    ) : (
      <View style={[styles.fill, styles.letterBox, { backgroundColor: color ?? colors.rose }]} onLayout={last ? shoot : undefined}>
        <Text style={styles.letter} allowFontScaling={false}>{name[0]?.toUpperCase() ?? '?'}</Text>
      </View>
    );

  return {
    icon: made ? { default: made.default, selected: made.selected } : null,
    stage:
      Shot && made?.look !== look ? (
        <View key={`${look}|${photo}`} style={styles.stage} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View ref={plain} collapsable={false} style={styles.box}>
            <View style={styles.round}>{face(false)}</View>
          </View>
          <View ref={ringed} collapsable={false} style={styles.box}>
            <View style={styles.ring}>
              <View style={styles.inRing}>{face(true)}</View>
            </View>
          </View>
        </View>
      ) : null,
  };
}

const useStyles = createStyles((colors) => ({
  stage: { position: 'absolute', top: 0, left: 0, flexDirection: 'row' },
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  round: { width: 28, height: 28, borderRadius: 14, overflow: 'hidden' },
  ring: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2, borderColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  inRing: { width: 23, height: 23, borderRadius: 11.5, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  letterBox: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#fff', fontSize: 13, fontWeight: '700' },
}));
