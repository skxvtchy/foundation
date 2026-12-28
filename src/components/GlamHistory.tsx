import { useState } from 'react';
import { Image } from './CachedImage';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { formatDate, toKey } from '../dates';
import { savedStepLabel } from '../data/looks';
import { GlamItem, GLOW_UP_ID, useGlamHistory } from '../glamHistory';
import { createStyles, radius } from '../theme';
import { GuideSteps } from './GuideSteps';
import { PhotosSkeleton } from './Skeleton';

/**
 * Finished Glam generations on this phone, newest first. Tap one to see it full size.
 * `everything` adds the glow-up to the makeup looks; `quiet` shows nothing at all while it's empty.
 */
export function GlamHistory({ title = 'Your history', everything, quiet }: { title?: string; everything?: boolean; quiet?: boolean }) {
  const styles = useStyles();
  const { items: all, remove } = useGlamHistory();
  const items = everything ? all : (all?.filter((i) => i.lookId !== GLOW_UP_ID) ?? null);
  const [open, setOpen] = useState<GlamItem | null>(null);
  if (quiet && !items?.length) return null;
  if (!items) {
    return (
      <>
        <Text style={styles.section}>{title}</Text>
        <PhotosSkeleton />
      </>
    );
  }
  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Nothing here yet</Text>
        <Text style={styles.emptyText}>Every look and set of steps you make is saved here, so you can come back to it.</Text>
      </View>
    );
  }
  const confirmDelete = (item: GlamItem) =>
    Alert.alert('Delete this look?', 'It’s removed from your Glam history on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void remove(item.id); setOpen(null); } },
    ]);
  return (
    <>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.grid}>
        {items.map((it) => (
          <Pressable key={it.id} style={styles.cell} onPress={() => setOpen(it)} onLongPress={() => confirmDelete(it)} accessibilityRole="button" accessibilityLabel={`${it.lookName}, ${it.kind === 'steps' ? 'steps' : 'final look'}`}>
            <Image source={{ uri: it.photos.at(-1) }} style={styles.img} />
            {it.kind === 'steps' && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{it.photos.length} steps</Text>
              </View>
            )}
            <Text style={styles.name} numberOfLines={1}>{it.lookName}</Text>
            <Text style={styles.date}>{formatDate(toKey(new Date(it.createdAt)))}</Text>
          </Pressable>
        ))}
      </View>

      <Modal visible={!!open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(null)}>
        {open && (
          <ScrollView contentContainerStyle={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>{open.lookName}</Text>
              <Pressable onPress={() => setOpen(null)} hitSlop={10} accessibilityRole="button">
                <Text style={styles.done}>Done</Text>
              </Pressable>
            </View>
            {open.guide ? (
              <GuideSteps guide={open.guide} photos={open.photos} onLeave={() => setOpen(null)} />
            ) : open.photos.map((p, i) => (
              <View key={p} style={{ marginBottom: 14 }}>
                {open.kind === 'steps' && <Text style={styles.stepLabel}>{savedStepLabel(open.lookId, i, open.photos.length)}</Text>}
                <Image source={{ uri: p }} style={styles.big} />
              </View>
            ))}
            <Pressable onPress={() => confirmDelete(open)} style={styles.delete} accessibilityRole="button">
              <Text style={styles.deleteText}>Delete from history</Text>
            </Pressable>
          </ScrollView>
        )}
      </Modal>
    </>
  );
}

const useStyles = createStyles((colors) => ({
  section: { fontSize: 17, fontWeight: '500', color: colors.ink, marginTop: 22, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  cell: { width: '50%', padding: 4, marginBottom: 8 },
  img: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius + 2, borderCurve: 'continuous', backgroundColor: colors.fill },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  name: { fontSize: 14, color: colors.ink, marginTop: 6 },
  date: { fontSize: 12, color: colors.muted, marginTop: 1 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 36, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, color: colors.ink },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20 },
  sheet: { padding: 20, paddingBottom: 48, backgroundColor: colors.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontWeight: '600', color: colors.ink },
  done: { fontSize: 16, fontWeight: '600', color: colors.rose },
  stepLabel: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  big: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius + 4, backgroundColor: colors.fill },
  delete: { alignSelf: 'center', paddingVertical: 12 },
  deleteText: { fontSize: 15, color: colors.bad },
}));
