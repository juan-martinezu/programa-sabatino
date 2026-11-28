import { DEFAULT_TEMPLATES } from './defaultTemplates.ts'
import { toSongRows, toTemplatePart, type PartRecord } from './rows.ts'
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
 * Deja una iglesia nueva con las categorías y las plantillas iniciales.
 * No toca las plantillas si la iglesia ya tiene alguna.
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
  const existing = check(
    await db().from('templates').select('id').eq('church_id', churchId).limit(1),
  )
  if (existing?.length) return
  for (const template of DEFAULT_TEMPLATES) {
    await saveTemplate(churchId, { ...template, id: crypto.randomUUID() })
  }
}

export async function saveTemplate(churchId: string, template: StoredTemplate): Promise<void> {
  check(
    await db().rpc('save_template', {
      template: template.id,
      church: churchId,
      template_name: template.name,
      template_title: template.title,
      parts: template.parts,
    }),
  )
}

export async function deleteTemplate(id: string): Promise<void> {
  check(await db().from('templates').delete().eq('id', id))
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

/** Agrega cantos al catálogo. Si algo falla, no queda nada a medias. */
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
    // de a pocos: los ids van en la dirección de la petición
    for (let i = 0; i < rows.songs.length; i += 100) {
      await db()
        .from('songs')
        .delete()
        .in(
          'id',
          rows.songs.slice(i, i + 100).map((s) => s.id),
        )
    }
    throw error
  }
}

export async function saveSong(churchId: string, song: Song): Promise<void> {
  check(
    await db().rpc('save_song', {
      song: song.id,
      church: churchId,
      song_section: song.section,
      song_number: song.number,
      song_title: song.title,
      category_keys: song.categories,
    }),
  )
}

export async function deleteSong(id: string): Promise<void> {
  check(await db().from('songs').delete().eq('id', id))
}

export interface SavedProgram {
  id: string
  date: string
  program: Program
}

export async function loadPrograms(churchId: string): Promise<SavedProgram[]> {
  const rows = check(
    await db()
      .from('programs')
      .select('id, service_date, content')
      .eq('church_id', churchId)
      .order('service_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100),
  )
  return (rows ?? []).map((r) => ({
    id: r.id as string,
    date: r.service_date as string,
    program: r.content as Program,
  }))
}

/** Crea el programa, o lo actualiza si se pasa su id. Devuelve el id. */
export async function saveProgram(
  churchId: string,
  templateId: string | null,
  date: string,
  program: Program,
  id?: string,
): Promise<string> {
  const row = { service_date: date, content: program }
  const query = id
    ? db().from('programs').update(row).eq('id', id)
    : db()
        .from('programs')
        .insert({ ...row, church_id: churchId, template_id: templateId })
  const saved = check(await query.select('id').single())
  return saved!.id as string
}

export async function deleteProgram(id: string): Promise<void> {
  check(await db().from('programs').delete().eq('id', id))
}

export interface Member {
  user_id: string
  email: string
  role: Church['role']
}

export interface Invitation {
  email: string
  role: Church['role']
}

/** Falso si aún no se ejecutó la migración 002 en Supabase. */
export async function acceptInvitations(): Promise<boolean> {
  const { error } = await db().rpc('accept_invitations')
  if (error?.code === 'PGRST202') return false
  if (error) throw new Error(error.message)
  return true
}

export async function loadMembers(churchId: string) {
  const [members, invitations] = await Promise.all([
    db().rpc('list_members', { church: churchId }),
    db().from('invitations').select('email, role').eq('church_id', churchId).order('email'),
  ])
  return {
    members: check(members) as Member[],
    invitations: check(invitations) as Invitation[],
  }
}

export async function invite(churchId: string, { email, role }: Invitation): Promise<void> {
  check(
    await db()
      .from('invitations')
      .upsert({ church_id: churchId, email: email.trim().toLowerCase(), role }),
  )
}

export async function cancelInvitation(churchId: string, email: string): Promise<void> {
  check(await db().from('invitations').delete().eq('church_id', churchId).eq('email', email))
}

export async function setRole(churchId: string, userId: string, role: Church['role']) {
  check(
    await db().from('members').update({ role }).eq('church_id', churchId).eq('user_id', userId),
  )
}

export async function removeMember(churchId: string, userId: string): Promise<void> {
  check(await db().from('members').delete().eq('church_id', churchId).eq('user_id', userId))
}
