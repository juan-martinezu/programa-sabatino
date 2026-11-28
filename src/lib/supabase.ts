import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/** null si faltan las variables en .env.local */
export const supabase = url && key ? createClient(url, key) : null

/** El cliente, cuando ya se comprobó (en App) que está configurado. */
export function db() {
  if (!supabase) throw new Error('Supabase no está configurado')
  return supabase
}
