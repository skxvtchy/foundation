import { useAuth } from '../AuthContext';
import { Screen } from '../components/Screen';
import { SignInScreen } from '../screens/SignInScreen';

export default function SignInRoute() {
  const { sendCode, verifyCode } = useAuth();
  // On success the auth state changes and the root Stack's guards switch to the app.
  return (
    <Screen>
      <SignInScreen onSendCode={sendCode} onVerify={verifyCode} />
    </Screen>
  );
}
