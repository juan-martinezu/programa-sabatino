import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  cancelInvitation,
  invite,
  loadMembers,
  removeMember,
  setRole,
  type Church,
  type Invitation,
  type Member,
} from '../lib/api.ts'

const ROLES: Record<Church['role'], string> = { admin: 'Administrador', editor: 'Editor' }

interface Props {
  churchId: string
  userId: string
}

export default function Members({ churchId, userId }: Props) {
  const [data, setData] = useState<{ members: Member[]; invitations: Invitation[] }>()
  const [email, setEmail] = useState('')
  const [role, setNewRole] = useState<Church['role']>('editor')
  const [error, setError] = useState('')

  const refresh = useCallback(
    () =>
      loadMembers(churchId)
        .then(setData)
        .catch((e: Error) => setError(e.message)),
    [churchId],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    }
    await refresh()
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await invite(churchId, { email, role })
      setEmail('')
    })
  }

  return (
    <section>
      <h2>Miembros</h2>
      <p>
        El administrador cambia cantos, servicios y miembros. El editor genera y guarda programas.
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p>Cargando…</p>}
      <ul className="list">
        {data?.members.map((m) => (
          <li key={m.user_id} className="row">
            <span className="grow">{m.email}</span>
            {m.user_id === userId ? (
              <span>{ROLES[m.role]} (tú)</span>
            ) : (
              <>
                <select
                  aria-label={`Rol de ${m.email}`}
                  value={m.role}
                  onChange={(e) =>
                    run(() => setRole(churchId, m.user_id, e.target.value as Church['role']))
                  }
                >
                  <option value="admin">{ROLES.admin}</option>
                  <option value="editor">{ROLES.editor}</option>
                </select>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm(`¿Quitar a ${m.email}?`)) {
                      void run(() => removeMember(churchId, m.user_id))
                    }
                  }}
                >
                  Quitar
                </button>
              </>
            )}
          </li>
        ))}
        {data?.invitations.map((i) => (
          <li key={i.email} className="row">
            <span className="grow">
              {i.email} <em>(invitado, {ROLES[i.role]})</em>
            </span>
            <button onClick={() => run(() => cancelInvitation(churchId, i.email))}>Cancelar</button>
          </li>
        ))}
      </ul>

      <form onSubmit={submit}>
        <h2>Invitar</h2>
        <label>
          Correo
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Rol
          <select value={role} onChange={(e) => setNewRole(e.target.value as Church['role'])}>
            <option value="editor">{ROLES.editor}</option>
            <option value="admin">{ROLES.admin}</option>
          </select>
        </label>
        <button className="primary">Invitar</button>
        <p>
          No se envía ningún aviso: comparte la dirección de la app y pide que entre con ese correo.
        </p>
      </form>
    </section>
  )
}
