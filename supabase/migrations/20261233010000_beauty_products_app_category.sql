-- Each Open Beauty Facts product mapped onto the app's own categories, so the Shop can filter
-- (Skincare / Makeup) and show the right icon on the server side. Anything that isn't skincare or
-- makeup (shampoo, toothpaste, deodorant…) is 'other', shown as "Body & hair".

create or replace function public.beauty_app_category(p_category text, p_categories text[])
returns text
language sql
immutable
as $$
  select case
    when t ~ 'mascara' then 'mascara'
    when t ~ 'eye ?liner|kohl|eye pencil|crayon (pour les )?yeux' then 'eyeliner'
    when t ~ 'eye ?shadow|fard [àa] paupi' then 'eyeshadow'
    when t ~ 'brow|sourcil' then 'brows'
    when t ~ 'concealer|correcteur|anti-?cernes' then 'concealer'
    when t ~ 'foundation|fond de teint|bb cream|cc cream' then 'foundation'
    when t ~ 'primer|base de maquillage' then 'primer'
    when t ~ 'setting spray|fixing spray|spray fixateur' then 'setting'
    when t ~ 'blush|rouge [àa] joues' then 'blush'
    when t ~ 'bronz|highlighter|enlumineur' then 'bronzer'
    when t ~ 'face powder|loose powder|pressed powder|setting powder|poudre' then 'powder'
    when t ~ 'lip|l[èe]vres|gloss' then 'lips'
    when t ~ 'sun ?screen|sunscreen|sun care|sun protection|spf|solaire|after-sun' then 'sunscreen'
    when t ~ 'cleans|micellar|face wash|make-?up remover|d[ée]maquill|toner|tonique' then 'cleanser'
    when t ~ 'shampoo|conditioner|hair|tooth|dent|mouthwash|deodorant|d[ée]odorant|shower|soap|savon|bath|shav|nail|perfume|parfum|fragrance' then 'other'
    when t ~ 'moistur|cream|cr[èe]me|lotion|serum|s[ée]rum|face care|skin care|body milk|hydrat|soin' then 'moisturizer'
    else 'other'
  end
  from (select lower(coalesce(p_category, '') || ' ' || coalesce(array_to_string(p_categories, ' '), '')) as t) x;
$$;

alter table public.beauty_products
  add column if not exists app_category text
  generated always as (public.beauty_app_category(category, categories)) stored;

create index if not exists beauty_products_app_category_idx on public.beauty_products (app_category, name, code);
create index if not exists beauty_products_name_idx on public.beauty_products (name, code);
