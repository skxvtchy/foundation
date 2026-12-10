import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LOOKS, Look } from '../data/looks';
import { CATEGORY_LABEL, Profile } from '../data/products';
import { PickedPhoto, downloadPhoto, pickPhoto } from '../photos';
import { recommend } from '../recommend';
import { colors, radius } from '../theme';
import { tryOnLook } from '../tryOn';
import { JournalEntry } from '../useAppData';
import { today } from '../dates';

type Props = {
  profile: Profile;
  onSaveToJournal: (entry: JournalEntry) => void;
};

type Result = { look: Look; url: string };

export function TryOnScreen({ profile, onSaveToJournal }: Props) {
  const [selfie, setSelfie] = useState<PickedPhoto | null>(null);
  const [look, setLook] = useState<Look>(LOOKS[1]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [showing, setShowing] = useState<'before' | 'after'>('after');
  const [saved, setSaved] = useState<string[]>([]);

  const latest = results.find((r) => r.look.id === look.id);

  const choose = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source, true);
    if (p) {
      setSelfie(p);
      setResults([]);
      setError(null);
    }
  };

  const generate = async () => {
    if (!selfie?.base64) return;
    setBusy(true);
    setError(null);
    try {
      const url = await tryOnLook({
        imageBase64: selfie.base64,
        mimeType: selfie.mimeType,
        lookId: look.id,
        undertone: profile.undertone,
      });
      setResults((r) => [{ look, url }, ...r.filter((x) => x.look.id !== look.id)]);
      setShowing('after');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async (r: Result) => {
    try {
      const photoUri = await downloadPhoto(r.url);
      const productIds = r.look.categories
        .map((c) => recommend(profile, c)?.pick.product.id)
        .filter((id): id is string => !!id);
      onSaveToJournal({
        id: String(Date.now()),
        date: today(),
        photoUri,
        note: `AI try-on: ${r.look.name}`,
        productIds,
        lookId: r.look.id,
      });
      setSaved((s) => [...s, r.look.id]);
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : e}`);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Try on looks</Text>
      </View>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        {/* Photo */}
        {!selfie ? (
          <View style={styles.empty}>
            <Text style={styles.bigEmoji}>🤳</Text>
            <Text style={styles.title}>See yourself in any look</Text>
            <Text style={styles.paragraph}>
              Take a front-facing selfie in good light, hair off your face. AI will show you in different makeup styles.
            </Text>
            <View style={styles.row}>
              <Pressable style={[styles.primaryBtn, { flex: 1 }]} onPress={() => choose('camera')}>
                <Text style={styles.primaryText}>Take selfie</Text>
              </Pressable>
              <Pressable style={[styles.secondaryBtn, { flex: 1 }]} onPress={() => choose('library')}>
                <Text style={styles.secondaryText}>Choose photo</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.photoWrap}>
              <Image
                source={{ uri: latest && showing === 'after' ? latest.url : selfie.uri }}
                style={styles.photo}
                resizeMode="cover"
              />
              {busy && (
                <View style={styles.overlay}>
                  <ActivityIndicator color="#fff" size="large" />
                  <Text style={styles.overlayText}>Applying {look.name}…{'\n'}this takes about 30–60 seconds</Text>
                </View>
              )}
              {latest && !busy && (
                <View style={styles.toggle}>
                  {(['before', 'after'] as const).map((k) => (
                    <Pressable key={k} onPress={() => setShowing(k)} style={[styles.toggleBtn, showing === k && styles.toggleOn]}>
                      <Text style={[styles.toggleText, showing === k && { color: '#fff' }]}>
                        {k === 'before' ? 'Before' : 'After'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
            <Pressable onPress={() => choose('library')} style={{ alignSelf: 'center', padding: 8 }}>
              <Text style={styles.link}>Change photo</Text>
            </Pressable>
          </>
        )}

        {/* Styles */}
        <Text style={styles.section}>Choose a style</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {LOOKS.map((l) => {
            const done = results.some((r) => r.look.id === l.id);
            return (
              <Pressable key={l.id} onPress={() => setLook(l)} style={[styles.lookChip, l.id === look.id && styles.lookChipOn]}>
                <Text style={styles.lookEmoji}>{l.emoji}</Text>
                <Text style={styles.lookName}>{l.name}</Text>
                {done && <Text style={styles.lookDone}>✓ tried</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={styles.lookDesc}>{look.description}</Text>

        {error && (
          <View style={styles.error}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          style={[styles.primaryBtn, { marginTop: 16 }, (!selfie || busy) && { opacity: 0.4 }]}
          disabled={!selfie || busy}
          onPress={generate}
        >
          <Text style={styles.primaryText}>
            {!selfie ? 'Add a photo first' : latest ? `Regenerate ${look.name}` : `Try ${look.name} ✨`}
          </Text>
        </Pressable>

        {latest && (
          <>
            <Pressable
              style={[styles.secondaryBtn, { marginTop: 10 }, saved.includes(latest.look.id) && { opacity: 0.5 }]}
              disabled={saved.includes(latest.look.id)}
              onPress={() => save(latest)}
            >
              <Text style={styles.secondaryText}>
                {saved.includes(latest.look.id) ? '✓ Saved to journal' : 'Save to progress journal'}
              </Text>
            </Pressable>

            <Text style={styles.section}>Get this look with your kit</Text>
            {latest.look.categories.map((c) => {
              const p = recommend(profile, c)?.pick.product;
              if (!p) return null;
              return (
                <View key={c} style={styles.kitRow}>
                  <Text style={styles.kitCat}>{CATEGORY_LABEL[c]}</Text>
                  <Text style={styles.kitName} numberOfLines={2}>
                    {p.brand} {p.name}
                  </Text>
                </View>
              );
            })}
          </>
        )}

        <Text style={styles.disclaimer}>
          Previews are AI-generated by Higgsfield and approximate — real results depend on products and technique. Your
          photo is sent to Higgsfield to create the preview.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  headerTitle: { flex: 1, textAlign: 'center', fontWeight: '600', color: colors.ink, fontSize: 15 },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingBottom: 40 },
  empty: { backgroundColor: colors.roseSoft, borderRadius: radius, padding: 20, alignItems: 'center' },
  bigEmoji: { fontSize: 48, marginBottom: 6 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 6, textAlign: 'center' },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.ink, textAlign: 'center', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch' },
  photoWrap: { borderRadius: radius, overflow: 'hidden', backgroundColor: colors.line, aspectRatio: 3 / 4 },
  photo: { width: '100%', height: '100%' },
  overlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(43,30,36,0.55)', alignItems: 'center',
    justifyContent: 'center', gap: 12,
  },
  overlayText: { color: '#fff', fontWeight: '600', textAlign: 'center', lineHeight: 21 },
  toggle: {
    position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, padding: 4,
  },
  toggleBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999 },
  toggleOn: { backgroundColor: colors.rose },
  toggleText: { fontWeight: '700', color: colors.ink },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 22, marginBottom: 10 },
  lookChip: {
    width: 104, padding: 12, borderRadius: radius, backgroundColor: colors.card, borderWidth: 2,
    borderColor: colors.line, alignItems: 'center',
  },
  lookChipOn: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  lookEmoji: { fontSize: 26 },
  lookName: { fontWeight: '700', color: colors.ink, fontSize: 13, marginTop: 4, textAlign: 'center' },
  lookDone: { color: colors.good, fontSize: 11, fontWeight: '700', marginTop: 2 },
  lookDesc: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 10 },
  error: { backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 14 },
  errorText: { color: colors.bad, fontSize: 14, lineHeight: 20 },
  primaryBtn: { backgroundColor: colors.rose, borderRadius: 12, padding: 16, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryBtn: {
    borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600', fontSize: 16 },
  kitRow: {
    flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  kitCat: { width: 96, color: colors.rose, fontWeight: '700', fontSize: 13 },
  kitName: { flex: 1, color: colors.ink, fontSize: 14 },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 20 },
});
