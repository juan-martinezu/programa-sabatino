import { useState, type ChangeEvent } from 'react'
import { importSongs } from '../lib/api.ts'
import { parseSongRows } from '../lib/importSongs.ts'
import type { Song } from '../lib/types.ts'

interface Props {
  churchId: string
  onImported: () => void
}

export default function ImportSongs({ churchId, onImported }: Props) {
  const [songs, setSongs] = useState<Song[]>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setSongs(undefined)
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const parsed = parseSongRows(await readSheet(file))
      if (parsed.length === 0) throw new Error('El archivo no tiene cantos')
      setSongs(parsed)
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
      onImported()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <section>
      <h2>Cargar cantos</h2>
      <p>Elige el Excel de clasificación de cantos (.xlsx).</p>
      <input type="file" accept=".xlsx" onChange={read} disabled={busy} />
      {songs && (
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
