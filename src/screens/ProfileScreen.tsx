import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale } from '../components/Motion';
import { Avatar } from '../components/Avatar';
import { InviteCard } from '../components/InviteCard';
import { SectionHeader, Trophies, cardRadius } from '../components/ProfileCards';
import { Post, toPost } from '../data/feed';
import { rememberPosts } from '../postCache';
import { Profile, TIER_LABEL } from '../data/products';
import { formatDate, today } from '../dates';
import { planFor } from '../plan';
import { skinScoreOn } from '../skinScore';
import { currentStreak, loggedDays, photoDays, trophies, weekStart, weekSummary } from '../stats';
import { useApp } from '../AppDataContext';
import { useSocial } from '../SocialContext';
import { useSubscription } from '../SubscriptionContext';
import { createStyles, useTheme } from '../theme';
import { JournalEntry, Rating } from '../useAppData';
import { CONCERN_LABEL, SKIN_LABEL } from './ProductsScreen';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  onEdit: () => void;
  onEditProfile: () => void;
  onBack?: () => void;
  onUndertone: () => void;
  onOpenEntry: (entry: JournalEntry) => void;
  onOpenDiary: () => void;
  onSignOut?: () => void;
  onManageSubscription?: () => void;
  onDeleteAccount?: () => void;
  onOpenPeople: (tab: 'followers' | 'following' | 'find') => void;
};

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ProfileScreen({ profile, entries, ratings, onEdit, onEditProfile, onBack, onUndertone, onOpenEntry, onOpenDiary, onSignOut, onManageSubscription, onDeleteAccount, onOpenPeople }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const social = useSocial();
  const { saved } = useApp();
  // Posts you've saved, newest save first.
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const { postsByIds } = social;
  const signedIn = !!social.me;
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    postsByIds(saved)
      .then((rows) => live && setSavedPosts(rows.filter((r) => r.author).map(toPost)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn, saved, postsByIds]);
  const handle = social.me?.username ?? profile.username ?? profile.email.split('@')[0];
  const displayName = social.me?.display_name ?? profile.displayName;
  const bio = social.me?.bio ?? profile.bio;
  const avatarUri = profile.avatarUri ?? social.me?.avatar_url ?? undefined;
  const [counts, setCounts] = useState<{ followers: number; following: number } | null>(null);
  const { me, counts: loadCounts, version } = social;
  useEffect(() => {
    if (!me) return;
    let live = true;
    loadCounts(me.id).then((c) => live && setCounts(c)).catch(() => {});
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when you follow/unfollow (version)
  }, [me, version]);
  const photos = entries.filter((e) => e.photoUri && !e.lookId);
  const streak = currentStreak(entries);
  const { active } = useSubscription();
  const now = weekSummary(entries, weekStart(today()));
  const loggedSet = loggedDays(entries);
  const photoSet = photoDays(entries);
  const score = skinScoreOn(today(), loggedSet, photoSet);
  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;

  const skin = [
    { label: 'Skin type', value: SKIN_LABEL[profile.skinType].replace(' skin', '') },
    { label: 'Main goal', value: profile.concerns[0] ? CONCERN_LABEL[profile.concerns[0]] : 'Healthy skin' },
    { label: 'Undertone', value: cap(profile.undertone) },
    { label: 'Budget', value: TIER_LABEL[profile.budget] },
  ];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        {onBack && (
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={onBack} accessibilityLabel="Back" />
        )}
        <View style={{ flex: 1 }} />
        <GlassIconButton icon={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={40} onPress={onEditProfile} accessibilityLabel="Edit profile and picture" />
        <GlassIconButton icon={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={40} onPress={onEdit} accessibilityLabel="Settings" />
      </View>

      {/* Header: avatar, name and your skin at a glance */}
      <FadeIn style={styles.header}>
        <Pressable onPress={onEditProfile} style={styles.avatarRing} accessibilityRole="button" accessibilityLabel="Edit profile picture">
          <Avatar uri={avatarUri} name={displayName || handle} color={me?.avatar_color} size={64} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.handle} numberOfLines={1}>{displayName || profile.firstName || handle}</Text>
          <Text style={styles.username} numberOfLines={1}>@{handle}</Text>
          <View style={styles.followRow}>
            <Pressable onPress={() => onOpenPeople('following')} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.followLabel}><Text style={styles.followNum}>{me ? (counts?.following ?? '–') : 0}</Text> following</Text>
            </Pressable>
            <Pressable onPress={() => onOpenPeople('followers')} accessibilityRole="button" hitSlop={6}>
              <Text style={styles.followLabel}><Text style={styles.followNum}>{me ? (counts?.followers ?? '–') : 0}</Text> followers</Text>
            </Pressable>
          </View>
        </View>
      </FadeIn>
      {!!bio && <Text style={styles.bio}>{bio}</Text>}

      {/* Plan card: your plan (premium) with your numbers */}
      <FadeIn delay={60}>
        <PressableScale style={styles.planCard} scaleTo={0.98} onPress={() => router.push('/plan')} accessibilityRole="button">
          <View style={styles.planHead}>
            <Text style={styles.planMeta}>{active ? 'Your plan' : 'Your plan · Premium'}</Text>
            {!active && <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={12} tintColor="rgba(255,255,255,0.8)" />}
          </View>
          <Text style={styles.planTitle}>{planFor(profile).title}</Text>
          <View style={styles.planSegs}>
            {Array.from({ length: 7 }, (_, i) => (
              <View key={i} style={[styles.planSeg, i < now.days && styles.planSegOn]} />
            ))}
          </View>
          <View style={styles.planStats}>
            <PlanStat value={photos.length} label="scans" />
            <PlanStat value={streak} label="day streak" />
            <PlanStat value={score} label="routine score" />
          </View>
        </PressableScale>
      </FadeIn>

      {/* Scan history */}
      <SectionHeader title="Scan history" right={photos.length > 0 ? <LinkText label="See all" onPress={onOpenDiary} /> : undefined} />
      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scans}>
          {photos.slice(0, 10).map((e, i) => (
            <Pressable key={e.id} onPress={() => onOpenEntry(e)} accessibilityRole="imagebutton" accessibilityLabel={formatDate(e.date)}>
              <View style={[styles.scan, i === 0 && styles.scanLatest]}>
                <Image source={{ uri: e.photoUri }} style={styles.scanImg} />
                <View style={styles.scanBadge}>
                  <Text style={styles.scanBadgeText}>{skinScoreOn(e.date, loggedSet, photoSet)}</Text>
                </View>
              </View>
              <Text style={styles.scanDate}>{formatDate(e.date)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Pressable style={styles.emptyCard} onPress={() => router.push('/scan')}>
          <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={22} tintColor={colors.rose} />
          <Text style={styles.empty}>Do your first face scan to start your history.</Text>
        </Pressable>
      )}

      {/* Skin profile */}
      <SectionHeader title="Skin profile" right={<LinkText label="Edit" onPress={() => router.push('/skin-profile')} />} />
      <View style={styles.list}>
        {skin.map((s, i) => (
          <View key={s.label} style={[styles.row, i > 0 && styles.rowLine]}>
            <Text style={styles.rowLabel}>{s.label}</Text>
            <Text style={styles.rowValue} numberOfLines={1}>{s.value}</Text>
          </View>
        ))}
      </View>

      {/* Shortcuts */}
      <View style={styles.tiles}>
        <Tile icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }} label="Reminders" onPress={() => router.push('/reminders')} />
        <Tile icon={{ ios: 'square.split.2x1', android: 'compare', web: 'compare' }} label="Progress" onPress={() => router.push('/progress')} />
        <Tile icon={{ ios: 'paintpalette', android: 'palette', web: 'palette' }} label="Undertone" onPress={onUndertone} />
      </View>

      {/* Posts you've saved from the feed */}
      <SectionHeader title="Saved" right={savedPosts.length > 0 ? <Text style={styles.savedCount}>{savedPosts.length}</Text> : undefined} />
      {savedPosts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.empty}>Tap the bookmark on a post to save it here.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {savedPosts.map((p) => (
            <Pressable key={p.id} style={styles.gridCell} onPress={() => {
              rememberPosts(savedPosts.map((x) => ({ post: x, profileId: x.profileId })));
              router.push({ pathname: '/post/[id]', params: { id: p.id } });
            }} accessibilityRole="imagebutton" accessibilityLabel={`Saved post by @${p.user}`}>
              {p.image ? <Image source={p.image} style={styles.gridImg} /> : <View style={styles.gridImg} />}
            </Pressable>
          ))}
        </View>
      )}

      <SectionHeader title="Trophies" right={`${earned} of ${awards.length}`} />
      <Trophies items={awards} />

      <InviteCard email={profile.email} />

      {onManageSubscription && (
        <View style={[styles.list, styles.listGap]}>
          <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onManageSubscription} accessibilityRole="button">
            <View style={styles.rowIcon}>
              <SymbolView name={{ ios: 'creditcard.fill', android: 'credit_card', web: 'credit_card' }} size={16} tintColor="#fff" />
            </View>
            <Text style={styles.rowLabel}>Manage Subscription</Text>
            <Chevron />
          </Pressable>
        </View>
      )}

      {onSignOut && (
        <View style={[styles.list, styles.listGap]}>
          <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onSignOut} accessibilityRole="button">
            <Text style={styles.signOut}>Sign Out</Text>
          </Pressable>
        </View>
      )}

      {onDeleteAccount && (
        <Pressable onPress={onDeleteAccount} accessibilityRole="button" style={styles.deleteBtn} hitSlop={8}>
          <Text style={styles.deleteText}>Delete Account</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function PlanStat({ value, label }: { value: number; label: string }) {
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.planStatVal}>{value}</Text>
      <Text style={styles.planStatLabel}>{label}</Text>
    </View>
  );
}

function Tile({ icon, label, onPress }: { icon: SymbolViewProps['name']; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  // These shortcuts are Premium: a small lock shows until you subscribe.
  const { active } = useSubscription();
  return (
    <PressableScale style={styles.tile} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <SymbolView name={icon} size={18} tintColor={colors.ink} />
      <Text style={styles.tileText}>{label}</Text>
      {!active && (
        <View style={styles.tileLock}>
          <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={9} tintColor={colors.rose} />
        </View>
      )}
    </PressableScale>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link">
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const CHEVRON: SymbolViewProps['name'] = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' };

function Chevron() {
  const { colors } = useTheme();
  return <SymbolView name={CHEVRON} size={13} weight="semibold" tintColor={colors.tertiary} />;
}

const useStyles = createStyles((colors) => ({
  avatarRing: { padding: 3, borderRadius: 40, borderWidth: 1.5, borderColor: colors.rose },
  planCard: {
    marginHorizontal: 16, marginTop: 20, backgroundColor: colors.rose, borderRadius: cardRadius, borderCurve: 'continuous', padding: 18,
  },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  planMeta: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  planTitle: { color: '#fff', fontSize: 21, fontWeight: '400', marginTop: 4 },
  planSegs: { flexDirection: 'row', gap: 5, marginTop: 14 },
  planSeg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  planSegOn: { backgroundColor: '#fff' },
  planStats: { flexDirection: 'row', marginTop: 16 },
  planStatVal: { color: '#fff', fontSize: 22, fontWeight: '300', fontVariant: ['tabular-nums'] },
  planStatLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  scans: { gap: 10, paddingHorizontal: 16 },
  scan: { width: 78, height: 96, borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.line },
  scanLatest: { borderWidth: 2, borderColor: colors.rose },
  scanImg: { width: '100%', height: '100%' },
  scanBadge: { position: 'absolute', top: 5, left: 5, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  scanBadgeText: { fontSize: 11, color: colors.ink, fontVariant: ['tabular-nums'] },
  scanDate: { fontSize: 11, color: colors.muted, marginTop: 5, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 14 },
  tile: {
    flex: 1, gap: 8, padding: 14, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.line,
  },
  tileText: { fontSize: 13, color: colors.ink },
  tileLock: {
    position: 'absolute', top: 8, right: 8, width: 18, height: 18, borderRadius: 9, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.roseSoft,
  },
  body: { paddingBottom: 48 },

  topBar: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingTop: 4 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 4 },
  avatar: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  handle: { fontSize: 24, fontWeight: '400', color: colors.ink, letterSpacing: -0.5 },
  username: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: 20, marginTop: 12 },


  link: { color: colors.rose, fontSize: 15 },
  savedCount: { color: colors.muted, fontSize: 15 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 14 },
  gridCell: { width: '33.333%', padding: 2 },
  gridImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.line },
  emptyCard: {
    alignItems: 'center', gap: 8, marginHorizontal: 16, paddingVertical: 24, paddingHorizontal: 16,
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
  },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center' },

  list: {
    marginHorizontal: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line,
    overflow: 'hidden',
  },
  listGap: { marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingHorizontal: 16 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
  rowPressed: { backgroundColor: colors.grouped },
  rowIcon: {
    width: 28, height: 28, borderRadius: 7, borderCurve: 'continuous', backgroundColor: colors.rose,
    alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 15, color: colors.muted },
  rowValue: { flexShrink: 1, maxWidth: '60%', fontSize: 15, color: colors.ink, textAlign: 'right' },
  signOut: { flex: 1, fontSize: 17, color: colors.bad, textAlign: 'center' },
  followRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  followNum: { fontWeight: '600', color: colors.ink },
  followLabel: { fontSize: 12, color: colors.muted },
  deleteBtn: { alignSelf: 'center', marginTop: 18, padding: 6 },
  deleteText: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
}));
