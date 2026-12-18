import { Head } from 'expo-router/head';
import { LegalPage } from '../components/LegalPage';
import { TERMS } from '../data/legal';

export default function TermsRoute() {
  return (
    <>
      <Head>
        <title>Terms of Use · Baddies</title>
      </Head>
      <LegalPage title="Terms of Use" sections={TERMS} />
    </>
  );
}
