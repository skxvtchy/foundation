import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../../components/Screen';
import { recordWith } from '../../recordFlow';
import { colors } from '../../theme';

/** Web fallback for the ➕ bubble: on iOS and Android it opens the camera / library choice directly. */
export default function RecordRoute() {
  return (
    <Screen tab>
      <View style={styles.wrap}>
        <Text style={styles.title}>Record today</Text>
        <Text style={styles.sub}>Add a photo, log what you used, then post it.</Text>
        <Pressable style={styles.btn} onPress={() => recordWith('camera')} accessibilityRole="button">
          <Text style={styles.btnText}>📷  Take photo</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnAlt]} onPress={() => recordWith('library')} accessibilityRole="button">
          <Text style={[styles.btnText, { color: colors.ink }]}>🖼️  Upload photo</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 15, color: colors.muted, textAlign: 'center', marginBottom: 12 },
  btn: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 15 },
  btnAlt: { backgroundColor: colors.card },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
