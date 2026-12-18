import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORY_LABEL, Category, KIT_SECTIONS } from '../data/products';
import { createStyles, useTheme } from '../theme';
import { ProductThumb } from './ProductThumb';

type Props = {
  open: boolean;
  /** Saves the product; the caller goes on to rate it. */
  onAdd: (p: { name: string; brand: string; category: Category }) => void;
  onClose: () => void;
};

/** Add a product that isn't in the catalog: name, brand and what kind it is. */
export function AddProductSheet({ open, onAdd, onClose }: Props) {
  const styles = useStyles();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      {open && <Form onAdd={onAdd} onClose={onClose} />}
    </Modal>
  );
}

function Form({ onAdd, onClose }: Omit<Props, 'open'>) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<Category>('moisturizer');
  const ok = name.trim().length > 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.grabber} />
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
          <Text style={styles.title}>Add a product</Text>
          <Pressable
            onPress={() => ok && onAdd({ name: name.trim(), brand: brand.trim(), category })}
            disabled={!ok}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[styles.add, !ok && { opacity: 0.35 }]}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.group}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Product name"
            placeholderTextColor={colors.tertiary}
            style={styles.input}
            maxLength={60}
            autoFocus
            accessibilityLabel="Product name"
          />
          <View style={styles.sep} />
          <TextInput
            value={brand}
            onChangeText={setBrand}
            placeholder="Brand (optional)"
            placeholderTextColor={colors.tertiary}
            style={styles.input}
            maxLength={40}
            accessibilityLabel="Brand"
          />
        </View>

        <Text style={styles.label}>What kind?</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats} keyboardShouldPersistTaps="handled">
          {KIT_SECTIONS.flatMap((s) => s.categories).map((c) => {
            const on = c === category;
            return (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.cat, on && styles.catOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <ProductThumb category={c} size={30} />
                <Text style={[styles.catText, on && styles.catTextOn]}>{CATEGORY_LABEL[c]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.grouped, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink },
  cancel: { fontSize: 16, color: colors.muted },
  add: { fontSize: 16, color: colors.rose, fontWeight: '800' },
  group: { backgroundColor: colors.card, borderRadius: 16, marginHorizontal: 16, marginTop: 8 },
  input: { paddingHorizontal: 16, paddingVertical: 15, fontSize: 16, color: colors.ink },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 20, marginBottom: 10, paddingHorizontal: 20 },
  cats: { paddingHorizontal: 16, gap: 8 },
  cat: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: 999,
    paddingLeft: 5, paddingRight: 14, paddingVertical: 5, borderWidth: 1.5, borderColor: 'transparent',
  },
  catOn: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  catText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  catTextOn: { color: colors.rose, fontWeight: '800' },
}));
