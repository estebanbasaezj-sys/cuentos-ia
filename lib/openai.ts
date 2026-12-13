import OpenAI from 'openai';
import { z } from 'zod';
import { buildStoryPrompt } from './prompts';
import { saveMedia } from './storage';
import type { ImageQuality } from './monetization';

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

export async function generateStoryText(params: {
  childName: string;
  ageGroup: string;
  theme: string;
  tone: string;
  length: string;
  traits?: { mascota?: string; colorFavorito?: string };
}): Promise<StoryResult> {
  const pageCounts: Record<string, number> = { corto: 4, medio: 6, largo: 8 };
  const pageCount = pageCounts[params.length] || 4;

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
        { role: 'user', content: buildStoryPrompt({ ...params, pageCount }) },
      ],
    });

    try {
      return storyResultSchema.parse(JSON.parse(response.choices[0]?.message?.content || ''));
    } catch (err) {
      console.error(`[Texto] Respuesta inválida (intento ${attempt}/2):`, (err as Error).message);
    }
  }
  throw new Error('No se pudo escribir el cuento. Intenta de nuevo.');
}

// ==================== Imágenes ====================

/** Genera una ilustración, la guarda y devuelve su URL definitiva. */
export async function generateAndSaveImage(params: {
  prompt: string;
  quality: ImageQuality;
  storyId: string;
  pageNumber: number;
}): Promise<string> {
  const response = await getOpenAI().images.generate({
    model: IMAGE_MODEL,
    prompt: params.prompt,
    size: '1024x1024',
    quality: params.quality === 'high' ? 'medium' : 'low',
    output_format: 'jpeg',
    output_compression: 85,
  });

  const base64 = response.data?.[0]?.b64_json;
  if (!base64) throw new Error('El proveedor no devolvió ninguna imagen');

  return saveMedia(
    `images/stories/${params.storyId}/${params.pageNumber}.jpg`,
    Buffer.from(base64, 'base64'),
    'image/jpeg'
  );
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
