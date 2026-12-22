import { ImageSourcePropType } from 'react-native';
import type { SharedPost } from '../SocialContext';
import { toKey } from '../dates';

/** A post in the shape the feed cards use. */
export type Post = {
  id: string;
  user: string;
  avatar: string; // background colour for the initial
  image?: ImageSourcePropType; // posts without a photo show products only
  caption: string;
  productIds: string[]; // catalog or shop product ids
  ago: string;
  /** The day it was posted, YYYY-MM-DD. */
  date: string;
  /** What kind of post it is. */
  kind?: 'skincare' | 'makeup' | 'progress';
  /** Progress posts: the before photo; image is the after. */
  beforeImage?: ImageSourcePropType;
  /** The author's profile id. */
  profileId?: string;
};

/** Which Explore tab a post belongs in: skincare (progress posts count as skincare) or makeup. */
export const postKind = (p: Post): 'skincare' | 'makeup' => (p.kind === 'skincare' || p.kind === 'progress' ? 'skincare' : 'makeup');

/** A Supabase post in the shape the feed cards use. */
export function toPost(r: SharedPost): Post {
  const mins = Math.max(1, Math.round((Date.now() - new Date(r.created_at).getTime()) / 60000));
  const ago = mins < 60 ? `${mins}m` : mins < 1440 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
  return {
    id: r.id,
    user: r.author!.username,
    avatar: r.author!.avatar_color,
    image: r.photo_url ? { uri: r.photo_url } : undefined,
    beforeImage: r.before_url ? { uri: r.before_url } : undefined,
    caption: r.caption,
    productIds: r.product_ids,
    ago,
    date: toKey(new Date(r.created_at)),
    kind: r.kind,
    profileId: r.author!.id,
  };
}
