import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

export type PickedPhoto = { uri: string; base64?: string; mimeType: string };

/**
 * Before the system asks, explain why in our own popup. The system prompt can only be shown
 * once, so this makes sure people know what they're agreeing to. Already allowed: no popup.
 * Turned off before: offer Settings.
 */
export async function askPhotoPermission(source: 'camera' | 'library'): Promise<boolean> {
  const camera = source === 'camera';
  const current = camera ? await ImagePicker.getCameraPermissionsAsync() : await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) {
    Alert.alert(
      camera ? 'Camera is off' : 'Photos are off',
      `Turn on ${camera ? 'camera' : 'photo'} access for Baddies in Settings to add photos.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ],
    );
    return false;
  }
  const ok = await new Promise<boolean>((resolve) =>
    Alert.alert(
      camera ? 'Use your camera?' : 'Use your photos?',
      camera
        ? 'Baddies uses the camera for selfies, face scans and progress pics. Photos stay on your phone unless you use AI try-on.'
        : 'Pick a photo to try on looks or add to your history. Baddies only sees the photos you choose.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continue', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
  if (!ok) return false;
  const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  return perm.granted;
}

/** Ask for permission and let the user take or choose a photo. Returns null if cancelled. crop: square it to 3:4 first. */
export async function pickPhoto(
  source: 'camera' | 'library',
  withBase64 = false,
  frontCamera = false,
  crop = true,
): Promise<PickedPhoto | null> {
  if (!(await askPhotoPermission(source))) return null;
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: crop,
    ...(crop && { aspect: [3, 4] as [number, number] }),
    quality: 0.7,
    base64: withBase64,
    ...(frontCamera && { cameraType: ImagePicker.CameraType.front }),
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  return { uri: a.uri, base64: a.base64 ?? undefined, mimeType: a.mimeType ?? 'image/jpeg' };
}

export function journalDir(): Directory {
  const dir = new Directory(Paths.document, 'journal');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

let made = 0;
/** A file name no other photo has, even when several are saved in the same millisecond (a look's steps are). */
const photoName = (ext: string) => `${Date.now()}-${++made}.${ext}`;

/** Copy a picked (temporary) photo into permanent app storage and return its new uri. */
export async function savePhoto(uri: string): Promise<string> {
  const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = new File(journalDir(), photoName(ext));
  await new File(uri).copy(dest);
  return dest.uri;
}

/** Download a remote image (e.g. an AI try-on result) into permanent app storage. */
export async function downloadPhoto(url: string): Promise<string> {
  const dest = new File(journalDir(), photoName('png'));
  // Drop any #fragment (try-on urls carry a signature there); it isn't part of the file.
  const file = await File.downloadFileAsync(url.split('#')[0], dest);
  return file.uri;
}

export function deletePhoto(uri?: string) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}
