import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

export type Tab = 'home' | 'tryon' | 'journal' | 'products' | 'myproducts';

export const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Home', icon: '🏠' },
  { key: 'tryon', label: 'Try on', icon: '🪄' },
  { key: 'journal', label: 'Journal', icon: '📸' },
  { key: 'products', label: 'My kit', icon: '🛍️' },
  { key: 'myproducts', label: 'Tried', icon: '✅' },
];

export function isTab(name: string): name is Tab {
  return TABS.some((t) => t.key === name);
}

type Props = { active: Tab; onSelect: (tab: Tab) => void };

export function TabBar({ active, onSelect }: Props) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.key === active;
        return (
          <Pressable
            key={t.key}
            style={styles.tab}
            onPress={() => onSelect(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
          >
            <Text style={[styles.icon, !on && styles.iconOff]}>{t.icon}</Text>
            <Text style={[styles.label, on && styles.labelOn]}>{t.label}</Text>
            {on && <View style={styles.indicator} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line,
    paddingTop: 8, paddingBottom: 4,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 },
  icon: { fontSize: 22 },
  iconOff: { opacity: 0.45 },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted },
  labelOn: { color: colors.rose, fontWeight: '800' },
  indicator: { position: 'absolute', top: -9, width: 28, height: 3, borderRadius: 2, backgroundColor: colors.rose },
});
