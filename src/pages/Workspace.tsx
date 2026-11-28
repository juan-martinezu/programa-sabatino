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
import ImportSongs from './ImportSongs.tsx'

interface Data {
  songs: Song[]
  templates: StoredTemplate[]
}

async function loadData(church: Church): Promise<Data> {
  if (church.role === 'admin') await ensureDefaults(church.id)
  const [songs, templates] = await Promise.all([loadSongs(church.id), loadTemplates(church.id)])
  return { songs, templates }
}

// Una sola carga a la vez por iglesia, para no crear las plantillas dos veces.
const pending = new Map<string, Promise<Data>>()
function loadOnce(church: Church) {
  let promise = pending.get(church.id)
  if (!promise) {
    promise = loadData(church).finally(() => pending.delete(church.id))
    pending.set(church.id, promise)
  }
  return promise
}

export default function Workspace({ church }: { church: Church }) {
  const [data, setData] = useState<Data>()
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    loadOnce(church)
      .then(setData)
      .catch((e: Error) => setError(e.message))
  }, [church])

  useEffect(refresh, [refresh])

  if (error) return <p className="error">{error}</p>
  if (!data) return <p>Cargando cantos…</p>
  if (data.songs.length === 0) {
    return church.role === 'admin' ? (
      <ImportSongs churchId={church.id} onImported={refresh} />
    ) : (
      <p>El administrador todavía no ha cargado los cantos.</p>
    )
  }
  return <Generate churchId={church.id} songs={data.songs} templates={data.templates} />
}
