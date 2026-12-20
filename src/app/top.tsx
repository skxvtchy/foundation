import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LeaderRow } from '../catalog';
import { GlassIconButton } from '../components/GlassIconButton';
import { Screen } from '../components/Screen';
import { ProductGridSkeleton } from '../components/Skeleton';
import { loadTop, TOP_TITLE, TopEmpty, TopGrid, TopKind } from '../components/TopPicks';
import { createStyles } from '../theme';

/** The whole ranked list of top skincare or top makeup, opened from "See all" on Ranked. */
export default function TopRoute() {
  const styles = useStyles();
  const { kind: raw } = useLocalSearchParams<{ kind?: string }>();
  const kind: TopKind = raw === 'makeup' ? 'makeup' : 'skincare';
  const [loaded, setLoaded] = useState<{ kind: TopKind; list: LeaderRow[] } | null>(null);
  const list = loaded?.kind === kind ? loaded.list : null;
  useEffect(() => {
    let live = true;
    loadTop(kind, 100).then((r) => live && setLoaded({ kind, list: r }));
    return () => {
      live = false;
    };
  }, [kind]);

  return (
    <Screen>
      <View style={styles.top}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={() => router.back()} accessibilityLabel="Back" size={40} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>{TOP_TITLE[kind]}</Text>
        <Text style={styles.sub}>Ranked by how many people use them and their stars</Text>
        {!list ? <ProductGridSkeleton count={6} /> : list.length === 0 ? <TopEmpty /> : <TopGrid list={list} />}
      </ScrollView>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  top: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 },
  body: { paddingBottom: 80 },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.5, paddingHorizontal: 20 },
  sub: { fontSize: 14, color: colors.muted, marginTop: 2, marginBottom: 8, paddingHorizontal: 20 },
}));
