import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LOOKS } from '../data/looks';
import { CustomProduct, findProduct } from '../data/products';
import { daysBetween, formatDate } from '../dates';
import { colors, radius } from '../theme';
import { JournalEntry, productUsage } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  customProducts: CustomProduct[];
  onNew: () => void;
  onOpen: (entry: JournalEntry) => void;
};

export function JournalScreen({ entries, customProducts, onNew, onOpen }: Props) {
  // Progress compares real photos only (not AI try-ons).
  const real = entries.filter((e) => e.photoUri && !e.lookId);
  const first = real[real.length - 1];
  const latest = real[0];
  const days = new Set(entries.map((e) => e.date)).size;
  const tried = Object.keys(productUsage(entries)).length;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <View />
        <Pressable onPress={onNew} hitSlop={12}>
          <Text style={styles.link}>+ New entry</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.kicker}>PROGRESS JOURNAL</Text>
        <Text style={styles.title}>Your makeup journey</Text>

        <View style={styles.stats}>
          <Stat n={entries.length} label="entries" />
          <Stat n={days} label="days logged" />
          <Stat n={tried} label="products used" />
        </View>

        {first && latest && first.id !== latest.id && (
          <View style={styles.compare}>
            <Text style={styles.compareTitle}>
              Your progress · {daysBetween(first.date, latest.date)} days
            </Text>
            <View style={styles.compareRow}>
              {[first, latest].map((e, i) => (
                <Pressable key={e.id} style={{ flex: 1 }} onPress={() => onOpen(e)}>
                  <Image source={{ uri: e.photoUri }} style={styles.compareImg} />
                  <Text style={styles.compareLabel}>{i === 0 ? 'First' : 'Latest'}</Text>
                  <Text style={styles.compareDate}>{formatDate(e.date)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {entries.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 44 }}>📸</Text>
            <Text style={styles.emptyTitle}>Start your journal</Text>
            <Text style={styles.emptyText}>
              Snap a photo each time you do your makeup and log the products you used. Over time you’ll see how much
              you’ve improved — and which products you actually love.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={onNew}>
              <Text style={styles.primaryText}>Add first entry</Text>
            </Pressable>
          </View>
        ) : (
          entries.map((e) => {
            const look = e.lookId ? LOOKS.find((l) => l.id === e.lookId) : undefined;
            const names = e.productIds
              .map((id) => findProduct(id, customProducts))
              .filter((p) => !!p)
              .map((p) => p.brand ? `${p.brand} ${p.name}` : p.name);
            return (
              <Pressable key={e.id} style={styles.entry} onPress={() => onOpen(e)}>
                {e.photoUri ? (
                  <Image source={{ uri: e.photoUri }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Text style={{ fontSize: 24 }}>📝</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.entryTop}>
                    <Text style={styles.entryDate}>{formatDate(e.date)}</Text>
                    {look && <Text style={styles.aiBadge}>AI {look.emoji}</Text>}
                  </View>
                  {!!e.note && (
                    <Text style={styles.entryNote} numberOfLines={2}>
                      {e.note}
                    </Text>
                  )}
                  {names.length > 0 && (
                    <Text style={styles.entryProducts} numberOfLines={2}>
                      🧴 {names.join(' · ')}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statLabel}>{label}</Text>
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
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: 14 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  stat: { flex: 1, backgroundColor: colors.roseSoft, borderRadius: radius, padding: 12, alignItems: 'center' },
  statN: { fontSize: 24, fontWeight: '800', color: colors.rose },
  statLabel: { fontSize: 12, color: colors.ink, marginTop: 2 },
  compare: { backgroundColor: colors.peach, borderRadius: radius, padding: 14, marginBottom: 16 },
  compareTitle: { fontWeight: '700', color: colors.ink, fontSize: 16, marginBottom: 10 },
  compareRow: { flexDirection: 'row', gap: 10 },
  compareImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: colors.line },
  compareLabel: { fontWeight: '700', color: colors.ink, marginTop: 6 },
  compareDate: { color: colors.muted, fontSize: 12 },
  empty: { alignItems: 'center', backgroundColor: colors.card, borderRadius: radius, padding: 24, borderWidth: 1, borderColor: colors.line },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 6 },
  emptyText: { color: colors.muted, textAlign: 'center', lineHeight: 21, marginVertical: 12 },
  primaryBtn: { backgroundColor: colors.rose, borderRadius: 12, padding: 14, paddingHorizontal: 24, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  entry: {
    flexDirection: 'row', gap: 12, backgroundColor: colors.card, borderRadius: radius, padding: 12,
    marginBottom: 10, borderWidth: 1, borderColor: colors.line,
  },
  thumb: { width: 72, height: 96, borderRadius: 10, backgroundColor: colors.line },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseSoft },
  entryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  entryDate: { fontWeight: '700', color: colors.ink, fontSize: 15 },
  aiBadge: { fontSize: 11, fontWeight: '700', color: colors.rose, backgroundColor: colors.roseSoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  entryNote: { color: colors.ink, fontSize: 14, marginTop: 4, lineHeight: 19 },
  entryProducts: { color: colors.muted, fontSize: 13, marginTop: 6, lineHeight: 18 },
});
