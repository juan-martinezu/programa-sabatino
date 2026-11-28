import { useState, type FormEvent } from 'react'
import { createChurch } from '../lib/api.ts'

export default function ChurchSetup({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    try {
      await createChurch(name.trim())
      onCreated()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>Crea tu iglesia</h2>
      <label>
        Nombre
        <input required pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="primary" disabled={busy}>
        {busy ? 'Creando…' : 'Crear'}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  )
}
