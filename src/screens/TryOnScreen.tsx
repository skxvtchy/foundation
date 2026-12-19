import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Image } from '../components/CachedImage';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheet } from '../components/BottomSheet';
import { CUSTOM_ID, LOOK_IMAGES, LOOKS, Look, customLook } from '../data/looks';
import { Profile } from '../data/products';
import { File } from 'expo-file-system';
import { PickedPhoto, pickPhoto } from '../photos';
import { radius, createStyles, useTheme } from '../theme';
import { ensureAiConsent } from '../aiConsent';
import { MAX_REFERENCES, makeSteps, scanUsage, uploadSelfie } from '../tryOn';
import { JournalEntry } from '../useAppData';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { saveGlam } from '../glamHistory';
import { FadeIn, PressableScale } from '../components/Motion';
import { PotentialView } from '../components/PotentialView';

type Props = {
  profile: Profile;
  onSaveToJournal: (entry: JournalEntry) => void;
  /** Saves the person's choice to let their photos go to Higgsfield. */
  onAiConsent: (allowed: boolean) => void;
  /** The newest photo of your face (onboarding selfie, scan or journal), used to start with. */
  latestPhotoUri?: string;
  /** Remembers a newly picked selfie so every page starts with it next time. */
  onNewSelfie?: (uri: string) => void;
};

type Mode = 'preview' | 'steps';
/** Generated step images per look id; index i is the face after step i. */
type Tutorials = Record<string, (string | null)[]>;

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
  photo: { ios: 'photo', android: 'image', web: 'image' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  wait: { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' },
} satisfies Record<string, IconName>;

function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

export function TryOnScreen({ profile, onSaveToJournal, onAiConsent, latestPhotoUri, onNewSelfie }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  /** Runs fn only once the person has agreed to send their photo to Higgsfield (asks the first time). */
  const withAiConsent = (fn: () => void) => {
    if (profile.aiPhotoConsent) return fn();
    Alert.alert(
      'Send your photo for AI try-on?',
      'To create previews, the selfie you pick is sent to our third-party AI provider. It isn’t used to identify you. You can change this later in Profile → Edit.',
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

  // Start with your most recent face photo (the onboarding selfie until you add a newer one).
  const [selfie, setSelfie] = useState<PickedPhoto | null>(() => {
    const uri = latestPhotoUri ?? profile.selfieUri;
    return uri ? { uri, mimeType: guessMime(uri) } : null;
  });
  const [styleSheet, setStyleSheet] = useState(false);
  const [look, setLook] = useState<Look>(LOOKS[1]);
  const [customText, setCustomText] = useState('');
  /** Photos of a makeup look the user wants copied, for "Your own style". */
  const [refs, setRefs] = useState<PickedPhoto[]>([]);
  /** Uploaded url for each reference photo, by its local uri, so each one is uploaded once. */
  const refUrls = useRef(new Map<string, string>());
  const isCustom = look.id === CUSTOM_ID;
  const customOk = customText.trim().length >= 3 || refs.length > 0;
  /** A new description or set of references throws away step photos made from the old one. */
  const resetCustom = () => {
    abandonRuns();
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
    // One reference photo: a new pick replaces the old one.
    setRefs((r) => [...r, p].slice(-MAX_REFERENCES));
    resetCustom();
  };
  /** "Your own style": upload a reference photo straight away, then edit it all in a sheet. */
  const openOwnStyle = async () => {
    setLook(customLook(customText));
    if (refs.length === 0 && !customText.trim()) await addRef();
    setStyleSheet(true);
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
  // Scans left this week, refreshed after each one finishes.
  const [scans, setScans] = useState<{ limit: number; used: number } | null>(null);
  useEffect(() => {
    if (busy) return;
    let live = true;
    scanUsage().then((u) => live && setScans(u));
    return () => {
      live = false;
    };
  }, [busy]);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('steps');
  const [tutorials, setTutorials] = useState<Tutorials>({});
  // Why each step photo failed, by step, from the last run.
  const [stepErrors, setStepErrors] = useState<Record<number, string>>({});
  const selfieUrl = useRef<string | null>(null);
  /** Bumped to abandon whatever is generating: a run only touches state while its id is still current. */
  const runId = useRef(0);
  const abandonRuns = () => {
    runId.current++;
    setBusy(false);
  };


  const choose = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source, true, true);
    if (p) {
      abandonRuns(); // drop anything still generating for the old photo
      selfieUrl.current = null;
      setSelfie(p);
      onNewSelfie?.(p.uri);
      setTutorials({});
      setError(null);
    }
  };

  // Pick where the new photo comes from.
  const changePhoto = () =>
    Alert.alert('Change photo', undefined, [
      { text: 'Take photo', onPress: () => choose('camera') },
      { text: 'Upload from library', onPress: () => choose('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const tutorial = tutorials[look.id] ?? [];
  const madeCount = look.steps.filter((_, i) => !!tutorial[i]).length;
  const tutorialDone = madeCount === look.steps.length;

  /**
   * Make every step photo at the same time, in one call that counts as one scan. Each is made from
   * the bare selfie with all steps up to it. Afterwards only the ones that failed are made again.
   */
  const runSteps = async () => {
    if (!selfie) return;
    if (isCustom && !customOk) return setError('Describe the look or add a reference photo first.');
    if (!(await ensureAiConsent())) return;
    const id = ++runId.current;
    const target = look;
    setBusy(true);
    setError(null);
    setStepErrors({});
    try {
      const selfieIn = selfieUrl.current ?? (await withTimeout(
        (async () => uploadSelfie({ imageBase64: await selfieBase64(selfie), mimeType: selfie.mimeType }))(),
      ));
      if (runId.current !== id) return;
      selfieUrl.current = selfieIn;
      const refsForRun = await withTimeout(referenceUrls(target.id));
      if (runId.current !== id) return;
      const have = tutorials[target.id] ?? [];
      const missing = target.steps.map((_, i) => i).filter((i) => !have[i]);
      const { urls, errors } = await withTimeout(
        makeSteps({
          custom: target.id === CUSTOM_ID ? target.description : undefined,
          referenceUrls: refsForRun,
          imageUrl: selfieIn,
          lookId: target.id,
          undertone: profile.undertone,
          stepIndexes: missing,
        }),
      );
      if (runId.current !== id) return;
      setTutorials((t) => ({ ...t, [target.id]: target.steps.map((_, i) => have[i] ?? urls[i] ?? null) }));
      setStepErrors(errors);
      // A complete set of step photos goes into History.
      const full = target.steps.map((_, i) => have[i] ?? urls[i] ?? null);
      if (full.every(Boolean)) void saveGlam({ lookId: target.id, lookName: target.name, kind: 'steps', urls: full as string[] });
    } catch (e) {
      if (runId.current === id) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (runId.current === id) setBusy(false);
    }
  };

  const restartSteps = () => {
    setTutorials((t) => ({ ...t, [look.id]: [] }));
  };


  return (
    <View style={{ flex: 1 }}>
      {/* Header like Products: big title, then underlined tabs */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Glam</Text>
        <Text style={styles.headerSub}>{mode === 'preview' ? 'Your bare skin, scored feature by feature' : 'Makeup on your own face, step by step'}</Text>
        <View style={styles.tabs}>
          {(['steps', 'preview'] as const).map((m) => {
            const on = mode === m;
            return (
              <Pressable key={m} disabled={busy} onPress={() => setMode(m)} style={[styles.tab, busy && !on && { opacity: 0.4 }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{m === 'steps' ? 'Makeup' : 'Natural'}</Text>
                {on && <View style={styles.tabLine} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Potential: a face scan with a score for each feature, no styles to pick */}
      {mode === 'preview' ? (
        <PotentialView />
      ) : (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
        {/* Photo */}
        {!selfie ? (
          // Makeup: a fan of looks, then what you get, step by step
          <FadeIn style={styles.empty}>
            <View style={styles.fan}>
              {LOOKS.slice(0, 3).map((l, i) => (
                <Image
                  key={l.id}
                  source={LOOK_IMAGES[l.id]}
                  style={[styles.fanCard, i === 1 ? styles.fanMid : { transform: [{ rotate: i === 0 ? '-9deg' : '9deg' }], marginTop: 14 }]}
                />
              ))}
            </View>
            <Text style={styles.title}>Your look, step by step</Text>
            <Text style={styles.paragraph}>One selfie, then every step of the look shown on your own face.</Text>
            <View style={styles.chips}>
              {['Base', 'Eyes', 'Cheeks', 'Lips'].map((c) => (
                <View key={c} style={styles.chip}>
                  <Text style={styles.chipText}>{c}</Text>
                </View>
              ))}
            </View>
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
            {/* 1. Your photo: small, with a way to change it */}
            <View style={styles.stepLabel}><View style={styles.stepBadge}><Text style={styles.stepBadgeText}>1</Text></View><Text style={styles.stepLabelText}>Your photo</Text></View>
            <View style={styles.photoRow}>
              <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel="Change photo">
                <Image source={{ uri: selfie.uri }} style={styles.photoRowImg} resizeMode="cover" />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.photoRowTitle}>Looking good</Text>
                <Text style={styles.photoRowSub}>Face a window, hair back, no filter, for truer steps.</Text>
              </View>
              <PressableScale onPress={changePhoto} style={styles.changePill} accessibilityRole="button">
                <Text style={styles.changePillText}>Change</Text>
              </PressableScale>
            </View>
          </>
        )}

        {/* 2. Pick a look: a row you swipe through, the chosen one described under it */}
        <View style={styles.stepLabel}><View style={styles.stepBadge}><Text style={styles.stepBadgeText}>2</Text></View><Text style={styles.stepLabelText}>Pick a look</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselRow}>
          <Pressable
            disabled={busy}
            onPress={openOwnStyle}
            style={[styles.lookCard, styles.customCard, isCustom && styles.lookCardOn]}
            accessibilityRole="button"
            accessibilityLabel="Describe your own style"
          >
            <Icon name={ICON.plus} size={26} color={colors.rose} />
            <Text style={styles.customLabel}>Your own{'\n'}style</Text>
          </Pressable>
          {LOOKS.map((l) => {
            const done = l.steps.every((_, i) => !!tutorials[l.id]?.[i]);
            const on = l.id === look.id;
            return (
              <Pressable
                key={l.id}
                disabled={busy}
                onPress={() => setLook(l)}
                style={[styles.lookCard, on && styles.lookCardOn]}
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
        </ScrollView>
        {isCustom ? (
          <Pressable onPress={() => setStyleSheet(true)} style={styles.ownRow} accessibilityRole="button" accessibilityLabel="Edit your own style">
            <View style={styles.ownThumbs}>
              {refs.length ? (
                refs.map((r) => <Image key={r.uri} source={{ uri: r.uri }} style={styles.ownThumb} />)
              ) : (
                <View style={[styles.ownThumb, styles.refAdd]}>
                  <Icon name={ICON.plus} size={16} color={colors.rose} />
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ownTitle} numberOfLines={1}>{customText.trim() || 'Your own style'}</Text>
              <Text style={styles.ownSub}>{refs.length ? 'Reference photo · Edit' : 'Add a photo or describe it'}</Text>
            </View>
          </Pressable>
        ) : (
          <View style={styles.lookInfo}>
            <Text style={styles.lookInfoName}>{look.name}</Text>
            <Text style={styles.lookDesc}>{look.description}</Text>
            <Text style={styles.lookMeta}>{look.steps.length} steps · {look.categories.length} products</Text>
          </View>
        )}

        {scans && scans.limit > 0 && (
          <View style={styles.scansRow} accessibilityRole="text">
            <View style={styles.scansDots}>
              {Array.from({ length: scans.limit }, (_, i) => (
                <View key={i} style={[styles.scansDot, i < scans.limit - scans.used && styles.scansDotOn]} />
              ))}
            </View>
            <Text style={styles.scansText}>
              {Math.max(0, scans.limit - scans.used)} of {scans.limit} scan{scans.limit === 1 ? '' : 's'} left this week
            </Text>
          </View>
        )}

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
                    ? `Making all ${look.steps.length} steps…`
                    : tutorialDone
                      ? 'All steps done'
                      : madeCount
                        ? `Make the ${look.steps.length - madeCount} missing step${look.steps.length - madeCount === 1 ? '' : 's'}`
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
                <View style={styles.stepLabel}><View style={styles.stepBadge}><Text style={styles.stepBadgeText}>3</Text></View><Text style={styles.stepLabelText}>How to do it</Text></View>
                {look.steps.map((s, i) => {
                  const url = tutorial[i];
                  // Every missing step is made at the same time.
                  const working = busy && !url;
                  const failed = !busy && !url && (stepErrors[i] ?? (madeCount === 0 ? error : null));
                  return (
                    <View key={s.title} style={styles.stepCard}>
                      <View style={styles.stepHead}>
                        <Text style={styles.stepNum}>Step {i + 1}</Text>
                        <Text style={styles.stepTitle}>{s.title}</Text>
                        {url && <Icon name={ICON.checkCircle} size={18} color={colors.good} />}
                      </View>
                      <Text style={styles.stepTip}>{s.tip}</Text>
                      {/* The photo only once it's being made, made, or failed; until then the step is just its tip */}
                      {(url || working || failed) && (
                      <View style={styles.stepPhotoWrap}>
                        {url ? (
                          <FadeIn distance={0}>
                            <Image source={{ uri: url }} style={styles.stepPhoto} resizeMode="cover" />
                          </FadeIn>
                        ) : working ? (
                          <>
                            {/* The face so far, under the overlay, so the step looks like it's being worked on. */}
                            <Image
                              source={{ uri: selfie.uri }}
                              style={styles.stepPhoto}
                              resizeMode="cover"
                            />
                            <GeneratingOverlay compact />
                          </>
                        ) : (
                          <View style={styles.stepPending}>
                            <Icon name={busy ? ICON.wait : ICON.sparkles} size={22} color={failed ? colors.bad : colors.tertiary} />
                            <Text style={styles.stepPendingText}>
                              Couldn’t make this step
                            </Text>
                            {/* Why it failed, right where people are looking. */}
                            {failed ? <Text style={styles.stepErrorText}>{failed}</Text> : null}
                          </View>
                        )}
                      </View>
                      )}
                    </View>
                  );
                })}
              </>
            )}
          </>
        )}

        <Text style={styles.disclaimer}>
          Previews are AI-generated and approximate — real results depend on products and technique. Your photo is sent
          to our third-party AI provider to create the preview.
        </Text>
      </ScrollView>
      )}

      {/* "Your own style": reference photos and a description, in a sheet that rides above the keyboard. */}
      <BottomSheet visible={styleSheet} onClose={() => setStyleSheet(false)} style={styles.ownSheet}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
          <View style={styles.ownHead}>
            <View style={styles.ownHeadIcon}>
              <Icon name={ICON.sparkles} size={18} color={colors.rose} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>Your own style</Text>
              <Text style={styles.refHint}>Show us a look you love. We copy just the makeup onto your face.</Text>
            </View>
          </View>

          <View style={styles.ownLabelRow}>
            <Text style={styles.ownLabel}>Reference photo</Text>
            {refs.length > 0 && <Text style={styles.ownCount}>Tap to replace</Text>}
          </View>
          <View style={styles.ownRefs}>
            {Array.from({ length: MAX_REFERENCES }, (_, i) => {
              const r = refs[i];
              if (r)
                return (
                  <View key={r.uri} style={styles.ownTile}>
                    <Pressable disabled={busy} onPress={addRef} style={styles.ownPhoto} accessibilityRole="button" accessibilityLabel="Replace reference photo">
                      <Image source={{ uri: r.uri }} style={styles.ownPhoto} />
                    </Pressable>
                    <Pressable
                      disabled={busy}
                      onPress={() => removeRef(r.uri)}
                      hitSlop={8}
                      style={styles.ownRemove}
                      accessibilityRole="button"
                      accessibilityLabel="Remove reference photo"
                    >
                      <Icon name={ICON.close} size={10} color="#fff" />
                    </Pressable>
                  </View>
                );
              const next = i === refs.length;
              return (
                <Pressable
                  key={`empty-${i}`}
                  disabled={busy || !next}
                  onPress={addRef}
                  style={[styles.ownTile, styles.ownEmpty, next && styles.ownNext, busy && { opacity: 0.4 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Upload a reference photo"
                >
                  {next ? (
                    <>
                      <View style={styles.ownPlus}>
                        <Icon name={ICON.plus} size={16} color="#fff" />
                      </View>
                      <Text style={styles.ownAddText}>Add photo</Text>
                    </>
                  ) : (
                    <Icon name={ICON.photo} size={20} color={colors.tertiary} />
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.ownOr}>
            <View style={styles.ownOrLine} />
            <Text style={styles.ownOrText}>and / or describe it</Text>
            <View style={styles.ownOrLine} />
          </View>
          <TextInput
            value={customText}
            onChangeText={changeCustom}
            editable={!busy}
            placeholder="Brown smoky eye with a glossy pink lip"
            placeholderTextColor={colors.tertiary}
            maxLength={160}
            multiline
            style={styles.ownInput}
          />
          <Text style={styles.ownChars}>{customText.length}/160</Text>
        </ScrollView>
        <PressableScale style={[styles.ownCta, !customOk && styles.dim]} disabled={!customOk} onPress={() => setStyleSheet(false)} accessibilityRole="button">
          <Text style={styles.primaryText}>Use this style</Text>
        </PressableScale>
      </BottomSheet>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  header: { paddingTop: 4, backgroundColor: colors.bg },
  headerTitle: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.5, paddingHorizontal: 20 },
  headerSub: { fontSize: 14, color: colors.muted, marginTop: 2, paddingHorizontal: 20 },
  tabs: { flexDirection: 'row', marginTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: '600' },
  tabLine: { position: 'absolute', left: 16, right: 16, bottom: 0, height: 3, borderRadius: 2, backgroundColor: colors.rose },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingTop: 0, paddingBottom: 140 },
  empty: { backgroundColor: colors.roseSoft, borderRadius: radius + 8, borderCurve: 'continuous', padding: 24, paddingTop: 22, alignItems: 'center' },
  fan: { flexDirection: 'row', justifyContent: 'center', marginBottom: 18 },
  fanCard: { width: 84, height: 112, borderRadius: 16, borderWidth: 3, borderColor: colors.card, marginHorizontal: -10 },
  fanMid: { width: 96, height: 128, zIndex: 1 },
  chips: { flexDirection: 'row', gap: 6, marginBottom: 20 },
  chip: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { color: colors.rose, fontSize: 13, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginBottom: 6, textAlign: 'center' },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.ink, textAlign: 'center', marginBottom: 16 },
  row: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', justifyContent: 'center' },
  linkBtn: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepLabel: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24, marginBottom: 12 },
  stepBadge: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  stepBadgeText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  stepLabelText: { fontSize: 19, fontWeight: '700', color: colors.ink },
  photoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius + 4, padding: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  photoRowImg: { width: 60, height: 76, borderRadius: radius - 2 },
  photoRowTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  photoRowSub: { fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 },
  changePill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.fill },
  changePillText: { fontSize: 14, fontWeight: '700', color: colors.ink },
  carousel: { marginHorizontal: -20 },
  carouselRow: { paddingHorizontal: 20, gap: 10 },
  lookInfo: { marginTop: 14 },
  lookInfoName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  lookMeta: { fontSize: 13, fontWeight: '600', color: colors.rose, marginTop: 6 },
  lookCard: {
    width: 118, height: 158, borderRadius: radius + 4, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill,
    justifyContent: 'flex-end',
  },
  lookCardOn: { borderWidth: 3, borderColor: colors.rose },
  lookImg: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  lookShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.12)' },
  lookCardName: {
    color: '#fff', fontWeight: '700', fontSize: 14, padding: 12,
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
  customLabel: { color: colors.rose, fontWeight: '600', fontSize: 13, textAlign: 'center', marginTop: 4 },
  refAdd: {
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: colors.rose,
    backgroundColor: colors.roseSoft,
  },
  refHint: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  lookDesc: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  stepErrorText: { fontSize: 12, color: colors.muted, textAlign: 'center', paddingHorizontal: 20, marginTop: 2, lineHeight: 16 },
  error: { backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 14 },
  errorText: { color: colors.bad, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    flexDirection: 'row', gap: 8, backgroundColor: colors.rose, borderRadius: 14, paddingVertical: 16,
    paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center',
  },
  cta: { marginTop: 20 },
  dim: { opacity: 0.45 },
  ownRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 12, borderRadius: radius,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  ownThumbs: { flexDirection: 'row', gap: 4 },
  ownThumb: { width: 40, height: 50, borderRadius: 8, backgroundColor: colors.fill },
  ownTitle: { fontSize: 15, color: colors.ink },
  ownSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  sheet: {
    backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20,
    paddingTop: 10, paddingBottom: 34, maxHeight: '85%', gap: 12,
  },
  sheetTitle: { fontSize: 22, color: colors.ink, marginBottom: 2 },
  ownSheet: { maxHeight: '88%', paddingBottom: 34 },
  ownHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  ownHeadIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  ownLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 22, marginBottom: 10 },
  ownLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  ownCount: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  ownRefs: { flexDirection: 'row', gap: 10 },
  scansRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  scansDots: { flexDirection: 'row', gap: 4 },
  scansDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  scansDotOn: { backgroundColor: colors.rose },
  scansText: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  ownTile: { width: 150, aspectRatio: 3 / 4, borderRadius: 16, borderCurve: 'continuous', overflow: 'visible' },
  ownPhoto: { width: '100%', height: '100%', borderRadius: 16, backgroundColor: colors.fill },
  ownEmpty: { backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center', gap: 8 },
  ownNext: { backgroundColor: colors.roseSoft, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rose },
  ownPlus: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  ownAddText: { fontSize: 12, fontWeight: '600', color: colors.rose },
  ownRemove: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },
  ownOr: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 12 },
  ownOrLine: { flex: 1, height: 1, backgroundColor: colors.line },
  ownOrText: { fontSize: 12, color: colors.muted },
  ownInput: {
    minHeight: 84, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.fill, padding: 14, paddingTop: 14,
    fontSize: 16, lineHeight: 21, color: colors.ink, textAlignVertical: 'top',
  },
  ownChars: { alignSelf: 'flex-end', fontSize: 11, color: colors.tertiary, marginTop: 6, fontVariant: ['tabular-nums'] },
  ownCta: { marginTop: 12, backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 17, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16, flexShrink: 1 },
  secondaryBtn: {
    flexDirection: 'row', gap: 8, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 18, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card,
  },
  secondaryText: { color: colors.ink, fontWeight: '600', fontSize: 16 },
  stepCard: {
    backgroundColor: colors.card, borderRadius: radius + 4, borderCurve: 'continuous', padding: 14, paddingBottom: 4, marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  stepNum: { color: colors.rose, fontWeight: '600', fontSize: 13, textTransform: 'uppercase' },
  stepTitle: { color: colors.ink, fontWeight: '700', fontSize: 17, flex: 1 },
  stepTip: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 10 },
  stepPhotoWrap: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.line, aspectRatio: 3 / 4, marginBottom: 10 },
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
