import AsyncStorage from '@react-native-async-storage/async-storage';
import { Undertone } from './data/undertone';
import { invokeScan } from './potential';

export type Swatch = [hex: string, name: string];
export type Season = {
  name: string;
  about: string;
  best: Swatch[];
  avoid: Swatch[];
  metal: string;
  /** Where it goes, the shades to look for, and one of them as a color. */
  makeup: [part: string, shades: string, hex: string][];
};
export type SeasonKey =
  | 'light-spring' | 'true-spring' | 'bright-spring' | 'light-summer' | 'true-summer' | 'soft-summer'
  | 'soft-autumn' | 'true-autumn' | 'deep-autumn' | 'deep-winter' | 'true-winter' | 'bright-winter';

/** The 12 color seasons. Keep the keys in step with SEASONS in supabase/functions/potential. */
export const SEASONS: Record<SeasonKey, Season> = {
  'light-spring': {
    name: 'Light Spring', about: 'Warm, light and fresh. Clear, sunny pastels lift your face; heavy darks can take over.',
    best: [
      ['#F9D5C2', 'Shell'], ['#F8B39A', 'Peach'], ['#F7D774', 'Buttercup'], ['#B9DDA0', 'Pistachio'], ['#8FD3CB', 'Aqua'], ['#9CC8EC', 'Sky'], ['#F2929B', 'Coral pink'], ['#D9B48A', 'Honey'],
    ],
    avoid: [
      ['#1C1C1C', 'Black'], ['#4A1F33', 'Plum'], ['#5B5F66', 'Slate'],
    ], metal: 'Light gold and rose gold',
    makeup: [
      ['Blush', 'Soft peach', '#F6B7A0'],
      ['Lips', 'Peachy pink or light coral', '#F08C82'],
      ['Eyes', 'Champagne and warm beige', '#EBD3B4'],
      ['Liner', 'Soft brown', '#8A6448'],
    ],
  },
  'true-spring': {
    name: 'True Spring', about: 'Warm, bright and golden. Lively warm colors make your skin glow; cool greys can dull it.',
    best: [
      ['#FF8A5C', 'Coral'], ['#FFB347', 'Apricot'], ['#FFD84D', 'Sunflower'], ['#7CC242', 'Leaf'], ['#22B5A6', 'Turquoise'], ['#3FA7DC', 'Cornflower'], ['#F2545B', 'Poppy'], ['#C98B4A', 'Caramel'],
    ],
    avoid: [
      ['#8E8E99', 'Cool grey'], ['#4B2E50', 'Aubergine'], ['#B89BB0', 'Dusty mauve'],
    ], metal: 'Yellow gold',
    makeup: [
      ['Blush', 'Coral or apricot', '#F58A6B'],
      ['Lips', 'Warm coral or poppy red', '#E8503F'],
      ['Eyes', 'Gold and warm bronze', '#C99545'],
      ['Liner', 'Warm brown', '#6E4A2F'],
    ],
  },
  'bright-spring': {
    name: 'Bright Spring', about: 'Clear and high-contrast with a hint of warmth. Vivid color suits you; dusty shades fade you.',
    best: [
      ['#FF5A4F', 'Hot coral'], ['#FF7FA6', 'Bubblegum'], ['#FFD52E', 'Lemon'], ['#4CC64A', 'Lime green'], ['#00B7B0', 'Teal'], ['#2589E0', 'Cobalt'], ['#8453C6', 'Violet'], ['#1F2A44', 'Navy'],
    ],
    avoid: [
      ['#A79C8B', 'Khaki'], ['#8A7F86', 'Dusty plum'], ['#7A6A55', 'Mud brown'],
    ], metal: 'Shiny gold or silver',
    makeup: [
      ['Blush', 'Bright coral pink', '#FA7A7E'],
      ['Lips', 'Clear warm red or hot coral', '#E8323A'],
      ['Eyes', 'Shimmery gold or peach', '#F2C178'],
      ['Liner', 'Black-brown', '#2E211B'],
    ],
  },
  'light-summer': {
    name: 'Light Summer', about: 'Cool, light and soft. Gentle, cool pastels flatter you; strong oranges and black overpower.',
    best: [
      ['#F4C6D4', 'Rose petal'], ['#D7C4E6', 'Lavender'], ['#B8D0EC', 'Powder blue'], ['#A9DAD2', 'Seafoam'], ['#F39AAE', 'Watermelon'], ['#8FA9D3', 'Periwinkle'], ['#C9D6DF', 'Mist'], ['#A690BC', 'Wisteria'],
    ],
    avoid: [
      ['#111111', 'Black'], ['#D2691E', 'Burnt orange'], ['#B8860B', 'Mustard'],
    ], metal: 'Silver and rose gold',
    makeup: [
      ['Blush', 'Cool baby pink', '#F0A9BC'],
      ['Lips', 'Rosy pink or sheer berry', '#D4788F'],
      ['Eyes', 'Soft taupe and lilac', '#B9A5B5'],
      ['Liner', 'Grey-brown', '#756A66'],
    ],
  },
  'true-summer': {
    name: 'True Summer', about: 'Cool, calm and medium. Blue-based, slightly dusty colors match you; golden tones can look sallow.',
    best: [
      ['#D98CA4', 'Dusty pink'], ['#A83F66', 'Raspberry'], ['#8C7BB5', 'Iris'], ['#5B7DB1', 'Denim'], ['#5E9EA0', 'Sea green'], ['#9DB8D2', 'Soft blue'], ['#6F7F92', 'Slate'], ['#C7A9C6', 'Orchid mist'],
    ],
    avoid: [
      ['#F28C28', 'Orange'], ['#C9A227', 'Golden yellow'], ['#8B5A2B', 'Rust brown'],
    ], metal: 'Silver and white gold',
    makeup: [
      ['Blush', 'Cool rose', '#D98299'],
      ['Lips', 'Raspberry or mauve rose', '#A8405F'],
      ['Eyes', 'Cool taupe and plum-grey', '#8A7886'],
      ['Liner', 'Charcoal', '#45454C'],
    ],
  },
  'soft-summer': {
    name: 'Soft Summer', about: 'Muted and gently cool. Blended, dusty shades are your best; neon and stark black are too loud.',
    best: [
      ['#C2919B', 'Dusty rose'], ['#9B7487', 'Mauve'], ['#8E8CA8', 'Heather'], ['#7690A0', 'Blue-grey'], ['#7F9F95', 'Sage'], ['#B7AFA9', 'Stone'], ['#A05A6B', 'Rosewood'], ['#5F6B7A', 'Storm'],
    ],
    avoid: [
      ['#FF4500', 'Neon orange'], ['#FFE600', 'Neon yellow'], ['#000000', 'Black'],
    ], metal: 'Brushed silver and rose gold',
    makeup: [
      ['Blush', 'Dusty rose', '#C48A92'],
      ['Lips', 'Mauve or rosewood', '#9E6470'],
      ['Eyes', 'Mushroom and soft plum', '#957F82'],
      ['Liner', 'Taupe-grey', '#6B625F'],
    ],
  },
  'soft-autumn': {
    name: 'Soft Autumn', about: 'Muted and gently warm. Soft, earthy colors blend with you; icy and neon shades fight you.',
    best: [
      ['#D2A07F', 'Apricot clay'], ['#BF7F62', 'Terracotta'], ['#C9A66B', 'Wheat'], ['#98995F', 'Olive'], ['#6E8C7C', 'Eucalyptus'], ['#A98C78', 'Taupe'], ['#B2655A', 'Soft brick'], ['#DCC7A6', 'Oat'],
    ],
    avoid: [
      ['#FF1493', 'Hot pink'], ['#0000FF', 'Electric blue'], ['#FFFFFF', 'Pure white'],
    ], metal: 'Brushed gold and bronze',
    makeup: [
      ['Blush', 'Muted peach or terracotta rose', '#CC8A72'],
      ['Lips', 'Warm nude or soft brick', '#A85F4E'],
      ['Eyes', 'Soft bronze and olive', '#A5845A'],
      ['Liner', 'Medium brown', '#6A4B37'],
    ],
  },
  'true-autumn': {
    name: 'True Autumn', about: 'Warm, rich and earthy. Spice colors light you up; icy pinks and blues wash you out.',
    best: [
      ['#C1521F', 'Burnt orange'], ['#D98324', 'Pumpkin'], ['#D6A420', 'Mustard'], ['#7A7F2A', 'Olive'], ['#2F6B57', 'Forest'], ['#8C4A2F', 'Chestnut'], ['#B23A2E', 'Tomato'], ['#E2C08D', 'Camel'],
    ],
    avoid: [
      ['#F6C6E0', 'Icy pink'], ['#BFD9F2', 'Icy blue'], ['#8A8D94', 'Cool grey'],
    ], metal: 'Antique gold and copper',
    makeup: [
      ['Blush', 'Terracotta or warm apricot', '#D0744A'],
      ['Lips', 'Brick, rust or warm red', '#A33B25'],
      ['Eyes', 'Copper, bronze and olive', '#A6642F'],
      ['Liner', 'Dark brown', '#47301F'],
    ],
  },
  'deep-autumn': {
    name: 'Deep Autumn', about: 'Deep and warm. Dark, rich colors hold their own on you; pale pastels disappear.',
    best: [
      ['#7B2D1E', 'Mahogany'], ['#A6461F', 'Rust'], ['#C08A1E', 'Bronze gold'], ['#4E5B22', 'Moss'], ['#1E5149', 'Deep teal'], ['#4A2C1F', 'Espresso'], ['#8A1F2D', 'Garnet'], ['#D9A566', 'Amber'],
    ],
    avoid: [
      ['#F8D7E3', 'Pale pink'], ['#DDE8F5', 'Ice blue'], ['#C8C2D6', 'Lilac grey'],
    ], metal: 'Rich gold and bronze',
    makeup: [
      ['Blush', 'Deep terracotta or spiced berry', '#A34F3A'],
      ['Lips', 'Mahogany or deep brick red', '#6F2418'],
      ['Eyes', 'Dark bronze and warm brown', '#7D5230'],
      ['Liner', 'Black-brown', '#2A1D17'],
    ],
  },
  'deep-winter': {
    name: 'Deep Winter', about: 'Deep and cool. Dark jewel tones and crisp contrast are striking on you; dusty beiges fall flat.',
    best: [
      ['#0F1B3D', 'Midnight'], ['#4B1248', 'Plum'], ['#8A0F3C', 'Burgundy'], ['#0B5B4F', 'Emerald'], ['#1F3FA0', 'Royal blue'], ['#C2143F', 'Ruby'], ['#101010', 'Black'], ['#F4F6FA', 'Snow'],
    ],
    avoid: [
      ['#D8B48A', 'Tan'], ['#C9A66B', 'Wheat'], ['#E8A87C', 'Salmon'],
    ], metal: 'Silver and platinum',
    makeup: [
      ['Blush', 'Deep berry or plum', '#8F2B4B'],
      ['Lips', 'Wine, blackberry or blue-red', '#6A0F2C'],
      ['Eyes', 'Charcoal and deep plum', '#4B3148'],
      ['Liner', 'Black', '#0B0B0C'],
    ],
  },
  'true-winter': {
    name: 'True Winter', about: 'Cool, clear and high-contrast. Pure, icy and jewel colors sharpen you; warm earthy tones can look muddy.',
    best: [
      ['#D3123F', 'Crimson'], ['#E0218A', 'Fuchsia'], ['#5B2A9D', 'Purple'], ['#1546B8', 'Sapphire'], ['#007C84', 'Peacock'], ['#0B6B3A', 'Pine'], ['#0A0A0A', 'Black'], ['#FFFFFF', 'Pure white'],
    ],
    avoid: [
      ['#C68642', 'Copper'], ['#B7A57A', 'Khaki'], ['#E9967A', 'Salmon'],
    ], metal: 'Silver and platinum',
    makeup: [
      ['Blush', 'Cool pink', '#D95B86'],
      ['Lips', 'Blue-red or fuchsia', '#BE0F3C'],
      ['Eyes', 'Icy silver and slate', '#8C96A6'],
      ['Liner', 'Black', '#0B0B0C'],
    ],
  },
  'bright-winter': {
    name: 'Bright Winter', about: 'Vivid, crisp and slightly cool. Saturated color makes your eyes pop; muted shades drain you.',
    best: [
      ['#FF1F5A', 'Neon rose'], ['#F0319E', 'Hot pink'], ['#6A35D4', 'Electric violet'], ['#0A63E8', 'Azure'], ['#00AFC1', 'Cyan'], ['#00A65A', 'Kelly green'], ['#0B0B12', 'Black'], ['#FFF24D', 'Lemon ice'],
    ],
    avoid: [
      ['#A89B87', 'Khaki'], ['#9A7B6A', 'Mocha'], ['#8C8F7A', 'Sage'],
    ], metal: 'Polished silver',
    makeup: [
      ['Blush', 'Bright cool pink', '#EE4C8B'],
      ['Lips', 'Hot pink or true red', '#D9133F'],
      ['Eyes', 'Icy shimmer and navy', '#2C3E73'],
      ['Liner', 'Jet black', '#050506'],
    ],
  },
};

export type ColorResult = {
  season: SeasonKey;
  undertone: Undertone;
  depth: 'light' | 'medium' | 'deep';
  contrast: 'low' | 'medium' | 'high';
  /** The colors read from the photo, as #RRGGBB. */
  skin: string;
  hair: string;
  eyes: string;
  /** Why this season, in a sentence or two. */
  why: string;
};
/** A finished analysis with its photo (saved on the phone). */
export type ColorScan = ColorResult & { photoUri: string; at: string };

const KEY = 'color.history.v1';

/** Every color analysis on this phone, newest first. */
export async function loadColorScans(): Promise<ColorScan[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ColorScan[]).filter((s) => s.season in SEASONS) : [];
  } catch {
    return [];
  }
}

export async function saveColorScans(scans: ColorScan[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(scans)).catch(() => {});
}

/** Sends one selfie to the `potential` function and returns its color season. */
export const analyzeColors = (imageBase64: string, mimeType: string) =>
  invokeScan<ColorResult>({ imageBase64, mimeType, kind: 'color' });
