-- Map products onto the app's categories using their names too: many Open Beauty Facts products have
-- no category at all, so "Acne Foaming Cream Cleanser" used to land in Body & hair. Words are matched
-- from their start (\m), so "lip" matches "lipstick" but not "eclipse".

create or replace function public.beauty_app_category(p_name text, p_category text, p_categories text[])
returns text
language sql
immutable
as $$
  select case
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

-- A generated column's expression can't be changed in place: rebuild it (and its index).
alter table public.beauty_products drop column if exists app_category;
drop function if exists public.beauty_app_category(text, text[]);

alter table public.beauty_products
  add column app_category text
  generated always as (public.beauty_app_category(name, category, categories)) stored;

create index if not exists beauty_products_app_category_idx on public.beauty_products (app_category, name, code);
