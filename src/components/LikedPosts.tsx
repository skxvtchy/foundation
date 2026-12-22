import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Post, toPost } from '../data/feed';
import { masonry } from '../masonry';
import { rememberPosts } from '../postCache';
import { useSocial } from '../SocialContext';
import { createStyles } from '../theme';
import { PostTile } from './FeedPost';
import { SectionHeader } from './ProfileCards';

const SHOWN = 6;

/** The posts you've liked, newest like first, in the same two columns as the feed. */
export function LikedPosts() {
  const styles = useStyles();
  const { likedIds, postsByIds, me } = useSocial();
  const [loaded, setLoaded] = useState<Post[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (!me) return;
    let live = true;
    postsByIds(likedIds)
      .then((rows) => {
        if (!live) return;
        const posts = rows.filter((r) => r.author).map(toPost);
        rememberPosts(posts.map((post) => ({ post, profileId: post.profileId })));
        setLoaded(posts);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [me, likedIds, postsByIds]);
  // Unliked ones go right away, before the reload.
  const posts = loaded.filter((p) => likedIds.includes(p.id));
  return (
    <View>
      <SectionHeader
        title="Likes"
        right={
          posts.length > SHOWN ? (
            <Pressable onPress={() => setAll((v) => !v)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>{all ? 'Show less' : `See all ${posts.length}`}</Text>
            </Pressable>
          ) : undefined
        }
      />
      {posts.length === 0 ? (
        <Text style={styles.empty}>Tap the heart on a post and it shows up here.</Text>
      ) : (
        <View style={styles.cols}>
          {masonry(all ? posts : posts.slice(0, SHOWN)).map((col, c) => (
            <View key={c} style={styles.col}>
              {col.map(({ item, aspect }) => (
                <PostTile key={item.id} post={item} aspect={aspect} profileId={item.profileId} />
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  cols: { flexDirection: 'row', gap: 8, marginHorizontal: 8 },
  col: { flex: 1, gap: 18 },
  empty: { fontSize: 13, lineHeight: 18, color: colors.muted, paddingHorizontal: 20 },
  link: { fontSize: 15, fontWeight: '500', color: colors.rose },
}));
