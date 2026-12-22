import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Category, CATEGORY_LABEL } from '../data/products';
import { createStyles } from '../theme';
import { AddButton, ProductGrid } from './ProductGrid';
import { SectionHeader } from './ProfileCards';
import { useProductUse } from './ProductUse';

export type ProfileProduct = {
  id: string;
  name: string;
  category: Category;
  image?: string | null;
  brand: string;
  link?: string | null;
  /** After the brand ("In 2 posts"). */
  label?: string;
};

const SHOWN = 6;

/** Products someone has used, on their profile, in the Products page's grid, with a check on the ones you use. */
export function ProfileProducts({ title, items, empty, onAdd }: {
  title: string;
  items: ProfileProduct[];
  /** Said when there are none; without it the section is left out. */
  empty?: string;
  onAdd?: () => void;
}) {
  const styles = useStyles();
  const [all, setAll] = useState(false);
  if (items.length === 0 && !empty) return null;
  return (
    <View style={styles.wrap}>
      <SectionHeader
        title={title}
        right={
          items.length > SHOWN ? (
            <Pressable onPress={() => setAll((v) => !v)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>{all ? 'Show less' : `See all ${items.length}`}</Text>
            </Pressable>
          ) : undefined
        }
      />
      {items.length === 0 && (
        <View style={styles.none}>
          <Text style={styles.note}>{empty}</Text>
          {onAdd && (
            <Pressable onPress={onAdd} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>Add a product</Text>
            </Pressable>
          )}
        </View>
      )}
      {items.length > 0 && (
        <ProductGrid
          onPress={(id) => router.push({ pathname: '/product/[id]', params: { id } })}
          items={(all ? items : items.slice(0, SHOWN)).map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            image: p.image,
            meta: [p.brand || CATEGORY_LABEL[p.category], p.label].filter(Boolean).join(' · '),
            accessory: <UseButton p={p} />,
          }))}
        />
      )}
    </View>
  );
}

/** ✓ when you're using it now, + when you're not. */
function UseButton({ p }: { p: ProfileProduct }) {
  const { status, move } = useProductUse({ id: p.id, name: p.name, brand: p.brand, category: p.category, imageUrl: p.image, link: p.link });
  const using = status === 'using';
  const toggle = () => {
    if (!using) return move('using');
    Alert.alert(`Stop using ${p.name}?`, 'It moves to the products you’ve tried.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop using', onPress: () => move('tried') },
    ]);
  };
  return <AddButton on={using} onPress={toggle} label={using ? `Stop using ${p.name}` : `Add ${p.name} to what you’re using`} />;
}

const useStyles = createStyles((colors) => ({
  wrap: { paddingBottom: 12 },
  note: { fontSize: 12, lineHeight: 17, color: colors.muted },
  none: { paddingHorizontal: 20, gap: 8, alignItems: 'flex-start', paddingBottom: 8 },
  link: { fontSize: 15, fontWeight: '500', color: colors.rose },
}));
