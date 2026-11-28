# Programa Sabatino

Genera el programa del servicio sabatino (matutino y vespertino) a partir de un
catálogo de cantos, listo para copiar a WhatsApp.

- Cantos al azar por categoría; se pueden cambiar o buscar.
- Cada iglesia define sus servicios: partes, orden y cantidad de cantos.
- Historial de programas.
- Varias personas por iglesia (administradores y editores).

## Configurar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor** ejecuta, en orden y una sola vez cada uno:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_gestion.sql`
3. Copia `.env.example` a `.env.local` y pon la URL del proyecto y la clave
   *publishable*. Nunca la clave *secret*.
4. En **Authentication → URL Configuration** pon como *Site URL* la dirección de
   la app y agrega `http://localhost:5173` en *Redirect URLs*.
5. Deja activado **Confirm email** (las invitaciones dependen de ello).

### Correo para otras personas

El correo incluido en Supabase solo envía a los miembros del equipo del
proyecto y tiene un límite bajo. Para que otras personas puedan entrar,
configura un servidor propio en **Authentication → Emails → SMTP Settings**
(por ejemplo Brevo o Resend).

## Publicar en Netlify

1. En [netlify.com](https://netlify.com): **Add new project → Import from GitHub**
   y elige este repositorio.
2. Agrega las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y
   publica. La compilación ya está definida en `netlify.toml`.
3. Pon la dirección que te dé Netlify como *Site URL* en Supabase.

Cada cambio en `main` se publica solo.

## Desarrollo

```bash
npm install
npm run dev
```

| Comando | Qué hace |
| --- | --- |
| `npm test` | Pruebas |
| `npm run lint` | Revisión de código |
| `npm run build` | Compilación de producción |
| `npm run import -- archivo.xlsx` | Revisa un Excel de cantos y genera `data/songs.json` |
