# Cuentos IA

App web (PWA) para que madres y padres generen cuentos personalizados para sus hijos con IA:
texto, ilustraciones y narración en audio. Next.js 14 (App Router), Tailwind CSS, NextAuth y
base de datos SQLite local o Turso (libSQL) en producción. Publicada en Vercel (proyecto `cuentos-ia`).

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

## Organización

| Ruta | Contenido |
|---|---|
| `app/` | Páginas y rutas de API |
| `components/` | Componentes de interfaz |
| `lib/` | Autenticación, base de datos, IA, moderación, monetización, PDF |
| `docs/REQUERIMIENTOS.md` | Requerimiento funcional del MVP |
