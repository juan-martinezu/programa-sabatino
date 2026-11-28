import { DEFAULT_TEMPLATES } from './defaultTemplates.ts'
import { toPartRows, toSongRows, toTemplatePart, type PartRecord } from './rows.ts'
import { db } from './supabase.ts'
import { CATEGORIES, type Program, type Song, type Template } from './types.ts'

export interface Church {
  id: string
  name: string
  role: 'admin' | 'editor'
}

export type StoredTemplate = Template & { id: string }

/** Supabase devuelve como máximo 1000 filas por consulta. */
const PAGE = 1000
const BATCH = 500

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

export async function listChurches(userId: string): Promise<Church[]> {
  const rows = check(
    await db().from('members').select('role, churches(id, name)').eq('user_id', userId),
  )
  return (rows as unknown as { role: Church['role']; churches: { id: string; name: string } }[]).map(
    (r) => ({ ...r.churches, role: r.role }),
  )
}

export async function createChurch(name: string): Promise<void> {
  check(await db().rpc('create_church', { church_name: name }))
}

async function categoryIds(churchId: string): Promise<Map<string, string>> {
  const rows = check(await db().from('categories').select('id, key').eq('church_id', churchId))
  return new Map((rows ?? []).map((r) => [r.key as string, r.id as string]))
}

/**
 * Crea las categorías y las plantillas iniciales que falten.
 * Se puede repetir sin duplicar nada.
 */
export async function ensureDefaults(churchId: string): Promise<void> {
  check(
    await db()
      .from('categories')
      .upsert(
        CATEGORIES.map((c) => ({ church_id: churchId, key: c.key, label: c.label })),
        { onConflict: 'church_id,key', ignoreDuplicates: true },
      ),
  )
  const existing = check(await db().from('templates').select('name').eq('church_id', churchId))
  const names = new Set((existing ?? []).map((t) => t.name))
  const ids = await categoryIds(churchId)

  for (const template of DEFAULT_TEMPLATES.filter((t) => !names.has(t.name))) {
    const id = crypto.randomUUID()
    check(
      await db()
        .from('templates')
        .insert({ id, church_id: churchId, name: template.name, title: template.title }),
    )
    const { error } = await db()
      .from('template_parts')
      .insert(toPartRows(template, churchId, id, ids))
    if (error) {
      // sin partes la plantilla no sirve: se borra para poder reintentar
      await db().from('templates').delete().eq('id', id)
      throw new Error(error.message)
    }
  }
}

export async function loadTemplates(churchId: string): Promise<StoredTemplate[]> {
  const rows = check(
    await db()
      .from('templates')
      .select(
        'id, name, title, template_parts(position, heading, song_count, show_leader, fixed_lines, categories(key))',
      )
      .eq('church_id', churchId)
      .order('name'),
  )
  return (
    rows as unknown as { id: string; name: string; title: string; template_parts: PartRecord[] }[]
  ).map((t) => ({
    id: t.id,
    name: t.name,
    title: t.title,
    parts: t.template_parts.sort((a, b) => a.position - b.position).map(toTemplatePart),
  }))
}

export async function loadSongs(churchId: string): Promise<Song[]> {
  const songs: Song[] = []
  for (let from = 0; ; from += PAGE) {
    const rows = check(
      await db()
        .from('songs')
        .select('id, section, number, title, song_categories(categories(key))')
        .eq('church_id', churchId)
        .order('id')
        .range(from, from + PAGE - 1),
    ) as unknown as (Omit<Song, 'categories'> & {
      song_categories: { categories: { key: string } }[]
    })[]
    songs.push(
      ...rows.map(({ song_categories, ...song }) => ({
        ...song,
        categories: song_categories.map((l) => l.categories.key),
      })),
    )
    if (rows.length < PAGE) return songs
  }
}

/** Carga el catálogo en una iglesia que aún no tiene cantos. */
export async function importSongs(churchId: string, parsed: Song[]): Promise<void> {
  const rows = toSongRows(parsed, churchId, await categoryIds(churchId), () => crypto.randomUUID())
  try {
    for (let i = 0; i < rows.songs.length; i += BATCH) {
      check(await db().from('songs').insert(rows.songs.slice(i, i + BATCH)))
    }
    for (let i = 0; i < rows.links.length; i += BATCH) {
      check(await db().from('song_categories').insert(rows.links.slice(i, i + BATCH)))
    }
  } catch (error) {
    // deshacer lo insertado para no dejar un catálogo a medias
    await db()
      .from('songs')
      .delete()
      .eq('church_id', churchId)
    throw error
  }
}

export async function saveProgram(
  churchId: string,
  templateId: string,
  date: string,
  program: Program,
): Promise<void> {
  check(
    await db()
      .from('programs')
      .insert({ church_id: churchId, template_id: templateId, service_date: date, content: program }),
  )
}
