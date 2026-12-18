import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Platform } from 'react-native';
import { pickPhoto } from './photos';

/** Takes or picks a photo, then opens a new log with it attached. */
export async function recordWith(source: 'camera' | 'library') {
  let photo = null;
  try {
    photo = await pickPhoto(source);
  } catch {
    // Simulators have no camera: fall back to the library.
    if (source === 'camera') photo = await pickPhoto('library');
  }
  if (photo) router.push({ pathname: '/entry', params: { photo: photo.uri } });
}

/** The ➕ button: choose camera or library, then log (and post) it. */
export function startRecord() {
  const options = ['Take photo', 'Upload photo', 'Cancel'];
  const pick = (i: number) => {
    if (i === 0) void recordWith('camera');
    if (i === 1) void recordWith('library');
  };
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 2 }, pick);
  } else {
    Alert.alert('Record today', undefined, [
      { text: options[0], onPress: () => pick(0) },
      { text: options[1], onPress: () => pick(1) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
}
