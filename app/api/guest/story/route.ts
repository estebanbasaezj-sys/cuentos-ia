import { NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import { initializeDb } from '@/lib/db';
import { guestKey, signGuestStory, type GuestStory } from '@/lib/guest';
import { GUEST_LIMITS } from '@/lib/monetization';
import { generateSofiaStory, isSafeForKids } from '@/lib/openai';
import { countAllEventsToday, countEventsToday, trackEvent } from '@/lib/telemetry';
import { guestStorySchema } from '@/lib/validators';

export const maxDuration = 120;

/**
 * Cuento de prueba sin cuenta: la IA escribe el texto y lo ilustran los dibujos de la casa.
 * Solo recibe opciones de la lista; el apodo y las palabras mágicas se quedan en el navegador.
 */
export async function POST(req: Request) {
  try {
    const parsed = guestStorySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    await initializeDb();
    const key = guestKey(req);
    const [mine, total] = await Promise.all([
      countEventsToday('guest_story', key),
      countAllEventsToday('guest_story'),
    ]);
    if (mine >= GUEST_LIMITS.storiesPerDay || total >= GUEST_LIMITS.totalPerDay) {
      return NextResponse.json(
        { error: 'Límite alcanzado', gate: { allowed: false, reason: 'guest_limit', paywallType: 'account' } },
        { status: 429 }
      );
    }
    // Se cuenta antes de generar: un intento fallido también cuesta
    await trackEvent('guest_story', key, parsed.data);

    const { heroId, worldId, giftId, length } = parsed.data;
    const result = await generateSofiaStory({
      heroId, worldId, giftId, length, ageGroup: '3-5', tone: 'divertido', houseArt: true,
    });

    const story: GuestStory = {
      id: uuid(), heroId, worldId, giftId, length,
      title: result.titulo,
      pages: result.paginas.map((p) => p.texto),
    };
    if (!(await isSafeForKids([story.title, ...story.pages].join(' ')))) {
      return NextResponse.json({ error: 'Ese cuento no nos convenció. ¡Probemos con otro!' }, { status: 502 });
    }

    return NextResponse.json({ story, signature: signGuestStory(story) }, { status: 201 });
  } catch (error) {
    console.error('Guest story error:', error);
    return NextResponse.json({ error: 'No pudimos escribir el cuento. Intenta de nuevo.' }, { status: 502 });
  }
}
