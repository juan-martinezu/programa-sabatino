import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { acceptInvitations, listChurches, type Church } from './lib/api.ts'
import { supabase } from './lib/supabase.ts'
import ChurchSetup from './pages/ChurchSetup.tsx'
import Login from './pages/Login.tsx'
import Workspace from './pages/Workspace.tsx'

export default function App() {
  // undefined = todavía cargando
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) {
    return (
      <main>
        <h1>Programa Sabatino</h1>
        <p className="error">
          Faltan los datos de Supabase en <code>.env.local</code>.
        </p>
      </main>
    )
  }
  if (session === undefined) return <main>Cargando…</main>
  if (!session) return <Login />
  return <Churches key={session.user.id} userId={session.user.id} />
}

function Churches({ userId }: { userId: string }) {
  const [churches, setChurches] = useState<Church[]>()
  const [selected, setSelected] = useState('')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [outdated, setOutdated] = useState(false)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    acceptInvitations()
      .then((ready) => {
        setOutdated(!ready)
        return listChurches(userId)
      })
      .then(setChurches)
      .catch((e: Error) => setError(e.message))
  }, [userId, reload])

  function created() {
    setCreating(false)
    setReload((n) => n + 1)
  }

  const church = churches?.find((c) => c.id === selected) ?? churches?.[0]

  return (
    <main>
      <header>
        <h1>Programa Sabatino</h1>
        <button className="link" onClick={() => supabase?.auth.signOut()}>
          Salir
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {!churches && !error && <p>Cargando…</p>}
      {outdated && (
        <p className="error">
          Falta actualizar la base de datos: ejecuta <code>002_gestion.sql</code> en el SQL Editor
          de Supabase.
        </p>
      )}
      {churches && churches.length > 1 && (
        <label>
          Iglesia
          <select value={church?.id} onChange={(e) => setSelected(e.target.value)}>
            {churches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {churches?.length === 0 && <ChurchSetup onCreated={created} />}
      {church && <Workspace key={church.id} church={church} userId={userId} />}
      {church && (
        <footer>
          {creating ? (
            <ChurchSetup onCreated={created} />
          ) : (
            <button className="link" onClick={() => setCreating(true)}>
              Crear otra iglesia
            </button>
          )}
        </footer>
      )}
    </main>
  )
}
