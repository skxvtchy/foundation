import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../../AppDataContext';
import { AddProductSheet } from '../../components/AddProductSheet';
import { RateSheet } from '../../components/RateSheet';
import { Screen } from '../../components/Screen';
import { today } from '../../dates';
import { place } from '../../ranking';
import { PersonalizedScreen } from '../../screens/PersonalizedScreen';
import { RankScreen } from '../../screens/RankScreen';
import { ShopScreen } from '../../screens/ShopScreen';
import { YoursScreen } from '../../screens/YoursScreen';
import { useSocial } from '../../SocialContext';
import { useSubscription } from '../../SubscriptionContext';
import { currentStreak, loggedDays } from '../../stats';
import { createStyles, useTheme } from '../../theme';
import { productUsage } from '../../useAppData';

type Segment = 'shop' | 'ranked' | 'yours' | 'personal';
const VIEWS: { key: Segment; label: string }[] = [
  { key: 'shop', label: 'Shop' },
  { key: 'ranked', label: 'Ranked' },
  { key: 'yours', label: 'Yours' },
  { key: 'personal', label: 'Matches' },
];

/** Your products: your ranking (Beli-style scores), what you're using, what you've tried and picks for you. */
export default function ProductsRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const app = useApp();
  const { me } = useSocial();
  const { active } = useSubscription();
  const { view: raw, rate } = useLocalSearchParams<{ view?: string; rate?: string }>();
  // Older links used separate Using and Tried views.
  const param = raw === 'using' || raw === 'tried' ? 'yours' : raw;
  const view: Segment = VIEWS.some((v) => v.key === param) ? (param as Segment) : 'shop';
  const [rating, setRating] = useState<string | null>(null);
  // A product page's "Rate it" lands here with ?rate=<id>.
  const [rateParam, setRateParam] = useState<string | undefined>();
  if (rate !== rateParam) {
    setRateParam(rate);
    if (rate) setRating(rate);
  }
  const openProduct = (id: string) => router.push({ pathname: '/product/[id]', params: { id } });
  const [adding, setAdding] = useState(false);
  const [addQuery, setAddQuery] = useState('');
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
    <Screen tab bg={colors.bg}>
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Products</Text>
            <Text style={styles.sub}>
              {rated} rated · {using} in your routine this month
            </Text>
          </View>
        </View>
        <View style={styles.tabs}>
          {VIEWS.map((v) => {
            const on = v.key === view;
            return (
              <Pressable
                key={v.key}
                style={styles.tab}
                onPress={() => router.setParams({ view: v.key })}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{v.label}</Text>
                {on && <View style={styles.tabLine} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {view === 'shop' ? (
        <ShopScreen
          customProducts={app.customProducts}
          opened={app.opened}
          onSetOpened={app.setOpened}
          onOpen={openProduct}
          onSubmitNew={(q?: string) => {
            setAddQuery(q ?? '');
            setAdding(true);
          }}
        />
      ) : view === 'ranked' ? (
        <RankScreen
          entries={app.entries}
          ratings={app.ratings}
          notes={app.notes}
          opened={app.opened}
          customProducts={app.customProducts}
          ranking={app.ranking}
          onRate={setRating}
          me={meRow}
        />
      ) : view === 'personal' ? (
        <PersonalizedScreen
          profile={app.profile}
          opened={app.opened}
          onSetOpened={app.setOpened}
          onOpen={openProduct}
          premium={active}
        />
      ) : (
        <YoursScreen
          entries={app.entries}
          customProducts={app.customProducts}
          ratings={app.ratings}
          opened={app.opened}
          onSetOpened={app.setOpened}
          premium={active}
          onOpen={openProduct}
          onRate={setRating}
          onSubmitNew={(q?: string) => {
            setAddQuery(q ?? '');
            setAdding(true);
          }}
        />
      )}

      <RateSheet
        productId={rating}
        ratings={app.ratings}
        notes={app.notes}
        customProducts={app.customProducts}
        onDone={(id, stars, note) => {
          app.setRanking(place(app.ranking, app.ratings, id, stars));
          app.rateProduct(id, stars, note);
          setRating(null);
          router.setParams({ view: 'ranked' });
        }}
        onRemove={(id) => {
          app.rateProduct(id, null);
          app.setRanking(app.ranking.filter((x) => x !== id));
          setRating(null);
        }}
        onClose={() => {
          setRating(null);
          if (rate) router.setParams({ rate: undefined });
        }}
      />
      <AddProductSheet
        open={adding}
        initialQuery={addQuery}
        onClose={() => setAdding(false)}
        onPersonal={(p) => {
          // Another shop's link: saved to your own account only; it never goes into the public shop.
          const added = app.addCustomProduct(p);
          setAdding(false);
          setTimeout(() => setRating(added.id), 350);
        }}
        onPick={(p) => {
          // Found on Amazon: it's in the shop now, with its photo. Saved on your account like Shop's "+".
          app.saveCustomProduct({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.imageUrl });
          setAdding(false);
          setTimeout(() => setRating(p.id), 350);
        }}
      />
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  // Strava-style top: a compact title row, then full-width tabs that never scroll.
  head: { paddingTop: 4, backgroundColor: colors.bg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 6 },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  tabs: { flexDirection: 'row', marginTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: '600' },
  tabLine: { position: "absolute", left: 16, right: 16, bottom: 0, height: 3, borderRadius: 2, backgroundColor: colors.rose },
}));
