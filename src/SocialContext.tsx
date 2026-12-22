import { createContext, ReactNode, use, useCallback, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { chunks, fetchAll, Page, PAGE_SIZE } from './paging';

/** A member's public profile. */
export type PublicProfile = {
  id: string;
  username: string;
  avatar_color: string;
  is_public: boolean;
  display_name: string | null;
  avatar_url: string | null;
  /** Short description shown on the profile. */
  bio?: string | null;
  /** Reported and waiting for review: forced private until a moderator clears it. */
  under_review?: boolean;
};

export type FollowList = 'followers' | 'following';

export type PostKind = 'skincare' | 'makeup' | 'progress';
export type SharedPost = {
  id: string;
  kind: PostKind;
  caption: string;
  product_ids: string[];
  score: number | null;
  photo_url: string | null;
  /** Progress posts: the before photo (photo_url is the after). */
  before_url?: string | null;
  created_at: string;
  author: PublicProfile | null;
};
export type NewPost = { kind: PostKind; caption: string; productIds: string[]; score: number | null; photoUri?: string; beforeUri?: string };

export type Comment = { id: string; post_id: string; body: string; created_at: string; author: PublicProfile | null };

type Social = {
  /** Your public profile, created on first sign-in. Null when signed out or before Supabase is set up. */
  me: PublicProfile | null;
  /** Ids of the profiles you follow. */
  followingIds: Set<string>;
  isFollowing: (profileId: string) => boolean;
  /** Follows or unfollows; updates the UI immediately and rolls back if the server refuses. */
  toggleFollow: (profileId: string) => Promise<void>;
  /** Ids of the posts you've liked, newest like first. */
  likedIds: string[];
  /** Likes or unlikes a post. Kept on your account when signed in, and rolled back if that fails. */
  toggleLike: (postId: string) => Promise<void>;
  counts: (profileId: string) => Promise<{ posts: number; followers: number; following: number }>;
  /** One page of someone's followers or following, newest first. */
  list: (profileId: string, which: FollowList, offset?: number, limit?: number) => Promise<Page<PublicProfile>>;
  /** One page of public profiles matching a username, A–Z. */
  search: (query: string, offset?: number, limit?: number) => Promise<PublicProfile[]>;
  /** People to follow, recent posters first. Works signed out too. */
  suggested: () => Promise<PublicProfile[]>;
  byUsernames: (usernames: string[]) => Promise<Record<string, PublicProfile>>;
  /** One page of a post's comments, oldest first. */
  comments: (postId: string, offset?: number, limit?: number) => Promise<Comment[]>;
  /** How many comments a post has. */
  commentCount: (postId: string) => Promise<number>;
  commentCounts: (postIds: string[]) => Promise<Record<string, number>>;
  addComment: (postId: string, body: string) => Promise<Comment>;
  deleteComment: (commentId: string) => Promise<void>;
  usernameAvailable: (username: string) => Promise<boolean>;
  /** Changes your username and/or display name. */
  updateMe: (changes: { username?: string; display_name?: string | null; bio?: string | null }) => Promise<void>;
  /** Uploads a local image as your profile picture. */
  uploadAvatar: (localUri: string) => Promise<string>;
  /** Makes your account public (anyone can find and see you) or private (only your followers). */
  setPublic: (isPublic: boolean) => Promise<void>;
  /** Blocks someone: neither of you sees the other's profile, posts or comments any more. */
  block: (profileId: string) => Promise<void>;
  /** Profiles you've blocked this session (hidden right away, before the next reload). */
  blockedIds: Set<string>;
  /** Hides your profile and posts from everyone until you sign in again. */
  deactivate: () => Promise<void>;
  /** One page of the posts you're allowed to see, newest first. */
  feedPosts: (offset?: number, limit?: number) => Promise<SharedPost[]>;
  postsBy: (profileId: string) => Promise<SharedPost[]>;
  postsByIds: (ids: string[]) => Promise<SharedPost[]>;
  /** Shares a skincare routine or makeup look to the feed. */
  createPost: (post: NewPost) => Promise<void>;
  /** Reports an account (optionally one of its posts); the account goes private until reviewed. */
  report: (profileId: string, reason: string, postId?: string) => Promise<void>;
  /** Bumps whenever you follow or unfollow, so screens can refresh counts. */
  version: number;
};

const SocialContext = createContext<Social | null>(null);
const FIELDS = 'id, username, avatar_color, is_public, display_name, avatar_url, under_review, bio';

// Read-only queries. Module-level so their identity never changes (safe in effect dependencies).
async function counts(profileId: string) {
  const [follows, posts] = await Promise.all([
    supabase.rpc('follow_counts', { p_profile: profileId }),
    supabase.from('posts').select('id', { count: 'exact', head: true }).eq('profile_id', profileId),
  ]);
  if (follows.error) throw new Error(follows.error.message);
  const row = (Array.isArray(follows.data) ? follows.data[0] : follows.data) ?? { followers: 0, following: 0 };
  return { posts: posts.count ?? 0, followers: Number(row.followers), following: Number(row.following) };
}

async function list(profileId: string, which: FollowList, offset = 0, limit = PAGE_SIZE): Promise<Page<PublicProfile>> {
  // followers = rows pointing at this profile; show who's doing the following, and vice versa.
  const [match, show] = which === 'followers' ? ['following_id', 'follower_id'] : ['follower_id', 'following_id'];
  const { data, error } = await supabase
    .from('follows')
    .select(`created_at, person:profiles!follows_${show}_fkey(${FIELDS})` as '*')
    .eq(match, profileId)
    .order('created_at', { ascending: false })
    .order(show, { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  // Private profiles you can't see come back as null; report the raw row count so paging continues.
  const rows = data ?? [];
  return { items: rows.map((r) => r.person as unknown as PublicProfile).filter(Boolean), fetched: rows.length };
}

/** People to follow, recent posters first. Works signed out too. */
async function suggested(): Promise<PublicProfile[]> {
  const { data, error } = await supabase.rpc('suggested_people');
  // Before the database has that function: everyone public (signed in only).
  if (error) return search('', 0, 24);
  return (data ?? []) as PublicProfile[];
}

async function search(query: string, offset = 0, limit = PAGE_SIZE) {
  const q = query.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
  let req = supabase
    .from('profiles')
    .select(FIELDS)
    .eq('is_public', true)
    .order('username')
    .range(offset, offset + limit - 1);
  if (q) req = req.ilike('username', `%${q}%`);
  const { data, error } = await req;
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicProfile[];
}

async function comments(postId: string, offset = 0, limit = PAGE_SIZE) {
  const { data, error } = await supabase
    .from('comments')
    .select(`id, post_id, body, created_at, author:profiles(${FIELDS})` as '*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Comment[];
}

async function commentCount(postId: string) {
  const { count, error } = await supabase.from('comments').select('id', { count: 'exact', head: true }).eq('post_id', postId);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Comment counts for many posts at once. */
async function commentCounts(postIds: string[]) {
  if (postIds.length === 0) return {};
  // Every comment row for these posts, in pages (one request stops at the server's row cap).
  const rows = (
    await Promise.all(
      chunks(postIds).map((ids) =>
        fetchAll<{ post_id: string }>((from, to) =>
          supabase.from('comments').select('post_id').in('post_id', ids).order('id').range(from, to),
        ),
      ),
    )
  ).flat();
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.post_id] = (counts[r.post_id] ?? 0) + 1;
  return counts;
}

/** Whether a username is free. Works without being signed in to Supabase only for the format check. */
async function usernameAvailable(username: string) {
  const { data, error } = await supabase.rpc('username_available', { p_username: username });
  if (error) throw new Error(error.message);
  return data === true;
}

async function byUsernames(usernames: string[]) {
  if (usernames.length === 0) return {};
  const found = (
    await Promise.all(
      chunks(usernames).map(async (names) => {
        const { data, error } = await supabase.from('profiles').select(FIELDS).in('username', names);
        if (error) throw new Error(error.message);
        return (data ?? []) as PublicProfile[];
      }),
    )
  ).flat();
  return Object.fromEntries(found.map((p) => [p.username, p]));
}

async function feedPosts(offset = 0, limit = PAGE_SIZE): Promise<SharedPost[]> {
  const { data, error } = await supabase
    .from('posts')
    .select(POST_FIELDS as '*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as SharedPost[];
}

const POST_FIELDS = `id, kind, caption, product_ids, score, photo_url, before_url, created_at, author:profiles(${FIELDS})`;

/** One person's posts, newest first. */
async function postsBy(profileId: string): Promise<SharedPost[]> {
  const { data, error } = await supabase
    .from('posts').select(POST_FIELDS as '*').eq('profile_id', profileId).order('created_at', { ascending: false }).limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as SharedPost[];
}

/** Posts by id (your saved ones); any that are gone, or you can't see, are left out. */
async function postsByIds(ids: string[]): Promise<SharedPost[]> {
  // Only real post ids: phones may still have saves of the old sample posts ("p1").
  const real = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (real.length === 0) return [];
  const { data, error } = await supabase.from('posts').select(POST_FIELDS as '*').in('id', real.slice(0, 100));
  if (error) throw new Error(error.message);
  const found = new Map(((data ?? []) as unknown as SharedPost[]).map((p) => [p.id, p]));
  return real.map((id) => found.get(id)).filter((p): p is SharedPost => !!p);
}

export function SocialProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [me, setMe] = useState<PublicProfile | null>(null);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return;
    let live = true;
    (async () => {
      const { data: profile, error } = await supabase.rpc('ensure_my_profile');
      if (error || !profile || !live) return;
      const mine = profile as PublicProfile;
      // Signing back in turns a deactivated account back on.
      supabase.from('profiles').update({ deactivated: false }).eq('id', mine.id).eq('deactivated', true).then(() => {});
      supabase.from('post_likes').select('post_id').eq('profile_id', mine.id).order('created_at', { ascending: false }).limit(1000)
        .then(({ data }) => live && data && setLikedIds((now) => [...new Set([...now, ...data.map((r) => r.post_id as string)])]));
      // Everyone you follow, in pages (one request stops at the server's row cap).
      const rows = await fetchAll<{ following_id: string }>((from, to) =>
        supabase.from('follows').select('following_id').eq('follower_id', mine.id).order('following_id').range(from, to),
      ).catch(() => []);
      if (!live) return;
      setMe(mine);
      setFollowingIds(new Set(rows.map((r) => r.following_id)));
    })().catch(() => {});
    return () => {
      live = false;
      setMe(null);
      setFollowingIds(new Set());
      setLikedIds([]);
    };
  }, [userId]);

  const toggleFollow = useCallback(
    async (profileId: string) => {
      if (!me) throw new Error('Sign in to follow people.');
      if (profileId === me.id) return;
      const wasFollowing = followingIds.has(profileId);
      const flip = (follow: boolean) =>
        setFollowingIds((s) => {
          const next = new Set(s);
          if (follow) next.add(profileId);
          else next.delete(profileId);
          return next;
        });
      flip(!wasFollowing);
      const { error } = wasFollowing
        ? await supabase.from('follows').delete().eq('follower_id', me.id).eq('following_id', profileId)
        : await supabase.from('follows').insert({ follower_id: me.id, following_id: profileId });
      if (error) {
        flip(wasFollowing);
        throw new Error(`Couldn’t ${wasFollowing ? 'unfollow' : 'follow'}: ${error.message}`);
      }
      setVersion((v) => v + 1);
    },
    [me, followingIds],
  );

  const toggleLike = useCallback(
    async (postId: string) => {
      const like = !likedIds.includes(postId);
      const flip = (on: boolean) => setLikedIds((ids) => [...(on ? [postId] : []), ...ids.filter((id) => id !== postId)]);
      flip(like);
      if (!me) return;
      const { error } = like
        ? await supabase.from('post_likes').upsert({ post_id: postId, profile_id: me.id }, { ignoreDuplicates: true })
        : await supabase.from('post_likes').delete().eq('post_id', postId).eq('profile_id', me.id);
      if (error) flip(!like);
    },
    [me, likedIds],
  );

  const value: Social = {
    me,
    followingIds,
    isFollowing: (id) => followingIds.has(id),
    toggleFollow,
    likedIds,
    toggleLike,
    version,
    counts,
    list,
    search,
    suggested,
    byUsernames,
    usernameAvailable,
    updateMe: async (changes) => {
      if (!me) throw new Error('Sign in first.');
      const { data, error } = await supabase.from('profiles').update(changes).eq('id', me.id).select(FIELDS).single();
      if (error) {
        throw new Error(error.code === '23505' ? 'That username was just taken. Try another.' : error.message);
      }
      setMe(data as PublicProfile);
    },
    uploadAvatar: async (localUri) => {
      if (!me || !userId) throw new Error('Sign in first.');
      const body = await (await fetch(localUri)).arrayBuffer();
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const up = await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw new Error(`Couldn’t upload your picture: ${up.error.message}`);
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', me.id);
      if (error) throw new Error(error.message);
      setMe({ ...me, avatar_url: url });
      return url;
    },
    feedPosts,
    postsBy,
    postsByIds,
    createPost: async ({ kind, caption, productIds, score, photoUri, beforeUri }) => {
      if (!me || !userId) throw new Error('Sign in to post.');
      const uploadPhoto = async (uri: string, tag: string) => {
        const body = await (await fetch(uri)).arrayBuffer();
        const path = `${userId}/post-${Date.now()}-${tag}.jpg`;
        const up = await supabase.storage.from('posts').upload(path, body, { contentType: 'image/jpeg' });
        if (up.error) throw new Error(`Couldn’t upload your photo: ${up.error.message}`);
        return supabase.storage.from('posts').getPublicUrl(path).data.publicUrl;
      };
      const photo_url = photoUri ? await uploadPhoto(photoUri, 'after') : null;
      const before_url = beforeUri ? await uploadPhoto(beforeUri, 'before') : null;
      const { error } = await supabase.from('posts').insert({
        profile_id: me.id,
        kind,
        caption: caption.trim().slice(0, 500),
        product_ids: productIds,
        score,
        photo_url,
        ...(before_url ? { before_url } : {}),
      });
      if (error) throw new Error(`Couldn’t post: ${error.message}`);
      setVersion((v) => v + 1);
    },
    comments,
    commentCounts,
    commentCount,
    addComment: async (postId, body) => {
      if (!me) throw new Error('Sign in to comment.');
      const text = body.trim().slice(0, 500);
      if (!text) throw new Error('Write something first.');
      const { data, error } = await supabase
        .from('comments')
        .insert({ post_id: postId, profile_id: me.id, body: text })
        .select('id, post_id, body, created_at')
        .single();
      if (error) throw new Error(`Couldn’t post your comment: ${error.message}`);
      return { ...(data as Omit<Comment, 'author'>), author: me };
    },
    deleteComment: async (commentId) => {
      const { error } = await supabase.from('comments').delete().eq('id', commentId);
      if (error) throw new Error(`Couldn’t delete the comment: ${error.message}`);
    },
    report: async (profileId, reason, postId) => {
      if (!me) throw new Error('Sign in to report.');
      const { error } = await supabase.rpc('report_profile', { p_profile: profileId, p_reason: reason, p_post: postId ?? null });
      if (error) throw new Error(`Couldn’t send the report: ${error.message}`);
    },
    setPublic: async (isPublic) => {
      if (!me) throw new Error('Sign in first.');
      if (me.under_review && isPublic) throw new Error('Your account is under review, so it stays private until we’ve checked it.');
      const before = me;
      setMe({ ...me, is_public: isPublic });
      const { error } = await supabase.from('profiles').update({ is_public: isPublic }).eq('id', me.id);
      if (error) {
        setMe(before);
        throw new Error(`Couldn’t change your privacy: ${error.message}`);
      }
    },
    block: async (profileId) => {
      if (!me) throw new Error('Sign in first.');
      const { error } = await supabase.rpc('block_profile', { p_profile: profileId });
      if (error) throw new Error(`Couldn’t block: ${error.message}`);
      setBlockedIds((s) => new Set(s).add(profileId));
      setFollowingIds((s) => {
        const next = new Set(s);
        next.delete(profileId);
        return next;
      });
      setVersion((v) => v + 1);
    },
    blockedIds,
    deactivate: async () => {
      if (!me) throw new Error('Sign in first.');
      const { error } = await supabase.from('profiles').update({ deactivated: true }).eq('id', me.id);
      if (error) throw new Error(`Couldn’t deactivate your account: ${error.message}`);
    },
  };

  return <SocialContext value={value}>{children}</SocialContext>;
}

export function useSocial(): Social {
  const s = use(SocialContext);
  if (!s) throw new Error('useSocial must be used inside SocialProvider');
  return s;
}
