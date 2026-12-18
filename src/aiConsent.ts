import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

const KEY = 'baddies.aiPhotoConsent';

/**
 * App Store guideline 5.1.2: ask before sending someone's photo to a third-party AI service.
 * Asked once; the answer "Allow" is remembered on this phone.
 */
export async function ensureAiConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(KEY).catch(() => null)) === 'yes') return true;
  return new Promise((resolve) =>
    Alert.alert(
      'Send your selfie to our AI partner?',
      'To show a look on your face, your selfie is sent to Higgsfield, the AI service that creates the image. ' +
        'It’s only used to make your try-on and isn’t posted anywhere.',
      [
        { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Allow',
          onPress: () => {
            AsyncStorage.setItem(KEY, 'yes').catch(() => {});
            resolve(true);
          },
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
