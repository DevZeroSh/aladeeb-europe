-- Run in an empty Supabase project. Auth and storage schemas are Supabase-owned.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null, locale text not null default 'en',
 suspended boolean not null default false, created_at timestamptz not null default now()
);
create table public.roles (name text primary key, label text not null);
create table public.permissions (name text primary key);
create table public.role_permissions (
 role text references public.roles(name) on delete cascade,
 permission text references public.permissions(name) on delete cascade,
 primary key(role,permission)
);
create table public.user_roles (
 user_id uuid references public.profiles(id) on delete cascade,
 role text references public.roles(name), primary key(user_id,role)
);
create function private.can(ability text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
 select 1 from public.profiles p join public.user_roles ur on ur.user_id=p.id
 join public.role_permissions rp on rp.role=ur.role
 where p.id=auth.uid() and not p.suspended and rp.permission=ability)
$$;
revoke all on function private.can(text) from public;
grant execute on function private.can(text) to authenticated;
create function private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
 begin
 insert into public.profiles(id,display_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'name',''),200));
 insert into public.user_roles(user_id,role) select new.id,name from public.roles where name='customer';
 return new;
 end
$$;
revoke all on function private.create_profile() from public;
create trigger on_store_customer after insert on auth.users for each row execute function private.create_profile();

create table public.countries (code text primary key check(code ~ '^[A-Z]{2}$'), enabled boolean not null default false);
create table public.currencies (code text primary key check(code ~ '^[A-Z]{3}$'), enabled boolean not null default false);
create table public.exchange_rates (
 currency text references public.currencies(code), valid_from timestamptz not null,
 rate numeric(20,8) not null check(rate>0), primary key(currency,valid_from)
);
create table public.tax_rates (
 id uuid primary key default gen_random_uuid(), country text not null references public.countries(code),
 tax_class text not null, basis_points integer not null check(basis_points between 0 and 10000),
 valid_from timestamptz not null, unique(country,tax_class,valid_from)
);
create table public.shipping_zones (id uuid primary key default gen_random_uuid(), name text unique not null, countries text[] not null);
create table public.shipping_methods (
 id uuid primary key default gen_random_uuid(), zone_id uuid not null references public.shipping_zones(id),
 carrier text, name text not null, cost bigint not null check(cost>=0), per_kg bigint not null check(per_kg>=0),
 minimum bigint not null default 0 check(minimum>=0), free_from bigint check(free_from>=0), eta text,
 enabled boolean not null default false
);
create table public.payment_methods (code text primary key, enabled boolean not null default false);
create table public.settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

create table public.media (
 id uuid primary key default gen_random_uuid(), bucket text not null, path text not null, alt jsonb not null default '{}',
 owner_id uuid references public.profiles(id) on delete set null, width integer, height integer,
 created_at timestamptz not null default now(), unique(bucket,path)
);
create table public.categories (id text primary key, translations jsonb not null, published boolean not null default false);
create table public.products (
 id text primary key, slug text not null unique, published boolean not null default false,
 attributes jsonb not null default '{}', images text[] not null default '{}', legacy_url text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.product_translations (
 product_id text references public.products(id) on delete cascade, locale text,
 name text not null, description text not null default '', details jsonb not null default '{}',
 search tsvector generated always as (to_tsvector('simple'::regconfig,name||' '||description)) stored,
 primary key(product_id,locale)
);
create index product_search on public.product_translations using gin(search);
create table public.product_variants (
 id text primary key, product_id text not null references public.products(id), sku text unique, barcode text unique,
 price bigint not null check(price>=0), old_price bigint check(old_price>=0), weight_g integer check(weight_g>0),
 options jsonb not null default '{}', image text, published boolean not null default false
);
create index variants_parent on public.product_variants(product_id);
create table public.product_categories (
 product_id text references public.products(id) on delete cascade,
 category_id text references public.categories(id) on delete cascade,
 primary key(product_id,category_id)
);
create index category_products on public.product_categories(category_id);
create table public.collections (slug text primary key, translations jsonb not null, products text[] not null, published boolean not null default false);

create table public.customer_addresses (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 address jsonb not null, is_default boolean not null default false
);
create index address_owner on public.customer_addresses(user_id);
create table public.business_accounts (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 company text not null, country text not null references public.countries(code), application jsonb not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 reviewed_by uuid references public.profiles(id) on delete set null, reviewed_at timestamptz
);
create table public.customer_groups (
 id uuid primary key default gen_random_uuid(), name text unique not null, criteria jsonb not null default '{}'
);
create table public.price_lists (
 id uuid primary key default gen_random_uuid(), name text not null, role text not null references public.roles(name),
 user_id uuid references public.profiles(id) on delete cascade, country text references public.countries(code),
 enabled boolean not null default false, currency text not null references public.currencies(code)
);
create table public.price_list_items (
 list_id uuid references public.price_lists(id) on delete cascade,
 variant_id text references public.product_variants(id), minimum integer not null check(minimum>0),
 price bigint not null check(price>=0), primary key(list_id,variant_id,minimum)
);
create table public.carts (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 items jsonb not null default '[]' check(jsonb_typeof(items)='array'), updated_at timestamptz not null default now()
);
create table public.wishlists (
 user_id uuid references public.profiles(id) on delete cascade,
 variant_id text references public.product_variants(id), primary key(user_id,variant_id)
);
create table public.orders (
 id uuid primary key default gen_random_uuid(), number text unique not null, idempotency_key text unique not null,
 user_id uuid references public.profiles(id) on delete set null, guest_token_hash text unique,
 status text not null check(status in ('pending','processing','shipped','completed','cancelled','returned')),
 country text not null references public.countries(code), customer jsonb not null, shipping_address jsonb not null,
 billing_address jsonb not null, shipping_method jsonb not null, currency text not null references public.currencies(code),
 subtotal bigint not null check(subtotal>=0), discount bigint not null check(discount between 0 and subtotal),
 shipping bigint not null check(shipping>=0), total bigint not null check(total=subtotal-discount+shipping),
 tax bigint not null check(tax between 0 and total), created_at timestamptz not null default now()
);
create index orders_owner on public.orders(user_id,created_at desc);
create index orders_dashboard on public.orders(country,status,created_at desc);
create table public.order_items (
 order_id uuid references public.orders(id), variant_id text references public.product_variants(id),
 snapshot jsonb not null, price bigint not null check(price>=0), qty integer not null check(qty>0),
 discount bigint not null default 0 check(discount>=0), tax bigint not null default 0 check(tax>=0),
 primary key(order_id,variant_id)
);
create table public.order_status_history (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
 event text not null, internal_note text, actor uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now()
);
create index order_events on public.order_status_history(order_id,created_at);
create table public.payments (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
 provider text not null references public.payment_methods(code), reference text not null, amount bigint not null check(amount>=0),
 status text not null check(status in ('pending','paid','failed','partially_refunded','refunded')),
 created_at timestamptz not null default now(), unique(provider,reference)
);
create index payment_orders on public.payments(order_id);
create table public.payment_events (
 payment_id uuid references public.payments(id), event_id text, event text not null,
 received_at timestamptz not null default now(), primary key(payment_id,event_id)
);
create table public.refunds (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.payments(id),
 idempotency_key text not null unique, amount bigint not null check(amount>0), status text not null,
 created_at timestamptz not null default now()
);
create table public.invoices (
 number text primary key, order_id uuid not null unique references public.orders(id),
 snapshot jsonb not null, issued_at timestamptz not null default now()
);
create table public.shipments (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
 carrier text, tracking_number text, tracking_url text, dispatched_at timestamptz
);
create table public.returns (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
 request jsonb not null, status text not null default 'pending', created_at timestamptz not null default now()
);

create table public.warehouses (id text primary key,name text not null);
create table public.inventory (
 warehouse_id text references public.warehouses(id), variant_id text references public.product_variants(id),
 on_hand integer not null check(on_hand>=0), reserved integer not null default 0 check(reserved between 0 and on_hand),
 available integer generated always as (on_hand-reserved) stored, primary key(warehouse_id,variant_id)
);
create table public.inventory_movements (
 id uuid primary key default gen_random_uuid(), warehouse_id text not null, variant_id text not null,
 delta integer not null, reason text not null, order_id uuid references public.orders(id),
 actor uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(),
 foreign key(warehouse_id,variant_id) references public.inventory(warehouse_id,variant_id)
);
create index inventory_log on public.inventory_movements(variant_id,created_at desc);
create table public.inventory_reservations (
 order_id uuid references public.orders(id), warehouse_id text not null, variant_id text not null,
 qty integer not null check(qty>0), status text not null default 'held' check(status in ('held','released','captured')),
 expires_at timestamptz not null, primary key(order_id,variant_id),
 foreign key(warehouse_id,variant_id) references public.inventory(warehouse_id,variant_id),
 foreign key(order_id,variant_id) references public.order_items(order_id,variant_id)
);
create index open_reservations on public.inventory_reservations(expires_at) where status='held';
create function public.reserve_order(p_order uuid,p_warehouse text) returns void
 language plpgsql security invoker set search_path='' as $$
 declare line record;
 begin
 perform 1 from public.orders where id=p_order and status='pending' for update;
 if not found then raise exception 'not pending'; end if;
 if exists(select 1 from public.inventory_reservations where order_id=p_order) then
   if exists(select 1 from public.inventory_reservations where order_id=p_order and (status<>'held' or warehouse_id<>p_warehouse or expires_at<=now()))
     then raise exception 'reservation conflict'; end if;
   return;
 end if;
 for line in select variant_id,qty from public.order_items where order_id=p_order order by variant_id for update loop
 update public.inventory set reserved=reserved+line.qty
 where warehouse_id=p_warehouse and variant_id=line.variant_id and available>=line.qty;
 if not found then raise exception 'unavailable variant %',line.variant_id; end if;
 insert into public.inventory_reservations(order_id,warehouse_id,variant_id,qty,expires_at)
 values(p_order,p_warehouse,line.variant_id,line.qty,now()+interval '15 minutes');
 end loop;
 if not found then raise exception 'empty order'; end if;
 end
$$;
create function public.settle_order(p_order uuid,p_capture boolean) returns void
 language plpgsql security invoker set search_path='' as $$
 declare line record;
 begin
 if p_capture is null then raise exception 'decision required'; end if;
 perform 1 from public.orders where id=p_order for update;
 if not found then raise exception 'order missing'; end if;
 if exists (select 1 from public.inventory_reservations where order_id=p_order and
     status=case when p_capture then 'released' else 'captured' end)
 then raise exception 'settlement conflict'; end if;
 if p_capture and not exists(select 1 from public.payments p join public.orders o on p.order_id=o.id where o.id=p_order and p.status='paid' and p.amount=o.total)
 then raise exception 'verified payment required'; end if;
 for line in select * from public.inventory_reservations where order_id=p_order and status='held' order by variant_id for update loop
 if p_capture and line.expires_at<=now() then raise exception 'expired reservation'; end if;
 update public.inventory set reserved=reserved-line.qty,on_hand=on_hand-(case when p_capture then line.qty else 0 end)
 where warehouse_id=line.warehouse_id and variant_id=line.variant_id;
 update public.inventory_reservations set status=case when p_capture then 'captured' else 'released' end
 where order_id=p_order and variant_id=line.variant_id;
 insert into public.inventory_movements(warehouse_id,variant_id,delta,reason,order_id)
 values(line.warehouse_id,line.variant_id,case when p_capture then -line.qty else 0 end,case when p_capture then 'capture' else 'release' end,p_order);
 end loop;
 if found then
 update public.orders set status=case when p_capture then 'processing' else 'cancelled' end where id=p_order;
 elsif not exists(select 1 from public.inventory_reservations where order_id=p_order) then raise exception 'reservation missing';
 end if;
 end
$$;
revoke all on function public.reserve_order(uuid,text),public.settle_order(uuid,boolean) from public,anon,authenticated;
grant execute on function public.reserve_order(uuid,text),public.settle_order(uuid,boolean) to service_role;

create table public.coupons (
 code text primary key, percent integer not null check(percent between 1 and 100),
 minimum bigint not null check(minimum>=0), expires_at timestamptz, active boolean not null default false
);
create table public.coupon_usages (
 code text references public.coupons(code), order_id uuid references public.orders(id), primary key(code,order_id)
);
create table public.promotions (id uuid primary key default gen_random_uuid(), rules jsonb not null, active boolean not null default false);
create table public.bundles (id text primary key, items jsonb not null, price bigint not null check(price>=0));
create table public.reviews (
 order_id uuid, variant_id text, rating integer not null check(rating between 1 and 5),
 body text not null, approved boolean not null default false, primary key(order_id,variant_id),
 foreign key(order_id,variant_id) references public.order_items(order_id,variant_id)
);
create table public.subscriptions (
 user_id uuid references public.profiles(id) on delete cascade, variant_id text references public.product_variants(id),
 active boolean not null default false, next_due date, primary key(user_id,variant_id)
);
create table public.newsletter_subscribers (
 email text primary key, locale text not null, consent_at timestamptz not null, revoked_at timestamptz
);
create table public.pages (slug text primary key, published boolean not null default false, translations jsonb not null);
create table public.page_sections (
 page text references public.pages(slug) on delete cascade, position integer, kind text not null,
 translations jsonb not null, config jsonb not null, primary key(page,position)
);
create table public.content_versions (
 id uuid primary key default gen_random_uuid(), page text references public.pages(slug),
 snapshot jsonb not null, is_draft boolean not null default true, created_at timestamptz not null default now()
);
create table public.menus (slug text primary key, items jsonb not null);
create table public.banners (id uuid primary key default gen_random_uuid(), translations jsonb not null, active boolean not null default false);
create table public.notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid references public.profiles(id) on delete cascade,
 message jsonb not null, created_at timestamptz not null default now(), seen_at timestamptz
);
create table public.integrations (code text primary key, enabled boolean not null default false, config jsonb not null default '{}');
create table public.integration_events (
 id uuid primary key default gen_random_uuid(), integration text references public.integrations(code), entity text not null,
 entity_id text not null, payload jsonb not null, attempts integer not null default 0, status text not null default 'queued',
 next_attempt_at timestamptz not null default now(), last_error text
);
create index sync_queue on public.integration_events(next_attempt_at) where status='queued';
create table public.integration_mappings (
 integration text references public.integrations(code), entity text, entity_id text, external_id text not null,
 primary key(integration,entity,entity_id), unique(integration,entity,external_id)
);
create table public.webhook_events (provider text, event_id text, digest text not null, received_at timestamptz not null default now(), primary key(provider,event_id));
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), actor uuid references public.profiles(id) on delete set null,
 action text not null, detail jsonb not null, created_at timestamptz not null default now()
);

-- Lock down exactly the tables created here, including default grants inherited in a Supabase project.
do $$
 declare t text;
 begin
 foreach t in array string_to_array('profiles roles permissions role_permissions user_roles countries currencies exchange_rates tax_rates shipping_zones shipping_methods payment_methods settings media categories products product_translations product_variants product_categories collections customer_addresses business_accounts customer_groups price_lists price_list_items carts wishlists orders order_items order_status_history payments payment_events refunds invoices shipments returns warehouses inventory inventory_movements inventory_reservations coupons coupon_usages promotions bundles reviews subscriptions newsletter_subscribers pages page_sections content_versions menus banners notifications integrations integration_events integration_mappings webhook_events audit_logs',' ') loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
 end
$$;
grant select on public.products,public.categories,public.product_translations,public.product_variants,public.product_categories,public.collections to anon,authenticated;
create policy published_products on public.products for select to anon,authenticated using (published);
create policy published_categories on public.categories for select to anon,authenticated using (published);
create policy published_collections on public.collections for select to anon,authenticated using (published);
create policy published_variants on public.product_variants for select to anon,authenticated using
 (published and exists(select 1 from public.products p where p.id=product_id));
create policy published_text on public.product_translations for select to anon,authenticated using
 (exists(select 1 from public.products p where p.id=product_id));
create policy published_links on public.product_categories for select to anon,authenticated using
 (exists(select 1 from public.products p where p.id=product_id) and exists(select 1 from public.categories c where c.id=category_id));
grant select on public.profiles,public.orders,public.order_items,public.business_accounts,public.inventory to authenticated;
create policy profile_owner on public.profiles for select to authenticated using(id=(select auth.uid()) or private.can('customers.read'));
create policy own_business on public.business_accounts for select to authenticated using(user_id=(select auth.uid()) or private.can('customers.read'));
create policy own_orders on public.orders for select to authenticated using(user_id=(select auth.uid()) or private.can('orders.read'));
create policy own_order_items on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id));
create policy staff_inventory on public.inventory for select to authenticated using(private.can('inventory.read'));
grant select,insert,update,delete on public.customer_addresses,public.carts,public.wishlists to authenticated;
create policy own_addresses on public.customer_addresses for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_cart on public.carts for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_wishlist on public.wishlists for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
-- Wholesale and distributor lists are never exposed to a Data API client.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('store-images','store-images',true,8000000,array['image/webp','image/avif']),
 ('business-private','business-private',false,8000000,array['application/pdf','image/webp']);
create policy private_documents_read on storage.objects for select to authenticated
 using(bucket_id='business-private' and (split_part(name,'/',1)=(select auth.uid())::text or private.can('customers.read')));
-- Server re-encodes public images and checks private files before service-role writes.
commit;
