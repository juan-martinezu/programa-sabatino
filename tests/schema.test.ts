import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_TEMPLATES } from '../src/lib/defaultTemplates.ts'
import { toTemplatePart, type PartRecord } from '../src/lib/rows.ts'
import { CATEGORIES } from '../src/lib/types.ts'

// Imitación mínima de lo que Supabase ya trae.
const SUPABASE_STUB = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
`

const ANA = '00000000-0000-0000-0000-00000000000a'
const BETO = '00000000-0000-0000-0000-00000000000b'
const CARO = '00000000-0000-0000-0000-00000000000c'
const DANI = '00000000-0000-0000-0000-00000000000d'
const EVA = '00000000-0000-0000-0000-00000000000e'
const TEMPLATE = '00000000-0000-0000-0000-0000000000f1'
const SONG = '00000000-0000-0000-0000-0000000000f2'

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
    await db.exec(await readFile('supabase/migrations/002_gestion.sql', 'utf8'))
    await db.exec(`insert into auth.users values
      ('${ANA}', 'ana@ejemplo.test', now()),
      ('${BETO}', 'beto@ejemplo.test', now()),
      ('${CARO}', 'caro@ejemplo.test', now()),
      ('${DANI}', 'Dani@Ejemplo.test', now()),
      ('${EVA}', 'eva@ejemplo.test', null)`)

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

  const saveTemplate = (church: string, keys: (string | null)[]) =>
    db.query(`select save_template($1, $2, 'N', 'T', $3)`, [
      TEMPLATE,
      church,
      JSON.stringify(
        keys.map((categoryKey, i) => ({
          heading: `P${i}`,
          categoryKey,
          songCount: categoryKey ? 2 : 0,
          showLeader: true,
          fixedLines: ['a', 'b'],
        })),
      ),
    ])

  it('save_template reemplaza las partes en orden y es atómico', async () => {
    await as(BETO)
    await saveTemplate(churchB, ['x', null])
    await saveTemplate(churchB, [null, 'x'])
    const parts = () =>
      db.query('select heading, category_id, fixed_lines from template_parts order by position')
    expect((await parts()).rows).toEqual([
      { heading: 'P0', category_id: null, fixed_lines: ['a', 'b'] },
      { heading: 'P1', category_id: categoryB, fixed_lines: ['a', 'b'] },
    ])
    await expect(saveTemplate(churchB, ['no-existe'])).rejects.toThrow(/desconocida/)
    expect((await parts()).rows).toHaveLength(2)
  })

  it('las plantillas iniciales se guardan y se leen igual', async () => {
    await as(BETO)
    for (const { key } of CATEGORIES) {
      await db.query('insert into categories (church_id, key, label) values ($1, $2, $2)', [
        churchB,
        key,
      ])
    }
    for (const template of DEFAULT_TEMPLATES) {
      await db.query('select save_template($1, $2, $3, $4, $5)', [
        TEMPLATE,
        churchB,
        template.name,
        template.title,
        JSON.stringify(template.parts),
      ])
      const { rows } = await db.query<PartRecord>(
        `select p.*, case when c.key is null then null else json_build_object('key', c.key) end
           as categories
         from template_parts p left join categories c on c.id = p.category_id
         where p.template_id = $1 order by position`,
        [TEMPLATE],
      )
      expect(rows.map(toTemplatePart)).toEqual(template.parts)
    }
  })

  it('solo un administrador de la iglesia guarda plantillas y cantos', async () => {
    const saveSong = (church: string) =>
      db.query(`select save_song($1, $2, 'ac', 3, 'C', array['x'])`, [SONG, church])
    await as(CARO)
    await expect(saveTemplate(churchA, [null])).rejects.toThrow(/row-level security/)
    await expect(saveSong(churchA)).rejects.toThrow(/row-level security/)
    await as(BETO)
    await saveSong(churchB)
    await saveSong(churchB)
    expect((await db.query('select * from song_categories')).rows).toHaveLength(1)
    await as(ANA)
    await expect(saveSong(churchA)).rejects.toThrow(/row-level security/)
    await expect(saveTemplate(churchA, [null])).rejects.toThrow(/row-level security/)
  })

  it('acepta invitaciones solo con correo confirmado', async () => {
    await as(ANA)
    await db.query(
      `insert into invitations (church_id, email, role) values
        ($1, 'dani@ejemplo.test', 'editor'), ($1, 'eva@ejemplo.test', 'editor')`,
      [churchA],
    )
    await as(EVA)
    expect((await db.query('select accept_invitations() as n')).rows).toEqual([{ n: 0 }])
    expect((await db.query('select * from invitations')).rows).toHaveLength(0)
    await as(DANI)
    expect((await db.query('select accept_invitations() as n')).rows).toEqual([{ n: 1 }])
    expect((await db.query('select * from churches')).rows).toHaveLength(1)
    expect((await db.query('select * from list_members($1)', [churchA])).rows).toHaveLength(0)
    await as(ANA)
    expect((await db.query('select * from list_members($1)', [churchA])).rows).toHaveLength(3)
  })

  it('no permite dejar una iglesia sin administrador', async () => {
    await as(ANA)
    await expect(db.query('delete from members where user_id = $1', [ANA])).rejects.toThrow(
      /al menos un administrador/,
    )
    await expect(
      db.query(`update members set role = 'editor' where user_id = $1`, [ANA]),
    ).rejects.toThrow(/al menos un administrador/)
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
    expect((await db.query('select * from songs where church_id = $1', [churchA])).rows).toHaveLength(0)
  })
})
