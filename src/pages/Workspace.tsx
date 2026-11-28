import { useCallback, useEffect, useState } from 'react'
import {
  ensureDefaults,
  loadSongs,
  loadTemplates,
  type Church,
  type StoredTemplate,
} from '../lib/api.ts'
import type { Song } from '../lib/types.ts'
import Generate from './Generate.tsx'
import History from './History.tsx'
import ImportSongs from './ImportSongs.tsx'
import Members from './Members.tsx'
import Songs from './Songs.tsx'
import Templates from './Templates.tsx'

interface Data {
  songs: Song[]
  templates: StoredTemplate[]
}

async function loadData(church: Church): Promise<Data> {
  if (church.role === 'admin') await ensureDefaults(church.id)
  const [songs, templates] = await Promise.all([loadSongs(church.id), loadTemplates(church.id)])
  return { songs, templates }
}

// La primera carga se comparte, para no crear las plantillas iniciales dos veces.
const pending = new Map<string, Promise<Data>>()
function loadFirst(church: Church) {
  let promise = pending.get(church.id)
  if (!promise) {
    promise = loadData(church).finally(() => pending.delete(church.id))
    pending.set(church.id, promise)
  }
  return promise
}

const TABS = [
  { id: 'generate', label: 'Generar', adminOnly: false },
  { id: 'history', label: 'Historial', adminOnly: false },
  { id: 'templates', label: 'Servicios', adminOnly: true },
  { id: 'songs', label: 'Cantos', adminOnly: true },
  { id: 'members', label: 'Miembros', adminOnly: true },
] as const

type Tab = (typeof TABS)[number]['id']

interface Props {
  church: Church
  userId: string
}

export default function Workspace({ church, userId }: Props) {
  const [data, setData] = useState<Data>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('generate')
  /** pestañas ya abiertas: se ocultan sin desmontar, para no perder lo escrito */
  const [visited, setVisited] = useState<ReadonlySet<Tab>>(new Set(['generate']))

  const show = useCallback((load: Promise<Data>) => {
    load
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => show(loadFirst(church)), [church, show])
  const refresh = () => show(loadData(church))

  if (!data) return error ? <p className="error">{error}</p> : <p>Cargando cantos…</p>
  if (data.songs.length === 0 && church.role !== 'admin') {
    return <p>El administrador todavía no ha cargado los cantos.</p>
  }
  if (data.songs.length === 0) {
    return <ImportSongs churchId={church.id} existing={data.songs} onImported={refresh} />
  }

  function open(next: Tab) {
    setTab(next)
    setVisited(new Set([...visited, next]))
  }

  const props = { churchId: church.id, ...data }

  return (
    <>
      <nav>
        {TABS.filter((t) => !t.adminOnly || church.role === 'admin').map((t) => (
          <button
            key={t.id}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => open(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {error && <p className="error">{error}</p>}
      <div hidden={tab !== 'generate'}>
        <Generate {...props} />
      </div>
      {tab === 'history' && <History {...props} />}
      {visited.has('templates') && (
        <div hidden={tab !== 'templates'}>
          <Templates {...props} onChanged={refresh} />
        </div>
      )}
      {visited.has('songs') && (
        <div hidden={tab !== 'songs'}>
          <Songs {...props} onChanged={refresh} />
        </div>
      )}
      {tab === 'members' && <Members churchId={church.id} userId={userId} />}
    </>
  )
}
