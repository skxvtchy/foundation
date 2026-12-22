import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { FollowCounts } from '../components/FollowCounts';
import { InviteCard } from '../components/InviteCard';
import { SectionHeader, Trophies, cardRadius } from '../components/ProfileCards';
import { ProfileScores } from '../components/ProfileScores';
import { ActivityList, Activity, PhotoGrid } from '../components/ProfileActivity';
import { OutlineButton, ProfileButtons, ProfileHeader, ProfileLayout, ProfileTab, shareProfile } from '../components/ProfileLayout';
import { StreakCard } from '../components/StreakCard';
import { WeekLog } from '../components/WeekLog';
import { Post, toPost } from '../data/feed';
import { rememberPosts } from '../postCache';
import { Profile, TIER_LABEL } from '../data/products';
import { formatDate, today } from '../dates';
import { EntryKind, kindOf } from '../entryKind';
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
  const styles = useStyles();
  const social = useSocial();
  const { saved, customProducts } = useApp();
  const [tab, setTab] = useState<ProfileTab>('progress');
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
  const loggedSet = loggedDays(entries);
  const photoSet = photoDays(entries);
  const score = skinScoreOn(today(), loggedSet, photoSet);
  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;

  const skin = [SKIN_LABEL[profile.skinType].replace(' skin', ''), profile.concerns[0] ? CONCERN_LABEL[profile.concerns[0]] : 'Healthy skin', TIER_LABEL[profile.budget]].join(' · ');

  const name = displayName || profile.firstName || handle;
  const days = entries.map((e) => ({ entry: e, kind: kindOf(e, customProducts) }));
  const activities: Activity[] = days.map(({ entry: e, kind }) => ({
    id: e.id,
    when: formatDate(e.date),
    title: kind === 'skincare' ? 'Skincare routine' : 'Makeup look',
    note: e.note,
    stats: [['Products', String(e.productIds.length)], ...(e.rating ? [['Stars', `${e.rating} of 5`] as [string, string]] : [])],
    image: e.photoUri ? { uri: e.photoUri } : undefined,
    open: () => onOpenEntry(e),
  }));
  /** The week's third number: your routine score for skincare, your average stars for makeup. */
  const weekExtra = (kind: EntryKind, start: string, end: string): [string, string] => {
    if (kind === 'skincare') return ['Routine score', entries.length ? String(skinScoreOn(end < today() ? end : today(), loggedSet, photoSet)) : '–'];
    const stars = days.filter((d) => d.kind === kind && d.entry.rating && d.entry.date >= start && d.entry.date <= end).map((d) => d.entry.rating!);
    return ['Average stars', stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length).toFixed(1) : '–'];
  };

  return (
    <ProfileLayout
      title={name}
      onBack={onBack}
      actions={
        <>
          <GlassIconButton icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={40} raised onPress={() => router.push('/search')} accessibilityLabel="Search" />
          <GlassIconButton icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }} size={40} raised onPress={onEdit} accessibilityLabel="Settings" />
        </>
      }
      header={
        <>
          <ProfileHeader
            uri={avatarUri}
            name={name}
            color={me?.avatar_color}
            username={handle}
            activities={`${entries.length} ${entries.length === 1 ? 'activity' : 'activities'}`}
            bio={bio}
            onAvatar={onEditProfile}
          />
          <FollowCounts counts={me ? counts : { followers: 0, following: 0 }} onOpen={onOpenPeople} />
          <ProfileButtons>
            <OutlineButton label="Edit profile" onPress={onEditProfile} />
            <OutlineButton label="Share profile" onPress={() => shareProfile(handle, true)} />
          </ProfileButtons>
        </>
      }
      tabs={['progress', 'activities', 'gallery', 'more']}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'progress' && (
        <>
          <WeekLog
            logs={days.map(({ entry: e, kind }) => ({ date: e.date, kind, photo: !!e.photoUri }))}
            extra={weekExtra}
            onSeeMore={() => router.push('/progress')}
          />
          <StreakCard dates={entries.map((e) => e.date)} />
          <SectionHeader title="Trophy case" right={`${earned} of ${awards.length}`} />
          <Trophies items={awards} />
          <ProfileScores entries={entries} routine={score} />
        </>
      )}

      {tab === 'activities' && (activities.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.empty}>Nothing logged yet. Your skincare and makeup days show up here.</Text>
        </View>
      ) : (
        <ActivityList items={activities} name={name} uri={avatarUri} color={me?.avatar_color} />
      ))}

      {tab === 'gallery' && <PhotoGrid items={activities} onAdd={() => router.push('/scan')} />}

      {tab === 'more' && (
        <>
      <View style={styles.links}>
        <LinkRow icon={{ ios: 'list.bullet.rectangle', android: 'list_alt', web: 'list_alt' }} label="History" note={entries[0] ? formatDate(entries[0].date) : 'Nothing logged yet'} onPress={onOpenDiary} />
        <LinkRow icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} label="Your plan" note={planFor(profile).title} premium onPress={() => router.push('/plan')} />
        <LinkRow icon={{ ios: 'square.split.2x1', android: 'compare', web: 'compare' }} label="Before and after" note="Your first and latest photos" premium onPress={() => router.push('/progress')} />
        <LinkRow icon={{ ios: 'drop', android: 'water_drop', web: 'water_drop' }} label="Skin profile" note={skin} onPress={() => router.push('/skin-profile')} />
        <LinkRow icon={{ ios: 'paintpalette', android: 'palette', web: 'palette' }} label="Undertone" note={cap(profile.undertone)} premium onPress={onUndertone} />
        <LinkRow icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }} label="Reminders" note="Routine and weekly photo" premium last onPress={() => router.push('/reminders')} />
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
        </>
      )}
    </ProfileLayout>
  );
}

/** A full-width row: icon, name, a short note and an arrow. `premium` ones show a lock until you subscribe. */
function LinkRow({ icon, label, note, premium, last, onPress }: { icon: SymbolViewProps['name']; label: string; note: string; premium?: boolean; last?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { active } = useSubscription();
  return (
    <Pressable style={({ pressed }) => [styles.link, pressed && styles.rowPressed]} onPress={onPress} accessibilityRole="button">
      <SymbolView name={icon} size={22} tintColor={colors.ink} />
      <View style={[styles.linkBody, last && { borderBottomWidth: 0 }]}>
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
  links: { marginHorizontal: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous', overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  linkBody: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingRight: 16,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator,
  },
  linkLabel: { fontSize: 16, fontWeight: '500', color: colors.ink },
  linkNote: { fontSize: 13, color: colors.muted, marginTop: 2 },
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
