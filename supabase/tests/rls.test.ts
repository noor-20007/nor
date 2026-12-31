// Runs the migrations on an in-process Postgres with a minimal stand-in for Supabase's
// auth and storage schemas, then checks that one user can never reach another's rows.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const owner = '00000000-0000-0000-0000-00000000000a'
const other = '00000000-0000-0000-0000-00000000000b'
const tables = ['settings', 'habits', 'habit_versions', 'habit_logs', 'day_status', 'tasks',
  'gym_weeks', 'study_blocks', 'study_topics', 'study_logs', 'goals', 'milestones', 'weekly_reviews', 'weights']
let db: PGlite

const as = async (user: string | null) => {
  await db.exec('reset role')
  await db.query(`select set_config('test.uid', $1, false)`, [user ?? ''])
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`)
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    insert into auth.users values ('${owner}'), ('${other}');
  `)
  for (const file of ['0001_phase1.sql', '0002_phase2.sql', '0003_phase3.sql']) {
    await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), 'utf8'))
  }
  await db.exec(`
    grant usage on schema public, auth, storage to anon, authenticated;
    grant all on all tables in schema storage to anon, authenticated;
  `)
  await as(owner)
  await db.exec(`
    insert into settings default values;
    insert into habits (id, key, name, kind) values ('${owner}', 'wake', 'w', 'wake');
    insert into habit_versions (habit_id, effective_from, weight) values ('${owner}', '2000-01-01', 10);
    insert into habit_logs (habit_id, date, value) values ('${owner}', '2027-01-03', '{}');
    insert into day_status (date) values ('2027-01-03');
    insert into tasks (title, date) values ('t', '2027-01-03');
    insert into gym_weeks (week_start, pattern) values ('2027-01-02', 'A');
    insert into study_blocks (id, title, start_date, end_date) values ('${owner}', 'b', '2027-01-01', '2027-12-31');
    insert into study_topics (block_id, title) values ('${owner}', 'x');
    insert into study_logs (block_id, date, minutes) values ('${owner}', '2027-01-03', 60);
    insert into goals (id, title, category, type, deadline, habit_id) values ('${owner}', 'g', 'Study', 'habit', '2027-12-31', '${owner}');
    insert into milestones (goal_id, title) values ('${owner}', 'm');
    insert into weekly_reviews (week_start) values ('2027-01-02');
    insert into weights (date, kg) values ('2027-01-02', 70);
    insert into storage.objects values ('images', '${owner}/board.png');
  `)
}, 60_000)

const count = async (table: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n

describe('row level security', () => {
  it.each([...tables, 'storage.objects'])('%s: only the owner sees the rows', async (table) => {
    await as(owner)
    expect(await count(table)).toBe(1)
    await as(other)
    expect(await count(table)).toBe(0)
    await as(null)
    // signed-out visitors have no grant on the app tables at all
    if (table === 'storage.objects') expect(await count(table)).toBe(0)
    else await expect(count(table)).rejects.toThrow('permission denied')
  })

  it('stops a second user writing into the owner’s data', async () => {
    await as(other)
    await expect(db.exec(`insert into tasks (user_id, title, date) values ('${owner}', 'x', '2027-01-03')`)).rejects.toThrow()
    await expect(db.exec(`insert into habit_logs (habit_id, date, value) values ('${owner}', '2027-01-04', '{}')`)).rejects.toThrow()
    await expect(db.exec(`insert into storage.objects values ('images', '${owner}/x.png')`)).rejects.toThrow()
    await db.exec('delete from tasks; update habit_logs set value = \'{"done":true}\'')
    await as(owner)
    expect(await count('tasks')).toBe(1)
    expect(await count(`habit_logs where value = '{}'`)).toBe(1)
  })
})

describe('import_data', () => {
  const run = (payload: object) => db.query('select import_data($1::jsonb)', [JSON.stringify(payload)])

  it('replaces only the caller’s rows, in the tables given', async () => {
    await as(other)
    await run({ tasks: [{ title: 'mine', date: '2027-02-01', done: false }] })
    expect(await count('tasks')).toBe(1)
    await as(owner)
    expect(await count(`tasks where title = 't'`)).toBe(1)
    await run({ tasks: [{ title: 'new', date: '2027-02-01', done: true }], settings: { week_start: 0 } })
    expect(await count(`tasks where title = 'new'`)).toBe(1)
    expect(await count('tasks')).toBe(1)
    expect(await count('habit_logs')).toBe(1)
    expect(await count('settings where week_start = 0')).toBe(1)
  })

  it('changes nothing when any row is bad', async () => {
    await as(owner)
    await expect(run({ tasks: [], goals: [{ title: 'no category' }] })).rejects.toThrow()
    expect(await count('tasks')).toBe(1)
    expect(await count('goals')).toBe(1)
  })

  it('refuses signed-out visitors', async () => {
    await as(null)
    await expect(run({ tasks: [] })).rejects.toThrow('permission denied')
  })
})
