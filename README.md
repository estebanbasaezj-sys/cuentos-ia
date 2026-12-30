# Cuentos IA

**Sofia**: app web (PWA) para que niños y familias inventen cuentos con IA. Se elige un personaje, un mundo y un
objeto mágico; la IA escribe, ilustra y narra el cuento. Next.js 14 (App Router), NextAuth y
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
| `OPENAI_API_KEY` | Texto, ilustraciones y narración |
| `SMTP_USER`, `SMTP_PASS` | Correo que envía los códigos para recuperar la contraseña (ver abajo) |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | Sesiones |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Inicio de sesión con Google (opcional) |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Base de datos en producción (sin ellas usa SQLite en `data/`) |
| `BLOB_READ_WRITE_TOKEN` | Imágenes y audio en Vercel Blob (producción) |
| `NEXT_PUBLIC_APP_URL` | URL pública de la app |
| `GUEST_STORIES_PER_DAY` | Tope diario de cuentos sin cuenta, en total (por defecto 200; `0` los desactiva) |

### Cuentos sin cuenta

Cualquiera puede crear hasta 3 cuentos al día por conexión sin registrarse. La IA escribe el texto y se usan las
ilustraciones de la casa, así que cuestan una fracción de centavo. Quedan en el navegador y, al crear una cuenta,
se pueden guardar en ella. El apodo y las palabras mágicas nunca se envían a la IA.

### Protagonista con foto

Con cuenta, una persona adulta puede subir una foto del niño o la niña y la IA la convierte en un personaje
(`app/api/avatars`). La foto se reduce en el navegador, la revisa el moderador de OpenAI y solo vive durante esa
petición: no se guarda ni se registra. Se guarda el dibujo y una descripción para mantenerlo igual en todas las
páginas. Límites en `AVATAR_LIMITS` (`lib/monetization.ts`): 3 por día y 6 guardados.

### Lector

El libro se hojea (`components/sofia/FlipBook.tsx`): abierto muestra el dibujo y su texto juntos; en celular, una
página con el dibujo arriba. Se abre apenas el texto está escrito y cada ilustración aparece cuando la IA la termina.

### Correo de recuperación de contraseña

Por defecto usa Gmail (`smtp.gmail.com:465`): `SMTP_USER` es la cuenta y `SMTP_PASS` una
[contraseña de aplicación](https://myaccount.google.com/apppasswords), no la clave normal de la cuenta.
Para otro proveedor: `SMTP_HOST`, `SMTP_PORT` y `EMAIL_FROM`. Sin estas variables la app avisa que el
envío no está disponible; los códigos nunca se escriben en los registros.

### Modelos de OpenAI

Están en `lib/openai.ts` y se pueden cambiar sin tocar código con `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_MODEL` y
`OPENAI_AUDIO_MODEL`. OpenAI retira modelos con frecuencia: si las imágenes, el texto o la voz dejan de
funcionar, revisa primero la [lista de retiros](https://developers.openai.com/api/docs/deprecations).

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
| `OPENAI_API_KEY` | Texto, voz e ilustraciones |
| `SMTP_USER`, `SMTP_PASS` | Correo para recuperar contraseñas |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME` | Sesiones y URL pública |
| `FAL_KEY`, `REPLICATE_API_TOKEN` | Definidas en Vercel, pero el código actual no las usa |

Los datos viven en Turso y en Blob, no en la publicación: publicar o volver atrás no los modifica.
Para cambiar una clave: Vercel → Settings → Environment Variables (o `vercel env add <NOMBRE> production --force`)
y volver a publicar.

## Organización

| Ruta | Contenido |
|---|---|
| `app/` | Páginas y rutas de API. `globals.css` es todo el sistema visual de Sofia |
| `components/sofia/` | Interfaz: `SofiaProvider` (estado y creación), ventana única, creador, lector, narración, estantes |
| `components/account/` | Pantallas de ingreso y registro |
| `lib/catalog.ts` | Personajes, mundos, objetos, largos y los cuentos de portada |
| `lib/story-cast.ts`, `lib/prompts.ts` | Cómo se describe cada personaje y mundo a la IA |
| `lib/` | Autenticación, base de datos, IA, moderación, monetización, PDF |
| `public/art/`, `public/fonts/`, `public/voz/` | Ilustraciones, tipografías (Fredoka y Nunito, OFL) y narración de portada |
| `scripts/generate-icons.js` | Regenera los íconos de la app desde el logotipo |
| `docs/REQUERIMIENTOS.md` | Requerimiento funcional del MVP |
