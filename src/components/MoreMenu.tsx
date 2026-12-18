import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

type Item = { label: string; icon: SymbolViewProps['name']; emoji: string; go: () => void };

/** Everything that isn't one of the four main tabs. */
export const MORE_ITEMS: Item[] = [
  { label: 'Your profile', icon: 'person.crop.circle.fill', emoji: '👤', go: () => router.push('/profile') },
  { label: 'Find people', icon: 'person.2.fill', emoji: '👯', go: () => router.push({ pathname: '/people', params: { tab: 'find' } }) },
  { label: 'Followers', icon: 'heart.circle.fill', emoji: '💕', go: () => router.push({ pathname: '/people', params: { tab: 'followers' } }) },
  { label: 'Ranked products', icon: 'trophy.fill', emoji: '🏆', go: () => router.navigate({ pathname: '/products', params: { view: 'ranked' } }) },
  { label: 'Undertone test', icon: 'paintpalette.fill', emoji: '🎨', go: () => router.push('/undertone') },
  { label: 'Settings', icon: 'gearshape.fill', emoji: '⚙️', go: () => router.push('/settings') },
];

/** Vertical stack of buttons that rises from the More button at the right of the tab bar. */
export function MoreMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) return;
    anim.setValue(0);
    const a = Animated.spring(anim, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [visible, anim]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={[styles.stack, { bottom: insets.bottom + 76 }]} pointerEvents="box-none">
        {MORE_ITEMS.map((item, i) => {
          // Items closest to the tab bar appear first.
          const from = MORE_ITEMS.length - 1 - i;
          const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [20 + from * 10, 0] });
          return (
            <Animated.View key={item.label} style={{ opacity: anim, transform: [{ translateY }] }}>
              <Pressable
                onPress={() => {
                  onClose();
                  item.go();
                }}
                style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.label}>{item.label}</Text>
                <View style={styles.icon}>
                  <SymbolView name={item.icon} size={18} tintColor="#fff" fallback={<Text>{item.emoji}</Text>} />
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </Modal>
  );
}

/** The same list as a full screen (used on web, where the tab bar can't open a menu). */
export function MoreList() {
  return (
    <View style={styles.list}>
      <Text style={styles.title}>More</Text>
      {MORE_ITEMS.map((item) => (
        <Pressable key={item.label} onPress={item.go} style={({ pressed }) => [styles.row, pressed && styles.itemPressed]} accessibilityRole="button">
          <View style={styles.icon}>
            <SymbolView name={item.icon} size={18} tintColor="#fff" fallback={<Text>{item.emoji}</Text>} />
          </View>
          <Text style={styles.rowLabel}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,10,15,0.35)' },
  stack: { position: 'absolute', right: 16, alignItems: 'flex-end', gap: 10 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 999,
    paddingLeft: 18, paddingRight: 6, paddingVertical: 6,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  itemPressed: { opacity: 0.75 },
  label: { fontSize: 16, fontWeight: '700', color: colors.ink },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 20, gap: 10 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 16, padding: 10,
    borderWidth: 1, borderColor: colors.line,
  },
  rowLabel: { fontSize: 17, fontWeight: '700', color: colors.ink },
});
