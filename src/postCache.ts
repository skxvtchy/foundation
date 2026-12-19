import { Post } from './data/feed';

/**
 * The posts Explore is showing, so a post's own page can open straight away without fetching it again.
 */
type Entry = { post: Post; profileId?: string };
let list: Entry[] = [];

export function rememberPosts(entries: Entry[]) {
  list = entries;
}
export function cachedPost(id: string): Entry | undefined {
  return list.find((e) => e.post.id === id);
}
