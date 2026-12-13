import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { it, expect } from "vitest";

it("applies the Supabase schema against PostgreSQL, enforces row isolation and atomic stock holds", async () => {
  const db = new PGlite();
  try {
    // Simulate only managed objects needed by the migration. All policies, grants,
    // constraints, triggers and functions under test are executed by PostgreSQL.
    await db.exec(`
 create role anon;
 create role authenticated;
 create role service_role bypassrls;
 create schema auth;
 create schema storage;
 grant usage on schema auth to authenticated;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.actor_id',true)::uuid $$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key,bucket_id text,name text);
 alter table storage.objects enable row level security;
 `);
    for (const file of [
      "migrations/202612130001_store.sql",
      "seed.sql",
      "seed.sql",
    ])
      await db.exec(readFileSync("supabase/" + file, "utf8"));
    const a = "00000000-0000-4000-8000-000000000001";
    const b = "00000000-0000-4000-8000-000000000002";
    const order = "00000000-0000-4000-8000-000000000003";
    const other = "00000000-0000-4000-8000-000000000004";
    await db.exec(`
 insert into auth.users(id) values('${a}'),('${b}');
 insert into public.products(id,slug,published) values('visible','visible',true),('draft','draft',false);
 insert into public.product_variants(id,product_id,price,published) values('v','visible',500,true),('d','draft',400,true);
 insert into public.inventory(warehouse_id,variant_id,on_hand) values('sandbox','v',1);
 insert into public.countries(code) values('NL');
 insert into public.orders(id,number,idempotency_key,user_id,status,country,customer,shipping_address,billing_address,shipping_method,currency,subtotal,discount,shipping,total,tax)
 values ('${order}','A','A','${a}','pending','NL','{}','{}','{}','{}','EUR',500,0,0,500,0),
 ('${other}','B','B','${b}','pending','NL','{}','{}','{}','{}','EUR',500,0,0,500,0);
 insert into public.order_items(order_id,variant_id,snapshot,price,qty) values('${order}','v','{}',500,1),('${other}','v','{}',500,1);
 set role anon;
 `);
    expect(
      (await db.query("select id from public.product_variants")).rows,
    ).toEqual([{ id: "v" }]);
    await expect(db.query("select * from public.profiles")).rejects.toThrow();
    await db.exec(`reset role;set role authenticated;set app.actor_id='${a}'`);
    expect(
      (await db.query("select order_id from public.order_items")).rows,
    ).toEqual([{ order_id: order }]);
    expect(
      (await db.query("select * from public.inventory")).rows,
    ).toHaveLength(0);
    await expect(
      db.query("select * from public.price_list_items"),
    ).rejects.toThrow();
    await expect(
      db.query(`insert into public.user_roles values('${a}','super_admin')`),
    ).rejects.toThrow();
    await expect(
      db.query(`select public.reserve_order('${order}','sandbox')`),
    ).rejects.toThrow();
    await db.exec("reset role;set role service_role;");
    await db.exec(
      `select public.reserve_order('${order}','sandbox');select public.reserve_order('${order}','sandbox')`,
    );
    expect(
      (await db.query("select available from public.inventory")).rows,
    ).toEqual([{ available: 0 }]);
    await expect(
      db.query(`select public.reserve_order('${other}','sandbox')`),
    ).rejects.toThrow("unavailable");
    await expect(
      db.query(`select public.settle_order('${order}',true)`),
    ).rejects.toThrow("payment");
    await db.exec(`select public.settle_order('${order}',false);select public.reserve_order('${other}','sandbox');
 insert into public.payments(order_id,provider,reference,amount,status) values('${other}','mock','test',500,'paid');
 select public.settle_order('${other}',true);select public.settle_order('${other}',true);`);
    expect(
      (await db.query("select reserved,on_hand from public.inventory")).rows,
    ).toEqual([{ reserved: 0, on_hand: 0 }]);
    expect(
      (await db.query("select status from public.orders order by number")).rows,
    ).toEqual([{ status: "cancelled" }, { status: "processing" }]);
  } finally {
    await db.close();
  }
}, 60000);
