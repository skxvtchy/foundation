import { router } from 'expo-router';
import { Image } from '../components/CachedImage';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { GlassIconButton } from '../components/GlassIconButton';
import { FollowCounts, ProfileCounts } from '../components/FollowCounts';
import { FadeIn } from '../components/Motion';
import { Avatar } from '../components/Avatar';
import { InviteCard } from '../components/InviteCard';
import { SectionHeader, Trophies, cardRadius } from '../components/ProfileCards';
import { LikedPosts } from '../components/LikedPosts';
import { ProfileButtons } from '../components/ProfileButtons';
import { ProfileScores } from '../components/ProfileScores';
import { ProfileProducts } from '../components/ProfileProducts';
import { WeekLog } from '../components/WeekLog';
import { useShelf, yourProducts } from '../shelf';
import { openUser } from '../openUser';
import { Profile } from '../data/products';
import { formatDate, today } from '../dates';
import { skinScoreOn } from '../skinScore';
import { loggedDays, loggedStreak, photoDays, trophies } from '../stats';
import { useApp } from '../AppDataContext';
import { useSocial } from '../SocialContext';
import { createStyles, useTheme } from '../theme';
import { JournalEntry, Rating } from '../useAppData';

type Props = {
  profile: Profile;
  entries: JournalEntry[];
  ratings: Record<string, Rating>;
  onEdit: () => void;
  onEditProfile: () => void;
  onBack?: () => void;
  onOpenEntry: (entry: JournalEntry) => void;
  onSignOut?: () => void;
  onManageSubscription?: () => void;
  onDeleteAccount?: () => void;
  onOpenPeople: (tab: 'followers' | 'following' | 'find') => void;
};

export function ProfileScreen({ profile, entries, ratings, onEdit, onEditProfile, onBack, onOpenEntry, onSignOut, onManageSubscription, onDeleteAccount, onOpenPeople }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const social = useSocial();
  const { opened, customProducts } = useApp();
  const { place } = useShelf();
  const using = yourProducts({ entries, opened, ratings, place, customProducts }).filter((x) => x.using);
  const handle = social.me?.username ?? profile.username ?? profile.email.split('@')[0];
  const displayName = social.me?.display_name ?? profile.displayName;
  const bio = social.me?.bio ?? profile.bio;
  const avatarUri = profile.avatarUri ?? social.me?.avatar_url ?? undefined;
  const [counts, setCounts] = useState<ProfileCounts | null>(null);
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
  const streak = loggedStreak(entries);
  const awards = trophies(entries, ratings);
  const earned = awards.filter((t) => t.earned).length;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.topBar}>
        {onBack && (
          <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={40} onPress={onBack} accessibilityLabel="Back" />
        )}
        <View style={{ flex: 1 }} />
        <GlassIconButton icon={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={40} onPress={onEdit} accessibilityLabel="Settings" />
      </View>

      {/* Laid out like Strava: who you are, photos, trophies, your invite code and scores, your weekly log, products, likes */}
      <FadeIn style={styles.header}>
        <Pressable onPress={onEditProfile} accessibilityRole="button" accessibilityLabel="Edit profile picture">
          <Avatar uri={avatarUri} name={displayName || handle} color={me?.avatar_color} size={92} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.handle} numberOfLines={1}>{displayName || profile.firstName || handle}</Text>
            <View style={[styles.streak, streak === 0 && styles.streakOff]} accessible accessibilityLabel={`${streak}-day streak`}>
              <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={13} tintColor={streak ? colors.rose : colors.muted} fallback={null} />
              <Text style={[styles.streakText, streak === 0 && { color: colors.muted }]}>{streak}-day streak</Text>
            </View>
          </View>
          <Text style={styles.username} numberOfLines={1}>@{handle}</Text>
          <FollowCounts
            counts={me ? counts : { posts: 0, followers: 0, following: 0 }}
            onOpen={(which) => (which === 'posts' ? openUser(handle) : onOpenPeople(which))}
          />
        </View>
      </FadeIn>
      {!!bio && <Text style={styles.bio}>{bio}</Text>}
      <ProfileButtons username={handle} />

      {/* Your photos, newest first */}
      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scans} style={styles.scanStrip}>
          {photos.slice(0, 10).map((e) => (
            <Pressable key={e.id} onPress={() => onOpenEntry(e)} accessibilityRole="imagebutton" accessibilityLabel={formatDate(e.date)}>
              <Image source={{ uri: e.photoUri }} style={styles.scan} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <SectionHeader title="Trophy case" right={`${earned} of ${awards.length}`} />
      <Trophies items={awards} />
      <InviteCard email={profile.email} />
      <ProfileScores entries={entries} routine={score} />

      <WeekLog entries={entries} />

      <ProfileProducts
        title="Products you’re using"
        items={using.map(({ id, p }) => ({ id, name: p.name, brand: p.brand, category: p.category, image: p.imageUrl, link: p.link }))}
        empty="Products you’re using now show up here."
        onAdd={() => router.push({ pathname: '/products', params: { view: 'yours' } })}
      />

      <LikedPosts />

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

const CHEVRON: SymbolViewProps['name'] = { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' };

function Chevron() {
  const { colors } = useTheme();
  return <SymbolView name={CHEVRON} size={13} weight="semibold" tintColor={colors.tertiary} />;
}

const useStyles = createStyles((colors) => ({
  scanStrip: { marginTop: 20 },
  scans: { gap: 6, paddingHorizontal: 20 },
  scan: { width: 116, height: 148, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.fill },
  body: { paddingBottom: 48 },

  topBar: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingTop: 4 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, marginTop: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, backgroundColor: colors.roseSoft, paddingHorizontal: 9, paddingVertical: 5 },
  streakOff: { backgroundColor: colors.fill },
  streakText: { fontSize: 12, fontWeight: '700', color: colors.rose, fontVariant: ['tabular-nums'] },
  handle: { flexShrink: 1, fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.5 },
  username: { fontSize: 14, color: colors.muted, marginTop: 2 },
  bio: { fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: 20, marginTop: 12 },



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
