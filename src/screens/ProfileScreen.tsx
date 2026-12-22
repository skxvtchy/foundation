import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { FollowCounts } from '../components/FollowCounts';
import { FadeIn, PressableScale } from '../components/Motion';
import { Avatar } from '../components/Avatar';
import { InviteCard } from '../components/InviteCard';
import { SectionHeader, Trophies, cardRadius } from '../components/ProfileCards';
import { ProfileScores } from '../components/ProfileScores';
import { WeekLog } from '../components/WeekLog';
import { Post, toPost } from '../data/feed';
import { rememberPosts } from '../postCache';
import { Profile, TIER_LABEL } from '../data/products';
import { formatDate, today } from '../dates';
import { planFor } from '../plan';
import { skinScoreOn } from '../skinScore';
import { loggedDays, photoDays, trophies } from '../stats';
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
  const loggedSet = loggedDays(entries);
  const photoSet = photoDays(entries);
  const score = skinScoreOn(today(), loggedSet, photoSet);
  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;

  const skin = [SKIN_LABEL[profile.skinType].replace(' skin', ''), profile.concerns[0] ? CONCERN_LABEL[profile.concerns[0]] : 'Healthy skin', TIER_LABEL[profile.budget]].join(' · ');

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        {onBack && (
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={onBack} accessibilityLabel="Back" />
        )}
        <View style={{ flex: 1 }} />
        <GlassIconButton icon={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={40} onPress={onEdit} accessibilityLabel="Settings" />
      </View>

      {/* Laid out like Strava: who you are, photos, your weekly log, then rows for the rest */}
      <FadeIn style={styles.header}>
        <Pressable onPress={onEditProfile} accessibilityRole="button" accessibilityLabel="Edit profile picture">
          <Avatar uri={avatarUri} name={displayName || handle} color={me?.avatar_color} size={76} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.handle} numberOfLines={1}>{displayName || profile.firstName || handle}</Text>
          <Text style={styles.username} numberOfLines={1}>@{handle}</Text>
        </View>
      </FadeIn>
      {!!bio && <Text style={styles.bio}>{bio}</Text>}
      <FollowCounts counts={me ? counts : { followers: 0, following: 0 }} onOpen={onOpenPeople}>
        <PressableScale style={styles.editBtn} onPress={onEditProfile} accessibilityRole="button">
          <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={13} weight="semibold" tintColor={colors.rose} />
          <Text style={styles.editText}>Edit</Text>
        </PressableScale>
      </FollowCounts>

      {/* Your photos, newest first */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scans} style={styles.scanStrip}>
        {photos.slice(0, 10).map((e) => (
          <Pressable key={e.id} onPress={() => onOpenEntry(e)} accessibilityRole="imagebutton" accessibilityLabel={formatDate(e.date)}>
            <Image source={{ uri: e.photoUri }} style={styles.scan} />
          </Pressable>
        ))}
        <Pressable style={[styles.scan, styles.scanAdd, photos.length === 0 && styles.scanFirst]} onPress={() => router.push('/scan')} accessibilityRole="button" accessibilityLabel="Do a face scan">
          <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={26} tintColor={colors.rose} />
          <Text style={styles.scanAddText}>{photos.length ? 'New scan' : 'Do your first face scan'}</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.band} />
      <WeekLog entries={entries} />

      <View style={styles.band} />
      <LinkRow icon={{ ios: 'list.bullet.rectangle', android: 'list_alt', web: 'list_alt' }} label="Activities" note={entries[0] ? formatDate(entries[0].date) : 'Nothing logged yet'} onPress={onOpenDiary} />
      <LinkRow icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} label="Your plan" note={planFor(profile).title} premium onPress={() => router.push('/plan')} />
      <LinkRow icon={{ ios: 'square.split.2x1', android: 'compare', web: 'compare' }} label="Progress" note="Your first and latest photos" premium onPress={() => router.push('/progress')} />
      <LinkRow icon={{ ios: 'drop', android: 'water_drop', web: 'water_drop' }} label="Skin profile" note={skin} onPress={() => router.push('/skin-profile')} />
      <LinkRow icon={{ ios: 'paintpalette', android: 'palette', web: 'palette' }} label="Undertone" note={cap(profile.undertone)} premium onPress={onUndertone} />
      <LinkRow icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }} label="Reminders" note="Routine and weekly photo" premium onPress={() => router.push('/reminders')} />

      <View style={styles.band} />
      <ProfileScores entries={entries} routine={score} />

      <SectionHeader title="Trophy case" right={`${earned} of ${awards.length}`} />
      <Trophies items={awards} />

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

/** A full-width row: icon, name, a short note and an arrow. `premium` ones show a lock until you subscribe. */
function LinkRow({ icon, label, note, premium, onPress }: { icon: SymbolViewProps['name']; label: string; note: string; premium?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { active } = useSubscription();
  return (
    <Pressable style={({ pressed }) => [styles.link, pressed && styles.rowPressed]} onPress={onPress} accessibilityRole="button">
      <SymbolView name={icon} size={22} tintColor={colors.ink} />
      <View style={styles.linkBody}>
        <View style={{ flex: 1 }}>
          <Text style={styles.linkLabel}>{label}</Text>
          <Text style={styles.linkNote} numberOfLines={1}>{note}</Text>
        </View>
        {premium && !active && <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={13} tintColor={colors.rose} />}
        <Chevron />
      </View>
    </Pressable>
  );
}

const CHEVRON: SymbolViewProps['name'] = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' };

function Chevron() {
  const { colors } = useTheme();
  return <SymbolView name={CHEVRON} size={13} weight="semibold" tintColor={colors.tertiary} />;
}

const useStyles = createStyles((colors) => ({
  /** The thick grey break between parts of the page. */
  band: { height: 8, backgroundColor: colors.fill },
  editBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1.5, borderColor: colors.rose,
    paddingHorizontal: 16, paddingVertical: 7,
  },
  editText: { fontSize: 14, fontWeight: '600', color: colors.rose },
  scanStrip: { marginTop: 20, marginBottom: 20 },
  scans: { gap: 6, paddingHorizontal: 20 },
  scan: { width: 116, height: 148, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.fill },
  scanAdd: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10, backgroundColor: colors.roseTint },
  scanFirst: { width: 220 },
  scanAddText: { fontSize: 13, fontWeight: '500', color: colors.rose, textAlign: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 20 },
  linkBody: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingRight: 20,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  linkLabel: { fontSize: 16, fontWeight: '500', color: colors.ink },
  linkNote: { fontSize: 13, color: colors.muted, marginTop: 2 },
  body: { paddingBottom: 48 },

  topBar: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingTop: 4 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 14 },
  handle: { fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.5 },
  username: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: 20, marginTop: 12 },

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
  rowPressed: { backgroundColor: colors.grouped },
  rowIcon: {
    width: 28, height: 28, borderRadius: 7, borderCurve: 'continuous', backgroundColor: colors.rose,
    alignItems: 'center', justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 15, color: colors.muted },
  signOut: { flex: 1, fontSize: 17, color: colors.bad, textAlign: 'center' },
  deleteBtn: { alignSelf: 'center', marginTop: 18, padding: 6 },
  deleteText: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
}));
