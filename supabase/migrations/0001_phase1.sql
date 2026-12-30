-- Phase 1 schema. Run once in the Supabase SQL editor.

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  timezone text not null default 'Africa/Cairo',
  week_start smallint not null default 6 check (week_start between 0 and 6),
  day_rollover time not null default '03:00',
  gym_patterns jsonb not null default '{"A":[6,1,3],"B":[0,2,4]}',
  vision_board_path text,
  unique (user_id)
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  key text not null,
  name text not null,
  kind text not null check (kind in
    ('wake','prayers','sunnah','quran','work','study','meals','check','count','reading','skincare')),
  sort_order int not null default 0,
  unique (user_id, key),
  unique (user_id, id)
);

-- dated settings, so changing a target or weight never changes past scores
create table public.habit_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  habit_id uuid not null,
  effective_from date not null,
  weight numeric not null check (weight >= 0),
  config jsonb not null default '{}',
  schedule jsonb not null default '{"days":[0,1,2,3,4,5,6]}',
  active boolean not null default true,
  unique (user_id, habit_id, effective_from),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  habit_id uuid not null,
  date date not null,
  value jsonb not null,
  unique (user_id, habit_id, date),
  foreign key (user_id, habit_id) references public.habits (user_id, id) on delete cascade
);

create table public.day_status (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  date date not null,
  excused boolean not null default false,
  day_off boolean not null default false,
  note text not null default '',
  unique (user_id, date)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null,
  date date not null,
  done boolean not null default false
);

do $$
declare t text;
begin
  foreach t in array array['settings','habits','habit_versions','habit_logs','day_status','tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    -- new Supabase projects do not expose tables to the app without an explicit grant
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy owner_only on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- private image bucket: each user can only reach files under a folder named after their id
insert into storage.buckets (id, name, public) values ('images', 'images', false)
on conflict (id) do nothing;

create policy images_owner_only on storage.objects for all to authenticated
  using (bucket_id = 'images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = (select auth.uid())::text);
