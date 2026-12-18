import { Screen } from '../components/Screen';
import { SignInScreen } from '../screens/SignInScreen';

export default function SignInRoute() {
  // On success the auth state changes and the root Stack's guards switch to the app.
  return (
    <Screen>
      <SignInScreen />
    </Screen>
  );
}
