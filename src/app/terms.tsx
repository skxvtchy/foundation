import { WebHead } from '../components/WebHead';
import { LegalPage } from '../components/LegalPage';
import { TERMS } from '../data/legal';

export default function TermsRoute() {
  return (
    <>
      <WebHead>
        <title>Terms of Use · Baddies</title>
      </WebHead>
      <LegalPage title="Terms of Use" sections={TERMS} />
    </>
  );
}
