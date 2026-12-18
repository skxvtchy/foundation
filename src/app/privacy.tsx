import { WebHead } from '../components/WebHead';
import { LegalPage } from '../components/LegalPage';
import { PRIVACY } from '../data/legal';

export default function PrivacyRoute() {
  return (
    <>
      <WebHead>
        <title>Privacy Policy · Baddies</title>
      </WebHead>
      <LegalPage title="Privacy Policy" sections={PRIVACY} />
    </>
  );
}
