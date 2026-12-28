import { deepLinkToSubscriptions } from 'expo-iap';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Image } from '../components/CachedImage';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheet } from '../components/BottomSheet';
import { CUSTOM_ID, LOOK_IMAGES, LOOKS, Look, customLook } from '../data/looks';
import { Profile } from '../data/products';
import { File } from 'expo-file-system';
import { PickedPhoto, pickPhoto, savePhoto } from '../photos';
import { radius, createStyles, useTheme } from '../theme';
import { ensureAiConsent } from '../aiConsent';
import { ensureCopyConsent, LookGuide, LookMedia, pickLookMedia, readLook, useSharedLook } from '../copyLook';
import { iapAvailable, LEVELS } from '../iap';
import { MAX_REFERENCES, makeSteps, scanUsage, uploadSelfie } from '../tryOn';
import { JournalEntry } from '../useAppData';
import { CARD_SCRIM } from '../scrim';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { GlassIconButton } from '../components/GlassIconButton';
import { GlamHistory } from '../components/GlamHistory';
import { GuideSteps } from '../components/GuideSteps';
import { saveGlam } from '../glamHistory';
import { guessMime } from '../mime';
import { SavedStyle, useSavedStyles } from '../savedStyles';
import { rememberUpload, useUploads } from '../uploads';
import { FadeIn, PressableScale } from '../components/Motion';
import { ColorView } from '../components/ColorView';
import { PotentialView } from '../components/PotentialView';

const PRO_SCANS = LEVELS.find((l) => l.key === 'pro')!.scansPerWeek;

type Props = {
  profile: Profile;
  onSaveToJournal: (entry: JournalEntry) => void;
  /** Saves the person's choice to let their photos go to Higgsfield. */
  onAiConsent: (allowed: boolean) => void;
  /** The newest photo of your face (onboarding selfie, scan or journal), used to start with. */
  latestPhotoUri?: string;
  /** Your skincare photos, newest first. */
  pastPhotos: string[];
  /** Remembers a newly picked selfie (already saved on the phone) so every page starts with it next time. */
  onNewSelfie?: (uri: string) => void;
  /** Uses the undertone found by the color analysis. */
  onUndertone: (undertone: Profile['undertone']) => void;
};

type Mode = 'preview' | 'steps' | 'color';
const TABS: { mode: Mode; label: string; sub: string }[] = [
  { mode: 'steps', label: 'Makeup', sub: 'Makeup on your own face, step by step' },
  { mode: 'preview', label: 'Natural', sub: 'Your bare skin, scored feature by feature' },
  { mode: 'color', label: 'Color', sub: 'The colors that suit your skin, hair and eyes' },
];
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
  video: { ios: 'play.rectangle.on.rectangle', android: 'video_library', web: 'video_library' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  wait: { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' },
} satisfies Record<string, IconName>;

function Icon({ name, size = 18, color }: { name: IconName; size?: number; color: string }) {
  return <SymbolView name={name} size={size} tintColor={color} />;
}

const newStyleId = () => String(Date.now());

type LookCardsProps = {
  grid?: boolean;
  disabled: boolean;
  lookId: string;
  styleId: string | null;
  savedStyles: SavedStyle[];
  tutorials: Tutorials;
  onNew: () => void;
  onSaved: (style: SavedStyle, selected: boolean) => void;
  onRemove: (id: string) => void;
  onLook: (look: Look) => void;
};

/** Your own style, the ones you've saved, then our looks: for the row (fixed size) and the See all grid. */
function LookCards({ grid, disabled: busy, lookId, styleId, savedStyles, tutorials, onNew, onSaved, onRemove, onLook }: LookCardsProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const size = grid && styles.lookCardGrid;
  return (
    <>
      <Pressable
        disabled={busy}
        onPress={onNew}
        style={[styles.lookCard, size, styles.customCard]}
        accessibilityRole="button"
        accessibilityLabel="Describe your own style"
      >
        <Icon name={ICON.plus} size={26} color={colors.rose} />
        <Text style={styles.customLabel}>Your own{'\n'}style</Text>
      </Pressable>
      {savedStyles.map((st) => {
        const on = lookId === CUSTOM_ID && st.id === styleId;
        return (
          <Pressable
            key={st.id}
            disabled={busy}
            onPress={() => onSaved(st, on)}
            onLongPress={() => onRemove(st.id)}
            style={[styles.lookCard, size, on && styles.lookCardOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Your style: ${st.guide?.name || st.text || 'reference photo'}`}
            accessibilityHint="Press and hold to delete."
          >
            {st.photoUri ? (
              <>
                <Image source={{ uri: st.photoUri }} style={styles.lookImg} />
                <View style={styles.lookShade} />
              </>
            ) : (
              <View style={[styles.lookImg, styles.savedPlain]}>
                <Icon name={ICON.sparkles} size={24} color="#fff" />
              </View>
            )}
            <Text style={styles.lookCardName} numberOfLines={2}>{st.guide?.name || st.text || 'My style'}</Text>
          </Pressable>
        );
      })}
      {LOOKS.map((l) => {
        const done = l.steps.every((_, i) => !!tutorials[l.id]?.[i]);
        const on = l.id === lookId;
        return (
          <Pressable
            key={l.id}
            disabled={busy}
            onPress={() => onLook(l)}
            style={[styles.lookCard, size, on && styles.lookCardOn]}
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
    </>
  );
}

export function TryOnScreen({ profile, onSaveToJournal, onAiConsent, latestPhotoUri, pastPhotos, onNewSelfie, onUndertone }: Props) {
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

  const [mode, setMode] = useState<Mode>('steps');
  const [error, setError] = useState<string | null>(null);
  const [tutorials, setTutorials] = useState<Tutorials>({});
  const [busy, setBusy] = useState(false);
  /** Bumped to abandon whatever is generating: a run only touches state while its id is still current. */
  const runId = useRef(0);
  const abandonRuns = () => {
    runId.current++;
    setBusy(false);
  };
  // Start with your most recent face photo (the onboarding selfie until you add a newer one).
  const [selfie, setSelfie] = useState<PickedPhoto | null>(() => {
    const uri = latestPhotoUri ?? profile.selfieUri;
    return uri ? { uri, mimeType: guessMime(uri) } : null;
  });
  // A newer skincare photo (or selfie) taken while this tab was open takes over, unless something is being made.
  const [startedWith, setStartedWith] = useState(latestPhotoUri);
  const [styleSheet, setStyleSheet] = useState(false);
  const [look, setLook] = useState<Look>(LOOKS[1]);
  const [customText, setCustomText] = useState('');
  /** Photos of a makeup look the user wants copied, for "Your own style". */
  const [refs, setRefs] = useState<PickedPhoto[]>([]);
  /** The steps and products of a look copied from a photo or video. Changing its photo or description drops them. */
  const [guide, setGuide] = useState<LookGuide | undefined>();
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
    setGuide(undefined);
    setLook(customLook(text));
    resetCustom();
  };
  const addRef = async () => {
    const p = await pickPhoto('library', true, false, false);
    if (!p) return;
    // A saved copy, so the style can be used again later. One reference photo: a new pick replaces the old one.
    const uri = await savePhoto(p.uri).catch(() => p.uri);
    setRefs((r) => [...r, { ...p, uri }].slice(-MAX_REFERENCES));
    setGuide(undefined);
    setLook(customLook(customText));
    resetCustom();
  };
  /** Your own styles, each kept with its photo and description. */
  const { savedStyles, saveStyle, removeStyle } = useSavedStyles();
  const [styleId, setStyleId] = useState<string | null>(null);
  const [allLooks, setAllLooks] = useState(false);
  const showStyle = (id: string, text: string, photoUri?: string, steps?: LookGuide) => {
    setStyleId(id);
    setCustomText(text);
    setRefs(photoUri ? [{ uri: photoUri, mimeType: guessMime(photoUri) }] : []);
    setGuide(steps);
    setLook(customLook(text, steps));
    resetCustom();
  };
  const pickStyle = (st: SavedStyle, selected: boolean) => {
    if (!selected) showStyle(st.id, st.text, st.photoUri, st.guide);
  };
  const closeGrid = (then: () => void) => {
    setAllLooks(false);
    then();
  };
  /** "Your own style" starts a new one: upload a reference photo straight away, then edit it all in a sheet. */
  const openOwnStyle = async () => {
    showStyle(newStyleId(), '');
    await addRef();
    setStyleSheet(true);
  };
  /** Closing the sheet keeps the style in "Pick a look". */
  const closeStyle = () => {
    setStyleSheet(false);
    if (customOk && styleId) saveStyle({ id: styleId, text: customText.trim(), photoUri: refs[0]?.uri, guide });
  };
  /** "Copy a look": works out the makeup in a photo or video and keeps it as a style of your own, ready to try on. */
  const [reading, setReading] = useState(false);
  const copyLook = async (media: LookMedia) => {
    if (reading || !(await ensureCopyConsent())) return;
    setMode('steps');
    setError(null);
    setReading(true);
    try {
      const read = await readLook(media);
      const photoUri = await savePhoto(read.photoUri);
      const style = { id: newStyleId(), text: read.guide.description, photoUri, guide: read.guide };
      saveStyle(style);
      showStyle(style.id, style.text, photoUri, read.guide);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReading(false);
    }
  };
  const pickAndCopy = async () => {
    const media = await pickLookMedia();
    if (media) await copyLook(media);
  };
  useSharedLook(copyLook);
  const confirmRemoveStyle = (id: string) =>
    Alert.alert('Delete this style?', 'Its photo and description are removed from Pick a look.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeStyle(id);
          if (id !== styleId) return;
          setStyleId(null);
          setCustomText('');
          setRefs([]);
          setGuide(undefined);
          resetCustom();
          if (isCustom) setLook(LOOKS[1]);
        },
      },
    ]);
  const removeRef = (uri: string) => {
    setRefs((r) => r.filter((x) => x.uri !== uri));
    setGuide(undefined);
    setLook(customLook(customText));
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
  if (latestPhotoUri !== startedWith && !busy) {
    setStartedWith(latestPhotoUri);
    if (latestPhotoUri && latestPhotoUri !== selfie?.uri) {
      setSelfie({ uri: latestPhotoUri, mimeType: guessMime(latestPhotoUri) });
      setTutorials({});
    }
  }
  // Why each step photo failed, by step, from the last run.
  const [stepErrors, setStepErrors] = useState<Record<number, string>>({});
  /** The selfie's uploaded url, and which photo it's of. */
  const selfieUrl = useRef<{ uri: string; url: string } | null>(null);


  const choose = async (source: 'camera' | 'library') => {
    const p = await pickPhoto(source, true, true);
    if (p) {
      abandonRuns(); // drop anything still generating for the old photo
      // Keep a copy, so it's still there after a restart and can be picked again from "Your uploads".
      const uri = await savePhoto(p.uri).catch(() => p.uri);
      if (uri !== p.uri) {
        void rememberUpload(uri);
        onNewSelfie?.(uri);
      }
      setSelfie({ ...p, uri });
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
  // Some steps came back and some didn't: why (when none did, `error` says it).
  const failedStep = !busy && madeCount > 0 ? Object.values(stepErrors)[0] : undefined;
  const tutorialDone = madeCount === look.steps.length;

  // Photos to pick from again: ones added here, then skincare days, without the one in use.
  const { uploads, forget } = useUploads();
  const earlier = [...new Set([...uploads, ...pastPhotos])].filter((u) => u !== selfie?.uri).slice(0, 20);
  const reuse = (uri: string) => {
    abandonRuns();
    setSelfie({ uri, mimeType: guessMime(uri) });
    setTutorials({});
    setError(null);
  };
  const confirmForget = (uri: string) => {
    if (!uploads.includes(uri)) return; // a skincare day's photo is managed in the diary
    Alert.alert('Remove this photo?', 'It’s taken off your uploads here.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void forget(uri) },
    ]);
  };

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
      const uploaded = selfieUrl.current?.uri === selfie.uri ? selfieUrl.current.url : null;
      const selfieIn = uploaded ?? (await withTimeout(
        (async () => uploadSelfie({ imageBase64: await selfieBase64(selfie), mimeType: selfie.mimeType }))(),
      ));
      if (runId.current !== id) return;
      selfieUrl.current = { uri: selfie.uri, url: selfieIn };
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
      if (full.every(Boolean)) void saveGlam({ lookId: target.id, lookName: target.name, kind: 'steps', urls: full as string[], guide: target.id === CUSTOM_ID ? guide : undefined });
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
        <Text style={styles.headerSub}>{TABS.find((t) => t.mode === mode)!.sub}</Text>
        <View style={styles.tabs}>
          {TABS.map(({ mode: m, label }) => {
            const on = mode === m;
            return (
              <Pressable key={m} disabled={busy} onPress={() => setMode(m)} style={[styles.tab, busy && !on && { opacity: 0.4 }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
                {on && <View style={styles.tabLine} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Potential: a face scan with a score for each feature, no styles to pick */}
      {mode === 'preview' ? (
        <PotentialView latestPhotoUri={latestPhotoUri} />
      ) : mode === 'color' ? (
        <ColorView latestPhotoUri={latestPhotoUri} undertone={profile.undertone} onUndertone={onUndertone} />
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

        {earlier.length > 0 && (
          <>
            <Text style={styles.uploadsTitle}>Your uploads</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselRow}>
              {earlier.map((uri) => (
                <Pressable key={uri} disabled={busy} onPress={() => reuse(uri)} onLongPress={() => confirmForget(uri)} accessibilityRole="button" accessibilityLabel="Use this photo again">
                  <Image source={{ uri }} style={styles.uploadImg} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {/* 2. Pick a look: a row you swipe through, the chosen one described under it */}
        <View style={styles.stepLabel}><View style={styles.stepBadge}><Text style={styles.stepBadgeText}>2</Text></View><Text style={styles.stepLabelText}>Pick a look</Text>
          <Pressable onPress={() => setAllLooks(true)} disabled={busy} hitSlop={10} style={styles.seeAll} accessibilityRole="button" accessibilityLabel="See all looks">
            <Text style={styles.seeAllText}>See all</Text>
          </Pressable>
        </View>
        <PressableScale
          onPress={pickAndCopy}
          disabled={busy || reading}
          style={[styles.copyCard, busy && styles.dim]}
          accessibilityRole="button"
          accessibilityLabel="Copy a look from a photo or video"
          accessibilityState={{ busy: reading }}
        >
          <View style={styles.copyIcon}>
            {reading ? <ActivityIndicator color="#fff" /> : <Icon name={ICON.video} size={20} color="#fff" />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.copyTitle}>{reading ? 'Reading the makeup…' : 'Copy a look'}</Text>
            <Text style={styles.copySub}>
              {reading
                ? 'Finding the style, the steps and the products.'
                : 'Pick a photo or video, or share one here from Photos. Get the steps, the products and the look on you.'}
            </Text>
          </View>
        </PressableScale>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carousel} contentContainerStyle={styles.carouselRow}>
          <LookCards
            disabled={busy || reading}
            lookId={look.id}
            styleId={styleId}
            savedStyles={savedStyles}
            tutorials={tutorials}
            onRemove={confirmRemoveStyle}
            onNew={openOwnStyle}
            onSaved={pickStyle}
            onLook={setLook}
          />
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
              <Text style={styles.ownTitle} numberOfLines={1}>{guide?.name || customText.trim() || 'Your own style'}</Text>
              <Text style={styles.ownSub}>{guide ? 'Copied look · Edit' : refs.length ? 'Reference photo · Edit' : 'Add a photo or describe it'}</Text>
            </View>
          </Pressable>
        ) : (
          <View style={styles.lookInfo}>
            <Text style={styles.lookInfoName}>{look.name}</Text>
            <Text style={styles.lookDesc}>{look.description}</Text>
            <Text style={styles.lookMeta}>{look.steps.length} steps · {look.categories.length} products</Text>
            <Text style={styles.lookStart}>Step 0 is a blank canvas: moisturizer, then foundation just on spots.</Text>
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
            {/* Plus members who've run out can switch to Pro in Apple's own subscription sheet. */}
            {iapAvailable && scans.used >= scans.limit && scans.limit < PRO_SCANS && (
              <Pressable
                onPress={() => deepLinkToSubscriptions({}).catch((e: Error) => setError(e.message))}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={styles.scansUpgrade}>Upgrade to Pro</Text>
              </Pressable>
            )}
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
              style={[styles.primaryBtn, styles.cta, (!selfie || busy || reading || tutorialDone) && styles.dim]}
              disabled={!selfie || busy || reading || tutorialDone}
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
                      ? 'Done. Saved below'
                      : madeCount
                        ? `Make the ${look.steps.length - madeCount} missing step${look.steps.length - madeCount === 1 ? '' : 's'}`
                        : `Try ${look.name}`}
              </Text>
            </PressableScale>
            {tutorialDone && !busy && (
              <Pressable onPress={restartSteps} style={[styles.linkBtn, styles.linkRow]} hitSlop={6}>
                <Icon name={ICON.refresh} size={14} color={colors.rose} />
                <Text style={styles.link}>Make it again</Text>
              </Pressable>
            )}

            {selfie && busy && !(isCustom && guide) && (
              <View style={styles.making}>
                <Image source={{ uri: selfie.uri }} style={styles.makingImg} resizeMode="cover" />
                <GeneratingOverlay title={look.name} />
              </View>
            )}
            {isCustom && guide && !reading && <GuideSteps key={styleId} guide={guide} photos={tutorial} making={busy} />}
            {failedStep && <Text style={styles.stepErrorText}>{failedStep}</Text>}
          </>
        )}

        <GlamHistory />

        <Text style={styles.disclaimer}>
          Previews are AI-generated and approximate — real results depend on products and technique. Your photo is sent
          to our third-party AI provider to create the preview.
        </Text>
      </ScrollView>
      )}

      {/* See all: every look in a grid */}
      <BottomSheet visible={allLooks} onClose={() => setAllLooks(false)} style={styles.ownSheet}>
        <View style={[styles.ownHead, styles.gridHead]}>
          <Text style={[styles.sheetTitle, { flex: 1 }]}>Pick a look</Text>
          <GlassIconButton raised size={36} icon={ICON.close} onPress={() => setAllLooks(false)} accessibilityLabel="Close" />
        </View>
        <ScrollView contentContainerStyle={styles.lookGrid} showsVerticalScrollIndicator={false}>
          <LookCards
            grid
            disabled={busy}
            lookId={look.id}
            styleId={styleId}
            savedStyles={savedStyles}
            tutorials={tutorials}
            onRemove={confirmRemoveStyle}
            // iOS can't open the photo picker while the grid is still closing.
            onNew={() => closeGrid(() => setTimeout(openOwnStyle, 450))}
            onSaved={(st, on) => closeGrid(() => pickStyle(st, on))}
            onLook={(l) => closeGrid(() => setLook(l))}
          />
        </ScrollView>
      </BottomSheet>

      {/* "Your own style": reference photos and a description, in a sheet that rides above the keyboard. */}
      <BottomSheet visible={styleSheet} onClose={closeStyle} style={styles.ownSheet}>
        <ScrollView keyboardShouldPersistTaps="handled" style={styles.ownScroll} contentContainerStyle={styles.ownBody}>
          <View style={styles.ownHead}>
            <View style={styles.ownHeadIcon}>
              <Icon name={ICON.sparkles} size={18} color={colors.rose} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>Your own style</Text>
              <Text style={styles.refHint}>Show us a look you love. We copy just the makeup onto your face.</Text>
            </View>
            <GlassIconButton raised size={36} icon={ICON.close} onPress={closeStyle} accessibilityLabel="Close" />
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
        <PressableScale style={[styles.ownCta, !customOk && styles.dim]} disabled={!customOk} onPress={closeStyle} accessibilityRole="button">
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
  copyCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, marginBottom: 14, borderRadius: radius + 4, borderCurve: 'continuous',
    backgroundColor: colors.roseSoft,
  },
  copyIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  copyTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  copySub: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 2 },
  carousel: { marginHorizontal: -20 },
  carouselRow: { paddingHorizontal: 20, gap: 10 },
  lookInfo: { marginTop: 14 },
  lookInfoName: { fontSize: 17, fontWeight: '700', color: colors.ink },
  lookStart: { fontSize: 13, color: colors.muted, lineHeight: 18, marginTop: 4 },
  lookMeta: { fontSize: 13, fontWeight: '600', color: colors.rose, marginTop: 6 },
  seeAll: { marginLeft: 'auto' },
  seeAllText: { fontSize: 15, fontWeight: '600', color: colors.rose },
  lookGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 24 },
  lookCardGrid: { width: '31%', height: undefined, aspectRatio: 118 / 158 },
  savedPlain: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.rose },
  lookCard: {
    width: 118, height: 158, borderRadius: radius + 4, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill,
    justifyContent: 'flex-end',
  },
  lookCardOn: { borderWidth: 3, borderColor: colors.rose },
  lookImg: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  lookShade: { ...StyleSheet.absoluteFill, backgroundImage: CARD_SCRIM },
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
  making: { borderRadius: radius + 8, borderCurve: 'continuous', overflow: 'hidden', aspectRatio: 3 / 4, backgroundColor: colors.fill, marginTop: 16 },
  makingImg: { width: '100%', height: '100%' },
  uploadsTitle: { fontSize: 14, fontWeight: '600', color: colors.ink, marginTop: 16, marginBottom: 8 },
  uploadImg: { width: 60, height: 76, borderRadius: radius - 2, borderCurve: 'continuous', backgroundColor: colors.fill },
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
  gridHead: { alignItems: 'center', marginBottom: 14 },
  // Full width, so the close button's shadow isn't cut off.
  ownScroll: { marginHorizontal: -20 },
  ownBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },
  ownHeadIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  ownLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 22, marginBottom: 10 },
  ownLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  ownCount: { fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  ownRefs: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  scansRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 },
  scansDots: { flexDirection: 'row', gap: 4 },
  scansDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.line },
  scansDotOn: { backgroundColor: colors.rose },
  scansText: { fontSize: 13, color: colors.muted, fontWeight: '500' },
  scansUpgrade: { fontSize: 13, color: colors.rose, fontWeight: '600' },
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
