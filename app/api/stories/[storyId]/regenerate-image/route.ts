import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { generateAndSaveImage } from '@/lib/openai';
import { buildImagePrompt } from '@/lib/prompts';
import { trackEvent } from '@/lib/telemetry';
import { canRegenerateImage } from '@/lib/feature-gate';
import { deductCredits } from '@/lib/wallet';
import { CREDIT_COSTS } from '@/lib/monetization';
import type { ImageQuality } from '@/lib/monetization';
import type { Story, Page } from '@/types';
import { castReferences } from '@/lib/story-cast';

export const maxDuration = 180;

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

    // Check if user can regenerate
    const gate = await canRegenerateImage(userId);
    if (!gate.allowed) {
      return NextResponse.json(
        { error: 'Llegaste al límite de imágenes por ahora', gate },
        { status: 403 }
      );
    }

    const { pageId } = await req.json();
    const page = await db.get<Page>('SELECT * FROM pages WHERE id = ? AND story_id = ?', pageId, params.storyId);
    if (!page) {
      return NextResponse.json({ error: 'Página no encontrada' }, { status: 404 });
    }

    const traits = story.traits ? JSON.parse(story.traits) : {};
    let prompt = page.image_prompt;
    if (!prompt) {
      prompt = buildImagePrompt({
        sceneDescription: page.text,
        childName: story.child_name,
        ageGroup: story.child_age_group,
        pageNumber: page.page_number,
        artStyle: traits.artStyle,
        colorPalette: traits.colorPalette,
        characterDescriptions: traits.characterDescriptions,
      });
    }

    const imageUrl = await generateAndSaveImage({
      prompt,
      quality: (story.image_quality || 'standard') as ImageQuality,
      storyId: params.storyId,
      pageNumber: page.page_number,
      // Un cuento de invitado no tiene indicaciones de dibujo propias, así que se describe por su texto
      references: page.image_prompt && traits.cast
        ? castReferences(traits.cast)
        : undefined,
    });

    await db.run("UPDATE pages SET image_url = ?, updated_at = datetime('now') WHERE id = ?", imageUrl, pageId);
    await trackEvent('image_regenerated', userId, { storyId: params.storyId, page: page.page_number });
    await deductCredits(userId, CREDIT_COSTS.generateImageHigh, 'regen_image', params.storyId, `Regenerar imagen, página ${page.page_number}`);

    return NextResponse.json({ imageUrl });
  } catch (error) {
    console.error('Regenerate image error:', error);
    return NextResponse.json({ error: 'Error al regenerar imagen' }, { status: 500 });
  }
}
