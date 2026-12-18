import { WebHead } from '../components/WebHead';
import { Screen } from '../components/Screen';
import { WaitlistScreen } from '../screens/WaitlistScreen';

/** The website's home page (web only): join the waitlist or sign in. */
export default function WaitlistRoute() {
  return (
    <>
      <WebHead>
        <title>Baddies · Join the waitlist</title>
        <meta name="description" content="Makeup that actually suits you. Join the Baddies waitlist." />
      </WebHead>
      <Screen>
        <WaitlistScreen />
      </Screen>
    </>
  );
}
