-- The Open Beauty Facts catalog: every product in the export that lists its ingredients.
-- Kept apart from public.products (the app's curated catalog, which the app loads whole) so ~26k
-- rows don't flood the app's product list. Filled by scripts/import-openbeautyfacts.py.

create table if not exists public.beauty_products (
  code text primary key,                   -- barcode (Open Beauty Facts `code`)
  name text not null default '',
  brand text not null default '',
  quantity text,
  category text,                           -- main category, e.g. "Shampoos"
  categories text[] not null default '{}',
  ingredients_text text not null,          -- ingredient list as printed on the pack
  ingredients text[] not null default '{}',-- parsed ingredient tags, in order
  labels text[] not null default '{}',
  countries text[] not null default '{}',
  image_url text,                          -- public URL in the product-images storage bucket
  source_image_url text,                   -- the original Open Beauty Facts image
  source_url text,                         -- the product's Open Beauty Facts page
  link text,                               -- product link (e.g. where to buy); fill in as needed
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists beauty_products_brand_idx on public.beauty_products (lower(brand));
create index if not exists beauty_products_category_idx on public.beauty_products (category);

alter table public.beauty_products enable row level security;
drop policy if exists "anyone reads beauty products" on public.beauty_products;
create policy "anyone reads beauty products" on public.beauty_products for select to anon, authenticated using (true);
grant select on public.beauty_products to anon, authenticated;

-- Product photos, public so the app can show them by URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
