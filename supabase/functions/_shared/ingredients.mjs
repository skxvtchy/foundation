// Turns the "Ingredients" text on an Amazon product page into a clean list.

// Shorter lists are usually marketing ("Hyaluronic Acid, Ceramides"), not the full label: skipped.
const MIN_ITEMS = 8;

/** Splits on commas, but not inside brackets or in names like "1,2-Hexanediol". */
function split(text) {
  const items = [];
  let depth = 0;
  let item = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && !depth && !/^\d,\d$/.test(text.slice(i - 1, i + 2))) {
      items.push(item);
      item = '';
    } else item += ch;
  }
  return [...items, item].map((s) => s.trim()).filter(Boolean);
}

/** { ingredients_text, ingredients } from SerpApi's `important_information`, or null without a full list. */
export function readIngredients(info) {
  if (!Array.isArray(info)) return null;
  const text = info
    .filter((i) => /ingredient/i.test(i?.title ?? '') && typeof i?.text === 'string')
    .map((i) => i.text)
    .join(' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^\s*(active )?ingredients?(\/ingrédients)?\s*:?\s*/i, '')
    .replace(/\s*(purpose:? sunscreen)?\s*inactive ingredients\s*:?\s*/i, ', ')
    .replace(/[.\s]*F\.?I\.?L\.?\s*#?\s*[A-Z]\d+\/\d+.*$/i, '')
    .replace(/\s*[•·|;]\s*/g, ', ')
    .replace(/\b1\s*[.,]\s*2\s*-\s*hex/gi, '1,2-Hex')
    .replace(/\.\s+(?=[A-Z\d])/g, ', ')
    .trim()
    .replace(/[.,\s]+$/, '')
    .slice(0, 5000);
  const items = split(text);
  if (items.length < MIN_ITEMS) return null;
  return {
    ingredients_text: items.join(', '),
    ingredients: items.map((s) => s.replace(/\s*\([\d.,\s]+(%|ppm|ppb)\)/gi, '').toLowerCase()),
  };
}
