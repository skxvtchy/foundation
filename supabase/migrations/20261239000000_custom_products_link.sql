-- Personal products added from a link that isn't Amazon: keep the page's photo and the link itself.
-- They stay in custom_products (private to the person), never in the public beauty_products shop.
alter table public.custom_products add column if not exists image_url text;
alter table public.custom_products add column if not exists link text;
