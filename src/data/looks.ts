import type { LookGuide } from '../copyLook';
import { ImageSourcePropType } from 'react-native';
import { Category } from './products';

export type Look = {
  id: string; // must match a key in supabase/functions/_shared/looks.mjs
  name: string;
  emoji: string;
  description: string;
  categories: Category[]; // products from your kit used to recreate the look
  steps: LookStep[]; // step 0 is BLANK_CANVAS; the rest must match LOOK_STEPS in supabase/functions/_shared/looks.mjs
};

export type LookStep = { title: string; tip: string };

/** Step 0 of every look. Must match BLANK_CANVAS in supabase/functions/_shared/looks.mjs. */
const BLANK_CANVAS: LookStep = {
  title: 'Blank canvas',
  tip: 'Apply moisturizer all over, then dab foundation only on spots and redness and blend.',
};

/** Example photo for each look's picker card (the same photos as the Explore feed). */
export const LOOK_IMAGES: Record<string, ImageSourcePropType> = {
  natural: require('../../assets/feed/natural.jpg'),
  'soft-glam': require('../../assets/feed/soft-glam.jpg'),
  'red-lip': require('../../assets/feed/red-lip.jpg'),
  'smoky-eye': require('../../assets/feed/smoky-eye.jpg'),
  'glass-skin': require('../../assets/feed/glass-skin.jpg'),
  'sun-kissed': require('../../assets/feed/sun-kissed.jpg'),
  'graphic-liner': require('../../assets/feed/graphic-liner.jpg'),
  bridal: require('../../assets/feed/bridal.jpg'),
};

export const CUSTOM_ID = 'custom';

/** A look the user describes in their own words, or copied from a photo or video (then `guide` has its name and tips). Steps must match CUSTOM_STEPS in supabase/functions/_shared/looks.mjs. */
export function customLook(text: string, guide?: LookGuide): Look {
  return {
    id: CUSTOM_ID,
    name: guide?.name || 'Your style',
    emoji: '🎨',
    description: text,
    categories: ['foundation', 'concealer', 'eyeshadow', 'mascara', 'blush', 'lips'],
    steps: [
      BLANK_CANVAS,
      { title: 'Base', tip: 'Even out your skin with foundation and concealer first, so everything after it sits well.' },
      { title: 'Eyes', tip: 'Brows, then shadow, liner and mascara: build the eye from light to dark.' },
      { title: 'Cheeks', tip: 'Blush, bronzer or highlight: blend upward toward your temples.' },
      { title: 'Lips', tip: 'Line first if the colour is bold, then fill in.' },
    ].map((s, i) => (i > 0 && guide?.steps[i - 1]?.tip ? { ...s, tip: guide.steps[i - 1].tip } : s)),
  };
}

/** "Step 0 · Blank canvas" for photo i of a saved set. Sets made before step 0 existed have one photo fewer. */
export function savedStepLabel(lookId: string, i: number, photoCount: number): string {
  const steps = (lookId === CUSTOM_ID ? customLook('') : LOOKS.find((l) => l.id === lookId))?.steps;
  const n = steps && photoCount < steps.length ? i + 1 : i;
  return steps?.[n] ? `Step ${n} · ${steps[n].title}` : `Step ${n}`;
}

export const LOOKS: Look[] = [
  { id: 'natural', name: 'Natural', emoji: '🌿', description: 'Skin-like base, groomed brows, a touch of mascara and tinted lips.', categories: ['foundation', 'concealer', 'brows', 'mascara', 'lips'],
    steps: [BLANK_CANVAS, { title: "Skin", tip: "Dot a sheer foundation on the center of the face and blend outward; tap concealer only where you need it." }, { title: "Brows", tip: "Brush brows up with a spoolie, then fill gaps with light, hair-like strokes." }, { title: "Mascara", tip: "One coat on the top lashes, wiggling from the root to the tips." }, { title: "Cheeks & lips", tip: "Tap a cream blush onto the apples of your cheeks and swipe on a tinted balm." }] },
  { id: 'soft-glam', name: 'Soft Glam', emoji: '✨', description: 'Blended neutral eyes, lifted lashes, warm cheeks and a glossy nude lip.', categories: ['foundation', 'concealer', 'eyeshadow', 'mascara', 'blush', 'bronzer', 'lips'],
    steps: [BLANK_CANVAS, { title: "Base", tip: "Satin foundation all over, then brightening concealer in an upside-down triangle under each eye." }, { title: "Eyeshadow", tip: "Windshield-wiper a warm brown through the crease; pat champagne on the lid." }, { title: "Liner & lashes", tip: "Tightline with brown liner, then two coats of black mascara." }, { title: "Bronzer & blush", tip: "Bronzer just under the cheekbones, rosy blush on the apples, blended upward." }, { title: "Lips", tip: "Finish with a glossy nude-pink lip." }] },
  { id: 'red-lip', name: 'Classic Red Lip', emoji: '💋', description: 'Clean skin, thin liner flick and a bold red lip.', categories: ['foundation', 'concealer', 'eyeliner', 'mascara', 'lips'],
    steps: [BLANK_CANVAS, { title: "Flawless skin", tip: "Even foundation and concealer: a red lip shows every bit of redness around the mouth." }, { title: "Liner flick", tip: "Draw a thin line along the top lashes and flick it out toward the end of your brow." }, { title: "Mascara", tip: "Coat the top and bottom lashes." }, { title: "Red lip", tip: "Line your lips first, then fill in with a bold red. Clean up the edges with concealer." }] },
  { id: 'smoky-eye', name: 'Smoky Eye', emoji: '🖤', description: 'Diffused dark shadow, smudged liner and a soft nude lip.', categories: ['primer', 'eyeshadow', 'eyeliner', 'mascara', 'lips'],
    steps: [BLANK_CANVAS, { title: "Base", tip: "A thin, even foundation. Do the eyes before concealer so you can wipe away fallout." }, { title: "Transition shade", tip: "Blend a medium brown around the socket in small circles." }, { title: "Charcoal", tip: "Pack charcoal on the lid and diffuse it outward into the brown, with no harsh edges." }, { title: "Smudged liner", tip: "Run black pencil along both lash lines and smudge it with a small brush." }, { title: "Lashes & lips", tip: "Volumizing mascara, then a soft nude lip to balance the eyes." }] },
  { id: 'glass-skin', name: 'Glass Skin', emoji: '💧', description: 'Dewy, glowing skin, straight soft brows, gradient tinted lips.', categories: ['moisturizer', 'primer', 'foundation', 'brows', 'blush', 'lips'],
    steps: [BLANK_CANVAS, { title: "Hydrate", tip: "Layer a hydrating essence and moisturizer, then a glow primer." }, { title: "Luminous base", tip: "A thin layer of dewy foundation, pressed in with damp hands or a sponge." }, { title: "Brows", tip: "Brush brows straight across and fill with feathery strokes." }, { title: "Shimmer & blush", tip: "A wash of shimmer on the lids and a hint of pink blush high on the cheeks." }, { title: "Gradient lip", tip: "Tint the center of your lips and blot it outward with a fingertip." }] },
  { id: 'sun-kissed', name: 'Sun-Kissed Bronze', emoji: '☀️', description: 'Warm bronzer, golden shimmer on the lids and a peachy lip.', categories: ['bronzer', 'eyeshadow', 'mascara', 'blush', 'lips'],
    steps: [BLANK_CANVAS, { title: "Bronze", tip: "Sweep bronzer in a \"3\" shape: temple, cheekbone, jaw." }, { title: "Golden lids", tip: "Pat golden shimmer across the lids with a fingertip." }, { title: "Mascara", tip: "Coat the lashes with black-brown mascara." }, { title: "Peach finish", tip: "Peach blush on the cheeks, then a peachy-nude lip." }] },
  { id: 'graphic-liner', name: 'Graphic Liner', emoji: '✒️', description: 'Sharp editorial winged liner with minimal everything else.', categories: ['foundation', 'eyeliner', 'mascara', 'lips'],
    steps: [BLANK_CANVAS, { title: "Minimal base", tip: "Light foundation only, so the liner stays the star." }, { title: "Graphic wing", tip: "Map the wing with dots first, then connect them with a sharp black liquid liner." }, { title: "Mascara", tip: "Coat the lashes with black mascara." }, { title: "Neutral lip", tip: "A soft nude lip keeps the look editorial." }] },
  { id: 'bridal', name: 'Bridal Glow', emoji: '🤍', description: 'Long-wear luminous base, soft rose eyes, fluttery lashes.', categories: ['primer', 'foundation', 'concealer', 'powder', 'eyeshadow', 'mascara', 'blush', 'lips'],
    steps: [BLANK_CANVAS, { title: "Long-wear base", tip: "Prime, then build a luminous long-wear foundation and concealer in thin layers." }, { title: "Rose eyes", tip: "Soft rose in the crease, champagne shimmer on the lid." }, { title: "Fluttery lashes", tip: "Several coats of mascara, or add individual lashes at the outer corners." }, { title: "Blush & glow", tip: "Soft pink blush, then highlight on the cheekbones and the bridge of the nose." }, { title: "Rosy lip", tip: "Line and fill with a long-wear rosy pink." }] },
];
