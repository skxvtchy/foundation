import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '../components/Motion';
import { AddButton, GridSection, ProductGrid } from '../components/ProductGrid';
import { CATEGORY_LABEL, KIT_SECTIONS, Profile } from '../data/products';
import { today } from '../dates';
import { recommend } from '../recommend';
import { createStyles, radius, useTheme } from '../theme';

type Props = {
  profile: Profile;
  opened: Record<string, string>;
  onSetOpened: (id: string, date: string | null) => void;
  onOpen: (id: string) => void;
  /** Premium unlocks the picks; without it the grid is a locked preview. */
  premium: boolean;
};

/** Premium: one pick per category, chosen for your skin type, concerns, budget and undertone. */
export function PersonalizedScreen({ profile, opened, onSetOpened, onOpen, premium }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const sections = KIT_SECTIONS.map((s) => ({
    title: s.title,
    picks: s.categories.map((c) => recommend(profile, c)).filter((r) => !!r),
  })).filter((s) => s.picks.length > 0);

  if (!premium) {
    const preview = sections.flatMap((s) => s.picks).slice(0, 4);
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.lockedGrid} pointerEvents="none">
          <ProductGrid
            items={preview.map((r) => ({ id: r.pick.product.id, name: '••••••••••', meta: CATEGORY_LABEL[r.category], category: r.category }))}
          />
        </View>
        {/* Centred over the blurred preview */}
        <View style={styles.lockOverlay} pointerEvents="box-none">
        <View style={styles.lockCard}>
          <View style={styles.lockIcon}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={20} tintColor={colors.rose} />
          </View>
          <Text style={styles.lockTitle}>Picks made for you</Text>
          <Text style={styles.lockSub}>
            One product per step, matched to your skin type, concerns, budget and undertone, with why it suits you.
          </Text>
          <PressableScale style={styles.unlock} onPress={() => router.push('/paywall')} accessibilityRole="button">
            <Text style={styles.unlockText}>Unlock with Premium</Text>
          </PressableScale>
        </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Text style={styles.intro}>
        Chosen for {profile.skinType} skin{profile.concerns?.length ? `, ${profile.concerns.length} concern${profile.concerns.length === 1 ? '' : 's'}` : ''} and your budget.
      </Text>
      {sections.map((s) => (
        <View key={s.title}>
          <GridSection title={s.title} right={`${s.picks.length}`} />
          <ProductGrid
            onPress={onOpen}
            items={s.picks.map((r) => {
              const p = r.pick.product;
              const using = !!opened[p.id];
              return {
                id: p.id,
                name: p.name,
                category: p.category,
                meta: r.pick.reasons[0] ?? `${p.brand} · ${CATEGORY_LABEL[p.category]}`,
                accessory: (
                  <AddButton
                    on={using}
                    onPress={() => onSetOpened(p.id, using ? null : today())}
                    label={using ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`}
                  />
                ),
              };
            })}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingBottom: 120 },
  intro: { fontSize: 14, color: colors.muted, paddingHorizontal: 20, paddingTop: 14, lineHeight: 20 },
  lockedGrid: { opacity: 0.35, marginTop: 12 },
  // Centred over the grid itself, not the scroll padding below it.
  lockOverlay: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingTop: 12, paddingBottom: 120 },
  lockCard: {
    marginHorizontal: 20, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius + 8,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 22, gap: 6,
    shadowColor: colors.shadow, shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 8 },
  },
  lockIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontSize: 19, color: colors.ink, marginTop: 6 },
  lockSub: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  unlock: { alignSelf: 'stretch', marginTop: 12, backgroundColor: colors.inverse, borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  unlockText: { color: '#fff', fontSize: 15, fontWeight: '600' },
}));
