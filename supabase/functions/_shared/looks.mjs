// Edit prompts for each try-on look. Prompts live on the server so the app
// can only request these styles (not arbitrary edits on your API credits).

const KEEP_IDENTITY =
  'Keep the exact same person: identical face shape, facial features, skin tone, skin texture, hair, ' +
  'expression, pose, clothing, background, lighting and framing. Only change the makeup. Photorealistic.';

export const LOOK_PROMPTS = {
  natural: 'Apply a natural, no-makeup makeup look: sheer skin-like foundation, light concealer, softly groomed brows, a coat of brown-black mascara and a tinted lip balm.',
  'soft-glam': 'Apply soft glam makeup: smooth satin foundation, blended warm-neutral eyeshadow in the crease, defined lashes, soft bronzer, rosy blush and a glossy nude lip.',
  'red-lip': 'Apply a classic red lip look: even flawless skin, a thin black eyeliner flick, mascara, and a bold, crisp, perfectly lined red lipstick.',
  'smoky-eye': 'Apply a smoky eye look: diffused charcoal and brown eyeshadow blended around the eyes, smudged black liner on the upper and lower lash lines, volumized lashes, and a soft nude lip.',
  'glass-skin': 'Apply a Korean glass-skin makeup look: very dewy luminous skin, straight soft brows, subtle shimmer on the lids, a hint of pink blush, and a gradient tinted lip.',
  'sun-kissed': 'Apply a sun-kissed bronze look: warm bronzer on the cheekbones, temples and jaw, golden shimmer eyeshadow on the lids, mascara, peach blush and a peachy-nude lip.',
  'graphic-liner': 'Apply an editorial graphic eyeliner look: sharp, clean black winged eyeliner with a bold geometric wing, minimal base, mascara, and a neutral lip.',
  bridal: 'Apply bridal makeup: long-wearing luminous foundation, soft rose and champagne eyeshadow, fluttery lashes, soft pink blush, subtle highlight, and a rosy pink lip.',
};

const UNDERTONE_HINT = {
  cool: 'Choose shades that flatter a cool undertone (rosy, berry, taupe).',
  warm: 'Choose shades that flatter a warm undertone (peach, coral, bronze, gold).',
  neutral: 'Choose shades that flatter a neutral undertone.',
};

// "Your own style": the user describes a makeup look in their own words. The text is
// only ever used inside a makeup-only frame, cut to a short length.
export const CUSTOM_ID = 'custom';
const CUSTOM_MAX = 160;

export function cleanCustom(text) {
  if (typeof text !== 'string') return null;
  const t = text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CUSTOM_MAX);
  return t.length >= 3 ? t : null;
}

const customPrompt = (text) =>
  `Apply this makeup look, changing nothing but the makeup: ${text}.`;

// "Your own style" can also come with up to MAX_REFERENCES reference photos of a makeup look.
// They're sent after the user's photo, so image 1 is always the person being edited.
export const MAX_REFERENCES = 3;

const refsIntro = (count) =>
  `Image 1 is the person to edit. ${count === 1 ? 'Image 2 is a makeup reference' : `Images 2 to ${count + 1} are makeup references`}: ` +
  'copy only the makeup (colors, placement, finish) from the reference onto the person in image 1. ' +
  "Never copy the reference's face, skin tone, hair, clothing or background.";

const referencePrompt = (count, text) =>
  [refsIntro(count), 'Recreate that makeup look on the person in image 1.', text && `Notes from the user: ${text}.`]
    .filter(Boolean)
    .join(' ');

// Generic order for a custom look. Must match CUSTOM_STEPS in src/data/looks.ts.
const CUSTOM_STEPS = [
  'the face base only (foundation, concealer, any contour or powder this look needs)',
  'the eye makeup only (brows, eyeshadow, eyeliner and mascara)',
  'the cheeks only (blush, bronzer and highlight)',
  'the lips only',
];

/** refCount: how many reference photos go with a custom look (0 for none). */
export function buildPrompt(lookId, undertone, custom, refCount = 0) {
  const isCustom = lookId === CUSTOM_ID;
  const text = isCustom ? cleanCustom(custom) : null;
  const look = isCustom ? (refCount > 0 ? referencePrompt(refCount, text) : text && customPrompt(text)) : LOOK_PROMPTS[lookId];
  if (!look) return null;
  // With references, their colors win over the undertone suggestion.
  return [look, refCount > 0 ? '' : UNDERTONE_HINT[undertone] ?? '', KEEP_IDENTITY].filter(Boolean).join(' ');
}

export const NEGATIVE_PROMPT =
  'different person, changed face shape, altered facial features, lightened or darkened skin tone, skin whitening, ' +
  'plastic or airbrushed skin, cartoon, extra people, changed hairstyle, changed background';

// Step-by-step tutorials. Each entry is one makeup step, applied on top of the
// previous step's image, so the photos build up the look one layer at a time.
// Order and count must match `steps` in src/data/looks.ts.
export const LOOK_STEPS = {
  natural: [
    'Even out the skin with a sheer, skin-like foundation and a little concealer under the eyes and on any redness.',
    'Brush the eyebrows up and lightly fill sparse areas with soft hair-like strokes so they look groomed and natural.',
    'Add one coat of brown-black mascara to the upper lashes.',
    'Add a sheer rosy tinted lip balm and a faint flush of cream blush on the apples of the cheeks.',
  ],
  'soft-glam': [
    'Apply a smooth satin foundation and brightening concealer under the eyes so the skin looks even and polished.',
    'Blend a warm neutral brown eyeshadow softly into the crease and a light champagne shade on the eyelids.',
    'Define the lashes with a thin brown liner close to the upper lash line and two coats of black mascara.',
    'Sculpt with soft bronzer under the cheekbones and add rosy blush on the apples of the cheeks.',
    'Finish with a glossy nude-pink lip.',
  ],
  'red-lip': [
    'Create even, flawless skin with foundation and concealer.',
    'Draw a thin, clean black eyeliner flick along the upper lash line.',
    'Add black mascara to the upper and lower lashes.',
    'Apply a bold, crisp, perfectly lined classic red lipstick.',
  ],
  'smoky-eye': [
    'Apply an even, smooth base with light foundation so the skin looks clean and matte.',
    'Blend a soft medium-brown transition eyeshadow around the eye socket.',
    'Pack charcoal eyeshadow on the lids and diffuse it outward into the brown so it looks smoky.',
    'Smudge black eyeliner along the upper and lower lash lines and into the waterline.',
    'Add volumizing black mascara and a soft nude lip.',
  ],
  'glass-skin': [
    'Make the skin look deeply hydrated and dewy, like a fresh moisturizer and glowy primer were applied.',
    'Apply a thin, luminous, sheer foundation so the skin looks even and glass-like with a natural sheen.',
    'Shape the brows straight and soft with light feathery strokes.',
    'Add subtle shimmer on the eyelids and a hint of soft pink blush high on the cheeks.',
    'Finish with a gradient tinted lip: deeper rosy-red in the center fading out to the edges.',
  ],
  'sun-kissed': [
    'Sweep warm bronzer on the cheekbones, temples and along the jaw for a sun-kissed glow.',
    'Apply golden shimmer eyeshadow across the eyelids.',
    'Add black-brown mascara to the lashes.',
    'Add peach blush on the cheeks and a peachy-nude lip.',
  ],
  'graphic-liner': [
    'Apply a minimal, even base with light foundation.',
    'Draw a sharp, clean black winged eyeliner with a bold geometric wing on both eyes.',
    'Add black mascara to the lashes.',
    'Finish with a neutral, soft nude lip.',
  ],
  bridal: [
    'Apply a long-wearing luminous foundation and concealer so the skin looks flawless and radiant.',
    'Blend soft rose eyeshadow in the crease and champagne shimmer on the lids.',
    'Add fluttery, full lashes with mascara.',
    'Add soft pink blush on the cheeks and subtle highlight on the cheekbones and nose bridge.',
    'Finish with a rosy pink lip.',
  ],
};

const STEP_FRAME =
  'This photo shows a person partway through doing their makeup. Add ONLY this next step, on top of what is already there: ';
const KEEP_EXISTING = 'Keep every bit of makeup already applied exactly as it is.';

export function buildStepPrompt(lookId, stepIndex, undertone, custom, refCount = 0) {
  const isCustom = lookId === CUSTOM_ID;
  const text = isCustom ? cleanCustom(custom) : null;
  const part = CUSTOM_STEPS[stepIndex];
  const step = !isCustom
    ? LOOK_STEPS[lookId]?.[stepIndex]
    : part && refCount > 0
      ? `${refsIntro(refCount)} From the reference makeup${text ? ` (notes: "${text}")` : ''}, apply ${part}.`
      : part && text && `For this makeup look: "${text}", apply ${part}.`;
  if (!step) return null;
  return [STEP_FRAME + step, KEEP_EXISTING, refCount > 0 ? '' : UNDERTONE_HINT[undertone] ?? '', KEEP_IDENTITY]
    .filter(Boolean)
    .join(' ');
}

const SO_FAR_FRAME =
  'This photo shows a bare face. Show the makeup partway through a tutorial: apply ONLY these steps, in order, and nothing from later steps: ';

/**
 * Every step up to and including stepIndex, applied to the bare selfie in one edit. Lets all of a
 * look's step photos be made at the same time instead of each waiting for the one before.
 */
export function buildStepsSoFarPrompt(lookId, stepIndex, undertone, custom, refCount = 0) {
  const isCustom = lookId === CUSTOM_ID;
  const text = isCustom ? cleanCustom(custom) : null;
  const all = isCustom ? CUSTOM_STEPS : LOOK_STEPS[lookId];
  if (!all || stepIndex < 0 || stepIndex >= all.length) return null;
  if (isCustom && !text && refCount === 0) return null;
  const list = all
    .slice(0, stepIndex + 1)
    .map((s, i) => `${i + 1}. ${isCustom ? `apply ${s}` : s}`)
    .join(' ');
  const intro = isCustom
    ? refCount > 0
      ? `${refsIntro(refCount)} Use the reference makeup${text ? ` (notes: "${text}")` : ''} for colors and style. `
      : `For this makeup look: "${text}". `
    : '';
  return [intro + SO_FAR_FRAME + list, refCount > 0 ? '' : UNDERTONE_HINT[undertone] ?? '', KEEP_IDENTITY]
    .filter(Boolean)
    .join(' ');
}

/** How many steps a look has (null if unknown). */
export function stepCount(lookId) {
  return lookId === CUSTOM_ID ? CUSTOM_STEPS.length : LOOK_STEPS[lookId]?.length ?? null;
}
