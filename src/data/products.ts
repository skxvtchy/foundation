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
  /** First name, for greetings. Kept on this phone only. */
  firstName?: string;
  /** Onboarding answer. Kept on this phone only. */
  gender?: string;
  /** Birthday as YYYY-MM-DD. Kept on this phone only. */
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

export const PRODUCTS: Product[] = [
  // Cleanser
  { id: 'cerave-hydrating', name: 'Hydrating Facial Cleanser', brand: 'CeraVe', category: 'cleanser', tier: 1, skin: ['dry', 'normal'], concerns: ['sensitivity'], beginner: true, blurb: 'Creamy, non-stripping cleanser with ceramides.' },
  { id: 'cerave-foaming', name: 'Foaming Facial Cleanser', brand: 'CeraVe', category: 'cleanser', tier: 1, skin: ['oily', 'combo'], beginner: true, blurb: 'Gel-to-foam cleanser that removes oil without over-drying.' },
  { id: 'lrp-toleriane', name: 'Toleriane Hydrating Gentle Cleanser', brand: 'La Roche-Posay', category: 'cleanser', tier: 2, skin: ['dry', 'normal', 'combo'], concerns: ['sensitivity', 'redness'], blurb: 'Gentle milky cleanser for reactive skin.' },
  { id: 'lrp-effaclar', name: 'Effaclar Medicated Gel Cleanser', brand: 'La Roche-Posay', category: 'cleanser', tier: 2, skin: ['oily', 'combo'], concerns: ['acne', 'pores'], blurb: 'Salicylic-acid gel cleanser that helps clear breakouts.' },
  { id: 'fresh-soy', name: 'Soy Face Cleanser', brand: 'Fresh', category: 'cleanser', tier: 3, concerns: ['sensitivity'], blurb: 'Soft gel cleanser that also removes makeup.' },

  // Moisturizer
  { id: 'cerave-cream', name: 'Moisturizing Cream', brand: 'CeraVe', category: 'moisturizer', tier: 1, skin: ['dry', 'normal'], concerns: ['sensitivity'], beginner: true, blurb: 'Rich, fragrance-free cream for dry skin.' },
  { id: 'hydro-boost', name: 'Hydro Boost Water Gel', brand: 'Neutrogena', category: 'moisturizer', tier: 1, skin: ['oily', 'combo', 'normal'], beginner: true, blurb: 'Lightweight gel that hydrates without grease.' },
  { id: 'fab-ultra-repair', name: 'Ultra Repair Cream', brand: 'First Aid Beauty', category: 'moisturizer', tier: 2, skin: ['dry', 'normal'], concerns: ['redness', 'sensitivity'], blurb: 'Soothing whipped cream for dry, irritated patches.' },
  { id: 'clinique-ddmg', name: 'Dramatically Different Moisturizing Gel', brand: 'Clinique', category: 'moisturizer', tier: 2, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Oil-free gel that sits well under makeup.' },
  { id: 'belif-aqua-bomb', name: 'The True Cream Aqua Bomb', brand: 'belif', category: 'moisturizer', tier: 3, skin: ['oily', 'combo', 'normal'], blurb: 'Bouncy gel-cream with a fresh, dewy finish.' },
  { id: 'tatcha-dewy', name: 'The Dewy Skin Cream', brand: 'Tatcha', category: 'moisturizer', tier: 3, skin: ['dry', 'normal'], blurb: 'Plush cream for a glowy base.' },

  // Sunscreen
  { id: 'neutrogena-drytouch', name: 'Ultra Sheer Dry-Touch SPF', brand: 'Neutrogena', category: 'sunscreen', tier: 1, skin: ['oily', 'combo', 'normal'], beginner: true, blurb: 'Light, matte-feeling everyday sunscreen.' },
  { id: 'lrp-anthelios', name: 'Anthelios Melt-in Milk SPF 60', brand: 'La Roche-Posay', category: 'sunscreen', tier: 2, skin: ['dry', 'normal'], concerns: ['sensitivity'], blurb: 'High-protection lotion that’s gentle on skin.' },
  { id: 'supergoop-unseen', name: 'Unseen Sunscreen SPF 40', brand: 'Supergoop!', category: 'sunscreen', tier: 2, skin: ['oily', 'combo', 'normal'], concerns: ['pores'], beginner: true, blurb: 'Invisible gel that doubles as a primer.' },
  { id: 'eltamd-uvclear', name: 'UV Clear SPF 46', brand: 'EltaMD', category: 'sunscreen', tier: 3, concerns: ['acne', 'redness', 'sensitivity'], blurb: 'Dermatologist favorite for breakout-prone, red skin.' },

  // Primer
  { id: 'elf-power-grip', name: 'Power Grip Primer', brand: 'e.l.f.', category: 'primer', tier: 1, skin: ['dry', 'normal', 'combo'], beginner: true, blurb: 'Hydrating gel primer that helps makeup stick.' },
  { id: 'elf-poreless-putty', name: 'Poreless Putty Primer', brand: 'e.l.f.', category: 'primer', tier: 1, skin: ['oily', 'combo'], concerns: ['pores'], beginner: true, blurb: 'Silky primer that blurs pores and texture.' },
  { id: 'benefit-porefessional', name: 'The POREfessional Primer', brand: 'Benefit', category: 'primer', tier: 2, skin: ['oily', 'combo', 'normal'], concerns: ['pores'], blurb: 'Classic pore-blurring balm.' },
  { id: 'milk-hydro-grip', name: 'Hydro Grip Primer', brand: 'Milk Makeup', category: 'primer', tier: 3, skin: ['dry', 'normal', 'combo'], blurb: 'Grippy, hydrating primer for long wear.' },

  // Foundation
  { id: 'fitme-matte', name: 'Fit Me Matte + Poreless Foundation', brand: 'Maybelline', category: 'foundation', tier: 1, skin: ['oily', 'combo'], concerns: ['pores'], coverage: 'medium', beginner: true, blurb: 'Matte, pore-blurring and easy to blend.' },
  { id: 'fitme-dewy', name: 'Fit Me Dewy + Smooth Foundation', brand: 'Maybelline', category: 'foundation', tier: 1, skin: ['dry', 'normal'], coverage: 'light', beginner: true, blurb: 'Natural, radiant finish for dry skin.' },
  { id: 'nyx-cswo', name: 'Can’t Stop Won’t Stop Foundation', brand: 'NYX', category: 'foundation', tier: 1, skin: ['oily', 'combo'], concerns: ['acne'], coverage: 'full', blurb: 'Full-coverage, long-wear matte foundation.' },
  { id: 'rare-liquid-touch', name: 'Liquid Touch Weightless Foundation', brand: 'Rare Beauty', category: 'foundation', tier: 2, coverage: 'medium', beginner: true, blurb: 'Lightweight, buildable, natural-skin finish.' },
  { id: 'fenty-profiltr', name: 'Pro Filt’r Soft Matte Foundation', brand: 'Fenty Beauty', category: 'foundation', tier: 3, skin: ['oily', 'combo', 'normal'], concerns: ['pores'], coverage: 'full', blurb: 'Huge shade range, soft-matte and long-wearing.' },
  { id: 'nars-sheer-glow', name: 'Sheer Glow Foundation', brand: 'NARS', category: 'foundation', tier: 3, skin: ['dry', 'normal'], coverage: 'medium', blurb: 'Luminous, skin-like medium coverage.' },
  { id: 'it-cc', name: 'CC+ Cream SPF 50', brand: 'IT Cosmetics', category: 'foundation', tier: 3, skin: ['dry', 'normal'], concerns: ['redness', 'sensitivity'], coverage: 'light', beginner: true, blurb: 'Color-correcting cream with SPF — very forgiving.' },

  // Concealer
  { id: 'maybelline-age-rewind', name: 'Instant Age Rewind Eraser Concealer', brand: 'Maybelline', category: 'concealer', tier: 1, concerns: ['dark-circles'], coverage: 'medium', beginner: true, blurb: 'Sponge-tip concealer that brightens under-eyes.' },
  { id: 'elf-camo', name: 'Hydrating Camo Concealer', brand: 'e.l.f.', category: 'concealer', tier: 1, concerns: ['acne', 'dark-circles'], coverage: 'full', blurb: 'Full coverage at a tiny price.' },
  { id: 'tarte-shape-tape', name: 'Shape Tape Concealer', brand: 'tarte', category: 'concealer', tier: 2, skin: ['oily', 'combo', 'normal'], concerns: ['dark-circles', 'acne'], coverage: 'full', blurb: 'Cult full-coverage, matte concealer.' },
  { id: 'nars-rcc', name: 'Radiant Creamy Concealer', brand: 'NARS', category: 'concealer', tier: 3, concerns: ['dark-circles', 'redness'], coverage: 'medium', blurb: 'Creamy, buildable and doesn’t crease easily.' },

  // Powder
  { id: 'coty-airspun', name: 'Airspun Loose Face Powder', brand: 'Coty', category: 'powder', tier: 1, skin: ['oily', 'combo', 'normal'], beginner: true, blurb: 'Classic budget setting powder.' },
  { id: 'rimmel-stay-matte', name: 'Stay Matte Pressed Powder', brand: 'Rimmel', category: 'powder', tier: 1, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Pressed powder for on-the-go shine control.' },
  { id: 'laura-mercier-loose', name: 'Translucent Loose Setting Powder', brand: 'Laura Mercier', category: 'powder', tier: 3, blurb: 'Finely milled — sets without looking cakey.' },

  // Setting spray
  { id: 'milani-make-it-last', name: 'Make It Last Setting Spray', brand: 'Milani', category: 'setting', tier: 1, beginner: true, blurb: 'Budget mist that keeps makeup in place all day.' },
  { id: 'nyx-matte-setting', name: 'Matte Finish Setting Spray', brand: 'NYX', category: 'setting', tier: 1, skin: ['oily', 'combo'], concerns: ['pores'], blurb: 'Cuts shine and locks in a matte finish.' },
  { id: 'mac-fix-plus', name: 'Prep + Prime Fix+', brand: 'MAC', category: 'setting', tier: 2, skin: ['dry', 'normal', 'combo'], blurb: 'Hydrating mist that melts powder into skin.' },
  { id: 'urban-decay-all-nighter', name: 'All Nighter Setting Spray', brand: 'Urban Decay', category: 'setting', tier: 3, blurb: 'Long-wear lock for up to 16 hours.' },

  // Brows
  { id: 'elf-instant-lift', name: 'Instant Lift Brow Pencil', brand: 'e.l.f.', category: 'brows', tier: 1, beginner: true, blurb: 'Fine-tip pencil with a spoolie on the end.' },
  { id: 'nyx-micro-brow', name: 'Micro Brow Pencil', brand: 'NYX', category: 'brows', tier: 1, blurb: 'Ultra-thin tip for hair-like strokes.' },
  { id: 'glossier-boy-brow', name: 'Boy Brow', brand: 'Glossier', category: 'brows', tier: 2, beginner: true, blurb: 'Tinted brow gel — the easiest brow product to use.' },
  { id: 'abh-brow-wiz', name: 'Brow Wiz', brand: 'Anastasia Beverly Hills', category: 'brows', tier: 2, blurb: 'Precise pencil for detailed shaping.' },

  // Eyeshadow
  { id: 'elf-bite-size', name: 'Bite-Size Eyeshadow', brand: 'e.l.f.', category: 'eyeshadow', tier: 1, beginner: true, blurb: 'Tiny 4-shade palettes — perfect for practicing.' },
  { id: 'colourpop-palette', name: 'Pressed Powder Palette', brand: 'ColourPop', category: 'eyeshadow', tier: 1, blurb: 'Affordable palettes in tons of color stories.' },
  { id: 'huda-nude-obsessions', name: 'Nude Obsessions Palette', brand: 'Huda Beauty', category: 'eyeshadow', tier: 2, beginner: true, blurb: 'Compact neutral palette tuned to skin depth.' },
  { id: 'abh-soft-glam', name: 'Soft Glam Palette', brand: 'Anastasia Beverly Hills', category: 'eyeshadow', tier: 3, blurb: 'Blendable warm neutrals for everyday to glam.' },

  // Eyeliner
  { id: 'elf-no-budge', name: 'No Budge Retractable Eyeliner', brand: 'e.l.f.', category: 'eyeliner', tier: 1, beginner: true, blurb: 'Smooth pencil — the most forgiving liner to learn with.' },
  { id: 'nyx-epic-ink', name: 'Epic Ink Liner', brand: 'NYX', category: 'eyeliner', tier: 1, blurb: 'Brush-tip liquid liner for wings.' },
  { id: 'ud-247', name: '24/7 Glide-On Eye Pencil', brand: 'Urban Decay', category: 'eyeliner', tier: 2, beginner: true, blurb: 'Creamy pencil that smudges, then sets.' },
  { id: 'stila-stay-all-day', name: 'Stay All Day Waterproof Liquid Eye Liner', brand: 'Stila', category: 'eyeliner', tier: 2, blurb: 'Fine felt tip for crisp, lasting lines.' },

  // Mascara
  { id: 'lash-sensational', name: 'Lash Sensational Mascara', brand: 'Maybelline', category: 'mascara', tier: 1, beginner: true, blurb: 'Fans out and lengthens without clumps.' },
  { id: 'lash-paradise', name: 'Voluminous Lash Paradise', brand: 'L’Oréal', category: 'mascara', tier: 1, blurb: 'Big volume, soft feel.' },
  { id: 'better-than-sex', name: 'Better Than Sex Mascara', brand: 'Too Faced', category: 'mascara', tier: 2, blurb: 'Dramatic volume.' },
  { id: 'lash-idole', name: 'Lash Idôle Mascara', brand: 'Lancôme', category: 'mascara', tier: 2, beginner: true, blurb: 'Lifted, separated, clump-free lashes.' },

  // Blush
  { id: 'elf-putty-blush', name: 'Putty Blush', brand: 'e.l.f.', category: 'blush', tier: 1, skin: ['dry', 'normal', 'combo'], beginner: true, blurb: 'Cream-to-powder blush that’s hard to overdo.' },
  { id: 'milani-baked', name: 'Baked Blush', brand: 'Milani', category: 'blush', tier: 1, skin: ['oily', 'combo', 'normal'], blurb: 'Powder blush with a soft glow.' },
  { id: 'glossier-cloud-paint', name: 'Cloud Paint', brand: 'Glossier', category: 'blush', tier: 2, skin: ['dry', 'normal'], beginner: true, blurb: 'Sheer gel-cream blush — tap on with fingers.' },
  { id: 'rare-soft-pinch', name: 'Soft Pinch Liquid Blush', brand: 'Rare Beauty', category: 'blush', tier: 2, blurb: 'Very pigmented — one dot per cheek is enough.' },

  // Bronzer
  { id: 'physicians-butter', name: 'Butter Bronzer', brand: 'Physicians Formula', category: 'bronzer', tier: 1, beginner: true, blurb: 'Soft, blendable powder bronzer.' },
  { id: 'elf-putty-bronzer', name: 'Putty Bronzer', brand: 'e.l.f.', category: 'bronzer', tier: 1, skin: ['dry', 'normal', 'combo'], blurb: 'Creamy bronzer that melts into skin.' },
  { id: 'benefit-hoola', name: 'Hoola Matte Bronzer', brand: 'Benefit', category: 'bronzer', tier: 2, skin: ['oily', 'combo', 'normal'], blurb: 'Matte bronzer that’s easy to build.' },

  // Lips
  { id: 'nyx-butter-gloss', name: 'Butter Gloss', brand: 'NYX', category: 'lips', tier: 1, beginner: true, blurb: 'Non-sticky gloss — zero technique required.' },
  { id: 'superstay-matte-ink', name: 'SuperStay Matte Ink', brand: 'Maybelline', category: 'lips', tier: 1, blurb: 'Liquid lipstick that lasts all day.' },
  { id: 'laneige-lip-mask', name: 'Lip Sleeping Mask', brand: 'Laneige', category: 'lips', tier: 2, skin: ['dry'], concerns: ['sensitivity'], beginner: true, blurb: 'Overnight lip treatment for smooth lip prep.' },
  { id: 'fenty-gloss-bomb', name: 'Gloss Bomb Universal Lip Luminizer', brand: 'Fenty Beauty', category: 'lips', tier: 2, beginner: true, blurb: 'Universally flattering shimmer gloss.' },
  { id: 'ct-matte-revolution', name: 'Matte Revolution Lipstick', brand: 'Charlotte Tilbury', category: 'lips', tier: 3, blurb: 'Creamy matte bullet lipstick.' },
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
