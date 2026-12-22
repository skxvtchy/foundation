import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ImageSourcePropType, Pressable, Text, View } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { Avatar } from './Avatar';
import { Image } from './CachedImage';
import { cardRadius } from './ProfileCards';
import { OutlineButton } from './ProfileLayout';

export type Activity = {
  id: string;
  when: string;
  title: string;
  note?: string;
  stats: [label: string, value: string][];
  image?: ImageSourcePropType;
  open: () => void;
};

/** How many are drawn at first, and added by "Show more". */
const PAGE = 10;
const PHOTOS = 30;

/** Activities as cards, like Strava's: who and when, a bold title, its numbers, then the photo. */
export function ActivityList({ items, name, uri, color }: { items: Activity[]; name: string; uri?: string | null; color?: string }) {
  const styles = useStyles();
  const [shown, setShown] = useState(PAGE);
  return (
    <View style={styles.list}>
      {items.slice(0, shown).map((a) => (
        <Pressable key={a.id} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]} onPress={a.open} accessibilityRole="button" accessibilityLabel={`${a.title}, ${a.when}`}>
          <View style={styles.who}>
            <Avatar uri={uri} name={name} color={color} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{name}</Text>
              <Text style={styles.when}>{a.when}</Text>
            </View>
          </View>
          <Text style={styles.title} numberOfLines={1}>{a.title}</Text>
          {!!a.note && <Text style={styles.note} numberOfLines={3}>{a.note}</Text>}
          <View style={styles.stats}>
            {a.stats.map(([label, value]) => (
              <View key={label}>
                <Text style={styles.statLabel}>{label}</Text>
                <Text style={styles.statValue}>{value}</Text>
              </View>
            ))}
          </View>
          {a.image && <Image source={a.image} style={styles.image} />}
        </Pressable>
      ))}
      {items.length > shown && <OutlineButton label="Show more" onPress={() => setShown(shown + PAGE)} style={styles.more} />}
    </View>
  );
}

/** Photos three across. `onAdd` puts a "New scan" tile first. */
export function PhotoGrid({ items, onAdd }: { items: Activity[]; onAdd?: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [shown, setShown] = useState(PHOTOS);
  const photos = items.filter((a) => a.image);
  return (
    <>
      <View style={styles.grid}>
        {onAdd && (
          <Pressable style={styles.cell} onPress={onAdd} accessibilityRole="button" accessibilityLabel="Do a face scan">
            <View style={[styles.photo, styles.add]}>
              <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={26} tintColor={colors.rose} fallback={null} />
              <Text style={styles.addText}>{photos.length ? 'New scan' : 'First scan'}</Text>
            </View>
          </Pressable>
        )}
        {photos.slice(0, shown).map((a) => (
          <Pressable key={a.id} style={styles.cell} onPress={a.open} accessibilityRole="imagebutton" accessibilityLabel={`${a.title}, ${a.when}`}>
            <Image source={a.image!} style={styles.photo} />
          </Pressable>
        ))}
      </View>
      {photos.length > shown && <OutlineButton label="Show more" onPress={() => setShown(shown + PHOTOS)} style={[styles.more, { marginHorizontal: 16, marginTop: 12 }]} />}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  list: { gap: 14, marginHorizontal: 16 },
  card: { paddingTop: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous', overflow: 'hidden' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  name: { fontSize: 14, fontWeight: '600', color: colors.ink },
  when: { fontSize: 12, color: colors.muted, marginTop: 1 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, marginTop: 12, paddingHorizontal: 16 },
  note: { fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: 4, paddingHorizontal: 16 },
  stats: { flexDirection: 'row', gap: 28, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  statLabel: { fontSize: 12, color: colors.muted },
  statValue: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 1 },
  image: { width: '100%', aspectRatio: 1, backgroundColor: colors.line },
  more: { flex: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: 14 },
  cell: { width: '33.333%', padding: 2 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 10, borderCurve: 'continuous', backgroundColor: colors.line },
  add: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.roseSoft },
  addText: { fontSize: 13, fontWeight: '500', color: colors.rose },
}));
