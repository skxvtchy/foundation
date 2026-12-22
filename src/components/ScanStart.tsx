import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { Image } from './CachedImage';
import { PressableScale } from './Motion';

export type ScanSource = 'camera' | 'library' | 'latest';

/** The ways to start a scan on Glam's Natural and Color tabs: upload, selfie, or your latest photo. */
export function ScanStart({ latestPhotoUri, onStart }: { latestPhotoUri?: string; onStart: (source: ScanSource) => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={{ marginTop: 22, gap: 10 }}>
      <PressableScale style={[styles.btn, styles.primary]} onPress={() => onStart('library')} accessibilityRole="button">
        <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={18} tintColor="#fff" fallback={null} />
        <Text style={[styles.text, { color: '#fff' }]}>Upload photo</Text>
      </PressableScale>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PressableScale style={[styles.btn, { flex: 1 }]} onPress={() => onStart('camera')} accessibilityRole="button">
          <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={18} tintColor={colors.ink} fallback={null} />
          <Text style={styles.text}>Take selfie</Text>
        </PressableScale>
        {latestPhotoUri && (
          <PressableScale style={[styles.btn, { flex: 1 }]} onPress={() => onStart('latest')} accessibilityRole="button">
            <Image source={{ uri: latestPhotoUri }} style={styles.thumb} resizeMode="cover" />
            <Text style={styles.text}>Latest photo</Text>
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, paddingHorizontal: 12,
    borderRadius: 999, backgroundColor: colors.fill,
  },
  primary: { backgroundColor: colors.rose, height: 54 },
  text: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  thumb: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.line },
}));
