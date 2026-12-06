import { Category, Concern, PRODUCTS, Product, Profile, SHADE_TIPS } from './data/products';

const CONCERN_REASON: Record<Concern, string> = {
  acne: 'Good for breakout-prone skin',
  'dark-circles': 'Brightens dark circles',
  redness: 'Calms or covers redness',
  pores: 'Helps blur pores',
  sensitivity: 'Gentle on sensitive skin',
};

export type Match = {
  product: Product;
  score: number;
  reasons: string[];
};

export type Recommendation = {
  category: Category;
  pick: Match;
  alt?: Match;
  shadeTip?: string;
};

function scoreProduct(p: Product, profile: Profile): Match {
  let score = 0;
  const reasons: string[] = [];

  if (p.skin) {
    if (p.skin.includes(profile.skinType)) {
      score += 3;
      reasons.push(`Made for ${profile.skinType} skin`);
    } else {
      score -= 3;
    }
  }

  for (const c of p.concerns ?? []) {
    if (profile.concerns.includes(c)) {
      score += 2;
      reasons.push(CONCERN_REASON[c]);
    }
  }

  if (p.coverage) {
    if (p.coverage === profile.coverage) {
      score += 2;
      reasons.push(`${cap(p.coverage)} coverage, like you wanted`);
    } else {
      score -= 1;
    }
  }

  const diff = p.tier - profile.budget;
  if (diff === 0) {
    score += 3;
    reasons.push('Fits your budget');
  } else if (diff < 0) {
    score += 1;
    reasons.push('Under your budget');
  } else {
    score -= 2 * diff;
  }

  if (p.beginner && profile.skill === 'new') {
    score += 1.5;
    reasons.push('Beginner-friendly');
  }

  return { product: p, score, reasons };
}

export function recommend(profile: Profile, category: Category): Recommendation | null {
  const ranked = PRODUCTS.filter((p) => p.category === category)
    .map((p) => scoreProduct(p, profile))
    .sort((a, b) => b.score - a.score);
  if (ranked.length === 0) return null;

  const pick = ranked[0];
  // Alternative: next best at a different price point, so users see a save/splurge option.
  const alt = ranked.slice(1).find((m) => m.product.tier !== pick.product.tier) ?? ranked[1];

  return { category, pick, alt, shadeTip: SHADE_TIPS[category]?.[profile.undertone] };
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
