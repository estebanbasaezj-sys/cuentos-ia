# Cuentos IA

App web (PWA) para que madres y padres generen cuentos personalizados para sus hijos con IA:
texto, ilustraciones y narración en audio. Next.js 14 (App Router), Tailwind CSS, NextAuth y
base de datos SQLite local o Turso (libSQL) en producción. Publicada en Vercel: **https://cuentos-ia-umber.vercel.app**.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm ci` | Instala dependencias desde el lockfile |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila para producción |
| `npm start` | Sirve la versión compilada |
| `npm run lint` | Revisa el código con ESLint |

## Configuración

Copia `.env.example` a `.env.local` y completa las claves:

| Variable | Uso |
|---|---|
| `OPENAI_API_KEY` | Texto del cuento y moderación |
| `REPLICATE_API_TOKEN` | Ilustraciones |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Sesiones |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Inicio de sesión con Google (opcional) |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Base de datos en producción (sin ellas usa SQLite en `data/`) |
| `BLOB_READ_WRITE_TOKEN` | Imágenes y audio en Vercel Blob (producción) |
| `NEXT_PUBLIC_APP_URL` | URL pública de la app |

## Publicación (GitHub + Vercel)

- Repositorio: `estebanbasaezj-sys/cuentos-ia` (público), rama de producción `master`.
- Vercel: proyecto `cuentos-ia` → https://cuentos-ia-umber.vercel.app. Cada push a `master` publica en producción;
  cada otra rama o pull request genera una vista previa.
- Vercel detecta Next.js y ejecuta `npm install` y `next build` con Node 24.
- Las vistas previas no tienen las claves (están solo en Production): sirven para revisar la interfaz, no para generar cuentos.
- Publicación manual de emergencia: `npx vercel@latest deploy --prod`. Sube según `.vercelignore`, que replica
  `.gitignore` para no subir secretos ni la base de datos local.
- Volver a una versión anterior: Vercel → Deployments → «Instant Rollback», o `npx vercel@latest rollback`.
- No se usa GitHub Pages.

### Datos e integraciones en Vercel

| Variable (Production) | Servicio |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Base de datos Turso (usuarios, cuentos, créditos) |
| `BLOB_READ_WRITE_TOKEN` (también Preview y Development) | Vercel Blob: imágenes y audio de los cuentos |
| `OPENAI_API_KEY`, `REPLICATE_API_TOKEN` | Texto, voz e ilustraciones |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME` | Sesiones y URL pública |
| `FAL_KEY` | Definida en Vercel, pero el código actual no la usa |

Los datos viven en Turso y en Blob, no en la publicación: publicar o volver atrás no los modifica.
Para cambiar una clave: Vercel → Settings → Environment Variables (o `vercel env add <NOMBRE> production --force`)
y volver a publicar.

## Organización

| Ruta | Contenido |
|---|---|
| `app/` | Páginas y rutas de API |
| `components/` | Componentes de interfaz |
| `lib/` | Autenticación, base de datos, IA, moderación, monetización, PDF |
| `docs/REQUERIMIENTOS.md` | Requerimiento funcional del MVP |
