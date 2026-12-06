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

export function buildPrompt(lookId, undertone) {
  const look = LOOK_PROMPTS[lookId];
  if (!look) return null;
  return [look, UNDERTONE_HINT[undertone] ?? '', KEEP_IDENTITY].filter(Boolean).join(' ');
}

export const NEGATIVE_PROMPT =
  'different person, changed face shape, altered facial features, lightened or darkened skin tone, skin whitening, ' +
  'plastic or airbrushed skin, cartoon, extra people, changed hairstyle, changed background';
