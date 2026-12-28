/**
 * Terms of Use and Privacy Policy text. Written for Baddies as it works today; have it reviewed
 * before launch and update LEGAL_UPDATED in src/legal.ts whenever it changes.
 */
export type LegalSection = { heading: string; body: string[] };

export const TERMS: LegalSection[] = [
  {
    heading: 'Agreeing to these terms',
    body: [
      'These Terms of Use are an agreement between you and Baddies (“Baddies”, “we”, “us”) for the Baddies app and website (together, the “Service”). By creating an account, joining the waitlist or using the Service, you agree to these terms and to our Privacy Policy. If you don’t agree, please don’t use the Service.',
    ],
  },
  {
    heading: 'Who can use Baddies',
    body: [
      'You must be at least 13 years old to use the Service, and old enough to agree to these terms where you live. If you are under the age of majority, you confirm a parent or guardian has agreed to these terms for you.',
    ],
  },
  {
    heading: 'Your account',
    body: [
      'You sign in with your email (a one-time code), Apple or Google. Keep access to that email or account secure; you are responsible for what happens on your account. Give us accurate information and don’t create an account for someone else or pretend to be someone you aren’t.',
      'You can deactivate your account (hiding your profile and posts until you sign in again) or permanently delete it at any time from Settings in the app.',
    ],
  },
  {
    heading: 'The waitlist',
    body: [
      'Joining the waitlist on our website creates a Baddies account. A place on the waitlist does not guarantee access by any date. We may contact you at your account email about your place in line and about Baddies becoming available to you.',
    ],
  },
  {
    heading: 'Beauty suggestions, not professional advice',
    body: [
      'Shade matches, product recommendations, routines and guides are suggestions to help you explore makeup. They are not medical or dermatological advice. Check ingredient lists, patch-test new products and talk to a professional about skin conditions or allergies. Product prices and availability come from third parties and can change.',
    ],
  },
  {
    heading: 'AI try-on (Glam)',
    body: [
      'Glam creates images of makeup looks on a photo of your face using artificial intelligence. We only send your photo for this after you allow it. Generated images are illustrations and may not exactly match how a product looks on you. Only upload photos of yourself, or of people who have agreed to it, and never photos of minors other than yourself.',
    ],
  },
  {
    heading: 'Your content',
    body: [
      'You own the photos, posts, comments, ratings and other content you add (“your content”). By posting content to your profile you give us a worldwide, non-exclusive, royalty-free licence to host, store, display and share it within the Service so it can work as intended (for example, showing your posts to people who can see your profile). This licence ends when you delete the content or your account, except where others have already re-shared it or we must keep it by law.',
      'Don’t post content that is illegal, sexual, hateful, harassing, violent, misleading, spam, or that infringes someone else’s rights. You can report content and block accounts in the app. We may remove content or suspend accounts that break these rules; there is no tolerance for objectionable content or abusive users.',
    ],
  },
  {
    heading: 'Premium subscriptions',
    body: [
      'Some features, such as Glam, need a Baddies Premium subscription bought through the Apple App Store. Payment is charged to your Apple ID when you confirm the purchase. Subscriptions renew automatically unless you turn off auto-renew at least 24 hours before the end of the current period, and your account is charged for renewal within 24 hours before the period ends. You can manage or cancel your subscription in your Apple ID account settings. Free trials, if offered, end when you buy a subscription. Refunds are handled by Apple under its policies.',
      'Purchases are also governed by Apple’s Licensed Application End User License Agreement. If these terms and Apple’s agreement conflict, these terms apply to the extent the law allows.',
    ],
  },
  {
    heading: 'Acceptable use',
    body: [
      'Don’t misuse the Service: no reverse engineering, scraping, automated access, overloading our systems, getting around limits or security, or using the Service to break the law or harm others.',
    ],
  },
  {
    heading: 'Our rights',
    body: [
      'The Service, including the Baddies name, design, software and content we create, belongs to us and our licensors. We give you a personal, non-transferable, revocable licence to use the app on devices you own or control, as these terms allow.',
      'We may change, pause or stop parts of the Service. We may suspend or end your access if you break these terms or to protect other people or the Service.',
    ],
  },
  {
    heading: 'Disclaimers and limits',
    body: [
      'The Service is provided “as is” and “as available”, without warranties of any kind to the extent the law allows. To the fullest extent the law allows, Baddies is not liable for indirect, incidental, special, consequential or punitive damages, or for loss of data, profits or goodwill, and our total liability for any claim is limited to the greater of the amount you paid us in the 12 months before the claim or US$50. Some places don’t allow these limits, so they may not apply to you.',
    ],
  },
  {
    heading: 'Apple',
    body: [
      'These terms are between you and Baddies, not Apple. Apple is not responsible for the app, its maintenance or support, or any claims about it. Apple and its subsidiaries are third-party beneficiaries of these terms and may enforce them against you.',
    ],
  },
  {
    heading: 'Changes to these terms',
    body: [
      'We may update these terms. If a change is significant, we will tell you in the app or by email before it takes effect. Using the Service after that means you accept the new terms.',
    ],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    heading: 'Overview',
    body: [
      'This Privacy Policy explains what Baddies collects when you use the Baddies app and website, how we use it, and the choices you have. We don’t sell your personal information, and we don’t use it for third-party advertising.',
    ],
  },
  {
    heading: 'What we collect',
    body: [
      'Account: your email address, and your name if you sign in with Apple or Google and choose to share it. If you join the waitlist we record when you joined.',
      'Profile: your username, display name, bio, avatar colour or photo, and whether your account is public or private.',
      'Beauty preferences: your onboarding answers, such as first name, gender, birthday, skill level, skin type, undertone, skin concerns, coverage, budget, goals and how you heard about us. We store these with your account so you don’t have to answer them again on a new device.',
      'Content and activity: posts, photos you choose to post, comments, follows, ratings, reports and blocks.',
      'Journal and products: your journal entries (date, notes, products, rating and scan scores) and the products you use, rate or add, so they’re there on a new phone.',
      'Photos for AI try-on: if you use Glam, the selfie and any reference photos you choose.',
      'Purchases: if you subscribe, Apple tells us which plan you bought and whether it is active. We never see your payment details.',
      'Kept only on your device: your race or ethnicity, if you choose to answer (we never receive it, and it isn’t sent to any AI provider), your face photo from onboarding, reminders and app settings stay on your phone. Face photos leave it only if you post them or use an AI feature.',
    ],
  },
  {
    heading: 'How we use it',
    body: [
      'To run the Service: create and secure your account, personalise shade matches and recommendations, show your profile and posts to the people who can see them, process subscriptions, send sign-in codes, and manage the waitlist. To keep it safe: review reports, enforce our Terms and prevent abuse. To improve it: understand which features are used and fix problems.',
    ],
  },
  {
    heading: 'Who we share it with',
    body: [
      'Other members see what you make public: your username, profile and posts (or only your followers, if your account is private). Blocked accounts can’t see your profile.',
      'Service providers process data for us under contract: Supabase (accounts, database, storage and server functions), an AI image provider (creates AI try-on images from photos you send — only after you allow it), Anthropic (reads a selfie you send to score your skin in Glam → Natural or find your colors in Glam → Color, and a photo or still frames of a video you choose in Glam → Makeup → Copy a look to work out the makeup — only after you allow it; Anthropic does not use it to train its models), Apple (sign-in and App Store purchases), Google (sign-in, if you use it) and our email provider (sign-in codes).',
      'We may also share information if the law requires it, to protect people’s safety or our rights, or as part of a merger or sale of the business, in which case this policy will still apply to your information.',
    ],
  },
  {
    heading: 'AI try-on photos',
    body: [
      'Before your first try-on we ask for your permission to send your photo to our third-party AI image provider. The photo is used only to create the look you asked for. If you allow AI photos and run your glow-up scan (with Premium, or the free scan you get when 3 friends join), your selfie is sent to that provider once to create it. The finished photo may also improve the lighting and the look of your skin, so it is a preview, not a promise of results. You can withdraw permission at any time in Settings; we won’t send new photos after that. Glam → Natural and Color ask separately before sending a selfie to Anthropic to be read; the photo and its results stay on your phone, and Anthropic only receives it to return them. Copy a look asks before sending the photo, or a few still frames of the video, that you pick or share from another app; Anthropic reads only the makeup, not who is in it. Its clearest picture is kept on your phone and is sent to our AI image provider as a reference if you try the look on.',
    ],
  },
  {
    heading: 'How long we keep it',
    body: [
      'We keep your information while your account exists. When you delete your account in Settings, we delete your account, profile, posts, comments, follows, onboarding answers and waitlist entry. Backups are overwritten within about 30 days. We may keep limited records longer where the law requires it.',
    ],
  },
  {
    heading: 'Your choices and rights',
    body: [
      'You can edit your profile and beauty answers in Settings, make your account private, deactivate it, or delete it permanently. Depending on where you live (for example under the GDPR or California law), you may have the right to access, correct, delete or get a copy of your personal information, to object to or restrict some processing, and to complain to your data protection authority. To use these rights, contact us using the details below.',
    ],
  },
  {
    heading: 'Children',
    body: [
      'Baddies is not meant for children under 13, and we don’t knowingly collect their information. If you think a child under 13 has given us information, contact us and we will delete it.',
    ],
  },
  {
    heading: 'Security and international transfers',
    body: [
      'We protect your information with encryption in transit, access controls and row-level security in our database. No system is perfectly secure. Our providers may process information outside your country; where required, we rely on safeguards such as standard contractual clauses.',
    ],
  },
  {
    heading: 'Changes to this policy',
    body: [
      'We will post any changes here and update the date at the top. If a change is significant, we will tell you in the app or by email.',
    ],
  },
];
