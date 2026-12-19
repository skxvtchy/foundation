-- Amazon imports (scripts/import-amazon-top.py) carry a fixed shelf label in `category`, which is a
-- surer guide than the product name: "Toner" landed in cleanser only by luck, and "Contour &
-- Highlight" or "Acne Treatment" fell through to Body & hair. Map those labels first; every other
-- row keeps the name-based rules below unchanged.

create or replace function public.beauty_app_category(p_name text, p_category text, p_categories text[])
returns text
language sql
immutable
as $$
  select case
    -- Amazon shelf labels: makeup
    when p_category = 'Foundation & Base' then 'foundation'
    when p_category = 'Concealer & Corrector' then 'concealer'
    when p_category = 'Primer' then 'primer'
    when p_category = 'Powder & Setting' then case when t ~ 'setting spray|fixing spray|\mmist' then 'setting' else 'powder' end
    when p_category = 'Blush & Bronzer' then case when t ~ '\mbronz' and t !~ '\mblush' then 'bronzer' else 'blush' end
    when p_category = 'Contour & Highlight' then 'bronzer'
    when p_category in ('Eyeshadow', 'Makeup Sets & Palettes') then 'eyeshadow'
    when p_category = 'Eyeliner' then 'eyeliner'
    when p_category = 'Mascara & Lashes' then 'mascara'
    when p_category = 'Eyebrow Makeup' then 'brows'
    when p_category in ('Lipstick', 'Lip Gloss & Oil', 'Lip Liner & Tint') then 'lips'
    -- Amazon shelf labels: skincare
    when p_category in ('Makeup Remover', 'Cleanser', 'Micellar Water', 'Toner') then 'cleanser'
    when p_category = 'Sunscreen' then 'sunscreen'
    when p_category in ('Moisturizer', 'Serum', 'Essence', 'Mask', 'Eye Care', 'Facial Oil',
                        'Exfoliator', 'Acne Treatment', 'Lip Care') then 'moisturizer'
    when p_category in ('Body Care', 'Skincare Tools', 'Nail Makeup', 'Makeup Accessories') then 'other'
    when t ~ '\mmascara' then 'mascara'
    when t ~ '\meye ?liner|\mkohl|\meye pencil|crayon (pour les )?yeux' then 'eyeliner'
    when t ~ '\meye ?shadow|fard [àa] paupi|eyeshadow palette' then 'eyeshadow'
    when t ~ '\mbrow|sourcil' then 'brows'
    when t ~ '\mconcealer|\mcorrecteur|anti-?cernes' then 'concealer'
    when t ~ '\mfoundation|fond de teint|\mbb cream|\mcc cream' then 'foundation'
    when t ~ '\mprimer|base de maquillage' then 'primer'
    when t ~ 'setting spray|fixing spray|spray fixateur' then 'setting'
    when t ~ '\mblush|rouge [àa] joues' then 'blush'
    when t ~ '\mbronz|\mhighlighter|\menlumineur' then 'bronzer'
    when t ~ 'face powder|loose powder|pressed powder|setting powder|\mpoudre' then 'powder'
    when t ~ '\mlip|l[èe]vres|\mgloss|\mlipstick' then 'lips'
    when t ~ '\msun ?screen|sun care|sun protection|\mspf|solaire|after-?sun|\msun cream|\msun lotion' then 'sunscreen'
    when t ~ 'cleans|micellar|\mface wash|facial wash|make-?up remover|d[ée]maquill|\mtoner\M|\mtonique|nettoyant' then 'cleanser'
    when t ~ '\mshampoo|\mconditioner|\mhair|\mcheveux|\mtooth|\mdentifrice|\mdent|\mmouthwash|deodorant|d[ée]odorant|\mshower|\mdouche|\msoap|\msavon|\mbath|\mbain|body wash|\mshav|\mrasage|\mnail|\mongles|\mperfume|\mparfum|fragrance|eau de toilette' then 'other'
    when t ~ 'moistur|\mcream|cr[èe]me|\mlotion|\mserum|s[ée]rum|face care|skin care|body milk|hydrat|\msoin|\mbalm|\mbaume|\mgel cream|\mmask|\mmasque' then 'moisturizer'
    else 'other'
  end
  from (
    select lower(coalesce(p_name, '') || ' ' || coalesce(p_category, '') || ' ' || coalesce(array_to_string(p_categories, ' '), '')) as t
  ) x;
$$;

-- A stored generated column doesn't recompute when its function changes: rebuild it (and its index).
alter table public.beauty_products drop column if exists app_category;

alter table public.beauty_products
  add column app_category text
  generated always as (public.beauty_app_category(name, category, categories)) stored;

create index if not exists beauty_products_app_category_idx on public.beauty_products (app_category, name, code);
