import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { AddProductSheet } from '../../components/AddProductSheet';
import { GlassIconButton } from '../../components/GlassIconButton';
import { RateSheet } from '../../components/RateSheet';
import { Screen } from '../../components/Screen';
import { today } from '../../dates';
import { place } from '../../ranking';
import { MyProductsScreen } from '../../screens/MyProductsScreen';
import { ProductsScreen } from '../../screens/ProductsScreen';
import { RankScreen } from '../../screens/RankScreen';
import { UsingScreen } from '../../screens/UsingScreen';
import { useSocial } from '../../SocialContext';
import { useSubscription } from '../../SubscriptionContext';
import { currentStreak, loggedDays } from '../../stats';
import { createStyles, useTheme } from '../../theme';
import { productUsage } from '../../useAppData';

type Segment = 'ranked' | 'using' | 'tried' | 'kit';
const VIEWS: { key: Segment; label: string }[] = [
  { key: 'ranked', label: 'Ranked' },
  { key: 'using', label: 'Using' },
  { key: 'tried', label: 'Tried' },
  { key: 'kit', label: 'For you' },
];

/** Your products: your ranking (Beli-style scores), what you're using, what you've tried and picks for you. */
export default function ProductsRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const app = useApp();
  const { me } = useSocial();
  const { active } = useSubscription();
  const { view: param } = useLocalSearchParams<{ view?: string }>();
  const view: Segment = VIEWS.some((v) => v.key === param) ? (param as Segment) : 'ranked';
  const [rating, setRating] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!app.profile) return null;

  const usage = productUsage(app.entries);
  const rated = Object.keys(app.ratings).length;
  const using = Object.values(usage).filter((u) => u.last >= today().slice(0, 7)).length;
  const month = today().slice(0, 7);
  const handle = me?.username ?? app.profile.username ?? app.profile.email.split('@')[0];
  const meRow = {
    user: handle,
    avatar: colors.rose,
    streak: currentStreak(app.entries),
    days: [...loggedDays(app.entries)].filter((d) => d.startsWith(month)).length,
  };

  return (
    <Screen tab bg={colors.grouped}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Products</Text>
            <Text style={styles.sub}>
              {rated} rated · {using} in your routine this month
            </Text>
          </View>
          <GlassIconButton
            icon={{ ios: 'plus', android: 'add', web: 'add' }}
            onPress={() => setAdding(true)}
            accessibilityLabel="Add your own product"
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {VIEWS.map((v) => {
            const on = v.key === view;
            return (
              <Pressable
                key={v.key}
                style={[styles.pill, on && styles.pillOn]}
                onPress={() => router.setParams({ view: v.key })}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{v.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {view === 'ranked' ? (
        <RankScreen
          entries={app.entries}
          ratings={app.ratings}
          opened={app.opened}
          customProducts={app.customProducts}
          ranking={app.ranking}
          onRate={setRating}
          me={meRow}
        />
      ) : view === 'using' ? (
        // Expiry badges are Premium.
        <UsingScreen entries={app.entries} customProducts={app.customProducts} opened={active ? app.opened : {}} ratings={app.ratings} />
      ) : view === 'kit' ? (
        <ProductsScreen profile={app.profile} />
      ) : (
        <MyProductsScreen
          profile={app.profile}
          entries={app.entries}
          ratings={app.ratings}
          ranking={app.ranking}
          customProducts={app.customProducts}
          onRate={setRating}
          opened={app.opened}
          onSetOpened={app.setOpened}
          remindersOn={app.remindersOn}
          onSetReminders={app.setRemindersOn}
          premium={active}
          onUnlock={() => router.push('/paywall')}
        />
      )}

      <RateSheet
        productId={rating}
        ratings={app.ratings}
        ranking={app.ranking}
        customProducts={app.customProducts}
        onDone={(id, bucket, index) => {
          app.setRanking(place(app.ranking, app.ratings, id, bucket, index));
          app.rateProduct(id, bucket);
          setRating(null);
          router.setParams({ view: 'ranked' });
        }}
        onRemove={(id) => {
          app.rateProduct(id, null);
          app.setRanking(app.ranking.filter((x) => x !== id));
          setRating(null);
        }}
        onClose={() => setRating(null)}
      />
      <AddProductSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(p) => {
          const added = app.addCustomProduct(p);
          setAdding(false);
          // Straight on to rating it, like adding a place on Beli.
          setTimeout(() => setRating(added.id), 350);
        }}
      />
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  head: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  pills: { gap: 8, marginTop: 16 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card },
  pillOn: { backgroundColor: colors.inverse },
  pillText: { fontSize: 14, fontWeight: '700', color: colors.muted },
  pillTextOn: { color: '#fff' },
}));
