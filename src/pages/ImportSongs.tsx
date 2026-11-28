import { useState, type ChangeEvent } from 'react'
import { importSongs } from '../lib/api.ts'
import { newSongs, parseCsv } from '../lib/editing.ts'
import { parseSongRows } from '../lib/importSongs.ts'
import type { Song } from '../lib/types.ts'

interface Props {
  churchId: string
  existing: Song[]
  onImported: () => void
}

async function readRows(file: File): Promise<unknown[][]> {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    const { readSheet } = await import('read-excel-file/browser')
    return readSheet(file)
  }
  const bytes = await file.arrayBuffer()
  try {
    return parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    // Excel en Windows suele guardar CSV sin UTF-8
    return parseCsv(new TextDecoder('windows-1252').decode(bytes))
  }
}

export default function ImportSongs({ churchId, existing, onImported }: Props) {
  /** cantos del archivo que faltan en el catálogo */
  const [songs, setSongs] = useState<Song[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setSongs(undefined)
    try {
      const parsed = parseSongRows(await readRows(file))
      if (parsed.length === 0) throw new Error('El archivo no tiene cantos')
      setSongs(newSongs(parsed, existing))
    } catch (e) {
      setError(`No se pudo leer el archivo: ${(e as Error).message}`)
    }
  }

  async function upload() {
    if (!songs) return
    setBusy(true)
    setError('')
    try {
      await importSongs(churchId, songs)
      setSongs(undefined)
      onImported()
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <section>
      <h2>Cargar cantos desde archivo</h2>
      <p>Excel de clasificación (.xlsx) o CSV con las mismas columnas. Solo se agregan los nuevos.</p>
      <input type="file" accept=".xlsx,.csv" onChange={read} disabled={busy} />
      {songs?.length === 0 && <p>Todos los cantos del archivo ya están en el catálogo.</p>}
      {songs && songs.length > 0 && (
        <p>
          <button className="primary" onClick={upload} disabled={busy}>
            {busy ? 'Subiendo…' : `Subir ${songs.length} cantos`}
          </button>
        </p>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  )
}
