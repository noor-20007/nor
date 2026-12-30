// Runs the migrations on an in-process Postgres with a minimal stand-in for Supabase's
// auth and storage schemas, then checks that one user can never reach another's rows.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const owner = '00000000-0000-0000-0000-00000000000a'
const other = '00000000-0000-0000-0000-00000000000b'
const tables = ['settings', 'habits', 'habit_versions', 'habit_logs', 'day_status', 'tasks']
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
  await db.exec(readFileSync(new URL('../migrations/0001_phase1.sql', import.meta.url), 'utf8'))
  await db.exec(`
    grant usage on schema public, auth, storage to anon, authenticated;
    grant all on all tables in schema public, storage to anon, authenticated;
  `)
  await as(owner)
  await db.exec(`
    insert into settings default values;
    insert into habits (id, key, name, kind) values ('${owner}', 'wake', 'w', 'wake');
    insert into habit_versions (habit_id, effective_from, weight) values ('${owner}', '2000-01-01', 10);
    insert into habit_logs (habit_id, date, value) values ('${owner}', '2027-01-03', '{}');
    insert into day_status (date) values ('2027-01-03');
    insert into tasks (title, date) values ('t', '2027-01-03');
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
    expect(await count(table)).toBe(0)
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
