import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { GLOW_UP_ID, useGlamHistory } from '../glamHistory';
import { createStyles, radius, useTheme } from '../theme';
import { Image } from './CachedImage';
import { PressableScale } from './Motion';

/** Opens the glow-up scan of your saved selfie. Gone once you've had it (it's in your history then). */
export function GlowUpCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { profile } = useApp();
  const { items } = useGlamHistory();
  const selfie = profile?.selfieUri;
  if (!selfie || !items || items.some((i) => i.lookId === GLOW_UP_ID)) return null;
  return (
    <PressableScale style={styles.card} onPress={() => router.push('/glow-up?from=glam')} accessibilityRole="button">
      <Image source={{ uri: selfie }} style={styles.photo} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Your glow-up</Text>
        <Text style={styles.text}>See this photo of you with clearer, glowing skin.</Text>
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} tintColor={colors.muted} fallback={null} />
    </PressableScale>
  );
}

const useStyles = createStyles((colors) => ({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 28, padding: 12, paddingRight: 16, alignSelf: 'stretch',
    borderRadius: radius + 6, borderCurve: 'continuous', backgroundColor: colors.roseTint, borderWidth: 1, borderColor: colors.roseSoft,
  },
  photo: { width: 56, height: 72, borderRadius: radius - 2, borderCurve: 'continuous', backgroundColor: colors.fill },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  text: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 3 },
}));
