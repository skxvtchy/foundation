import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProductCard } from '../components/ProductCard';
import { KIT_SECTIONS, Profile, TIER_LABEL } from '../data/products';
import { recommend } from '../recommend';
import { colors } from '../theme';

const SKIN_LABEL = { oily: 'Oily skin', dry: 'Dry skin', combo: 'Combination skin', normal: 'Normal skin' };
const SKILL_LABEL = { new: 'Beginner', some: 'Some experience', confident: 'Confident' };
const CONCERN_LABEL = {
  acne: 'Breakouts', 'dark-circles': 'Dark circles', redness: 'Redness', pores: 'Pores', sensitivity: 'Sensitive',
};

type Props = {
  profile: Profile;
  onEdit: () => void;
};

export function ProductsScreen({ profile, onEdit }: Props) {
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
      <View style={styles.header}>
        <View />
        <Pressable onPress={onEdit} hitSlop={12}>
          <Text style={styles.link}>Edit answers</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.kicker}>YOUR KIT</Text>
        <Text style={styles.title}>Products picked for you</Text>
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

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingBottom: 40 },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 1.5, fontSize: 12, marginBottom: 6 },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { color: colors.rose, fontSize: 12, fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 10 },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 12 },
});
