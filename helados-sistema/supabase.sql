-- Helados: tablas para la sincronización. Pégalo en Supabase > SQL Editor > Run.
-- Cada usuario solo ve y modifica sus propios datos (seguridad por filas).
do $$
declare t text;
begin
  foreach t in array array['sales','exp','pays','cfg'] loop
    execute format('create table if not exists public.h_%I (
      id text primary key,
      u bigint not null,
      del boolean not null default false,
      data jsonb not null default ''{}''::jsonb,
      owner uuid not null default auth.uid()
    )', t);
    execute format('create index if not exists h_%I_u_idx on public.h_%I (u)', t, t);
    execute format('alter table public.h_%I enable row level security', t);
    execute format('drop policy if exists "dueno" on public.h_%I', t);
    execute format('create policy "dueno" on public.h_%I for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid())', t);
  end loop;
end $$;
