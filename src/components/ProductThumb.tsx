import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { Category } from '../data/products';

/** A coloured tile with an icon for the product's category, used as its picture. */
const LOOK: Record<Category, { icon: SymbolViewProps['name']; emoji: string; bg: string; fg: string }> = {
  cleanser: { icon: 'drop.fill', emoji: '🫧', bg: '#E3F1F6', fg: '#3B8BA8' },
  moisturizer: { icon: 'humidity.fill', emoji: '💧', bg: '#E6F0FB', fg: '#3D72B8' },
  sunscreen: { icon: 'sun.max.fill', emoji: '☀️', bg: '#FFF2D9', fg: '#D08A12' },
  primer: { icon: 'sparkles', emoji: '✨', bg: '#F1EAF8', fg: '#8357B0' },
  foundation: { icon: 'drop.halffull', emoji: '🧴', bg: '#F6E6DA', fg: '#A8643A' },
  concealer: { icon: 'pencil.tip', emoji: '🖌️', bg: '#F8EBE1', fg: '#B07050' },
  powder: { icon: 'circle.hexagongrid.fill', emoji: '🪞', bg: '#F3EEE8', fg: '#8C7560' },
  brows: { icon: 'eyebrow', emoji: '🤎', bg: '#EFE6DF', fg: '#6E4B36' },
  eyeshadow: { icon: 'paintpalette.fill', emoji: '🎨', bg: '#F5E6EF', fg: '#A64D7E' },
  eyeliner: { icon: 'pencil.line', emoji: '✒️', bg: '#E9E9EC', fg: '#2B2B33' },
  mascara: { icon: 'eye.fill', emoji: '👁️', bg: '#ECEAF0', fg: '#3E3A4A' },
  blush: { icon: 'heart.fill', emoji: '🌸', bg: '#FBE4EA', fg: '#D9507A' },
  bronzer: { icon: 'sun.haze.fill', emoji: '🥉', bg: '#F7E7D6', fg: '#B5703A' },
  lips: { icon: 'mouth.fill', emoji: '💋', bg: '#FADDE3', fg: '#C2264F' },
};

export function ProductThumb({ category, size = 56 }: { category: Category; size?: number }) {
  const l = LOOK[category];
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.26, backgroundColor: l.bg }]}>
      <SymbolView name={l.icon} size={size * 0.46} tintColor={l.fg} fallback={<Text style={{ fontSize: size * 0.45 }}>{l.emoji}</Text>} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
