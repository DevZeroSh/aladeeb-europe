begin;
insert into public.roles(name,label) values
 ('super_admin','Super Admin'),('admin','Admin'),('sales_manager','Sales Manager'),
 ('marketing_manager','Marketing Manager'),('warehouse_manager','Warehouse Manager'),
 ('accountant','Accountant'),('support','Customer Support'),('content_editor','Content Editor'),
 ('customer','Customer'),('wholesale','Wholesale Customer'),('distributor','Distributor')
on conflict do nothing;
insert into public.permissions(name)
 select resource||'.'||operation
 from unnest(array['products','orders','customers','inventory','marketing','settings','roles','integrations','content','media','reports']) resource
 cross join unnest(array['read','create','edit','delete','export']) operation on conflict do nothing;
insert into public.role_permissions(role,permission)
 select r.name,p.name from public.roles r cross join public.permissions p where
 r.name='super_admin' or
 (r.name='admin' and p.name not like 'roles.%') or
 (r.name='sales_manager' and (split_part(p.name,'.',1) in ('orders','customers','reports') or p.name='products.read')) or
 (r.name='marketing_manager' and (split_part(p.name,'.',1) in ('marketing','content','media') or p.name='products.read')) or
 (r.name='warehouse_manager' and (p.name like 'inventory.%' or p.name in ('products.read','orders.read'))) or
 (r.name='accountant' and (p.name like 'reports.%' or p.name in ('orders.read','orders.export'))) or
 (r.name='support' and p.name in ('customers.read','orders.read')) or
 (r.name='content_editor' and (split_part(p.name,'.',1) in ('content','media') or p.name='products.read'))
on conflict do nothing;
insert into public.currencies(code,enabled) values('EUR',true) on conflict do nothing;
insert into public.payment_methods(code,enabled) values('mock',true),('stripe',false),('mollie',false),
 ('paypal',false),('bank_transfer',false),('klarna',false),('ideal',false) on conflict do nothing;
insert into public.integrations(code,enabled) values('erp',false) on conflict do nothing;
insert into public.warehouses(id,name) values('sandbox','Development warehouse') on conflict do nothing;
commit;
