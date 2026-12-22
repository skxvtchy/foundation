import { Undertone } from './undertone';

export type SkinType = 'oily' | 'dry' | 'combo' | 'normal';
export type Concern = 'acne' | 'dark-circles' | 'redness' | 'pores' | 'sensitivity';
export type Coverage = 'light' | 'medium' | 'full';
export type Tier = 1 | 2 | 3; // $ under ~$15 · $$ ~$15–35 · $$$ $35+
export type Skill = 'new' | 'some' | 'confident';

export type Profile = {
  email: string;
  skill: Skill;
  skinType: SkinType;
  undertone: Undertone;
  concerns: Concern[];
  coverage: Coverage;
  budget: Tier;
  /** Invite code entered during onboarding, if any. */
  referredBy?: string;
  /** What they want from the app (onboarding). */
  goals?: string[];
  /** How often they wear makeup (onboarding). */
  frequency?: string;
  /** First name, for greetings. */
  firstName?: string;
  /** Onboarding answer. */
  gender?: string;
  /** Race or ethnicity, any that apply; unset when they'd rather not say. Kept on this phone only: never synced or sent to AI. */
  race?: string[];
  /** Birthday as YYYY-MM-DD. */
  birthDate?: string;
  /** Where they heard about Baddies (onboarding). */
  heardFrom?: string;
  /** Whether they've used other beauty apps before (onboarding). */
  triedOtherApps?: string;
  /** When they agreed to the Terms and Privacy Policy (ISO timestamp). */
  termsAcceptedAt?: string;
  /** Whether they allowed their photos to be sent to Higgsfield for AI try-on. Ask again if unset. */
  aiPhotoConsent?: boolean;
  /** Chosen username (without @). Synced to the public profile when signed in. */
  username?: string;
  /** Name shown on your profile. */
  displayName?: string;
  /** Short description shown on your profile. */
  bio?: string;
  /** Profile picture saved in the app's documents folder. */
  avatarUri?: string;
  /** Face photo taken or chosen during onboarding, saved in the app's documents folder. */
  selfieUri?: string;
};

export type Category =
  | 'cleanser' | 'moisturizer' | 'sunscreen' | 'primer'
  | 'foundation' | 'concealer' | 'powder' | 'setting'
  | 'brows' | 'eyeshadow' | 'eyeliner' | 'mascara'
  | 'blush' | 'bronzer' | 'lips'
  // Everything else in the full catalog: shampoo, toothpaste, deodorant, soap…
  | 'other';

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: Category;
  tier: Tier;
  skin?: SkinType[]; // omitted = works for all skin types
  concerns?: Concern[];
  coverage?: Coverage;
  beginner?: boolean;
  blurb: string;
};

export const CATEGORY_LABEL: Record<Category, string> = {
  cleanser: 'Cleanser', moisturizer: 'Moisturizer', sunscreen: 'Sunscreen', primer: 'Primer',
  foundation: 'Foundation', concealer: 'Concealer', powder: 'Setting powder', setting: 'Setting spray',
  brows: 'Brows', eyeshadow: 'Eyeshadow', eyeliner: 'Eyeliner', mascara: 'Mascara',
  blush: 'Blush', bronzer: 'Bronzer', lips: 'Lips', other: 'Body & hair',
};

export const KIT_SECTIONS: { title: string; categories: Category[] }[] = [
  { title: 'Skin prep', categories: ['cleanser', 'moisturizer', 'sunscreen', 'primer'] },
  { title: 'Base', categories: ['foundation', 'concealer', 'powder', 'setting'] },
  { title: 'Eyes & brows', categories: ['brows', 'eyeshadow', 'eyeliner', 'mascara'] },
  { title: 'Cheeks & lips', categories: ['blush', 'bronzer', 'lips'] },
];

export const TIER_LABEL: Record<Tier, string> = { 1: '$', 2: '$$', 3: '$$$' };

/** Shade advice for color products, by undertone. */
export const SHADE_TIPS: Partial<Record<Category, Record<Undertone, string>>> = {
  foundation: {
    cool: 'Look for shades marked C, P or “rosy”.',
    warm: 'Look for shades marked W, Y or “golden”.',
    neutral: 'Look for shades marked N — swatch on your jaw to confirm.',
  },
  concealer: {
    cool: 'Under eyes: a peach corrector first if circles look blue/purple.',
    warm: 'Under eyes: one shade lighter than foundation, with a golden tint.',
    neutral: 'Under eyes: one shade lighter than your foundation.',
  },
  eyeshadow: {
    cool: 'Taupe, plum, silver and cool browns will flatter you.',
    warm: 'Bronze, copper, gold and warm browns will flatter you.',
    neutral: 'Champagne, mauve and soft browns all work.',
  },
  blush: {
    cool: 'Pick a berry or rosy pink shade.',
    warm: 'Pick a peach, apricot or coral shade.',
    neutral: 'Pick a soft pink or dusty rose shade.',
  },
  bronzer: {
    cool: 'Choose a neutral or slightly ashy bronzer — avoid orange tones.',
    warm: 'Choose a warm, golden bronzer.',
    neutral: 'Most soft-brown bronzers will work.',
  },
  lips: {
    cool: 'Try blue-reds, berries and mauves.',
    warm: 'Try orange-reds, brick and warm nudes.',
    neutral: 'Try classic reds and rosy nudes.',
  },
};

/** Matches are picked from these. Every one is a real Shop listing ("obf:<code>"), so it has a photo and an Amazon link. */
export const PRODUCTS: Product[] = [
  // Cleanser
  { id: 'obf:manual-cerave-hydrating-facial-cleanser', name: 'Hydrating Facial Cleanser', brand: 'CeraVe', category: 'cleanser', tier: 1, skin: ['dry', 'normal'], concerns: ['sensitivity'], beginner: true, blurb: 'Creamy, non-stripping cleanser with ceramides.' },
  { id: 'obf:3606000534957', name: 'Foaming Facial Cleanser', brand: 'CeraVe', category: 'cleanser', tier: 1, skin: ['oily', 'combo'], beginner: true, blurb: 'Gel-to-foam cleanser that removes oil without over-drying.' },
  { id: 'obf:manual-la-roche-posay-toleriane-purifying-foaming-facial-wash', name: 'Toleriane Purifying Foaming Facial Wash', brand: 'La Roche-Posay', category: 'cleanser', tier: 2, skin: ['oily', 'combo', 'normal'], concerns: ['sensitivity', 'redness'], blurb: 'Gentle foaming wash for oily, sensitive skin.' },
  { id: 'obf:manual-cosrx-low-ph-good-morning-gel-cleanser', name: 'Low pH Good Morning Gel Cleanser', brand: 'COSRX', category: 'cleanser', tier: 1, skin: ['oily', 'combo'], concerns: ['acne'], blurb: 'Mild low-pH gel cleanser for the morning.' },
  { id: 'obf:manual-vanicream-gentle-facial-cleanser', name: 'Gentle Facial Cleanser', brand: 'Vanicream', category: 'cleanser', tier: 1, concerns: ['sensitivity', 'redness'], beginner: true, blurb: 'Fragrance-free cleanser for easily irritated skin.' },
  { id: 'obf:manual-cetaphil-gentle-skin-cleanser', name: 'Gentle Skin Cleanser', brand: 'Cetaphil', category: 'cleanser', tier: 1, skin: ['dry', 'normal'], concerns: ['sensitivity'], beginner: true, blurb: 'Simple, creamy everyday cleanser.' },
  { id: 'obf:B0BVV8BNYJ', name: 'Heartleaf Quercetinol Pore Deep Cleansing Foam', brand: 'Anua', category: 'cleanser', tier: 2, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Foam cleanser made for clogged pores.' },

  // Moisturizer
  { id: 'obf:amazon-B01N9SPQHQ', name: 'Toleriane Double Repair Face Moisturizer', brand: 'La Roche-Posay', category: 'moisturizer', tier: 2, skin: ['dry', 'normal', 'combo'], concerns: ['sensitivity', 'redness'], blurb: 'Light daily cream with ceramides and niacinamide.' },
  { id: 'obf:B08BW46XXK', name: 'Daily Facial Moisturizer', brand: 'Vanicream', category: 'moisturizer', tier: 1, concerns: ['sensitivity', 'redness'], beginner: true, blurb: 'Lightweight, non-greasy and fragrance-free.' },
  { id: 'obf:B0FKGJYFC8', name: '345 Relief Cream', brand: 'Dr.Althea', category: 'moisturizer', tier: 2, skin: ['oily', 'combo', 'normal'], concerns: ['acne', 'redness'], blurb: 'Soothing cream for breakout-prone skin.' },
  { id: 'obf:B0CVNMWPH2', name: 'Hydra Zen Face Cream', brand: 'Lancôme', category: 'moisturizer', tier: 3, skin: ['dry', 'normal'], concerns: ['sensitivity'], blurb: 'Hydrating, soothing cream.' },

  // Sunscreen
  { id: 'obf:B08L88LZ4V', name: 'Clear Face Sunscreen SPF 50', brand: 'Neutrogena', category: 'sunscreen', tier: 1, skin: ['oily', 'combo'], concerns: ['acne'], beginner: true, blurb: 'Light sunscreen made for breakout-prone skin.' },
  { id: 'obf:B0CTTDLQF3', name: 'AM Facial Moisturizer SPF 50', brand: 'CeraVe', category: 'sunscreen', tier: 2, skin: ['dry', 'normal', 'combo'], beginner: true, blurb: 'Moisturizer and sunscreen in one step.' },
  { id: 'obf:B0FXNHDWM7', name: 'Invisible Mineral Sunscreen SPF 50', brand: 'CeraVe', category: 'sunscreen', tier: 2, concerns: ['sensitivity', 'redness'], blurb: 'Mineral sunscreen for sensitive skin.' },
  { id: 'obf:amazon-B0FXH5LHN8', name: 'Hyalu-Cica Water-Fit Sun Serum SPF 50', brand: 'SKIN1004', category: 'sunscreen', tier: 2, concerns: ['sensitivity'], blurb: 'Hydrating sunscreen with a serum feel.' },

  // Primer
  { id: 'obf:B09XMYFTB7', name: 'Power Grip Primer', brand: 'e.l.f.', category: 'primer', tier: 1, skin: ['dry', 'normal', 'combo'], beginner: true, blurb: 'Hydrating gel primer that helps makeup stick.' },
  { id: 'obf:B0DMQM25H9', name: 'Grippy Serum Primer', brand: 'Maybelline', category: 'primer', tier: 1, skin: ['dry', 'normal', 'combo'], beginner: true, blurb: 'Hydrating grip primer with niacinamide.' },
  { id: 'obf:B0DHHJDFSM', name: 'The Face Glue Gripping Primer', brand: 'NYX', category: 'primer', tier: 2, skin: ['dry', 'normal', 'combo'], blurb: 'Hydrating, gripping primer for long wear.' },
  { id: 'obf:B00BR3VPLC', name: 'No Poreblem Primer', brand: 'TOUCH IN SOL', category: 'primer', tier: 2, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Mattifying primer that smooths the look of pores.' },
  { id: 'obf:B09WYT4QTJ', name: 'Photo Finish Primer', brand: 'Smashbox', category: 'primer', tier: 3, blurb: 'Smooths skin and helps makeup last.' },

  // Foundation
  { id: 'obf:B0169YYGGY', name: 'Fit Me Matte + Poreless Foundation', brand: 'Maybelline', category: 'foundation', tier: 1, skin: ['oily', 'combo'], concerns: ['pores'], coverage: 'medium', beginner: true, blurb: 'Matte, pore-blurring and easy to blend.' },
  { id: 'obf:B0BCGZMTSY', name: 'True Match Super-Blendable Foundation', brand: 'L’Oréal Paris', category: 'foundation', tier: 1, coverage: 'medium', beginner: true, blurb: 'Blendable medium coverage in many shades.' },
  { id: 'obf:B0D3JFKVX1', name: 'Soft Glam Satin Foundation', brand: 'e.l.f.', category: 'foundation', tier: 1, skin: ['dry', 'normal', 'combo'], coverage: 'medium', beginner: true, blurb: 'Satin finish with medium coverage.' },
  { id: 'obf:B0CN7X66Q7', name: 'BAREPRO Matte Liquid Foundation SPF 20', brand: 'bareMinerals', category: 'foundation', tier: 3, skin: ['oily', 'combo', 'normal'], coverage: 'full', blurb: 'Matte, long-wearing liquid foundation.' },

  // Concealer
  { id: 'obf:B004Y9GTOO', name: 'Instant Age Rewind Eraser Concealer', brand: 'Maybelline', category: 'concealer', tier: 1, concerns: ['dark-circles'], coverage: 'medium', beginner: true, blurb: 'Sponge-tip concealer that brightens under-eyes.' },
  { id: 'obf:B07ZQZVMRW', name: 'Hydrating Camo Concealer', brand: 'e.l.f.', category: 'concealer', tier: 1, concerns: ['acne', 'dark-circles'], coverage: 'full', blurb: 'Full coverage at a tiny price.' },
  { id: 'obf:B009WI05BU', name: 'HD Pro Conceal', brand: 'L.A. Girl', category: 'concealer', tier: 1, concerns: ['redness'], coverage: 'full', blurb: 'Creamy budget concealer.' },
  { id: 'obf:B09V1CPTR1', name: 'Under Eye Brightener', brand: 'Catrice', category: 'concealer', tier: 1, concerns: ['dark-circles'], coverage: 'light', beginner: true, blurb: 'Color corrector that brightens dark circles.' },
  { id: 'obf:B00LNC3JD4', name: 'Colored Clay CC Undereye Corrector', brand: 'tarte', category: 'concealer', tier: 2, concerns: ['dark-circles'], coverage: 'full', blurb: 'Color-correcting under-eye concealer.' },

  // Powder
  { id: 'obf:B0BDW1MN6Y', name: 'Airspun Loose Setting Powder', brand: 'Airspun', category: 'powder', tier: 1, skin: ['oily', 'combo', 'normal'], concerns: ['pores'], beginner: true, blurb: 'Classic budget setting powder, talc-free.' },
  { id: 'obf:B07ZR111LV', name: 'Halo Glow Soft Focus Setting Powder', brand: 'e.l.f.', category: 'powder', tier: 1, skin: ['dry', 'normal'], beginner: true, blurb: 'Sets makeup with a soft glow.' },
  { id: 'obf:B0F38QBPTN', name: 'Infallible Blur-fection Setting Powder', brand: 'L’Oréal Paris', category: 'powder', tier: 2, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Blurring setting powder.' },
  { id: 'obf:B08MTVL2W7', name: 'Translucent Loose Setting Powder', brand: 'Laura Mercier', category: 'powder', tier: 3, blurb: 'Finely milled, sets without looking cakey.' },

  // Brows
  { id: 'obf:B00WAJAKOU', name: 'Instant Lift Brow Pencil', brand: 'e.l.f.', category: 'brows', tier: 1, beginner: true, blurb: 'Fine-tip pencil with a spoolie on the end.' },
  { id: 'obf:B0815DW6LZ', name: 'Wow Brow Gel', brand: 'e.l.f.', category: 'brows', tier: 1, beginner: true, blurb: 'Volumizing tinted wax-gel.' },
  { id: 'obf:B08M58SWB1', name: 'The Brow Glue', brand: 'NYX', category: 'brows', tier: 1, blurb: 'Clear, extra-strong hold for laminated brows.' },
  { id: 'obf:B0CL11F7JM', name: 'ColorStay Brow Fantasy Pencil & Gel', brand: 'Revlon', category: 'brows', tier: 1, blurb: 'Pencil and gel in one.' },

  // Eyeshadow
  { id: 'obf:B07LBLK57Q', name: 'Naked2 Basics Palette', brand: 'Urban Decay', category: 'eyeshadow', tier: 2, beginner: true, blurb: 'Six matte cool neutrals, easy to wear every day.' },
  { id: 'obf:B095PSJ7QV', name: 'Naked3 Palette', brand: 'Urban Decay', category: 'eyeshadow', tier: 3, blurb: 'Rose-hued neutrals from soft to smoky.' },
  { id: 'obf:B0BGR4TG4R', name: 'The Delectables Earthy Essentials Palette', brand: 'Laura Geller', category: 'eyeshadow', tier: 2, blurb: 'Earthy, wearable shades.' },
  { id: 'obf:B07MQJRK7N', name: 'Matte & Shimmer Eyeshadow Palette', brand: 'UCANBE', category: 'eyeshadow', tier: 1, blurb: 'Budget palette with mattes and shimmers.' },

  // Eyeliner
  { id: 'obf:B07MWSXPT1', name: 'No Budge Retractable Eyeliner', brand: 'e.l.f.', category: 'eyeliner', tier: 1, beginner: true, blurb: 'Smooth pencil, the most forgiving liner to learn with.' },
  { id: 'obf:B074Y8LM6T', name: 'Epic Ink Liner', brand: 'NYX', category: 'eyeliner', tier: 1, blurb: 'Brush-tip liquid liner for wings.' },
  { id: 'obf:B01J1A3TFW', name: 'ColorStay Pencil Eyeliner', brand: 'Revlon', category: 'eyeliner', tier: 1, beginner: true, blurb: 'Waterproof pencil liner.' },
  { id: 'obf:B0031NNE56', name: 'Stay All Day Waterproof Liquid Eye Liner', brand: 'Stila', category: 'eyeliner', tier: 2, blurb: 'Fine felt tip for crisp, lasting lines.' },

  // Mascara
  { id: 'obf:B08H3JPH74', name: 'Lash Sensational Sky High Mascara', brand: 'Maybelline', category: 'mascara', tier: 1, beginner: true, blurb: 'Length and volume with a bendy wand.' },
  { id: 'obf:B00T0C9XRK', name: 'Lash Princess False Lash Effect Mascara', brand: 'essence', category: 'mascara', tier: 1, blurb: 'Big volume at a tiny price.' },
  { id: 'obf:B004BD107O', name: 'Telescopic Mascara', brand: 'L’Oréal Paris', category: 'mascara', tier: 1, blurb: 'Precise, lengthening mascara.' },
  { id: 'obf:B0F566TFJN', name: 'Liquid Lash Extensions Mascara', brand: 'Thrive Causemetics', category: 'mascara', tier: 2, blurb: 'Tubing-style length that slides off with water.' },

  // Blush
  { id: 'obf:amazon-B08L79L91T', name: 'Soft Pinch Liquid Blush', brand: 'Rare Beauty', category: 'blush', tier: 2, blurb: 'Very pigmented liquid blush: one dot is plenty.' },
  { id: 'obf:amazon-B0DFMXLWN2', name: 'Camo Liquid Blush', brand: 'e.l.f.', category: 'blush', tier: 1, blurb: 'Pigmented liquid blush on a budget.' },
  { id: 'obf:amazon-B0F3JXBTNN', name: 'Fat Cheeks Juicy Liquid Blush', brand: 'NYX', category: 'blush', tier: 1, beginner: true, blurb: 'Juicy, buildable liquid blush.' },
  { id: 'obf:amazon-B0F7J56RX6', name: 'Dew Blush Liquid Cheek Blush', brand: 'Saie', category: 'blush', tier: 2, skin: ['dry', 'normal'], beginner: true, blurb: 'Sheer, dewy blush that’s hard to overdo.' },

  // Bronzer
  { id: 'obf:B0C6CB2H86', name: 'Halo Glow Contour Beauty Wand', brand: 'e.l.f.', category: 'bronzer', tier: 1, beginner: true, blurb: 'Sponge-tip liquid contour that blends easily.' },
  { id: 'obf:B01D1DRCTY', name: 'Contour Palette', brand: 'e.l.f.', category: 'bronzer', tier: 1, skin: ['oily', 'combo', 'normal'], blurb: 'Four powders to sculpt and brighten.' },
  { id: 'obf:B00791F4KY', name: 'Wonder Stick', brand: 'NYX', category: 'bronzer', tier: 1, skin: ['dry', 'normal'], blurb: 'Dual-ended cream contour and highlight.' },

  // Lips
  { id: 'obf:B0B9HPYZJH', name: 'Lip Sleeping Mask', brand: 'Laneige', category: 'lips', tier: 2, skin: ['dry'], concerns: ['sensitivity'], beginner: true, blurb: 'Overnight lip treatment for smooth lip prep.' },
  { id: 'obf:B0CLRMZ4S2', name: 'Glow Reviver Lip Oil', brand: 'e.l.f.', category: 'lips', tier: 1, beginner: true, blurb: 'Hydrating, non-sticky tinted oil.' },
  { id: 'obf:B0CGVXS6FF', name: 'Colour Riche Satin Lipstick', brand: 'L’Oréal Paris', category: 'lips', tier: 1, blurb: 'Satin lipstick with argan oil.' },
  { id: 'obf:B0032RMX3U', name: 'Almost Lipstick in Black Honey', brand: 'Clinique', category: 'lips', tier: 2, beginner: true, blurb: 'Sheer tint that suits almost everyone.' },
  { id: 'obf:B0DL3JFSG8', name: 'Lip Cheat Lip Liner', brand: 'Charlotte Tilbury', category: 'lips', tier: 2, blurb: 'Defines and shapes for a fuller look.' },
  { id: 'obf:B0G95NGZZG', name: 'Pillow Talk Blush Balm Lip Tint', brand: 'Charlotte Tilbury', category: 'lips', tier: 3, blurb: 'Sheer, buildable balm tint.' },
];

export type CustomProduct = {
  id: string;
  name: string;
  brand: string;
  category: Category;
  /** Photo and where-to-buy link, for products added from a link. */
  imageUrl?: string | null;
  link?: string | null;
};

/** Looks up a catalog product or one the user added themselves. */
export function findProduct(
  id: string,
  custom: CustomProduct[],
): { name: string; brand: string; category: Category; imageUrl?: string | null; link?: string | null } | undefined {
  return PRODUCTS.find((p) => p.id === id) ?? custom.find((p) => p.id === id);
}
