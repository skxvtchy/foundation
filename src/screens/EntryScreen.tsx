import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FadeIn, PressableScale } from '../components/Motion';
import { CATEGORY_LABEL, Category, CustomProduct, KIT_SECTIONS, PRODUCTS, Profile } from '../data/products';
import { addDays, formatDate, today } from '../dates';
import { deletePhoto, pickPhoto, savePhoto } from '../photos';
import { recommend } from '../recommend';
import { radius, createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = {
  entry?: JournalEntry; // editing an existing entry
  initialPhotoUri?: string; // a new log started from the ➕ with a photo already taken
  profile: Profile;
  customProducts: CustomProduct[];
  onAddCustomProduct: (p: Omit<CustomProduct, 'id'>) => CustomProduct;
  onSave: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => void;
  onBack: () => void;
};

const ALL_CATEGORIES = KIT_SECTIONS.flatMap((s) => s.categories);

export function EntryScreen({ entry, initialPhotoUri, profile, customProducts, onAddCustomProduct, onSave, onDelete, onBack }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [date, setDate] = useState(entry?.date ?? today());
  const [photoUri, setPhotoUri] = useState(entry?.photoUri ?? initialPhotoUri);
  const [note, setNote] = useState(entry?.note ?? '');
  const [selected, setSelected] = useState<string[]>(entry?.productIds ?? []);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCat, setNewCat] = useState<Category>('foundation');

  const kitIds = useMemo(
    () => ALL_CATEGORIES.map((c) => recommend(profile, c)?.pick.product.id).filter((id): id is string => !!id),
    [profile],
  );

  const all = useMemo(() => [...customProducts, ...PRODUCTS], [customProducts]);
  const q = query.trim().toLowerCase();
  const visible = q
    ? all.filter((p) => `${p.brand} ${p.name} ${CATEGORY_LABEL[p.category]}`.toLowerCase().includes(q))
    : all.filter((p) => selected.includes(p.id) || kitIds.includes(p.id) || p.id.startsWith('custom-'));

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const addPhoto = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source);
    if (p) setPhotoUri(p.uri);
  };

  const save = async () => {
    let finalUri = photoUri;
    // Newly picked photos live in a temp folder; copy them somewhere permanent.
    if (photoUri && photoUri !== entry?.photoUri) {
      finalUri = await savePhoto(photoUri);
      deletePhoto(entry?.photoUri);
    } else if (!photoUri && entry?.photoUri) {
      deletePhoto(entry.photoUri);
    }
    onSave({
      id: entry?.id ?? String(Date.now()),
      date,
      photoUri: finalUri,
      note: note.trim(),
      productIds: selected,
      lookId: entry?.lookId,
    });
  };

  const addCustom = () => {
    if (!newName.trim()) return;
    const p = onAddCustomProduct({ name: newName.trim(), brand: newBrand.trim(), category: newCat });
    setSelected((s) => [...s, p.id]);
    setNewName('');
    setNewBrand('');
    setAdding(false);
  };

  const confirmDelete = () =>
    Alert.alert('Delete entry?', 'This removes the entry and its photo from your journal. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => entry && onDelete(entry) },
    ]);

  const isToday = date >= today();

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{entry ? 'Edit entry' : 'New entry'}</Text>
        <Pressable onPress={save} hitSlop={12}>
          <Text style={[styles.link, { fontWeight: '800' }]}>Save</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* Date */}
        <Text style={styles.label}>Date</Text>
        <View style={styles.dateRow}>
          <Pressable style={styles.dateBtn} onPress={() => setDate(addDays(date, -1))} hitSlop={8}>
            <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={18} weight="semibold" tintColor={colors.rose} fallback={<Text style={styles.dateArrow}>‹</Text>} />
          </Pressable>
          <Text style={styles.dateText}>{formatDate(date)}</Text>
          <Pressable
            style={[styles.dateBtn, isToday && { opacity: 0.3 }]}
            disabled={isToday}
            onPress={() => setDate(addDays(date, 1))}
            hitSlop={8}
          >
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} weight="semibold" tintColor={colors.rose} fallback={<Text style={styles.dateArrow}>›</Text>} />
          </Pressable>
        </View>

        {/* Photo */}
        <Text style={styles.label}>Photo</Text>
        {photoUri ? (
          <FadeIn>
            <Image source={{ uri: photoUri }} style={styles.photo} />
            <View style={styles.row}>
              <Pressable style={[styles.smallBtn, { flex: 1 }]} onPress={() => addPhoto('library')}>
                <Text style={styles.smallBtnText}>Replace</Text>
              </Pressable>
              <Pressable style={[styles.smallBtn, { flex: 1 }]} onPress={() => setPhotoUri(undefined)}>
                <Text style={[styles.smallBtnText, { color: colors.bad }]}>Remove</Text>
              </Pressable>
            </View>
          </FadeIn>
        ) : (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <PressableScale style={styles.photoBtn} onPress={() => addPhoto('camera')} accessibilityRole="button">
                <View style={styles.photoBtnIcon}>
                  <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={22} tintColor={colors.rose} fallback={null} />
                </View>
                <Text style={styles.photoBtnText}>Take photo</Text>
              </PressableScale>
            </View>
            <View style={{ flex: 1 }}>
              <PressableScale style={styles.photoBtn} onPress={() => addPhoto('library')} accessibilityRole="button">
                <View style={styles.photoBtnIcon}>
                  <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={22} tintColor={colors.rose} fallback={null} />
                </View>
                <Text style={styles.photoBtnText}>Upload</Text>
              </PressableScale>
            </View>
          </View>
        )}

        {/* Note */}
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          placeholder="What did you try? What went well, what would you change?"
          placeholderTextColor={colors.muted}
          multiline
        />

        {/* Products */}
        <Text style={styles.label}>Products used {selected.length > 0 && `(${selected.length})`}</Text>
        <TextInput
          style={[styles.input, { minHeight: 0 }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search all products…"
          placeholderTextColor={colors.muted}
          autoCorrect={false}
        />
        {!q && <Text style={styles.hint}>Showing your kit — search to find anything else.</Text>}
        {visible.map((p) => {
          const on = selected.includes(p.id);
          return (
            <Pressable key={p.id} style={[styles.product, on && styles.productOn]} onPress={() => toggle(p.id)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productCat}>{CATEGORY_LABEL[p.category]}</Text>
                <Text style={styles.productName}>
                  {p.brand ? `${p.brand} ` : ''}
                  {p.name}
                </Text>
              </View>
              <View style={[styles.check, on && styles.checkOn]}>{on && <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} weight="bold" tintColor="#fff" fallback={null} />}</View>
            </Pressable>
          );
        })}
        {!!q && visible.length === 0 && <Text style={styles.hint}>No matches — add it below.</Text>}

        {adding ? (
          <View style={styles.addBox}>
            <Text style={styles.addTitle}>Add your own product</Text>
            <TextInput style={styles.input} value={newName} onChangeText={setNewName} placeholder="Product name" placeholderTextColor={colors.muted} />
            <TextInput style={[styles.input, { marginTop: 8 }]} value={newBrand} onChangeText={setNewBrand} placeholder="Brand (optional)" placeholderTextColor={colors.muted} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catRow}>
              {ALL_CATEGORIES.map((c) => (
                <Pressable key={c} onPress={() => setNewCat(c)} style={[styles.catChip, newCat === c && styles.catChipOn]}>
                  <Text style={[styles.catChipText, newCat === c && { color: '#fff' }]}>{CATEGORY_LABEL[c]}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={[styles.row, { marginTop: 12 }]}>
              <Pressable style={[styles.smallBtn, { flex: 1 }]} onPress={() => setAdding(false)}>
                <Text style={styles.smallBtnText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.smallBtn, styles.smallBtnPrimary, { flex: 1 }]} onPress={addCustom}>
                <Text style={[styles.smallBtnText, { color: '#fff' }]}>Add</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable onPress={() => { setAdding(true); setNewName(query); }} style={styles.addLink}>
            <SymbolView name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }} size={18} tintColor={colors.rose} fallback={null} />
            <Text style={styles.link}>Add a product that’s not listed</Text>
          </Pressable>
        )}

        <PressableScale onPress={save} style={styles.saveBtn} accessibilityRole="button">
          <Text style={styles.saveText}>Save entry</Text>
        </PressableScale>

        {entry && (
          <Pressable onPress={confirmDelete} style={styles.deleteBtn}>
            <Text style={styles.deleteText}>Delete entry</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((colors) => ({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  headerTitle: { fontWeight: '700', color: colors.ink, fontSize: 16 },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 60 },
  label: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 18, marginBottom: 8 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 8, marginBottom: 4 },
  dateRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius,
    borderWidth: 1, borderColor: colors.line, padding: 6,
  },
  dateBtn: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  dateArrow: { fontSize: 24, color: colors.rose, fontWeight: '600' },
  dateText: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '600', color: colors.ink },
  row: { flexDirection: 'row', gap: 10 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius, backgroundColor: colors.line, marginBottom: 10 },
  photoBtn: {
    backgroundColor: colors.roseSoft, borderRadius: radius, borderCurve: 'continuous', paddingVertical: 20,
    paddingHorizontal: 12, alignItems: 'center', gap: 8,
  },
  photoBtnIcon: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card,
  },
  photoBtnText: { fontWeight: '700', color: colors.ink },
  smallBtn: {
    borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card,
  },
  smallBtnPrimary: { backgroundColor: colors.rose, borderColor: colors.rose },
  smallBtnText: { fontWeight: '600', color: colors.ink },
  input: {
    backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 12,
    fontSize: 15, color: colors.ink, minHeight: 80, textAlignVertical: 'top',
  },
  product: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 14, marginTop: 8, borderWidth: 2, borderColor: colors.line,
  },
  productOn: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  productCat: { color: colors.rose, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  productName: { color: colors.ink, fontSize: 15, fontWeight: '600', marginTop: 2 },
  check: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  checkMark: { color: '#fff', fontWeight: '800', fontSize: 13 },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14 },
  catScroll: { marginHorizontal: -14, marginTop: 10 },
  catRow: { gap: 6, paddingHorizontal: 14 },
  addBox: { backgroundColor: colors.peach, borderRadius: radius, padding: 14, marginTop: 14 },
  addTitle: { fontWeight: '700', color: colors.ink, marginBottom: 10 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card },
  catChipOn: { backgroundColor: colors.rose },
  catChipText: { fontWeight: '600', fontSize: 13, color: colors.ink },
  saveBtn: { backgroundColor: colors.rose, borderRadius: 999, padding: 16, alignItems: 'center', marginTop: 24 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  deleteBtn: { alignSelf: 'center', marginTop: 20, padding: 10 },
  deleteText: { color: colors.bad, fontWeight: '600' },
}));
