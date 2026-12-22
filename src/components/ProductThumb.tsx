import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useProductImage } from '../beautyProducts';
import { Category } from '../data/products';
import { Image } from './CachedImage';

/** A coloured tile with an icon for the product's category: SF Symbols on iOS, Material icons elsewhere. */
const LOOK: Record<Category, { icon: SymbolViewProps['name']; emoji: string; bg: string; fg: string }> = {
  cleanser: { icon: { ios: 'drop.fill', android: 'soap', web: 'soap' }, emoji: '🫧', bg: '#E3F1F6', fg: '#3B8BA8' },
  moisturizer: { icon: { ios: 'humidity.fill', android: 'water_drop', web: 'water_drop' }, emoji: '💧', bg: '#E6F0FB', fg: '#3D72B8' },
  sunscreen: { icon: { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' }, emoji: '☀️', bg: '#FFF2D9', fg: '#D08A12' },
  primer: { icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }, emoji: '✨', bg: '#F1EAF8', fg: '#8357B0' },
  foundation: { icon: { ios: 'drop.halffull', android: 'opacity', web: 'opacity' }, emoji: '🧴', bg: '#F6E6DA', fg: '#A8643A' },
  concealer: { icon: { ios: 'pencil.tip', android: 'brush', web: 'brush' }, emoji: '🖌️', bg: '#F8EBE1', fg: '#B07050' },
  powder: { icon: { ios: 'circle.hexagongrid.fill', android: 'blur_on', web: 'blur_on' }, emoji: '🪞', bg: '#F3EEE8', fg: '#8C7560' },
  setting: { icon: { ios: 'humidity', android: 'shower', web: 'shower' }, emoji: '💦', bg: '#E8F3F1', fg: '#3E8C80' },
  brows: { icon: { ios: 'eyebrow', android: 'face_retouching_natural', web: 'face_retouching_natural' }, emoji: '🤎', bg: '#EFE6DF', fg: '#6E4B36' },
  eyeshadow: { icon: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' }, emoji: '🎨', bg: '#F5E6EF', fg: '#A64D7E' },
  eyeliner: { icon: { ios: 'pencil.line', android: 'ink_pen', web: 'ink_pen' }, emoji: '✒️', bg: '#E9E9EC', fg: '#2B2B33' },
  mascara: { icon: { ios: 'eye.fill', android: 'visibility', web: 'visibility' }, emoji: '👁️', bg: '#ECEAF0', fg: '#3E3A4A' },
  blush: { icon: { ios: 'heart.fill', android: 'spa', web: 'spa' }, emoji: '🌸', bg: '#FBE4EA', fg: '#D9507A' },
  bronzer: { icon: { ios: 'sun.haze.fill', android: 'wb_twilight', web: 'wb_twilight' }, emoji: '🥉', bg: '#F7E7D6', fg: '#B5703A' },
  lips: { icon: { ios: 'mouth.fill', android: 'favorite', web: 'favorite' }, emoji: '💋', bg: '#FADDE3', fg: '#C2264F' },
  other: { icon: { ios: 'shower.fill', android: 'shower', web: 'shower' }, emoji: '🧼', bg: '#E9EFEA', fg: '#4E7A5B' },
};

type Props = {
  category: Category;
  size?: number;
  /** The product's id: finds its photo when the copy we have was saved without one. */
  id?: string;
  /** Its photo, when already known. */
  image?: string | null;
};

/** The product's photo; the category icon when it has none or it won't load. */
export function ProductThumb({ category, size = 56, id, image }: Props) {
  const uri = useProductImage(id, image);
  const [failed, setFailed] = useState<string | null>(null);
  if (uri && failed !== uri) {
    return (
      <View style={[styles.tile, styles.photoTile, { width: size, height: size, borderRadius: size * 0.26 }]}>
        <Image
          source={{ uri }}
          style={{ width: size * 0.9, height: size * 0.9 }}
          resizeMode="contain"
          onError={() => setFailed(uri)}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }
  const l = LOOK[category];
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.26, backgroundColor: l.bg }]}>
      <SymbolView name={l.icon} size={size * 0.46} style={{ width: size * 0.46, height: size * 0.46 }} resizeMode="scaleAspectFit" tintColor={l.fg} fallback={<Text style={{ fontSize: size * 0.45 }}>{l.emoji}</Text>} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  // Product photos are shot on white, so the tile is white in dark mode too.
  photoTile: { backgroundColor: '#fff', overflow: 'hidden' },
});
