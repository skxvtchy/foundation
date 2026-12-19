import { ImageSourcePropType } from 'react-native';

/**
 * Sample community posts so the feed has something to show.
 * Swap for real posts once there's a backend.
 */
export type Post = {
  id: string;
  user: string;
  avatar: string; // background colour for the initial
  lookId: string; // matches LOOKS in looks.ts
  image?: ImageSourcePropType; // posts without a photo show products only
  caption: string;
  productIds: string[]; // ids from PRODUCTS
  likes: number;
  ago: string;
  /** Real posts: what kind of post it is. */
  kind?: 'skincare' | 'makeup' | 'progress';
  /** Progress posts: the before photo; image is the after. */
  beforeImage?: ImageSourcePropType;
  /** Real posts: the author's profile id. */
  profileId?: string;
};

const IMG: Record<string, ImageSourcePropType> = {
  natural: require('../../assets/feed/natural.jpg'),
  'soft-glam': require('../../assets/feed/soft-glam.jpg'),
  'red-lip': require('../../assets/feed/red-lip.jpg'),
  'smoky-eye': require('../../assets/feed/smoky-eye.jpg'),
  'glass-skin': require('../../assets/feed/glass-skin.jpg'),
  'sun-kissed': require('../../assets/feed/sun-kissed.jpg'),
  'graphic-liner': require('../../assets/feed/graphic-liner.jpg'),
  bridal: require('../../assets/feed/bridal.jpg'),
};

const post = (p: Omit<Post, 'image'>): Post => ({ ...p, image: IMG[p.lookId] });

/** Which Explore tab a post belongs in: skincare (progress posts count as skincare) or makeup. */
export const postKind = (p: Post): 'skincare' | 'makeup' => (p.kind === 'skincare' || p.kind === 'progress' ? 'skincare' : 'makeup');

export const FEED: Post[] = [
  post({
    id: 'p1', user: 'glowwithmaya', avatar: '#C76B3A', lookId: 'soft-glam', likes: 248, ago: '12m',
    caption: 'Soft glam for date night. The Rare blush did all the work 🫶',
    productIds: ['rare-liquid-touch', 'abh-soft-glam', 'rare-soft-pinch', 'fenty-gloss-bomb'],
  }),
  post({
    id: 'p2', user: 'jas.beats', avatar: '#2B1E24', lookId: 'red-lip', likes: 912, ago: '1h',
    caption: 'Finally nailed a clean red lip. Line first, blot, second coat.',
    productIds: ['fitme-matte', 'nyx-epic-ink', 'superstay-matte-ink'],
  }),
  post({
    id: 'p3', user: 'skinbyari', avatar: '#E8A9AE', lookId: 'glass-skin', likes: 503, ago: '3h', kind: 'skincare',
    caption: 'Day 30 of my skin diary. Barely any base now 💧',
    productIds: ['belif-aqua-bomb', 'milk-hydro-grip', 'glossier-cloud-paint', 'laneige-lip-mask'],
  }),
  post({
    id: 'p4', user: 'noor.smokes', avatar: '#5A4F55', lookId: 'smoky-eye', likes: 377, ago: '5h',
    caption: 'Smoky eye under $30, all drugstore.',
    productIds: ['elf-power-grip', 'elf-bite-size', 'ud-247', 'lash-sensational'],
  }),
  post({
    id: 'p5', user: 'bronzedbybea', avatar: '#E8A86B', lookId: 'sun-kissed', likes: 189, ago: '8h',
    caption: 'Summer in December ☀️',
    productIds: ['physicians-butter', 'huda-nude-obsessions', 'lash-paradise', 'nyx-butter-gloss'],
  }),
  post({
    id: 'p6', user: 'linework.lu', avatar: '#111111', lookId: 'graphic-liner', likes: 1204, ago: '1d',
    caption: 'Graphic wing, tape trick, zero shake.',
    productIds: ['stila-stay-all-day', 'nyx-cswo', 'better-than-sex'],
  }),
  post({
    id: 'p7', user: 'every.day.em', avatar: '#C99A7E', lookId: 'natural', likes: 96, ago: '1d',
    caption: '5 minute face for class.',
    productIds: ['it-cc', 'glossier-boy-brow', 'lash-sensational', 'elf-putty-blush'],
  }),
];
