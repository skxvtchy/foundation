-- Amazon products (top sellers per category, from scripts/import-amazon-top.py) live in
-- beauty_products too. Their Amazon ASIN gets its own column, unique so a product is never stored twice.

alter table public.beauty_products add column if not exists asin text;
create unique index if not exists beauty_products_asin_key on public.beauty_products (asin);
