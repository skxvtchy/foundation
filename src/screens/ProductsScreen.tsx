import { ScrollView, Text, View } from 'react-native';
import { ProductCard } from '../components/ProductCard';
import { KIT_SECTIONS, Profile, TIER_LABEL } from '../data/products';
import { recommend } from '../recommend';
import { createStyles } from '../theme';

export const SKIN_LABEL = { oily: 'Oily skin', dry: 'Dry skin', combo: 'Combination skin', normal: 'Normal skin' };
export const SKILL_LABEL = { new: 'Beginner', some: 'Some experience', confident: 'Confident' };
export const CONCERN_LABEL = {
  acne: 'Breakouts', 'dark-circles': 'Dark circles', redness: 'Redness', pores: 'Pores', sensitivity: 'Sensitive',
};

type Props = {
  profile: Profile;
};

export function ProductsScreen({ profile }: Props) {
  const styles = useStyles();
  const tags = [
    SKILL_LABEL[profile.skill],
    SKIN_LABEL[profile.skinType],
    `${profile.undertone[0].toUpperCase()}${profile.undertone.slice(1)} undertone`,
    `${profile.coverage[0].toUpperCase()}${profile.coverage.slice(1)} coverage`,
    `${TIER_LABEL[profile.budget]} budget`,
    ...profile.concerns.map((c) => CONCERN_LABEL[c]),
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        <Text style={styles.title}>Picked for you</Text>
        <View style={styles.tags}>
          {tags.map((t) => (
            <View key={t} style={styles.tag}>
              <Text style={styles.tagText}>{t}</Text>
            </View>
          ))}
        </View>

        {KIT_SECTIONS.map((section) => (
          <View key={section.title}>
            <Text style={styles.section}>{section.title}</Text>
            {section.categories.map((c) => {
              const rec = recommend(profile, c);
              return rec ? <ProductCard key={c} rec={rec} /> : null;
            })}
          </View>
        ))}

        <Text style={styles.disclaimer}>
          Picks are examples matched to your answers, not sponsored. Always check the shade range and current price
          before buying, and patch-test new skincare if your skin is sensitive.
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '600', color: colors.ink, marginBottom: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { color: colors.rose, fontSize: 12, fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 10 },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 12 },
}));
