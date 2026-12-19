import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Image } from '../components/CachedImage';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DatePickerSheet } from '../components/DatePickerSheet';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { ProductPickerSheet } from '../components/ProductPickerSheet';
import { CATEGORY_LABEL, Category, CustomProduct, KIT_SECTIONS, PRODUCTS, Profile } from '../data/products';
import { addDays, formatDate, today } from '../dates';
import { deletePhoto, pickPhoto, savePhoto } from '../photos';
import { recommend } from '../recommend';
import { radius, createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = {
  entry?: JournalEntry; // editing an existing entry
  initialPhotoUri?: string; // a new log started from the ➕ with a photo already taken
  /** For a new entry on a past day, picked from the calendar. */
  initialDate?: string;
  /** Products you're using now; a new entry starts with all of them ticked. */
  usingIds?: string[];
  profile: Profile;
  customProducts: CustomProduct[];
  onAddCustomProduct: (p: Omit<CustomProduct, 'id'>) => CustomProduct;
  onSave: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => void;
  onBack: () => void;
};

const ALL_CATEGORIES = KIT_SECTIONS.flatMap((s) => s.categories);
const icon = (ios: string, android: string): SymbolViewProps['name'] => ({ ios, android, web: android }) as SymbolViewProps['name'];

export function EntryScreen({
  entry, initialPhotoUri, initialDate, usingIds = [], profile, customProducts, onAddCustomProduct, onSave, onDelete, onBack,
}: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [date, setDate] = useState(entry?.date ?? initialDate ?? today());
  const [photoUri, setPhotoUri] = useState(entry?.photoUri ?? initialPhotoUri);
  const [note, setNote] = useState(entry?.note ?? '');
  // A new entry starts with everything you're using now; untick what you skipped today.
  const [selected, setSelected] = useState<string[]>(entry?.productIds ?? usingIds);
  // The list shows only what you used; "Add product" opens a search to add more.
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCat, setNewCat] = useState<Category>('foundation');
  const [saving, setSaving] = useState(false);
  const [pickDate, setPickDate] = useState(false);

  const kitIds = useMemo(
    () => ALL_CATEGORIES.map((c) => recommend(profile, c)?.pick.product.id).filter((id): id is string => !!id),
    [profile],
  );

  const all = useMemo(() => [...customProducts, ...PRODUCTS], [customProducts]);
  const used = selected.map((id) => all.find((p) => p.id === id)).filter((p): p is (typeof all)[number] => !!p);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const addPhoto = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source);
    if (p) setPhotoUri(p.uri);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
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
      scan: entry?.scan,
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
  const dayLabel = isToday ? 'Today' : date === addDays(today(), -1) ? 'Yesterday' : formatDate(date);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header: close, the day (with arrows), delete */}
      <View style={styles.header}>
        <GlassIconButton icon={icon('xmark', 'close')} onPress={onBack} accessibilityLabel="Close" size={40} />
        <View style={styles.datePill}>
          <Pressable onPress={() => setDate(addDays(date, -1))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous day">
            <SymbolView name={icon('chevron.left', 'chevron_left')} size={13} weight="semibold" tintColor={colors.muted} />
          </Pressable>
          {/* Tap the day to pick another one from a calendar */}
          <Pressable onPress={() => setPickDate(true)} hitSlop={8} style={styles.dateTap} accessibilityRole="button" accessibilityLabel={`Change day, ${dayLabel}`}>
            <SymbolView name={icon('calendar', 'calendar_month')} size={14} tintColor={colors.rose} />
            <Text style={styles.dateText}>{dayLabel}</Text>
          </Pressable>
          <Pressable
            onPress={() => setDate(addDays(date, 1))}
            disabled={isToday}
            hitSlop={10}
            style={isToday && { opacity: 0.25 }}
            accessibilityRole="button"
            accessibilityLabel="Next day"
          >
            <SymbolView name={icon('chevron.right', 'chevron_right')} size={13} weight="semibold" tintColor={colors.muted} />
          </Pressable>
        </View>
        {entry ? (
          <GlassIconButton icon={icon('trash', 'delete')} onPress={confirmDelete} accessibilityLabel="Delete entry" size={40} tint={colors.bad} />
        ) : (
          <View style={styles.roundGhost} />
        )}
      </View>

      <DatePickerSheet
        visible={pickDate}
        value={date}
        onPick={(d) => {
          setDate(d);
          setPickDate(false);
        }}
        onClose={() => setPickDate(false)}
      />

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Text style={styles.title}>{entry ? 'Edit your day' : 'Log your day'}</Text>
        <Text style={styles.sub}>A photo, what you used and how your skin felt.</Text>

        {/* Photo */}
        {photoUri ? (
          <FadeIn style={styles.photoWrap}>
            <Image source={{ uri: photoUri }} style={styles.photo} />
            <View style={styles.photoBar}>
              <PhotoAction label="Retake" ios="camera" android="photo_camera" onPress={() => addPhoto('camera')} />
              <PhotoAction label="Replace" ios="photo.on.rectangle" android="photo_library" onPress={() => addPhoto('library')} />
              <PhotoAction label="Remove" ios="trash" android="delete" onPress={() => setPhotoUri(undefined)} />
            </View>
          </FadeIn>
        ) : (
          <View style={styles.photoEmpty}>
            <View style={styles.photoIcon}>
              <SymbolView name={icon('faceid', 'face')} size={26} tintColor={colors.rose} />
            </View>
            <Text style={styles.photoTitle}>Add a photo</Text>
            <Text style={styles.photoSub}>Same light and angle each day makes changes easy to see.</Text>
            <View style={styles.photoBtns}>
              <PressableScale style={[styles.pillBtn, styles.pillDark]} onPress={() => addPhoto('camera')} accessibilityRole="button">
                <SymbolView name={icon('camera.fill', 'photo_camera')} size={14} tintColor="#fff" />
                <Text style={[styles.pillText, { color: '#fff' }]}>Camera</Text>
              </PressableScale>
              <PressableScale style={styles.pillBtn} onPress={() => addPhoto('library')} accessibilityRole="button">
                <SymbolView name={icon('photo.on.rectangle', 'photo_library')} size={14} tintColor={colors.ink} />
                <Text style={styles.pillText}>Library</Text>
              </PressableScale>
            </View>
          </View>
        )}

        {/* Products */}
        <View style={styles.sectionRow}>
          <Text style={styles.section}>Products used</Text>
          <Text style={styles.count}>{selected.length} selected</Text>
        </View>
        {usingIds.length > 0 && !entry && (
          <Text style={styles.hint}>What you’re using now is already here. Tap a product to take it off.</Text>
        )}

        <View style={styles.list}>
          {used.map((p, i) => (
            <Pressable
              key={p.id}
              style={({ pressed }) => [styles.product, i > 0 && styles.productLine, pressed && { opacity: 0.7 }]}
              onPress={() => toggle(p.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: true }}
              accessibilityHint="Removes it from this day"
            >
              <ProductThumb category={p.category} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.productName} numberOfLines={1}>{p.name}</Text>
                <Text style={styles.productMeta} numberOfLines={1}>
                  {p.brand || CATEGORY_LABEL[p.category]}
                  {usingIds.includes(p.id) ? ' · Using now' : ''}
                </Text>
              </View>
              <View style={[styles.check, styles.checkOn]}>
                <SymbolView name={icon('checkmark', 'check')} size={12} weight="bold" tintColor="#fff" />
              </View>
            </Pressable>
          ))}

          {/* Last row: opens a searchable checklist of every product */}
          <Pressable
            onPress={() => setPicking(true)}
            style={({ pressed }) => [styles.product, used.length > 0 && styles.productLine, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <View style={styles.addIcon}>
              <SymbolView name={icon('plus', 'add')} size={16} weight="semibold" tintColor={colors.rose} />
            </View>
            <Text style={[styles.productName, { color: colors.rose }]}>Add product</Text>
          </Pressable>
        </View>
        <ProductPickerSheet
          visible={picking}
          onClose={() => setPicking(false)}
          products={all}
          selected={selected}
          onToggle={toggle}
          suggestedIds={[...usingIds, ...kitIds]}
          onAddOwn={(name) => {
            setNewName(name);
            setAdding(true);
          }}
        />

        {adding ? (
          <View style={styles.addBox}>
            <Text style={styles.addTitle}>Add your own product</Text>
            <TextInput style={styles.field} value={newName} onChangeText={setNewName} placeholder="Product name" placeholderTextColor={colors.tertiary} />
            <TextInput style={[styles.field, { marginTop: 8 }]} value={newBrand} onChangeText={setNewBrand} placeholder="Brand (optional)" placeholderTextColor={colors.tertiary} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catRow}>
              {ALL_CATEGORIES.map((c) => (
                <Pressable key={c} onPress={() => setNewCat(c)} style={[styles.catChip, newCat === c && styles.catChipOn]}>
                  <Text style={[styles.catChipText, newCat === c && { color: '#fff' }]}>{CATEGORY_LABEL[c]}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.photoBtns}>
              <PressableScale style={styles.pillBtn} onPress={() => setAdding(false)} accessibilityRole="button">
                <Text style={styles.pillText}>Cancel</Text>
              </PressableScale>
              <PressableScale style={[styles.pillBtn, styles.pillDark]} onPress={addCustom} accessibilityRole="button">
                <Text style={[styles.pillText, { color: '#fff' }]}>Add</Text>
              </PressableScale>
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => {
              setAdding(true);
              setNewName('');
            }}
            style={styles.addLink}
            accessibilityRole="button"
          >
            <SymbolView name={icon('plus', 'add')} size={14} tintColor={colors.rose} />
            <Text style={styles.addLinkText}>Add a product that’s not listed</Text>
          </Pressable>
        )}

        {/* Notes */}
        <Text style={[styles.section, { marginTop: 26 }]}>Notes</Text>
        <TextInput
          style={styles.notes}
          value={note}
          onChangeText={setNote}
          placeholder="How did your skin feel? Anything new?"
          placeholderTextColor={colors.tertiary}
          multiline
        />
      </ScrollView>

      {/* Big Save button, always on screen */}
      <View style={styles.footer} pointerEvents="box-none">
        <PressableScale onPress={onBack} style={styles.cancelBtn} accessibilityRole="button">
          <Text style={styles.cancelText}>Cancel</Text>
        </PressableScale>
        <PressableScale onPress={save} style={[styles.saveBtn, saving && { opacity: 0.6 }]} accessibilityRole="button" disabled={saving}>
          <Text style={styles.saveText}>{entry ? 'Save changes' : 'Save entry'}</Text>
          {selected.length > 0 && <Text style={styles.saveSub}>{selected.length} product{selected.length === 1 ? '' : 's'}</Text>}
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

function PhotoAction({ label, ios, android, onPress }: { label: string; ios: string; android: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <PressableScale style={styles.photoAction} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView name={icon(ios, android)} size={14} tintColor="#fff" />
      <Text style={styles.photoActionText}>{label}</Text>
    </PressableScale>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  roundGhost: { width: 38, height: 38 },
  datePill: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, height: 38, borderRadius: 999,
    borderWidth: 1, borderColor: colors.line,
  },
  dateText: { fontSize: 15, fontWeight: '500', color: colors.ink, minWidth: 80, textAlign: 'center' },
  dateTap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 140 },
  title: { fontSize: 28, fontWeight: '400', color: colors.ink, letterSpacing: -0.6 },
  sub: { fontSize: 14, color: colors.muted, marginTop: 4, marginBottom: 18 },
  photoWrap: { borderRadius: radius + 8, borderCurve: 'continuous', overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 4 / 5, backgroundColor: colors.fill },
  photoBar: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', gap: 8 },
  photoAction: {
    flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10,
    borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  photoActionText: { color: '#fff', fontSize: 13, fontWeight: '500' },
  photoEmpty: {
    alignItems: 'center', paddingVertical: 30, paddingHorizontal: 24, borderRadius: radius + 8, borderCurve: 'continuous',
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.chart, backgroundColor: colors.roseTint,
  },
  photoIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  photoTitle: { fontSize: 18, color: colors.ink, marginTop: 12 },
  photoSub: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 18, marginTop: 4 },
  photoBtns: { flexDirection: 'row', gap: 10, marginTop: 16, alignSelf: 'stretch' },
  pillBtn: {
    flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
    borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  pillDark: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  pillText: { fontSize: 14, fontWeight: '500', color: colors.ink },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28 },
  section: { fontSize: 18, color: colors.ink },
  count: { fontSize: 13, color: colors.muted },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 6 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingHorizontal: 14, height: 44,
    borderRadius: 999, backgroundColor: colors.fill,
  },
  list: { marginTop: 10, borderRadius: radius + 4, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12 },
  product: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  productLine: { borderTopWidth: 1, borderTopColor: colors.line },
  productName: { color: colors.ink, fontSize: 15 },
  productMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14 },
  addLinkText: { color: colors.rose, fontSize: 14, fontWeight: '500' },
  addIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseTint },
  addBox: { borderRadius: radius + 4, borderWidth: 1, borderColor: colors.line, padding: 14, marginTop: 12 },
  addTitle: { fontSize: 15, color: colors.ink, marginBottom: 10 },
  field: { backgroundColor: colors.fill, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: colors.ink },
  catScroll: { marginHorizontal: -14, marginTop: 10 },
  catRow: { gap: 6, paddingHorizontal: 14 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.fill },
  catChipOn: { backgroundColor: colors.inverse },
  catChipText: { fontSize: 13, color: colors.ink },
  notes: {
    marginTop: 10, borderRadius: radius + 4, borderWidth: 1, borderColor: colors.line, padding: 14, fontSize: 15,
    color: colors.ink, minHeight: 110, textAlignVertical: 'top',
  },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8,
    backgroundColor: 'transparent', flexDirection: 'row', gap: 10,
  },
  cancelBtn: {
    height: 58, paddingHorizontal: 24, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  cancelText: { color: colors.ink, fontSize: 16, fontWeight: '500' },
  saveBtn: {
    flex: 1, height: 58, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
  },
  saveText: { color: '#fff', fontWeight: '600', fontSize: 17 },
  saveSub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 1 },
}));
