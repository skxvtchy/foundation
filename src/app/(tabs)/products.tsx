import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { MyProductsScreen } from '../../screens/MyProductsScreen';
import { ProductsScreen } from '../../screens/ProductsScreen';
import { colors } from '../../theme';

type Segment = 'kit' | 'tried';
const VIEWS: { key: Segment; label: string }[] = [
  { key: 'kit', label: 'For you' },
  { key: 'tried', label: 'Tried' },
];

/** One tab for products: recommendations and what you've tried. */
export default function ProductsRoute() {
  const app = useApp();
  const { view: param } = useLocalSearchParams<{ view?: string }>();
  const view: Segment = param === 'tried' ? 'tried' : 'kit';
  if (!app.profile) return null;

  return (
    <Screen tab>
      <View style={styles.head}>
        <Text style={styles.title}>Kit</Text>
        <View style={styles.segment}>
          {VIEWS.map((v) => {
            const on = v.key === view;
            return (
              <Pressable
                key={v.key}
                style={[styles.segBtn, on && styles.segBtnOn]}
                onPress={() => router.setParams({ view: v.key })}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>{v.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {view === 'kit' ? (
        <ProductsScreen profile={app.profile} />
      ) : (
        <MyProductsScreen
          profile={app.profile}
          entries={app.entries}
          ratings={app.ratings}
          customProducts={app.customProducts}
          onRate={app.rateProduct}
          opened={app.opened}
          onSetOpened={app.setOpened}
          remindersOn={app.remindersOn}
          onSetReminders={app.setRemindersOn}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, marginBottom: 12 },
  segment: { flexDirection: 'row', backgroundColor: colors.line, borderRadius: 12, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segBtnOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '700' },
});
