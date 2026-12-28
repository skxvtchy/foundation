import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads } from 'expo-sharing';
import { createVideoPlayer, VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import { Category } from './data/products';
import { askPhotoPermission } from './photos';
import { invokeScan } from './potential';

/** One product worn in a step of a copied look: the kind and shade that can be seen, not a guessed brand. */
export type GuideProduct = {
  category: Category;
  /** e.g. "Matte liquid lipstick". */
  type: string;
  /** e.g. "Warm terracotta, satin". */
  shade: string;
  /** The shade as #RRGGBB, when it has one. */
  hex?: string;
  /** Brand and name, only when it could be read in the photo or video. */
  seenName?: string;
};
export type GuideStep = { title: string; tip: string; products: GuideProduct[] };
/** How a look in someone's photo or video is done. Its steps are the custom look's, without the blank canvas. */
export type LookGuide = { name: string; description: string; steps: GuideStep[] };

/** A photo or video someone picked here or shared from another app. */
export type LookMedia = { uri: string; kind: 'image' | 'video' };

/** Where in a video the frames come from (0 to 1): tutorials end on the finished face. At most MAX_FRAMES in supabase/functions/potential. */
const FRAMES = [0.1, 0.35, 0.6, 0.8, 0.95];
/** Longest side of a picture sent to be read. */
const MAX_SIDE = 1280;
const VIDEO_TIMEOUT_MS = 20_000;
const CONSENT_KEY = 'copyLook.consent.v1';

/** Lets someone pick one photo or video of a look. Null when they cancel. */
export async function pickLookMedia(): Promise<LookMedia | null> {
  if (!(await askPhotoPermission('library'))) return null;
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.9 });
  const a = result.canceled ? undefined : result.assets[0];
  return a ? { uri: a.uri, kind: a.type === 'video' ? 'video' : 'image' } : null;
}

/** App Store guideline 5.1.2: ask once before sending a photo or video frames of a look to Anthropic. */
export async function ensureCopyConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(CONSENT_KEY).catch(() => null)) === 'yes') return true;
  return new Promise((resolve) =>
    Alert.alert(
      'Send this look to be read?',
      'To work out the makeup, the photo (or a few still frames of the video) is sent to Anthropic, the AI service that reads it. ' +
        'It only looks at the makeup, never who is wearing it.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Allow',
          onPress: () => {
            AsyncStorage.setItem(CONSENT_KEY, 'yes').catch(() => {});
            resolve(true);
          },
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

type Picture = { uri: string; imageBase64: string; mimeType: string };

/** A JPEG no bigger than needed, whatever the source is (an iPhone HEIC, a screenshot, a video frame). */
async function toJpeg(source: Parameters<typeof ImageManipulator.manipulate>[0]): Promise<Picture> {
  let image = await ImageManipulator.manipulate(source).renderAsync();
  if (Math.max(image.width, image.height) > MAX_SIDE) {
    image = await ImageManipulator.manipulate(image)
      .resize(image.width >= image.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
      .renderAsync();
  }
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  return { uri: saved.uri, imageBase64: saved.base64 ?? '', mimeType: 'image/jpeg' };
}

/** Waits until the video can be read. */
function whenReady(player: VideoPlayer): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Error('That video couldn’t be opened. Save it to your photos and pick it from there.'));
    if (player.status === 'readyToPlay') return resolve();
    if (player.status === 'error') return fail();
    const timer = setTimeout(() => done(fail), VIDEO_TIMEOUT_MS);
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') done(resolve);
      if (status === 'error') done(fail);
    });
    const done = (then: () => void) => {
      clearTimeout(timer);
      sub.remove();
      then();
    };
  });
}

/** Still frames from across a video. */
async function videoFrames(uri: string): Promise<Picture[]> {
  const player = createVideoPlayer({ uri });
  try {
    await whenReady(player);
    const thumbs = await player.generateThumbnailsAsync(FRAMES.map((f) => f * player.duration), { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE });
    if (!thumbs.length) throw new Error('No picture could be taken from that video. Try another one.');
    const frames: Picture[] = [];
    for (const t of thumbs) frames.push(await toJpeg(t));
    return frames;
  } finally {
    player.release();
  }
}

/** Works out the makeup in a photo or video. `photoUri` is its clearest picture (a temporary file). */
export async function readLook(media: LookMedia): Promise<{ guide: LookGuide; photoUri: string }> {
  const pictures = media.kind === 'video' ? await videoFrames(media.uri) : [await toJpeg(media.uri)];
  const { bestFrame, ...guide } = await invokeScan<LookGuide & { bestFrame: number }>({
    kind: 'look',
    images: pictures.map(({ imageBase64, mimeType }) => ({ imageBase64, mimeType })),
  });
  return { guide, photoUri: (pictures[bestFrame] ?? pictures[0]).uri };
}

/** The photo or video waiting from another app's share sheet, handed over once. Null when there is none. */
async function takeShared(): Promise<LookMedia | null> {
  // Throws on builds made without the share extension.
  if (getSharedPayloads().length === 0) return null;
  const media = (await getResolvedSharedPayloadsAsync()).find((p) => p.contentUri && (p.contentType === 'image' || p.contentType === 'video'));
  return media ? { uri: media.contentUri!, kind: media.contentType as LookMedia['kind'] } : null;
}

/**
 * Calls onShared with a photo or video sent here from another app: when this screen opens and each time the
 * app comes back to the front. The shared file is deleted once onShared finishes.
 */
export function useSharedLook(onShared: (media: LookMedia) => Promise<void>) {
  const handler = useRef(onShared);
  useEffect(() => {
    handler.current = onShared;
  });
  useEffect(() => {
    let taking = false;
    const check = async () => {
      if (taking) return;
      taking = true;
      try {
        const media = await takeShared();
        if (media) await handler.current(media);
        if (getSharedPayloads().length > 0) clearSharedPayloads();
      } catch {
        // No share extension in this build, or the shared file couldn't be read.
      } finally {
        taking = false;
      }
    };
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => sub.remove();
  }, []);
}
