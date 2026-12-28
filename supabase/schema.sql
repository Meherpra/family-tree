-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.family_meta (
  id text primary key,
  title text not null,
  subtitle text not null,
  show_child_death boolean not null default true,
  theme text not null default 'emerald-aurora',
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create table if not exists public.family_people (
  id text primary key,
  code text not null,
  name text not null,
  english_name text,
  spouse text,
  parent_id text,
  sort_order integer not null default 1,
  birth_year text,
  location text,
  occupation text,
  phone text,
  notes text,
  gender text,
  status text default 'living',
  photo_url text,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- Safe migration if table already exists from earlier setup:
alter table public.family_people add column if not exists photo_url text;
notify pgrst, 'reload schema';

-- Enable Row Level Security with open family access (no login/account needed)
alter table public.family_meta enable row level security;
alter table public.family_people enable row level security;

drop policy if exists "family_meta_open_read" on public.family_meta;
drop policy if exists "family_meta_open_write" on public.family_meta;
drop policy if exists "family_people_open_read" on public.family_people;
drop policy if exists "family_people_open_write" on public.family_people;

create policy "family_meta_open_read" on public.family_meta
  for select using (true);
create policy "family_meta_open_write" on public.family_meta
  for all using (true) with check (true);

create policy "family_people_open_read" on public.family_people
  for select using (true);
create policy "family_people_open_write" on public.family_people
  for all using (true) with check (true);

-- Enable instant Realtime updates across all family phones
do $$
begin
  alter publication supabase_realtime add table public.family_meta;
exception when duplicate_object then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.family_people;
exception when duplicate_object then
  null;
end $$;
