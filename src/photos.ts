import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export type PickedPhoto = { uri: string; base64?: string; mimeType: string };

/** Ask for permission and let the user take or choose a photo. Returns null if cancelled. crop: square it to 3:4 first. */
export async function pickPhoto(
  source: 'camera' | 'library',
  withBase64 = false,
  frontCamera = false,
  crop = true,
): Promise<PickedPhoto | null> {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Permission needed', `Allow ${source === 'camera' ? 'camera' : 'photo library'} access in Settings to add photos.`);
    return null;
  }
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

function journalDir(): Directory {
  const dir = new Directory(Paths.document, 'journal');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Copy a picked (temporary) photo into permanent app storage and return its new uri. */
export async function savePhoto(uri: string): Promise<string> {
  const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const dest = new File(journalDir(), `${Date.now()}.${ext}`);
  await new File(uri).copy(dest);
  return dest.uri;
}

/** Download a remote image (e.g. an AI try-on result) into permanent app storage. */
export async function downloadPhoto(url: string): Promise<string> {
  const dest = new File(journalDir(), `${Date.now()}.png`);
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
