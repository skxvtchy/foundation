-- "Custom products" are really each person's own list, so the table is now user_products.
-- Rows, policies and keys move with the rename.
alter table public.custom_products rename to user_products;
alter table public.user_products rename constraint custom_products_pkey to user_products_pkey;
alter table public.user_products rename constraint custom_products_user_id_fkey to user_products_user_id_fkey;

-- App versions before 1.1 still read and write custom_products: keep it working as a view of the
-- same rows. security_invoker makes the view follow user_products' row-level security.
create view public.custom_products with (security_invoker = true) as select * from public.user_products;
revoke all on public.custom_products from public, anon;
grant select, insert, update, delete on public.custom_products to authenticated;

notify pgrst, 'reload schema';
