import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BrandRow, brandLeaderboard, LeaderRow } from '../catalog';
import { GridBadge, GridSection, ProductGrid, RateStar } from '../components/ProductGrid';
import { Stars } from '../components/Stars';
import { ProductGridSkeleton } from '../components/Skeleton';
import { Member } from '../data/leaderboard';
import { CATEGORY_LABEL, CustomProduct, findProduct } from '../data/products';
import { loadTop, TOP_TITLE, TopEmpty, TopGrid, TopKind } from '../components/TopPicks';
import { ranked } from '../ranking';
import { createStyles, useTheme } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  notes: Record<string, string>;
  opened: Record<string, string>;
  customProducts: CustomProduct[];
  ranking: string[];
  /** Opens the rating sheet for a product. */
  onRate: (id: string) => void;
  /** Your row on the leaderboard (kept for callers; the grid view doesn't show it). */
  me?: Member;
};

/** Your ranking (stars and notes) and everyone's: products by use and stars, and brands by stars. */
export function RankScreen({ entries, ratings, notes, opened, customProducts, ranking, onRate }: Props) {
  const styles = useStyles();
  const [tab, setTab] = useState<'yours' | 'brands'>('brands');
  const usage = productUsage(entries);
  const list = ranked(ranking, ratings)
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);
  // Logged, opened or added by you, but not rated yet.
  const unrated = [...new Set([...Object.keys(usage), ...Object.keys(opened), ...customProducts.map((c) => c.id)])]
    .filter((id) => !ratings[id])
    .map((id) => ({ id, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p);

  return (
    <ScrollView contentContainerStyle={styles.body}>
      {/* Your own ranking, or everyone's ratings rolled up by brand */}
      <View style={styles.seg}>
        {(['brands', 'yours'] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segBtn, tab === k && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[styles.segText, tab === k && styles.segTextOn]}>{k === 'yours' ? 'Your ranking' : 'Top brands'}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'brands' ? (
        <Brands />
      ) : (
      <>
      {list.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Rate your first product</Text>
          <Text style={styles.emptyText}>Give it 1 to 5 stars and add a note if you like.</Text>
        </View>
      ) : (
        <>
          <GridSection title="Your ranking" right={`${list.length} rated`} />
          <ProductGrid
            onPress={onRate}
            items={list.map(({ id, p }, i) => ({
              id,
              name: p!.name,
              category: p!.category,
              image: p!.imageUrl,
              meta: `${p!.brand || CATEGORY_LABEL[p!.category]}${usage[id] ? ` · used ${usage[id].count}×` : ''}`,
              badge: <GridBadge text={`#${i + 1}`} tone={i < 3 ? 'dark' : 'light'} />,
              extra: <StarsAndNote stars={ratings[id]} note={notes[id]} />,
            }))}
          />
        </>
      )}

      {unrated.length > 0 && (
        <>
          <GridSection title="Waiting for a rating" right={String(unrated.length)} />
          <ProductGrid
            onPress={onRate}
            items={unrated.map(({ id, p }) => ({
              id,
              name: p!.name,
              category: p!.category,
              image: p!.imageUrl,
              meta: p!.brand || CATEGORY_LABEL[p!.category],
              accessory: <RateStar onPress={() => onRate(id)} label={`Rate ${p!.name}`} />,
            }))}
          />
        </>
      )}
      </>
      )}
    </ScrollView>
  );
}

/** Everyone's: top products (half how many use them, half stars), then brands by stars. */
function Brands() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [rows, setRows] = useState<BrandRow[] | null>(null);
  useEffect(() => {
    let live = true;
    brandLeaderboard(30).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, []);
  if (!rows) return <ProductGridSkeleton count={6} />;
  return (
    <>
      <TopPicks />
      {rows.length > 0 && <GridSection title="Top brands" right="Everyone’s stars" />}
      {rows.map((r, i) => (
        <View key={r.brand} style={styles.brandRow}>
          <Text style={[styles.brandRank, i < 3 && { color: colors.rose }]}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandName} numberOfLines={1}>{r.brand}</Text>
            <View style={styles.brandStars}>
              <Stars value={r.score} size={12} />
              <Text style={styles.brandMeta}>{r.ratings} rating{r.ratings === 1 ? '' : 's'}</Text>
            </View>
          </View>
        </View>
      ))}
    </>
  );
}

/** Stars, and your note under them, in a grid tile. */
function StarsAndNote({ stars, note }: { stars: number; note?: string }) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.tileStars}>
        <Stars value={stars} size={11} />
      </View>
      {!!note && <Text style={styles.tileNote} numberOfLines={2}>“{note}”</Text>}
    </>
  );
}

/**
 * Top skincare and makeup from real users, ranked half by how many use them and half by their stars.
 * The first 6 show here; "See all" opens the whole ranked list on its own page.
 */
function TopPicks() {
  const [picks, setPicks] = useState<Record<TopKind, LeaderRow[]> | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([loadTop('skincare'), loadTop('makeup')]).then(([skincare, makeup]) => live && setPicks({ skincare, makeup }));
    return () => {
      live = false;
    };
  }, []);
  if (!picks) return <ProductGridSkeleton count={6} />;
  if (picks.skincare.length + picks.makeup.length === 0) return <TopEmpty />;
  const section = (kind: TopKind) =>
    picks[kind].length > 0 && (
      <>
        <GridSection
          title={TOP_TITLE[kind]}
          right={picks[kind].length > 6 ? 'See all' : undefined}
          onRight={() => router.push({ pathname: '/top', params: { kind } })}
        />
        <TopGrid list={picks[kind].slice(0, 6)} />
      </>
    );
  return (
    <>
      {section('skincare')}
      {section('makeup')}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingBottom: 120 },
  rate: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 6 },
  seg: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginHorizontal: 20, marginTop: 14 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '500' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  brandRank: { width: 24, fontSize: 17, color: colors.muted, fontVariant: ['tabular-nums'] },
  brandName: { fontSize: 16, color: colors.ink },
  brandMeta: { fontSize: 12, color: colors.muted },
  tileStars: { marginTop: 5 },
  tileNote: { fontSize: 12, color: colors.ink, fontStyle: 'italic', marginTop: 4, lineHeight: 16 },
  brandStars: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  empty: { alignItems: 'center', gap: 6, paddingHorizontal: 32, paddingVertical: 40 },
  emptyTitle: { fontSize: 18, color: colors.ink },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
}));
