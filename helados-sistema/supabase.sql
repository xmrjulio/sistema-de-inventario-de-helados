-- Helados: tablas para la sincronización.
-- Pégalo completo en Supabase > SQL Editor > New query y pulsa Run.

create table if not exists public.h_sales (
  id text primary key,
  u bigint not null,
  del boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  owner uuid not null default auth.uid()
);
create index if not exists h_sales_u_idx on public.h_sales (u);
alter table public.h_sales enable row level security;
drop policy if exists "dueno" on public.h_sales;
create policy "dueno" on public.h_sales for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

create table if not exists public.h_exp (
  id text primary key,
  u bigint not null,
  del boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  owner uuid not null default auth.uid()
);
create index if not exists h_exp_u_idx on public.h_exp (u);
alter table public.h_exp enable row level security;
drop policy if exists "dueno" on public.h_exp;
create policy "dueno" on public.h_exp for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

create table if not exists public.h_pays (
  id text primary key,
  u bigint not null,
  del boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  owner uuid not null default auth.uid()
);
create index if not exists h_pays_u_idx on public.h_pays (u);
alter table public.h_pays enable row level security;
drop policy if exists "dueno" on public.h_pays;
create policy "dueno" on public.h_pays for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

create table if not exists public.h_cfg (
  id text primary key,
  u bigint not null,
  del boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  owner uuid not null default auth.uid()
);
create index if not exists h_cfg_u_idx on public.h_cfg (u);
alter table public.h_cfg enable row level security;
drop policy if exists "dueno" on public.h_cfg;
create policy "dueno" on public.h_cfg for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- Permisos (necesarios en proyectos nuevos de Supabase; si faltan sale el error 42501)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.h_sales, public.h_exp, public.h_pays, public.h_cfg to authenticated;
