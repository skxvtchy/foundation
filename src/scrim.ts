/**
 * Soft dark fade over the bottom of a photo, so white text and widgets on it stay readable. The steps ease in
 * (a plain two-color fade shows a hard edge where it starts) and lean plum, so skin doesn't turn grey.
 */
const fade = (from: number, strength: number) => {
  const eased = [0, 0.05, 0.17, 0.36, 0.6, 0.82, 1];
  const stops = eased.map((a, i) => `rgba(34, 10, 22, ${(a * strength).toFixed(3)}) ${Math.round(from + ((100 - from) * i) / (eased.length - 1))}%`);
  return `linear-gradient(to bottom, ${stops.join(', ')})`;
};

/** Large photos with widgets along the bottom. */
export const PHOTO_SCRIM = fade(35, 0.82);
/** Small cards with one line of text. */
export const CARD_SCRIM = fade(45, 0.68);
