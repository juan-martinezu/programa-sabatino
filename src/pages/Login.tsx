import { useState, type FormEvent } from 'react'
import { db } from '../lib/supabase.ts'

export default function Login() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function send(event: FormEvent) {
    event.preventDefault()
    setStatus('sending')
    setError('')
    const { error } = await db().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    if (error) setError(error.message)
    setStatus(error ? 'idle' : 'sent')
  }

  return (
    <main>
      <h1>Programa Sabatino</h1>
      {status === 'sent' ? (
        <p>
          Revisa tu correo <strong>{email}</strong> y abre el enlace en este mismo dispositivo.
        </p>
      ) : (
        <form onSubmit={send}>
          <label>
            Tu correo
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="primary" disabled={status === 'sending'}>
            {status === 'sending' ? 'Enviando…' : 'Enviarme el enlace de acceso'}
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </main>
  )
}
