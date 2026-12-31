-- Phase 3 schema. Run once, after 0002_phase2.sql.

create table public.weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  date date not null,
  kg numeric not null check (kg > 0 and kg < 500),
  unique (user_id, date)
);
alter table public.weights enable row level security;
grant select, insert, update, delete on public.weights to authenticated;
create policy owner_only on public.weights for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create trigger touch before update on public.weights for each row execute function public.touch_updated_at();

-- restore now includes weights
create or replace function public.import_data(payload jsonb) returns void language plpgsql set search_path = '' as $$
declare
  tables text[] := array['habits','habit_versions','habit_logs','day_status','gym_weeks','study_blocks',
    'study_topics','study_logs','goals','milestones','tasks','weekly_reviews','weights']; -- parents first
  t text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  for i in reverse array_length(tables, 1)..1 loop
    if payload ? tables[i] then
      execute format('delete from public.%I where user_id = auth.uid()', tables[i]);
    end if;
  end loop;
  foreach t in array tables loop
    if payload ? t then
      execute format(
        'insert into public.%I select r.* from jsonb_array_elements($1) e,
           jsonb_populate_record(null::public.%I,
             jsonb_build_object(''id'', gen_random_uuid(), ''created_at'', now(), ''updated_at'', now())
             || e || jsonb_build_object(''user_id'', auth.uid())) r', t, t)
        using payload -> t;
    end if;
  end loop;
  if payload ? 'settings' then
    update public.settings s set
      timezone = coalesce(payload #>> '{settings,timezone}', s.timezone),
      week_start = coalesce((payload #>> '{settings,week_start}')::smallint, s.week_start),
      day_rollover = coalesce((payload #>> '{settings,day_rollover}')::time, s.day_rollover),
      gym_patterns = coalesce(payload #> '{settings,gym_patterns}', s.gym_patterns),
      vision_board_path = coalesce(payload #>> '{settings,vision_board_path}', s.vision_board_path)
    where s.user_id = auth.uid();
  end if;
end $$;
