-- Phase 2 schema. Run once, after 0001_phase1.sql.

create table public.gym_weeks (
  week_start date not null,
  pattern text not null check (pattern in ('A','B'))
);
create table public.study_blocks (
  title text not null,
  category text not null default '',
  start_date date not null,
  end_date date not null,
  weekly_hours numeric not null default 0 check (weekly_hours >= 0),
  study_days jsonb not null default '[]',
  archived boolean not null default false
);
create table public.study_topics (block_id uuid not null, title text not null, done boolean not null default false);
create table public.study_logs (block_id uuid not null, date date not null, minutes int not null check (minutes >= 0));
create table public.goals (
  title text not null,
  category text not null,
  type text not null check (type in ('number','count','milestones','habit')),
  start_value numeric,
  current_value numeric,
  target_value numeric,
  habit_id uuid,
  deadline date not null,
  image_path text
);
create table public.milestones (
  goal_id uuid not null,
  title text not null,
  weight numeric not null default 1 check (weight > 0),
  due_date date,
  done_at date
);
create table public.weekly_reviews (
  week_start date not null,
  went_well text not null default '',
  slipped text not null default '',
  top_three text not null default ''
);

do $$
declare t text;
begin
  foreach t in array array['gym_weeks','study_blocks','study_topics','study_logs','goals','milestones','weekly_reviews'] loop
    execute format('alter table public.%I
      add column id uuid primary key default gen_random_uuid(),
      add column user_id uuid not null default auth.uid() references auth.users on delete cascade,
      add column created_at timestamptz not null default now(),
      add column updated_at timestamptz not null default now()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy owner_only on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

alter table public.gym_weeks add unique (user_id, week_start);
alter table public.weekly_reviews add unique (user_id, week_start);
alter table public.study_blocks add unique (user_id, id);
alter table public.goals add unique (user_id, id),
  add foreign key (user_id, habit_id) references public.habits (user_id, id) on delete set null (habit_id);
alter table public.study_topics
  add foreign key (user_id, block_id) references public.study_blocks (user_id, id) on delete cascade;
alter table public.study_logs add unique (user_id, block_id, date),
  add foreign key (user_id, block_id) references public.study_blocks (user_id, id) on delete cascade;
alter table public.milestones
  add foreign key (user_id, goal_id) references public.goals (user_id, id) on delete cascade;
alter table public.tasks add column goal_id uuid,
  add foreign key (user_id, goal_id) references public.goals (user_id, id) on delete set null (goal_id);

-- Restore from an export file, all or nothing. Only the tables present in the payload are replaced.
-- Runs with the caller's rights, so row level security still applies.
create function public.import_data(payload jsonb) returns void language plpgsql set search_path = '' as $$
declare
  tables text[] := array['habits','habit_versions','habit_logs','day_status','gym_weeks','study_blocks',
    'study_topics','study_logs','goals','milestones','tasks','weekly_reviews']; -- parents first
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
revoke execute on function public.import_data(jsonb) from public, anon;
grant execute on function public.import_data(jsonb) to authenticated;
