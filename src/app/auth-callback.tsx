import { Redirect } from 'expo-router';

/**
 * Google sign-in redirects to foundation://auth-callback. The browser session normally
 * catches it, but if the OS opens the app with that link instead, just go home.
 */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
