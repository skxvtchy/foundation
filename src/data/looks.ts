import { Category } from './products';

export type Look = {
  id: string; // must match a key in server/looks.mjs
  name: string;
  emoji: string;
  description: string;
  categories: Category[]; // products from your kit used to recreate the look
};

export const LOOKS: Look[] = [
  { id: 'natural', name: 'Natural', emoji: '🌿', description: 'Skin-like base, groomed brows, a touch of mascara and tinted lips.', categories: ['foundation', 'concealer', 'brows', 'mascara', 'lips'] },
  { id: 'soft-glam', name: 'Soft Glam', emoji: '✨', description: 'Blended neutral eyes, lifted lashes, warm cheeks and a glossy nude lip.', categories: ['foundation', 'concealer', 'eyeshadow', 'mascara', 'blush', 'bronzer', 'lips'] },
  { id: 'red-lip', name: 'Classic Red Lip', emoji: '💋', description: 'Clean skin, thin liner flick and a bold red lip.', categories: ['foundation', 'concealer', 'eyeliner', 'mascara', 'lips'] },
  { id: 'smoky-eye', name: 'Smoky Eye', emoji: '🖤', description: 'Diffused dark shadow, smudged liner and a soft nude lip.', categories: ['primer', 'eyeshadow', 'eyeliner', 'mascara', 'lips'] },
  { id: 'glass-skin', name: 'Glass Skin', emoji: '💧', description: 'Dewy, glowing skin, straight soft brows, gradient tinted lips.', categories: ['moisturizer', 'primer', 'foundation', 'brows', 'blush', 'lips'] },
  { id: 'sun-kissed', name: 'Sun-Kissed Bronze', emoji: '☀️', description: 'Warm bronzer, golden shimmer on the lids and a peachy lip.', categories: ['bronzer', 'eyeshadow', 'mascara', 'blush', 'lips'] },
  { id: 'graphic-liner', name: 'Graphic Liner', emoji: '✒️', description: 'Sharp editorial winged liner with minimal everything else.', categories: ['foundation', 'eyeliner', 'mascara', 'lips'] },
  { id: 'bridal', name: 'Bridal Glow', emoji: '🤍', description: 'Long-wear luminous base, soft rose eyes, fluttery lashes.', categories: ['primer', 'foundation', 'concealer', 'powder', 'eyeshadow', 'mascara', 'blush', 'lips'] },
];
