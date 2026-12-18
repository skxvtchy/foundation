import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeIn } from '../components/Motion';
import { ReminderToggle } from '../components/ReminderToggle';
import { CATEGORY_LABEL, Category, CustomProduct, KIT_SECTIONS, Profile, findProduct } from '../data/products';
import { addMonths, formatDate, fromKey, today } from '../dates';
import { ExpiryInfo, ExpiryStatus, SHELF_LIFE_MONTHS, expiryInfo, expiryLabel } from '../expiry';
import { bucketOf, scores } from '../ranking';
import { recommend } from '../recommend';
import { radius, createStyles, Palette, useTheme } from '../theme';
import { JournalEntry, Rating, productUsage } from '../useAppData';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  customProducts: CustomProduct[];
  /** Opens the rating sheet for a product. */
  onRate: (id: string) => void;
  ranking: string[];
  opened: Record<string, string>;
  onSetOpened: (id: string, date: string | null) => void;
  remindersOn: boolean;
  onSetReminders: (on: boolean) => void;
  /** Expiry tracking is Premium; without it each product shows an unlock link instead. */
  premium: boolean;
  onUnlock: () => void;
};

const OPENED_CHOICES: { label: string; months: number }[] = [
  { label: 'Today', months: 0 },
  { label: '1 mo ago', months: 1 },
  { label: '3 mo ago', months: 3 },
  { label: '6 mo ago', months: 6 },
  { label: '1 yr ago', months: 12 },
];

const statusStyle = (colors: Palette): Record<ExpiryStatus, { bg: string; fg: string }> => ({
  fresh: { bg: colors.goodSoft, fg: colors.good },
  soon: { bg: colors.peach, fg: colors.warn },
  expired: { bg: colors.badSoft, fg: colors.bad },
});

const monthDay = (key: string) =>
  fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export function MyProductsScreen({ profile, entries, ratings, ranking, customProducts, onRate, opened, onSetOpened, remindersOn, onSetReminders, premium, onUnlock }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [editing, setEditing] = useState<string | null>(null);
  const usage = productUsage(entries);
  const score = scores(ranking, ratings);
  const triedIds = Array.from(new Set([...Object.keys(usage), ...Object.keys(ratings), ...Object.keys(opened)]));
  const tried = triedIds
    .map((id) => {
      const p = findProduct(id, customProducts);
      return { id, p, u: usage[id], exp: p && opened[id] ? expiryInfo(opened[id], p.category) : undefined };
    })
    .filter((x) => !!x.p)
    .sort((a, b) => (b.u?.last ?? '').localeCompare(a.u?.last ?? '') || (b.u?.count ?? 0) - (a.u?.count ?? 0));

  const loved = tried.filter((t) => ratings[t.id] === 'love').length;
  const attention = tried
    .filter((t) => t.exp && t.exp.status !== 'fresh')
    .sort((a, b) => a.exp!.daysLeft - b.exp!.daysLeft);

  const notTried = KIT_SECTIONS.flatMap((s) => s.categories)
    .map((c) => recommend(profile, c)?.pick.product)
    .filter((p) => !!p && !triedIds.includes(p.id));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        <Text style={styles.title}>What you’ve tried</Text>
        <Text style={styles.sub}>
          {tried.length} tried · {loved} loved. Products you log in your journal show up here automatically.
        </Text>

        {premium && Object.keys(opened).length > 0 && <ReminderToggle on={remindersOn} onChange={onSetReminders} />}

        {premium && attention.length > 0 && (
          <FadeIn style={styles.alert}>
            <View style={styles.alertHead}>
              <SymbolView name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }} size={16} tintColor={colors.bad} fallback={null} />
              <Text style={styles.alertTitle}>
                {attention.some((t) => t.exp!.status === 'expired') ? 'Time to toss' : 'Running out of time'}
              </Text>
            </View>
            {attention.map(({ id, p, exp }) => (
              <View key={id} style={styles.alertRow}>
                <Text style={styles.alertName} numberOfLines={1}>
                  {p!.brand ? `${p!.brand} ` : ''}
                  {p!.name}
                </Text>
                <Text style={[styles.alertWhen, { color: statusStyle(colors)[exp!.status].fg }]}>{expiryLabel(exp!)}</Text>
              </View>
            ))}
            <Text style={styles.alertHint}>
              Old products can harbor bacteria and irritate skin and eyes. Tap “New one” on a product once you replace it.
            </Text>
          </FadeIn>
        )}

        {tried.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              Nothing yet — add a journal entry with the products you used, or mark kit products as tried below.
            </Text>
          </View>
        )}

        {tried.map(({ id, p, u, exp }, i) => (
          <FadeIn key={id} delay={i < 10 ? Math.min(i * 50, 400) : 0} duration={i < 10 ? 420 : 0} style={styles.card}>
            <Text style={styles.cat}>{CATEGORY_LABEL[p!.category].toUpperCase()}</Text>
            <Text style={styles.name}>
              {p!.brand ? `${p!.brand} ` : ''}
              {p!.name}
            </Text>
            <Text style={styles.usage}>
              {u
                ? `Used ${u.count}× · first ${formatDate(u.first)} · last ${formatDate(u.last)}`
                : 'Marked as tried'}
            </Text>
            {premium ? (
            <ExpiryRow
              category={p!.category}
              exp={exp}
              editing={editing === id || !exp}
              onPick={(date) => {
                onSetOpened(id, date);
                setEditing(null);
              }}
              onEdit={() => setEditing(editing === id ? null : id)}
              onStop={() => {
                onSetOpened(id, null);
                setEditing(null);
              }}
            />
            ) : (
              <Pressable onPress={onUnlock} style={styles.locked} accessibilityRole="button">
                <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={13} tintColor={colors.rose} fallback={null} />
                <Text style={styles.lockedText}>Track when it expires · Premium</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => onRate(id)}
              style={[styles.rateRow, ratings[id] && { borderColor: bucketOf(ratings[id]).color }]}
              accessibilityRole="button"
              accessibilityLabel={ratings[id] ? `Rated ${score[id]?.toFixed(1)} out of 10. Re-rate` : 'Rate it'}
            >
              <Text style={[styles.rateRowText, ratings[id] && { color: bucketOf(ratings[id]).color }]}>
                {ratings[id] ? `${score[id]?.toFixed(1)} · ${bucketOf(ratings[id]).label}` : 'Rate it'}
              </Text>
            </Pressable>
          </FadeIn>
        ))}

        {notTried.length > 0 && (
          <>
            <Text style={styles.section}>From your kit — not tried yet</Text>
            {notTried.map((p) => (
              <View key={p!.id} style={styles.todoRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.todoCat}>{CATEGORY_LABEL[p!.category]}</Text>
                  <Text style={styles.todoName}>
                    {p!.brand} {p!.name}
                  </Text>
                </View>
                <Pressable style={styles.triedBtn} onPress={() => onRate(p!.id)}>
                  <Text style={styles.triedText}>Rate</Text>
                </Pressable>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function ExpiryRow({
  category, exp, editing, onPick, onEdit, onStop,
}: {
  category: Category;
  exp?: ExpiryInfo;
  editing: boolean;
  onPick: (date: string) => void;
  onEdit: () => void;
  onStop: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const life = SHELF_LIFE_MONTHS[category];
  return (
    <View style={styles.expiry}>
      {exp && (
        <View style={styles.expiryHead}>
          <View style={[styles.pill, { backgroundColor: statusStyle(colors)[exp.status].bg }]}>
            <Text style={[styles.pillText, { color: statusStyle(colors)[exp.status].fg }]}>{expiryLabel(exp)}</Text>
          </View>
          <Pressable onPress={onEdit} hitSlop={8} style={{ flex: 1 }} accessibilityRole="button">
            <Text style={styles.expiryMeta}>
              Opened {monthDay(exp.opened)} · {exp.status === 'expired' ? 'expired' : 'good until'}{' '}
              {monthDay(exp.expires)} <Text style={styles.editLink}>Edit</Text>
            </Text>
          </Pressable>
        </View>
      )}
      {exp && exp.status !== 'fresh' && !editing && (
        <Pressable style={styles.replaceBtn} onPress={() => onPick(today())}>
          <Text style={styles.replaceText}>New one — opened today</Text>
        </Pressable>
      )}
      {editing && (
        <>
          <Text style={styles.expiryAsk}>
            {exp ? 'When did you open it?' : `Track expiry — when did you open it? (lasts ~${life} mo)`}
          </Text>
          <View style={styles.chips}>
            {OPENED_CHOICES.map((c) => {
              const date = addMonths(today(), -c.months);
              const on = exp?.opened === date;
              return (
                <Pressable key={c.label} style={[styles.chip, on && styles.rateOn]} onPress={() => onPick(date)}>
                  <Text style={[styles.chipText, on && { color: '#fff' }]}>{c.label}</Text>
                </Pressable>
              );
            })}
            {exp && (
              <Pressable style={styles.chip} onPress={onStop}>
                <Text style={[styles.chipText, { color: colors.muted }]}>Stop tracking</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  locked: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator,
  },
  lockedText: { color: colors.rose, fontSize: 13, fontWeight: '700' },
  rateRow: {
    marginTop: 12, alignSelf: 'flex-start', borderWidth: 1.5, borderColor: colors.rose, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  rateRowText: { color: colors.rose, fontWeight: '800', fontSize: 13 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  kicker: { color: colors.rose, fontWeight: '700', letterSpacing: 1.5, fontSize: 12, marginBottom: 6 },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  sub: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 6, marginBottom: 16 },
  empty: { backgroundColor: colors.roseSoft, borderRadius: radius, padding: 16 },
  emptyText: { color: colors.ink, lineHeight: 21 },
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous', padding: 16, marginBottom: 12, borderWidth: 1,
    borderColor: colors.line,
  },
  cat: { color: colors.rose, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '700', marginTop: 4 },
  usage: { color: colors.muted, fontSize: 13, marginTop: 4 },
  ratings: { flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' },
  rateBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  rateOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  rateText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  alert: { backgroundColor: colors.badSoft, borderRadius: radius, borderCurve: 'continuous', padding: 16, marginBottom: 16 },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  alertTitle: { color: colors.bad, fontSize: 16, fontWeight: '800' },
  alertRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 4 },
  alertName: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '600' },
  alertWhen: { fontSize: 13, fontWeight: '700' },
  alertHint: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 8 },
  expiry: { marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  expiryHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '700' },
  expiryMeta: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  editLink: { color: colors.rose, fontWeight: '700' },
  expiryAsk: { color: colors.ink, fontSize: 13, fontWeight: '600', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  replaceBtn: { alignSelf: 'flex-start', marginTop: 8, backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  replaceText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 24, marginBottom: 6 },
  todoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  todoCat: { color: colors.rose, fontSize: 12, fontWeight: '700' },
  todoName: { color: colors.ink, fontSize: 15, marginTop: 2 },
  triedBtn: { backgroundColor: colors.goodSoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  triedText: { color: colors.good, fontWeight: '700', fontSize: 13 },
}));
