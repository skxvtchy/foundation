import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { loadScans, PotentialScan } from '../potential';
import { createStyles } from '../theme';
import { GridPhoto, PhotoGrid } from './PhotoGrid';
import { SectionHeader } from './ProfileCards';

/** Your Gallery tab: every Natural scan with its score, newest first, then the photos you've logged. Only you see the scans. */
export function ScanGallery({ photos }: { photos: GridPhoto[] }) {
  const styles = useStyles();
  const [scans, setScans] = useState<PotentialScan[] | null>(null);
  // Again each time you come back, in case you've just done one.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadScans().then((s) => live && setScans(s));
      return () => {
        live = false;
      };
    }, []),
  );
  if (!scans) return null;
  const glam = () => router.navigate('/tryon');
  const logged = photos.filter((p) => p.image);
  return (
    <>
      <SectionHeader title="Scan history" right={scans.length ? String(scans.length) : undefined} />
      {scans.length ? (
        <PhotoGrid
          items={scans.map((s) => {
            const when = new Date(s.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            return { id: s.at, when, title: `Scan, ${s.overall} percent`, image: { uri: s.photoUri }, badge: `${s.overall}%`, caption: when, open: glam };
          })}
        />
      ) : (
        <View style={styles.none}>
          <Text style={styles.note}>Each scan you do in Glam is saved here, so you can see your skin change.</Text>
          <Pressable onPress={glam} hitSlop={10} accessibilityRole="button">
            <Text style={styles.link}>Go to Glam</Text>
          </Pressable>
        </View>
      )}
      {logged.length > 0 && (
        <>
          <SectionHeader title="Your photos" right={String(logged.length)} />
          <PhotoGrid items={logged} />
        </>
      )}
    </>
  );
}

const useStyles = createStyles((colors) => ({
  none: { paddingHorizontal: 20, gap: 8, alignItems: 'flex-start' },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  link: { fontSize: 15, fontWeight: '500', color: colors.rose },
}));
