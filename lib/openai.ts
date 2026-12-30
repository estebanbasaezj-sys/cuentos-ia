import OpenAI, { toFile } from 'openai';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { buildSofiaStoryPrompt, buildStoryPrompt } from './prompts';
import { SOFIA_STYLE } from './story-cast';
import { saveMedia } from './storage';
import { moderateText } from './moderation';
import { PAGES_PER_LENGTH, type ImageQuality } from './monetization';

// Modelos vigentes a diciembre de 2026. Antes de cambiarlos, revisar
// https://developers.openai.com/api/docs/deprecations
const TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || 'gpt-6-luna';
const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare';
const AUDIO_MODEL = process.env.OPENAI_AUDIO_MODEL || 'gpt-audio-1.5';

let client: OpenAI | undefined;
function getOpenAI() {
  // El SDK reintenta solo los 429 y 5xx, respetando Retry-After.
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 4, timeout: 120_000 });
  return client;
}

// ==================== Texto ====================

const storyResultSchema = z.object({
  titulo: z.string().min(1),
  personajes: z
    .array(
      z.object({
        nombre: z.string(),
        descripcion_visual: z.string(),
        edad_estimada: z.string().nullish(),
        genero: z.string().nullish(),
      })
    )
    .nullish(),
  paginas: z
    .array(z.object({ texto: z.string().min(1), descripcion_escena: z.string().min(1) }))
    .min(1),
});

export type StoryResult = z.infer<typeof storyResultSchema>;

async function writeStory(prompt: string, pageCount: number): Promise<StoryResult> {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const response = await getOpenAI().chat.completions.create({
      model: TEXT_MODEL,
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
      max_completion_tokens: 8000,
      messages: [
        {
          role: 'system',
          content: 'Eres un escritor de cuentos infantiles. Responde SOLO con JSON válido, sin markdown ni bloques de código.',
        },
        { role: 'user', content: prompt },
      ],
    });

    try {
      const story = storyResultSchema.parse(JSON.parse(response.choices[0]?.message?.content || ''));
      if (story.paginas.length < pageCount) throw new Error(`faltan páginas (${story.paginas.length}/${pageCount})`);
      return { ...story, paginas: story.paginas.slice(0, pageCount) };
    } catch (err) {
      console.error(`[Texto] Respuesta inválida (intento ${attempt}/2):`, (err as Error).message);
    }
  }
  throw new Error('No se pudo escribir el cuento. Intenta de nuevo.');
}

export async function generateStoryText(params: {
  childName: string;
  ageGroup: string;
  theme: string;
  tone: string;
  length: string;
  traits?: { mascota?: string; colorFavorito?: string };
}): Promise<StoryResult> {
  const pageCount = PAGES_PER_LENGTH[params.length] || 4;
  return writeStory(buildStoryPrompt({ ...params, pageCount }), pageCount);
}

/** Cuento del creador de Sofia. El texto trae las marcas {HEROE} y {FRASE} sin reemplazar. */
export async function generateSofiaStory(
  params: Omit<Parameters<typeof buildSofiaStoryPrompt>[0], 'pageCount'> & { length: string }
): Promise<StoryResult> {
  const pageCount = PAGES_PER_LENGTH[params.length] || 5;
  return writeStory(buildSofiaStoryPrompt({ ...params, pageCount }), pageCount);
}

// ==================== Seguridad ====================

/**
 * Revisa un texto con el filtro local y con el moderador de OpenAI (gratuito).
 * Si el moderador no responde queda el filtro local, para no dejar a la familia sin cuento.
 */
export async function isSafeForKids(text: string): Promise<boolean> {
  if (!moderateText(text).safe) return false;
  try {
    const result = await getOpenAI().moderations.create(
      { model: 'omni-moderation-latest', input: text },
      { timeout: 15_000, maxRetries: 1 }
    );
    return !result.results.some((r) => r.flagged);
  } catch (err) {
    console.error('[Moderación] No disponible, se usa solo el filtro local:', (err as Error).message);
    return true;
  }
}

// ==================== Imágenes ====================

/**
 * Dibujos que la IA usa como referencia para conservar personaje y estilo: un nombre es un dibujo
 * de public/art; una dirección, el dibujo de un protagonista propio. Si uno ya no existe se omite.
 */
async function loadReferences(refs: string[]) {
  const files = await Promise.all(
    refs.map(async (ref, i) => {
      try {
        if (/^https?:\/\//.test(ref)) {
          const res = await fetch(ref, { signal: AbortSignal.timeout(20_000) });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return toFile(Buffer.from(await res.arrayBuffer()), `ref${i}.jpg`, { type: 'image/jpeg' });
        }
        const file = ref.startsWith('/')
          ? path.join(process.cwd(), 'public', ref)
          : path.join(process.cwd(), 'public', 'art', `${ref}.webp`);
        const type = file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
        return toFile(await fs.readFile(file), path.basename(file), { type });
      } catch (err) {
        console.error('[Imagen] No se pudo leer una referencia:', (err as Error).message);
        return null;
      }
    })
  );
  return files.filter((f): f is NonNullable<typeof f> => f !== null);
}

/** Genera una ilustración, la guarda y devuelve su URL definitiva. */
export async function generateAndSaveImage(params: {
  prompt: string;
  quality: ImageQuality;
  storyId: string;
  pageNumber: number;
  /** Nombres de archivos de public/art, sin extensión. */
  references?: string[];
}): Promise<string> {
  const options = {
    model: IMAGE_MODEL,
    prompt: params.prompt,
    size: '1536x1024', // misma proporción que las ilustraciones de la casa
    quality: params.quality === 'high' ? 'medium' : 'low',
    output_format: 'jpeg',
    output_compression: 85,
  } as const;

  const references = params.references?.length ? await loadReferences(params.references) : [];
  const response = references.length
    ? await getOpenAI().images.edit({ ...options, image: references })
    : await getOpenAI().images.generate(options);

  const base64 = response.data?.[0]?.b64_json;
  if (!base64) throw new Error('El proveedor no devolvió ninguna imagen');

  return saveMedia(
    `images/stories/${params.storyId}/${params.pageNumber}.jpg`,
    Buffer.from(base64, 'base64'),
    'image/jpeg'
  );
}

// ==================== Protagonista con foto ====================

/** El moderador de OpenAI también revisa imágenes. Si no responde, no se arriesga: se rechaza. */
export async function isSafePhoto(dataUrl: string): Promise<boolean> {
  try {
    const result = await getOpenAI().moderations.create(
      { model: 'omni-moderation-latest', input: [{ type: 'image_url', image_url: { url: dataUrl } }] },
      { timeout: 20_000, maxRetries: 1 }
    );
    return !result.results.some((r) => r.flagged);
  } catch (err) {
    console.error('[Moderación] No se pudo revisar la foto:', (err as Error).message);
    return false;
  }
}

const AVATAR_PROMPT = `Image 1 is a photo of a child. Image 2 only shows the art style to copy.
Create an ORIGINAL children's storybook character inspired by the child in image 1, drawn in the art style of image 2.
Keep what makes the child recognizable: skin tone, hair color, length and style, eye color, face shape, freckles, glasses
and the colors of their clothes. Make them cute and friendly, a little stylized, never realistic or photographic.
${SOFIA_STYLE}.
Full body, standing in a happy relaxed pose, centered, soft plain light background with a few sparkles.
Only this one character. NO text, letters, logos or frames. Do not copy the character of image 2.`;

/** Convierte la foto en un personaje dibujado. Devuelve el dibujo; la foto no se guarda en ninguna parte. */
export async function drawAvatar(photo: Buffer): Promise<Buffer> {
  const [style] = await loadReferences(['face1']);
  const response = await getOpenAI().images.edit({
    model: IMAGE_MODEL,
    prompt: AVATAR_PROMPT,
    image: [await toFile(photo, 'foto.jpg', { type: 'image/jpeg' }), ...(style ? [style] : [])],
    size: '1536x1024', // misma proporción que los personajes de la casa
    quality: 'medium',
    output_format: 'jpeg',
    output_compression: 85,
  });
  const base64 = response.data?.[0]?.b64_json;
  if (!base64) throw new Error('El proveedor no devolvió ninguna imagen');
  return Buffer.from(base64, 'base64');
}

const avatarSheetSchema = z.object({ look: z.string().min(10).max(600), quien: z.string().min(3).max(160) });

/** Describe el personaje dibujado (no la foto) para que el texto y las páginas lo mantengan igual. */
export async function describeAvatar(drawing: Buffer): Promise<{ look: string; quien: string }> {
  const response = await getOpenAI().chat.completions.create({
    model: TEXT_MODEL,
    reasoning_effort: 'low',
    response_format: { type: 'json_object' },
    max_completion_tokens: 1500,
    messages: [
      {
        role: 'system',
        content: 'Describes personajes de cuentos infantiles. Responde SOLO con JSON válido.',
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text:
              'Describe a este personaje ilustrado. Responde con {"look": "...", "quien": "..."}.\n' +
              'look: en inglés, 30 a 60 palabras, para un ilustrador: edad aproximada, tono de piel, pelo (color, largo, peinado), ' +
              'ojos, lentes o pecas si tiene, y ropa completa con colores. Sin nombre.\n' +
              'quien: en español, una frase corta como «una niña de rizos negros y chaqueta roja». Sin nombre.',
          },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${drawing.toString('base64')}` } },
        ],
      },
    ],
  });
  return avatarSheetSchema.parse(JSON.parse(response.choices[0]?.message?.content || ''));
}

// ==================== Narración ====================

export type TTSVoice = 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

/**
 * El modelo de audio conversa: podría responder al texto en vez de leerlo.
 * Comparamos la transcripción con el original para no guardar una lectura infiel.
 */
export function isFaithfulReading(original: string, transcript: string): boolean {
  const expected = words(original);
  const actual = words(transcript);
  if (!expected.length) return false;

  // Distancia de edición entre palabras
  let prev = Array.from({ length: actual.length + 1 }, (_, i) => i);
  for (let i = 1; i <= expected.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= actual.length; j += 1) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (expected[i - 1] === actual[j - 1] ? 0 : 1)
      );
    }
    prev = row;
  }
  return prev[actual.length] <= Math.max(1, Math.floor(expected.length * 0.05));
}

/** Narra una página, la guarda y devuelve la URL del audio. */
export async function generateAndSavePageAudio(params: {
  text: string;
  voice: TTSVoice;
  storyId: string;
  pageNumber: number;
}): Promise<string> {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await getOpenAI().chat.completions.create({
      model: AUDIO_MODEL,
      modalities: ['text', 'audio'],
      audio: { voice: params.voice, format: 'mp3' },
      messages: [
        {
          role: 'system',
          content:
            'Eres un narrador de cuentos infantiles en español latinoamericano, cálido y expresivo. ' +
            'Lee en voz alta, palabra por palabra, el texto entre <texto> y </texto>. ' +
            'No agregues, omitas, respondas ni comentes nada.',
        },
        { role: 'user', content: `<texto>${params.text}</texto>` },
      ],
    });

    const audio = response.choices[0]?.message?.audio;
    if (audio?.data && isFaithfulReading(params.text, audio.transcript)) {
      return saveMedia(
        `audio/stories/${params.storyId}/${params.pageNumber}.mp3`,
        Buffer.from(audio.data, 'base64'),
        'audio/mpeg'
      );
    }
    console.warn(`[Narración] Lectura infiel en página ${params.pageNumber} (intento ${attempt}/3)`);
  }
  throw new Error('No se obtuvo una lectura fiel del texto');
}
