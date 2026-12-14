import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { generateAndSavePageAudio } from '@/lib/openai';
import { canNarrateStory } from '@/lib/feature-gate';
import { deductCredits } from '@/lib/wallet';
import { CREDIT_COSTS } from '@/lib/monetization';
import { trackEvent } from '@/lib/telemetry';
import { narrateStorySchema } from '@/lib/validators';
import type { Story, Page } from '@/types';

export const maxDuration = 300;

export async function POST(req: Request, { params }: { params: { storyId: string } }) {
  try {
    await initializeDb();
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const userId = (session.user as { id: string }).id;
    const story = await db.get<Story>('SELECT * FROM stories WHERE id = ?', params.storyId);
    if (!story || story.user_id !== userId) {
      return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    }

    const pages = await db.all<Page>(
      'SELECT * FROM pages WHERE story_id = ? ORDER BY page_number',
      params.storyId
    );

    if (!pages.length) {
      return NextResponse.json({ error: 'El cuento no tiene páginas' }, { status: 400 });
    }

    // Solo se narran las páginas que faltan (nuevas, editadas o que fallaron antes)
    const pending = pages.filter((p) => !p.audio_url);
    if (!pending.length) {
      return NextResponse.json({ error: 'El cuento ya tiene narración' }, { status: 409 });
    }

    // Parse request
    const body = await req.json();
    const parsed = narrateStorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos inválidos' },
        { status: 400 }
      );
    }

    // Un cuento ya empezado sigue con su misma voz, aunque después se haya elegido otra
    const started = pending.length < pages.length && parsed.data.voice !== story.narration_voice;
    const voice = started ? (story.narration_voice as typeof parsed.data.voice) || parsed.data.voice : parsed.data.voice;

    // Feature gate
    const gate = await canNarrateStory(userId, pending.length);
    if (!gate.allowed) {
      return NextResponse.json(
        { error: 'No autorizado para esta función', gate },
        { status: 403 }
      );
    }

    const results = await Promise.all(
      pending.map(async (page) => {
        try {
          const url = await generateAndSavePageAudio({
            text: page.text,
            voice,
            storyId: params.storyId,
            pageNumber: page.page_number,
          });
          // Si el texto cambió mientras se narraba, este audio ya no corresponde
          const saved = await db.run(
            "UPDATE pages SET audio_url = ?, updated_at = datetime('now') WHERE id = ? AND text = ?",
            url, page.id, page.text
          );
          return saved > 0;
        } catch (err) {
          console.error(`[Narración] Falló la página ${page.page_number}:`, (err as Error).message);
          return false;
        }
      })
    );

    const successCount = results.filter(Boolean).length;
    if (successCount === 0) {
      return NextResponse.json(
        { error: 'No se pudo generar la narración. Intenta de nuevo.' },
        { status: 502 }
      );
    }

    // Save voice to story
    await db.run(
      "UPDATE stories SET narration_voice = ?, updated_at = datetime('now') WHERE id = ?",
      voice, params.storyId
    );

    // Deduct credits
    const cost = successCount * CREDIT_COSTS.narratePerPage;
    await deductCredits(userId, cost, 'narration', params.storyId,
      `Narración de ${successCount} páginas (voz: ${voice})`
    );

    await trackEvent('narration_generated', userId, {
      storyId: params.storyId,
      voice,
      pagesNarrated: successCount,
      creditCost: cost,
    });

    // Return updated pages
    const updatedPages = await db.all<Page>(
      'SELECT * FROM pages WHERE story_id = ? ORDER BY page_number',
      params.storyId
    );

    return NextResponse.json({
      success: true,
      pages: updatedPages,
      pagesNarrated: successCount,
      pagesFailed: pending.length - successCount,
      creditCost: cost,
    });
  } catch (error) {
    console.error('Narration error:', error);
    return NextResponse.json({ error: 'Error al generar narración' }, { status: 500 });
  }
}
