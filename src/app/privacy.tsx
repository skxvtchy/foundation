import { Head } from 'expo-router/head';
import { LegalPage } from '../components/LegalPage';
import { PRIVACY } from '../data/legal';

export default function PrivacyRoute() {
  return (
    <>
      <Head>
        <title>Privacy Policy · Baddies</title>
      </Head>
      <LegalPage title="Privacy Policy" sections={PRIVACY} />
    </>
  );
}
