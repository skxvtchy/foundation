-- The beauty product catalog, plus everyone's ratings so rankings are saved and can be compared.

-- Products ---------------------------------------------------------------------------------------
-- Readable by everyone. Edited by hand in the dashboard (e.g. after approving a product_submissions
-- row). `ingredients` stays null until a verified list is entered: the app says so rather than guess.
create table if not exists public.products (
  id text primary key,
  name text not null,
  brand text not null default '',
  category text not null,
  tier smallint not null default 2 check (tier between 1 and 3),
  skin text[] not null default '{}',       -- skin types it suits; empty = all
  concerns text[] not null default '{}',   -- acne, redness, pores, sensitivity, dark-circles
  coverage text,
  beginner boolean not null default false,
  blurb text not null default '',
  ingredients text[],                      -- full INCI list, in order; null = not verified yet
  tags text[] not null default '{}',       -- e.g. fragrance-free, vegan, cruelty-free, non-comedogenic, spf
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category) where active;

alter table public.products enable row level security;
drop policy if exists "anyone reads products" on public.products;
create policy "anyone reads products" on public.products for select to anon, authenticated using (active);
grant select on public.products to anon, authenticated;

-- The catalog the app shipped with.
insert into public.products (id, name, brand, category, tier, skin, concerns, coverage, beginner, blurb) values
  ('cerave-hydrating', 'Hydrating Facial Cleanser', 'CeraVe', 'cleanser', 1, array['dry', 'normal']::text[], array['sensitivity']::text[], null, true, 'Creamy, non-stripping cleanser with ceramides.'),
  ('cerave-foaming', 'Foaming Facial Cleanser', 'CeraVe', 'cleanser', 1, array['oily', 'combo']::text[], '{}'::text[], null, true, 'Gel-to-foam cleanser that removes oil without over-drying.'),
  ('lrp-toleriane', 'Toleriane Hydrating Gentle Cleanser', 'La Roche-Posay', 'cleanser', 2, array['dry', 'normal', 'combo']::text[], array['sensitivity', 'redness']::text[], null, false, 'Gentle milky cleanser for reactive skin.'),
  ('lrp-effaclar', 'Effaclar Medicated Gel Cleanser', 'La Roche-Posay', 'cleanser', 2, array['oily', 'combo']::text[], array['acne', 'pores']::text[], null, false, 'Salicylic-acid gel cleanser that helps clear breakouts.'),
  ('fresh-soy', 'Soy Face Cleanser', 'Fresh', 'cleanser', 3, '{}'::text[], array['sensitivity']::text[], null, false, 'Soft gel cleanser that also removes makeup.'),
  ('cerave-cream', 'Moisturizing Cream', 'CeraVe', 'moisturizer', 1, array['dry', 'normal']::text[], array['sensitivity']::text[], null, true, 'Rich, fragrance-free cream for dry skin.'),
  ('hydro-boost', 'Hydro Boost Water Gel', 'Neutrogena', 'moisturizer', 1, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, true, 'Lightweight gel that hydrates without grease.'),
  ('fab-ultra-repair', 'Ultra Repair Cream', 'First Aid Beauty', 'moisturizer', 2, array['dry', 'normal']::text[], array['redness', 'sensitivity']::text[], null, false, 'Soothing whipped cream for dry, irritated patches.'),
  ('clinique-ddmg', 'Dramatically Different Moisturizing Gel', 'Clinique', 'moisturizer', 2, array['oily', 'combo']::text[], array['pores']::text[], null, false, 'Oil-free gel that sits well under makeup.'),
  ('belif-aqua-bomb', 'The True Cream Aqua Bomb', 'belif', 'moisturizer', 3, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, false, 'Bouncy gel-cream with a fresh, dewy finish.'),
  ('tatcha-dewy', 'The Dewy Skin Cream', 'Tatcha', 'moisturizer', 3, array['dry', 'normal']::text[], '{}'::text[], null, false, 'Plush cream for a glowy base.'),
  ('neutrogena-drytouch', 'Ultra Sheer Dry-Touch SPF', 'Neutrogena', 'sunscreen', 1, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, true, 'Light, matte-feeling everyday sunscreen.'),
  ('lrp-anthelios', 'Anthelios Melt-in Milk SPF 60', 'La Roche-Posay', 'sunscreen', 2, array['dry', 'normal']::text[], array['sensitivity']::text[], null, false, 'High-protection lotion that’s gentle on skin.'),
  ('supergoop-unseen', 'Unseen Sunscreen SPF 40', 'Supergoop!', 'sunscreen', 2, array['oily', 'combo', 'normal']::text[], array['pores']::text[], null, true, 'Invisible gel that doubles as a primer.'),
  ('eltamd-uvclear', 'UV Clear SPF 46', 'EltaMD', 'sunscreen', 3, '{}'::text[], array['acne', 'redness', 'sensitivity']::text[], null, false, 'Dermatologist favorite for breakout-prone, red skin.'),
  ('elf-power-grip', 'Power Grip Primer', 'e.l.f.', 'primer', 1, array['dry', 'normal', 'combo']::text[], '{}'::text[], null, true, 'Hydrating gel primer that helps makeup stick.'),
  ('elf-poreless-putty', 'Poreless Putty Primer', 'e.l.f.', 'primer', 1, array['oily', 'combo']::text[], array['pores']::text[], null, true, 'Silky primer that blurs pores and texture.'),
  ('benefit-porefessional', 'The POREfessional Primer', 'Benefit', 'primer', 2, array['oily', 'combo', 'normal']::text[], array['pores']::text[], null, false, 'Classic pore-blurring balm.'),
  ('milk-hydro-grip', 'Hydro Grip Primer', 'Milk Makeup', 'primer', 3, array['dry', 'normal', 'combo']::text[], '{}'::text[], null, false, 'Grippy, hydrating primer for long wear.'),
  ('fitme-matte', 'Fit Me Matte + Poreless Foundation', 'Maybelline', 'foundation', 1, array['oily', 'combo']::text[], array['pores']::text[], 'medium', true, 'Matte, pore-blurring and easy to blend.'),
  ('fitme-dewy', 'Fit Me Dewy + Smooth Foundation', 'Maybelline', 'foundation', 1, array['dry', 'normal']::text[], '{}'::text[], 'light', true, 'Natural, radiant finish for dry skin.'),
  ('nyx-cswo', 'Can’t Stop Won’t Stop Foundation', 'NYX', 'foundation', 1, array['oily', 'combo']::text[], array['acne']::text[], 'full', false, 'Full-coverage, long-wear matte foundation.'),
  ('rare-liquid-touch', 'Liquid Touch Weightless Foundation', 'Rare Beauty', 'foundation', 2, '{}'::text[], '{}'::text[], 'medium', true, 'Lightweight, buildable, natural-skin finish.'),
  ('fenty-profiltr', 'Pro Filt’r Soft Matte Foundation', 'Fenty Beauty', 'foundation', 3, array['oily', 'combo', 'normal']::text[], array['pores']::text[], 'full', false, 'Huge shade range, soft-matte and long-wearing.'),
  ('nars-sheer-glow', 'Sheer Glow Foundation', 'NARS', 'foundation', 3, array['dry', 'normal']::text[], '{}'::text[], 'medium', false, 'Luminous, skin-like medium coverage.'),
  ('it-cc', 'CC+ Cream SPF 50', 'IT Cosmetics', 'foundation', 3, array['dry', 'normal']::text[], array['redness', 'sensitivity']::text[], 'light', true, 'Color-correcting cream with SPF — very forgiving.'),
  ('maybelline-age-rewind', 'Instant Age Rewind Eraser Concealer', 'Maybelline', 'concealer', 1, '{}'::text[], array['dark-circles']::text[], 'medium', true, 'Sponge-tip concealer that brightens under-eyes.'),
  ('elf-camo', 'Hydrating Camo Concealer', 'e.l.f.', 'concealer', 1, '{}'::text[], array['acne', 'dark-circles']::text[], 'full', false, 'Full coverage at a tiny price.'),
  ('tarte-shape-tape', 'Shape Tape Concealer', 'tarte', 'concealer', 2, array['oily', 'combo', 'normal']::text[], array['dark-circles', 'acne']::text[], 'full', false, 'Cult full-coverage, matte concealer.'),
  ('nars-rcc', 'Radiant Creamy Concealer', 'NARS', 'concealer', 3, '{}'::text[], array['dark-circles', 'redness']::text[], 'medium', false, 'Creamy, buildable and doesn’t crease easily.'),
  ('coty-airspun', 'Airspun Loose Face Powder', 'Coty', 'powder', 1, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, true, 'Classic budget setting powder.'),
  ('rimmel-stay-matte', 'Stay Matte Pressed Powder', 'Rimmel', 'powder', 1, array['oily', 'combo']::text[], array['pores']::text[], null, false, 'Pressed powder for on-the-go shine control.'),
  ('laura-mercier-loose', 'Translucent Loose Setting Powder', 'Laura Mercier', 'powder', 3, '{}'::text[], '{}'::text[], null, false, 'Finely milled — sets without looking cakey.'),
  ('elf-instant-lift', 'Instant Lift Brow Pencil', 'e.l.f.', 'brows', 1, '{}'::text[], '{}'::text[], null, true, 'Fine-tip pencil with a spoolie on the end.'),
  ('nyx-micro-brow', 'Micro Brow Pencil', 'NYX', 'brows', 1, '{}'::text[], '{}'::text[], null, false, 'Ultra-thin tip for hair-like strokes.'),
  ('glossier-boy-brow', 'Boy Brow', 'Glossier', 'brows', 2, '{}'::text[], '{}'::text[], null, true, 'Tinted brow gel — the easiest brow product to use.'),
  ('abh-brow-wiz', 'Brow Wiz', 'Anastasia Beverly Hills', 'brows', 2, '{}'::text[], '{}'::text[], null, false, 'Precise pencil for detailed shaping.'),
  ('elf-bite-size', 'Bite-Size Eyeshadow', 'e.l.f.', 'eyeshadow', 1, '{}'::text[], '{}'::text[], null, true, 'Tiny 4-shade palettes — perfect for practicing.'),
  ('colourpop-palette', 'Pressed Powder Palette', 'ColourPop', 'eyeshadow', 1, '{}'::text[], '{}'::text[], null, false, 'Affordable palettes in tons of color stories.'),
  ('huda-nude-obsessions', 'Nude Obsessions Palette', 'Huda Beauty', 'eyeshadow', 2, '{}'::text[], '{}'::text[], null, true, 'Compact neutral palette tuned to skin depth.'),
  ('abh-soft-glam', 'Soft Glam Palette', 'Anastasia Beverly Hills', 'eyeshadow', 3, '{}'::text[], '{}'::text[], null, false, 'Blendable warm neutrals for everyday to glam.'),
  ('elf-no-budge', 'No Budge Retractable Eyeliner', 'e.l.f.', 'eyeliner', 1, '{}'::text[], '{}'::text[], null, true, 'Smooth pencil — the most forgiving liner to learn with.'),
  ('nyx-epic-ink', 'Epic Ink Liner', 'NYX', 'eyeliner', 1, '{}'::text[], '{}'::text[], null, false, 'Brush-tip liquid liner for wings.'),
  ('ud-247', '24/7 Glide-On Eye Pencil', 'Urban Decay', 'eyeliner', 2, '{}'::text[], '{}'::text[], null, true, 'Creamy pencil that smudges, then sets.'),
  ('stila-stay-all-day', 'Stay All Day Waterproof Liquid Eye Liner', 'Stila', 'eyeliner', 2, '{}'::text[], '{}'::text[], null, false, 'Fine felt tip for crisp, lasting lines.'),
  ('lash-sensational', 'Lash Sensational Mascara', 'Maybelline', 'mascara', 1, '{}'::text[], '{}'::text[], null, true, 'Fans out and lengthens without clumps.'),
  ('lash-paradise', 'Voluminous Lash Paradise', 'L’Oréal', 'mascara', 1, '{}'::text[], '{}'::text[], null, false, 'Big volume, soft feel.'),
  ('better-than-sex', 'Better Than Sex Mascara', 'Too Faced', 'mascara', 2, '{}'::text[], '{}'::text[], null, false, 'Dramatic volume.'),
  ('lash-idole', 'Lash Idôle Mascara', 'Lancôme', 'mascara', 2, '{}'::text[], '{}'::text[], null, true, 'Lifted, separated, clump-free lashes.'),
  ('elf-putty-blush', 'Putty Blush', 'e.l.f.', 'blush', 1, array['dry', 'normal', 'combo']::text[], '{}'::text[], null, true, 'Cream-to-powder blush that’s hard to overdo.'),
  ('milani-baked', 'Baked Blush', 'Milani', 'blush', 1, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, false, 'Powder blush with a soft glow.'),
  ('glossier-cloud-paint', 'Cloud Paint', 'Glossier', 'blush', 2, array['dry', 'normal']::text[], '{}'::text[], null, true, 'Sheer gel-cream blush — tap on with fingers.'),
  ('rare-soft-pinch', 'Soft Pinch Liquid Blush', 'Rare Beauty', 'blush', 2, '{}'::text[], '{}'::text[], null, false, 'Very pigmented — one dot per cheek is enough.'),
  ('physicians-butter', 'Butter Bronzer', 'Physicians Formula', 'bronzer', 1, '{}'::text[], '{}'::text[], null, true, 'Soft, blendable powder bronzer.'),
  ('elf-putty-bronzer', 'Putty Bronzer', 'e.l.f.', 'bronzer', 1, array['dry', 'normal', 'combo']::text[], '{}'::text[], null, false, 'Creamy bronzer that melts into skin.'),
  ('benefit-hoola', 'Hoola Matte Bronzer', 'Benefit', 'bronzer', 2, array['oily', 'combo', 'normal']::text[], '{}'::text[], null, false, 'Matte bronzer that’s easy to build.'),
  ('nyx-butter-gloss', 'Butter Gloss', 'NYX', 'lips', 1, '{}'::text[], '{}'::text[], null, true, 'Non-sticky gloss — zero technique required.'),
  ('superstay-matte-ink', 'SuperStay Matte Ink', 'Maybelline', 'lips', 1, '{}'::text[], '{}'::text[], null, false, 'Liquid lipstick that lasts all day.'),
  ('laneige-lip-mask', 'Lip Sleeping Mask', 'Laneige', 'lips', 2, array['dry']::text[], array['sensitivity']::text[], null, true, 'Overnight lip treatment for smooth lip prep.'),
  ('fenty-gloss-bomb', 'Gloss Bomb Universal Lip Luminizer', 'Fenty Beauty', 'lips', 2, '{}'::text[], '{}'::text[], null, true, 'Universally flattering shimmer gloss.'),
  ('ct-matte-revolution', 'Matte Revolution Lipstick', 'Charlotte Tilbury', 'lips', 3, '{}'::text[], '{}'::text[], null, false, 'Creamy matte bullet lipstick.')

on conflict (id) do nothing;

-- Ratings ----------------------------------------------------------------------------------------
-- One row per person per product: love / ok / nope plus their place in their own ranking.
create table if not exists public.product_ratings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  product_id text not null,
  rating text not null check (rating in ('love', 'ok', 'nope')),
  position integer,                        -- 0 = their favourite
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index if not exists product_ratings_product_idx on public.product_ratings (product_id);

alter table public.product_ratings enable row level security;
drop policy if exists "own ratings" on public.product_ratings;
create policy "own ratings" on public.product_ratings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.product_ratings to authenticated;

-- Everyone's ratings for one product, as counts only (no one's identity).
create or replace function public.product_rating_summary(p_product text)
returns table (loves integer, oks integer, nopes integer, total integer)
language sql stable security definer set search_path = public as $$
  select
    count(*) filter (where rating = 'love')::int,
    count(*) filter (where rating = 'ok')::int,
    count(*) filter (where rating = 'nope')::int,
    count(*)::int
  from public.product_ratings
  where product_id = p_product;
$$;
revoke all on function public.product_rating_summary(text) from public;
grant execute on function public.product_rating_summary(text) to anon, authenticated;
