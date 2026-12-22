import { useState } from 'react';
import { ImageSourcePropType, Pressable, Text, View } from 'react-native';
import { createStyles } from '../theme';
import { Image } from './CachedImage';
import { OutlineButton } from './ProfileLayout';

export type GridPhoto = {
  id: string;
  when: string;
  title: string;
  image?: ImageSourcePropType;
  /** Over the photo's corner (a score) and under the photo (a date). */
  badge?: string;
  caption?: string;
  open: () => void;
};

/** How many are drawn at first, and added by "Show more". */
const PHOTOS = 30;

/** Photos three across. */
export function PhotoGrid({ items }: { items: GridPhoto[] }) {
  const styles = useStyles();
  const [shown, setShown] = useState(PHOTOS);
  const photos = items.filter((a) => a.image);
  return (
    <>
      <View style={styles.grid}>
        {photos.slice(0, shown).map((a) => (
          <Pressable key={a.id} style={styles.cell} onPress={a.open} accessibilityRole="imagebutton" accessibilityLabel={`${a.title}, ${a.when}`}>
            <Image source={a.image!} style={styles.photo} />
            {!!a.badge && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{a.badge}</Text>
              </View>
            )}
            {!!a.caption && <Text style={styles.caption}>{a.caption}</Text>}
          </Pressable>
        ))}
      </View>
      {photos.length > shown && <OutlineButton label="Show more" onPress={() => setShown(shown + PHOTOS)} style={[styles.more, { marginHorizontal: 16, marginTop: 12 }]} />}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  more: { flex: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 14 },
  cell: { width: '33.333%', padding: 2 },
  badge: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  caption: { fontSize: 12, color: colors.muted, marginTop: 4, marginBottom: 6, paddingHorizontal: 2 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.line },
}));
