import { Head } from 'expo-router/head';
import { Screen } from '../components/Screen';
import { WaitlistScreen } from '../screens/WaitlistScreen';

/** The website's home page (web only): join the waitlist or sign in. */
export default function WaitlistRoute() {
  return (
    <>
      <Head>
        <title>Baddies · Join the waitlist</title>
        <meta name="description" content="Makeup that actually suits you. Join the Baddies waitlist." />
      </Head>
      <Screen>
        <WaitlistScreen />
      </Screen>
    </>
  );
}
