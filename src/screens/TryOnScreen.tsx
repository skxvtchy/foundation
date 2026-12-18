import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CUSTOM_ID, LOOK_IMAGES, LOOKS, Look, customLook } from '../data/looks';
import { CATEGORY_LABEL, Profile } from '../data/products';
import { File } from 'expo-file-system';
import { PickedPhoto, downloadPhoto, pickPhoto } from '../photos';
import { recommend } from '../recommend';
import { radius, createStyles, useTheme } from '../theme';
import { ensureAiConsent } from '../aiConsent';
import { MAX_REFERENCES, applyStep, tryOnLook, uploadSelfie } from '../tryOn';
import { JournalEntry } from '../useAppData';
import { today } from '../dates';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { FadeIn, PressableScale } from '../components/Motion';

type Props = {
  profile: Profile;
  onSaveToJournal: (entry: JournalEntry) => void;
  /** Saves the person's choice to let their photos go to Higgsfield. */
  onAiConsent: (allowed: boolean) => void;
};

type Result = { look: Look; url: string };
type Mode = 'preview' | 'steps';
const newEntryId = () => String(Date.now());
/** Generated step images per look id; index i is the face after step i. */
type Tutorials = Record<string, string[]>;

/** A generation that hasn't answered by now is treated as failed, so the screen never spins forever. */
const GENERATION_TIMEOUT_MS = 120_000;

/** Rejects with a friendly message if `p` takes longer than `ms`. */
function withTimeout<T>(p: Promise<T>, ms = GENERATION_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('This is taking much longer than it should. Check your connection and try again.')),
      ms,
    );
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

type IconName = SymbolViewProps['name'];
const ICON = {
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  wait: { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' },
} satisfies Record<string, IconName>;

function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

export function TryOnScreen({ profile, onSaveToJournal, onAiConsent }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  /** Runs fn only once the person has agreed to send their photo to Higgsfield (asks the first time). */
  const withAiConsent = (fn: () => void) => {
    if (profile.aiPhotoConsent) return fn();
    Alert.alert(
      'Send your photo for AI try-on?',
      'To create previews, the selfie you pick is sent to Higgsfield, our AI provider. It isn’t used to identify you. You can change this later in Profile → Edit.',
      [
        { text: 'Don’t allow', style: 'cancel', onPress: () => onAiConsent(false) },
        {
          text: 'Allow',
          onPress: () => {
            onAiConsent(true);
            fn();
          },
        },
      ],
    );
  };

  // Start with the face photo from onboarding, if there is one.
  const [selfie, setSelfie] = useState<PickedPhoto | null>(() =>
    profile.selfieUri ? { uri: profile.selfieUri, mimeType: guessMime(profile.selfieUri) } : null,
  );
  const [look, setLook] = useState<Look>(LOOKS[1]);
  const [customText, setCustomText] = useState('');
  /** Photos of a makeup look the user wants copied, for "Your own style". */
  const [refs, setRefs] = useState<PickedPhoto[]>([]);
  /** Uploaded url for each reference photo, by its local uri, so each one is uploaded once. */
  const refUrls = useRef(new Map<string, string>());
  const isCustom = look.id === CUSTOM_ID;
  const customOk = customText.trim().length >= 3 || refs.length > 0;
  /** A new description or set of references throws away results made from the old one. */
  const resetCustom = () => {
    abandonRuns();
    setResults((r) => r.filter((x) => x.look.id !== CUSTOM_ID));
    setTutorials((t) => ({ ...t, [CUSTOM_ID]: [] }));
  };
  const changeCustom = (text: string) => {
    setCustomText(text);
    setLook(customLook(text));
    resetCustom();
  };
  const addRef = async () => {
    const p = await pickPhoto('library', true, false, false);
    if (!p) return;
    setRefs((r) => [...r, p].slice(0, MAX_REFERENCES));
    resetCustom();
  };
  const removeRef = (uri: string) => {
    setRefs((r) => r.filter((x) => x.uri !== uri));
    resetCustom();
  };
  /** Uploads any reference photos not sent yet; undefined when the look has none. */
  const referenceUrls = async (lookId: string): Promise<string[] | undefined> => {
    if (lookId !== CUSTOM_ID || refs.length === 0) return undefined;
    const urls: string[] = [];
    for (const r of refs) {
      let url = refUrls.current.get(r.uri);
      if (!url) {
        url = await uploadSelfie({ imageBase64: await selfieBase64(r), mimeType: r.mimeType });
        refUrls.current.set(r.uri, url);
      }
      urls.push(url);
    }
    return urls;
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [showing, setShowing] = useState<'before' | 'after'>('after');
  const [saved, setSaved] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>('steps');
  const [tutorials, setTutorials] = useState<Tutorials>({});
  const [stepBusy, setStepBusy] = useState<number | null>(null);
  const selfieUrl = useRef<string | null>(null);
  /** Bumped to abandon whatever is generating: a run only touches state while its id is still current. */
  const runId = useRef(0);
  const abandonRuns = () => {
    runId.current++;
    setBusy(false);
    setStepBusy(null);
  };

  const latest = results.find((r) => r.look.id === look.id);
  const afterUrl = mode === 'preview' ? latest?.url : tutorials[look.id]?.at(-1);

  const choose = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source, true, true);
    if (p) {
      abandonRuns(); // drop anything still generating for the old photo
      selfieUrl.current = null;
      setSelfie(p);
      setResults([]);
      setTutorials({});
      setError(null);
    }
  };

  const generate = async () => {
    if (!selfie) return;
    if (isCustom && !customOk) return setError('Describe the look or add a reference photo first.');
    if (!(await ensureAiConsent())) return;
    const id = ++runId.current;
    const target = look;
    setBusy(true);
    setError(null);
    try {
      const url = await withTimeout(
        (async () =>
          tryOnLook({
            custom: isCustom ? customText : undefined,
            referenceUrls: await referenceUrls(target.id),
            imageBase64: await selfieBase64(selfie),
            mimeType: selfie.mimeType,
            lookId: target.id,
            undertone: profile.undertone,
          }))(),
      );
      if (runId.current !== id) return;
      setResults((r) => [{ look: target, url }, ...r.filter((x) => x.look.id !== target.id)]);
      setShowing('after');
    } catch (e) {
      if (runId.current === id) setError(e instanceof Error ? e.message : String(e));
    } finally {
      // Whoever bumped runId already cleared busy; otherwise this run owns it.
      if (runId.current === id) setBusy(false);
    }
  };

  const tutorial = tutorials[look.id] ?? [];
  const tutorialDone = tutorial.length === look.steps.length;

  /** Generate each step in order, each one built on the previous step's image. */
  const runSteps = async () => {
    if (!selfie) return;
    if (isCustom && !customOk) return setError('Describe the look or add a reference photo first.');
    if (!(await ensureAiConsent())) return;
    const id = ++runId.current;
    const target = look;
    setBusy(true);
    setError(null);
    try {
      const selfieIn = selfieUrl.current ?? (await withTimeout(
        (async () => uploadSelfie({ imageBase64: await selfieBase64(selfie), mimeType: selfie.mimeType }))(),
      ));
      if (runId.current !== id) return;
      selfieUrl.current = selfieIn;
      const refsForRun = await withTimeout(referenceUrls(target.id));
      if (runId.current !== id) return;
      const done = [...(tutorials[target.id] ?? [])];
      for (let i = done.length; i < target.steps.length; i++) {
        if (runId.current !== id) return;
        setStepBusy(i);
        const url = await withTimeout(
          applyStep({
            custom: target.id === CUSTOM_ID ? target.description : undefined,
            referenceUrls: refsForRun,
            imageUrl: i === 0 ? selfieIn : done[i - 1],
            lookId: target.id,
            stepIndex: i,
            undertone: profile.undertone,
          }),
        );
        if (runId.current !== id) return;
        done.push(url);
        setTutorials((t) => ({ ...t, [target.id]: [...done] }));
      }
    } catch (e) {
      if (runId.current === id) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (runId.current === id) {
        setBusy(false);
        setStepBusy(null);
      }
    }
  };

  const restartSteps = () => {
    setTutorials((t) => ({ ...t, [look.id]: [] }));
  };

  const save = async (r: Result) => {
    try {
      const photoUri = await downloadPhoto(r.url);
      const productIds = r.look.categories
        .map((c) => recommend(profile, c)?.pick.product.id)
        .filter((id): id is string => !!id);
      onSaveToJournal({
        id: newEntryId(),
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
        <Text style={styles.headerTitle}>Glam</Text>
      </View>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        {/* Photo */}
        {!selfie ? (
          <FadeIn style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name={ICON.camera} size={30} color={colors.rose} />
            </View>
            <Text style={styles.title}>See yourself in any look</Text>
            <Text style={styles.paragraph}>
              Take a front-facing selfie in good light, hair off your face. AI will show you in different makeup styles.
            </Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <PressableScale style={styles.primaryBtn} onPress={() => choose('camera')} accessibilityRole="button">
                  <Text style={styles.primaryText}>Take selfie</Text>
                </PressableScale>
              </View>
              <View style={{ flex: 1 }}>
                <PressableScale style={styles.secondaryBtn} onPress={() => choose('library')} accessibilityRole="button">
                  <Text style={styles.secondaryText}>Choose photo</Text>
                </PressableScale>
              </View>
            </View>
          </FadeIn>
        ) : (
          <>
            <View style={styles.photoWrap}>
              <Image
                source={{ uri: (showing === 'after' && afterUrl) || selfie.uri }}
                style={styles.photo}
                resizeMode="cover"
              />
              {busy && mode === 'preview' && <GeneratingOverlay title={`Applying ${look.name}`} />}
              {afterUrl && !busy && (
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
            <Pressable onPress={() => choose('library')} style={styles.linkBtn} hitSlop={6}>
              <Text style={styles.link}>Change photo</Text>
            </Pressable>
          </>
        )}

        {/* Mode */}
        <View style={styles.modeRow}>
          {(['steps', 'preview'] as const).map((m) => (
            <Pressable
              key={m}
              disabled={busy}
              onPress={() => setMode(m)}
              style={[styles.modeBtn, mode === m && styles.modeOn, busy && mode !== m && { opacity: 0.4 }]}
            >
              <Text style={[styles.modeText, mode === m && { color: '#fff' }]}>
                {m === 'steps' ? 'Step by step' : 'Final look'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Styles: a two-column masonry grid */}
        <Text style={styles.section}>Choose a style</Text>
        {isCustom ? (
          <>
            <TextInput
              value={customText}
              onChangeText={changeCustom}
              editable={!busy}
              placeholder="Describe it, or add a photo below, e.g. “brown smoky eye with a glossy pink lip”"
              placeholderTextColor={colors.tertiary}
              maxLength={160}
              multiline
              style={styles.customInput}
            />
            <View>
              <View style={styles.refRow}>
                {refs.map((r, i) => (
                  <View key={r.uri}>
                    <Image source={{ uri: r.uri }} style={styles.refThumb} accessibilityLabel={`Reference photo ${i + 1}`} />
                    <Pressable
                      disabled={busy}
                      onPress={() => removeRef(r.uri)}
                      hitSlop={8}
                      style={styles.refRemove}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove reference photo ${i + 1}`}
                    >
                      <Icon name={ICON.close} size={11} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {refs.length < MAX_REFERENCES && (
                  <Pressable
                    disabled={busy}
                    onPress={addRef}
                    style={[styles.refThumb, styles.refAdd, busy && { opacity: 0.4 }]}
                    accessibilityRole="button"
                    accessibilityLabel="Add a reference photo"
                  >
                    <Icon name={ICON.plus} size={20} color={colors.rose} />
                    <Text style={styles.refAddText}>Photo</Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.refHint}>
                Add up to {MAX_REFERENCES} photos of a makeup look you love. Only the makeup is copied onto you.
              </Text>
            </View>
          </>
        ) : (
          <Text style={styles.lookDesc}>
            {look.description}
            {mode === 'steps' ? ` ${look.steps.length} steps.` : ''}
          </Text>
        )}

        <View style={styles.masonry}>
          {masonryColumns(LOOKS).map((col, ci) => (
            <View key={ci} style={styles.masonryCol}>
              {ci === 0 && (
                <Pressable
                  disabled={busy}
                  onPress={() => setLook(customLook(customText))}
                  style={[styles.lookCard, styles.customCard, { height: 120 }, isCustom && styles.lookCardOn]}
                  accessibilityRole="button"
                  accessibilityLabel="Describe your own style"
                >
                  <Icon name={ICON.plus} size={26} color={colors.rose} />
                  <Text style={styles.customLabel}>Your own{'\n'}style</Text>
                </Pressable>
              )}
              {col.map(({ look: l, height }) => {
                const done =
                  mode === 'steps'
                    ? (tutorials[l.id]?.length ?? 0) === l.steps.length
                    : results.some((r) => r.look.id === l.id);
                const on = l.id === look.id;
                return (
                  <Pressable
                    key={l.id}
                    disabled={busy}
                    onPress={() => setLook(l)}
                    style={[styles.lookCard, { height }, on && styles.lookCardOn]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={l.name}
                  >
                    <Image source={LOOK_IMAGES[l.id]} style={styles.lookImg} />
                    <View style={styles.lookShade} />
                    {done && (
                      <View style={styles.lookDoneBadge}>
                        <Icon name={ICON.check} size={12} color="#fff" />
                      </View>
                    )}
                    <Text style={styles.lookCardName} numberOfLines={2}>{l.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {error && (
          <FadeIn style={styles.error}>
            <Text style={styles.errorText}>{error}</Text>
          </FadeIn>
        )}

        {mode === 'steps' && (
          <>
            <PressableScale
              style={[styles.primaryBtn, styles.cta, (!selfie || busy || tutorialDone) && styles.dim]}
              disabled={!selfie || busy || tutorialDone}
              onPress={() => withAiConsent(runSteps)}
              accessibilityRole="button"
            >
              {selfie && (
                <Icon
                  name={busy ? ICON.wait : tutorialDone ? ICON.checkCircle : ICON.sparkles}
                  color="#fff"
                />
              )}
              <Text style={styles.primaryText} numberOfLines={1}>
                {!selfie
                  ? 'Add a photo first'
                  : busy
                    ? `Doing step ${(stepBusy ?? 0) + 1} of ${look.steps.length}…`
                    : tutorialDone
                      ? 'All steps done'
                      : tutorial.length
                        ? `Continue from step ${tutorial.length + 1}`
                        : `Show me how to do ${look.name}`}
              </Text>
            </PressableScale>
            {tutorialDone && !busy && (
              <Pressable onPress={restartSteps} style={[styles.linkBtn, styles.linkRow]} hitSlop={6}>
                <Icon name={ICON.refresh} size={14} color={colors.rose} />
                <Text style={styles.link}>Redo steps</Text>
              </Pressable>
            )}

            {selfie && (
              <>
                <Text style={styles.section}>How to do it</Text>
                <View style={styles.stepCard}>
                  <View style={[styles.stepHead, { marginBottom: 10 }]}>
                    <Text style={styles.stepNum}>Start</Text>
                    <Text style={styles.stepTitle}>Clean, bare face</Text>
                  </View>
                  <View style={styles.stepPhotoWrap}>
                    <Image source={{ uri: selfie.uri }} style={styles.stepPhoto} resizeMode="cover" />
                  </View>
                </View>
                {look.steps.map((s, i) => {
                  const url = tutorial[i];
                  const working = stepBusy === i;
                  return (
                    <View key={s.title} style={styles.stepCard}>
                      <View style={styles.stepHead}>
                        <Text style={styles.stepNum}>Step {i + 1}</Text>
                        <Text style={styles.stepTitle}>{s.title}</Text>
                        {url && <Icon name={ICON.checkCircle} size={18} color={colors.good} />}
                      </View>
                      <Text style={styles.stepTip}>{s.tip}</Text>
                      <View style={styles.stepPhotoWrap}>
                        {url ? (
                          <FadeIn distance={0}>
                            <Image source={{ uri: url }} style={styles.stepPhoto} resizeMode="cover" />
                          </FadeIn>
                        ) : working ? (
                          <>
                            {/* The face so far, under the overlay, so the step looks like it's being worked on. */}
                            <Image
                              source={{ uri: (i === 0 ? selfie.uri : tutorial[i - 1]) ?? selfie.uri }}
                              style={styles.stepPhoto}
                              resizeMode="cover"
                            />
                            <GeneratingOverlay compact />
                          </>
                        ) : (
                          <View style={styles.stepPending}>
                            <Icon name={busy ? ICON.wait : ICON.sparkles} size={22} color={colors.tertiary} />
                            <Text style={styles.stepPendingText}>{busy ? 'Up next' : 'Not generated yet'}</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        )}

        {mode === 'preview' && (
          <PressableScale
            style={[styles.primaryBtn, styles.cta, (!selfie || busy) && styles.dim]}
            disabled={!selfie || busy}
            onPress={() => withAiConsent(generate)}
            accessibilityRole="button"
          >
            {selfie && <Icon name={busy ? ICON.wait : latest ? ICON.refresh : ICON.sparkles} color="#fff" />}
            <Text style={styles.primaryText} numberOfLines={1}>
              {!selfie
                ? 'Add a photo first'
                : busy
                  ? `Applying ${look.name}…`
                  : latest
                    ? `Regenerate ${look.name}`
                    : `Try ${look.name}`}
            </Text>
          </PressableScale>
        )}

        {mode === 'preview' && latest && (
          <>
            <PressableScale
              style={[styles.secondaryBtn, { marginTop: 10 }, saved.includes(latest.look.id) && { opacity: 0.6 }]}
              disabled={saved.includes(latest.look.id) || busy}
              onPress={() => save(latest)}
              accessibilityRole="button"
            >
              {saved.includes(latest.look.id) && <Icon name={ICON.checkCircle} color={colors.good} />}
              <Text style={styles.secondaryText}>
                {saved.includes(latest.look.id) ? 'Saved to journal' : 'Save to progress journal'}
              </Text>
            </PressableScale>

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

// Varied card heights give the grid its masonry look.
const HEIGHTS = [220, 170, 250, 190, 160, 230];

/** Splits looks into two columns, always adding to the shorter one (the left starts with the custom card). */
function masonryColumns(looks: typeof LOOKS) {
  const cols: { look: (typeof LOOKS)[number]; height: number }[][] = [[], []];
  const used = [120 + 10, 0];
  looks.forEach((look, i) => {
    const height = HEIGHTS[i % HEIGHTS.length];
    const c = used[0] <= used[1] ? 0 : 1;
    cols[c].push({ look, height });
    used[c] += height + 10;
  });
  return cols;
}

const useStyles = createStyles((colors) => ({
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  headerTitle: { flex: 1, textAlign: 'center', fontWeight: '600', color: colors.ink, fontSize: 15 },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingBottom: 40 },
  empty: { backgroundColor: colors.roseSoft, borderRadius: radius + 4, padding: 24, alignItems: 'center' },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 6, textAlign: 'center' },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.ink, textAlign: 'center', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', justifyContent: 'center' },
  photoWrap: { borderRadius: radius, overflow: 'hidden', backgroundColor: colors.line, aspectRatio: 3 / 4 },
  photo: { width: '100%', height: '100%' },
  linkBtn: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toggle: {
    position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, padding: 4,
  },
  toggleBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999 },
  toggleOn: { backgroundColor: colors.rose },
  toggleText: { fontWeight: '700', color: colors.ink },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 22, marginBottom: 10 },
  masonry: { flexDirection: 'row', gap: 10, marginTop: 12 },
  masonryCol: { flex: 1, gap: 10 },
  lookCard: {
    width: '100%', height: 180, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.line,
    borderWidth: 3, borderColor: 'transparent', justifyContent: 'flex-end',
  },
  lookCardOn: { borderColor: colors.rose },
  lookImg: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  lookShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.18)' },
  lookCardName: {
    color: '#fff', fontWeight: '800', fontSize: 13, padding: 8,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4,
  },
  lookDoneBadge: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.good, alignItems: 'center', justifyContent: 'center',
  },
  customCard: {
    backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed',
    borderColor: colors.rose, borderWidth: 2,
  },
  customLabel: { color: colors.rose, fontWeight: '800', fontSize: 13, textAlign: 'center', marginTop: 4 },
  customInput: {
    marginTop: 10, minHeight: 64, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
    padding: 12, fontSize: 15, color: colors.ink, textAlignVertical: 'top',
  },
  refRow: { flexDirection: 'row', gap: 10, marginTop: 10, flexWrap: 'wrap' },
  refThumb: { width: 64, height: 80, borderRadius: 10, backgroundColor: colors.card },
  refAdd: {
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
  },
  refAddText: { color: colors.rose, fontWeight: '700', fontSize: 11, marginTop: 2 },
  refRemove: {
    position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center',
  },
  refHint: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  lookDesc: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 10 },
  error: { backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 14 },
  errorText: { color: colors.bad, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    flexDirection: 'row', gap: 8, backgroundColor: colors.rose, borderRadius: 14, paddingVertical: 16,
    paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center',
  },
  cta: { marginTop: 20 },
  dim: { opacity: 0.45 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16, flexShrink: 1 },
  secondaryBtn: {
    flexDirection: 'row', gap: 8, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 18, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600', fontSize: 16 },
  kitRow: {
    flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  kitCat: { width: 96, color: colors.rose, fontWeight: '700', fontSize: 13 },
  kitName: { flex: 1, color: colors.ink, fontSize: 14 },
  modeRow: {
    flexDirection: 'row', backgroundColor: colors.card, borderRadius: 999, padding: 4, marginTop: 18,
    borderWidth: 1, borderColor: colors.line,
  },
  modeBtn: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  modeOn: { backgroundColor: colors.rose },
  modeText: { fontWeight: '700', color: colors.ink },
  stepCard: {
    backgroundColor: colors.card, borderRadius: radius, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: colors.line,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  stepNum: { color: colors.rose, fontWeight: '800', fontSize: 13, textTransform: 'uppercase' },
  stepTitle: { color: colors.ink, fontWeight: '700', fontSize: 17, flex: 1 },
  stepTip: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 10 },
  stepPhotoWrap: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.line, aspectRatio: 3 / 4 },
  stepPhoto: { width: '100%', aspectRatio: 3 / 4 },
  stepPending: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.fill },
  stepPendingText: { color: colors.muted, fontWeight: '600' },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 20 },
}));

/** The onboarding photo is saved as a file, so read its bytes when it's first sent. */
async function selfieBase64(p: PickedPhoto): Promise<string> {
  return p.base64 ?? (await new File(p.uri).base64());
}

function guessMime(uri: string): string {
  const ext = uri.split('.').pop()?.toLowerCase();
  return ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
}
