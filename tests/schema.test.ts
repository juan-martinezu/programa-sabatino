import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

// Imitación mínima de lo que Supabase ya trae.
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
`

const ANA = '00000000-0000-0000-0000-00000000000a'
const BETO = '00000000-0000-0000-0000-00000000000b'
const CARO = '00000000-0000-0000-0000-00000000000c'

describe('esquema y RLS', () => {
  let db: PGlite
  let churchA: string
  let churchB: string
  let songA: string
  let categoryB: string

  const as = async (user: string) => {
    await db.exec(`reset role; set test.uid = '${user}'; set role authenticated;`)
  }
  const one = async (sql: string, params: unknown[] = []) =>
    (await db.query<{ id: string }>(sql, params)).rows[0]?.id

  beforeAll(async () => {
    db = new PGlite()
    await db.exec(SUPABASE_STUB)
    await db.exec(await readFile('supabase/migrations/001_schema.sql', 'utf8'))
    await db.exec(`insert into auth.users values ('${ANA}'), ('${BETO}'), ('${CARO}')`)

    await as(ANA)
    churchA = (await one(`select public.create_church('A') as id`))!
    songA = (await one(
      `insert into songs (church_id, section, number, title) values ($1, 'himnario', 1, 'Uno') returning id`,
      [churchA],
    ))!
    await db.query(`insert into members values ($1, $2, 'editor')`, [churchA, CARO])

    await as(BETO)
    churchB = (await one(`select public.create_church('B') as id`))!
    categoryB = (await one(
      `insert into categories (church_id, key, label) values ($1, 'x', 'X') returning id`,
      [churchB],
    ))!
  }, 60_000)

  it('otra iglesia no ve ni escribe datos ajenos', async () => {
    await as(BETO)
    expect((await db.query('select * from songs')).rows).toHaveLength(0)
    expect((await db.query('select * from churches')).rows).toHaveLength(1)
    await expect(
      db.query(`insert into songs (church_id, section, title) values ($1, 'otros', 'z')`, [churchA]),
    ).rejects.toThrow(/row-level security/)
    await expect(
      db.query(`insert into members values ($1, $2, 'admin')`, [churchA, BETO]),
    ).rejects.toThrow(/row-level security/)
  })

  it('no permite cruzar un canto de una iglesia con categoría de otra', async () => {
    await as(BETO)
    await expect(
      db.query(`insert into song_categories values ($1, $2, $3)`, [churchB, songA, categoryB]),
    ).rejects.toThrow(/foreign key/)
  })

  it('un editor guarda programas pero no cambia el catálogo', async () => {
    await as(CARO)
    expect((await db.query('select * from songs')).rows).toHaveLength(1)
    await db.query(
      `insert into programs (church_id, service_date, content) values ($1, '2026-11-28', '{}')`,
      [churchA],
    )
    expect((await db.query('update songs set title = $1 returning id', ['Otro'])).rows).toHaveLength(0)
    await expect(
      db.query(`insert into songs (church_id, section, title) values ($1, 'otros', 'z')`, [churchA]),
    ).rejects.toThrow(/row-level security/)
  })

  it('sin sesión no hay acceso', async () => {
    await db.exec(`reset role; set test.uid = ''; set role anon;`)
    await expect(db.query('select * from songs')).rejects.toThrow(/permission denied/)
    await expect(db.query(`select public.create_church('C')`)).rejects.toThrow(/permission denied/)
  })

  it('borrar la iglesia borra sus datos', async () => {
    await as(ANA)
    await db.query('delete from churches where id = $1', [churchA])
    await db.exec('reset role')
    expect((await db.query('select * from songs')).rows).toHaveLength(0)
  })
})
