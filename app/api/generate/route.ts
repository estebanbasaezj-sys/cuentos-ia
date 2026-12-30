import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v4 as uuid } from 'uuid';
import { waitUntil } from '@vercel/functions';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { generateStoryText, generateSofiaStory, generateAndSaveImage, isSafeForKids } from '@/lib/openai';
import { buildImagePrompt, buildSofiaImagePrompt } from '@/lib/prompts';
import { DEFAULT_SPELL, HEROES, fillMarks } from '@/lib/catalog';
import { deductCredits } from '@/lib/wallet';
import { CREDIT_COSTS, getImageCost } from '@/lib/monetization';
import { trackEvent } from '@/lib/telemetry';
import type { Story, StoryCast } from '@/types';
import { castReferences } from '@/lib/story-cast';
import type { ImageQuality } from '@/lib/monetization';

export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    await initializeDb();
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { storyId } = await req.json();
    const story = await db.get<Story>('SELECT * FROM stories WHERE id = ?', storyId);

    const userId = (session.user as { id: string }).id;
    if (!story || story.user_id !== userId || story.status !== 'queued') {
      return NextResponse.json({ error: 'Cuento inválido o ya en proceso' }, { status: 400 });
    }

    // Update to generating
    const claimed = await db.run(
      "UPDATE stories SET status = 'generating_text', generation_progress = 5, updated_at = datetime('now') WHERE id = ? AND status = 'queued'",
      storyId
    );
    if (!claimed) {
      return NextResponse.json({ error: 'El cuento ya está en proceso' }, { status: 409 });
    }

    // Use waitUntil to keep the function alive on Vercel after response is sent
    const generationPromise = generateStoryAsync(storyId, story).catch(async (err) => {
      console.error('Generation failed:', err);
      await db.run(
        'UPDATE stories SET status = ?, error_message = ? WHERE id = ?',
        'failed', err.message || 'Error desconocido durante la generación', storyId
      );
    });
    waitUntil(generationPromise);

    return NextResponse.json({ jobId: storyId }, { status: 202 });
  } catch (error) {
    console.error('Generate error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

async function generateStoryAsync(storyId: string, story: Story) {
  const userId = story.user_id;
  const imageQuality = (story.image_quality || 'standard') as ImageQuality;
  let creditsSpent = 0;

  try {
    // Step 1: Generate text
    const traits = story.traits ? JSON.parse(story.traits) : undefined;
    const cast: StoryCast | undefined = traits?.cast;
    const storyContent = cast
      ? await generateSofiaStory({
          ...cast,
          ageGroup: story.child_age_group,
          tone: story.tone,
          length: story.length,
          traits,
        })
      : await generateStoryText({
          childName: story.child_name,
          ageGroup: story.child_age_group,
          theme: story.theme,
          tone: story.tone,
          length: story.length,
          traits,
        });

    // El apodo y las palabras mágicas se ponen aquí: no pasan por la IA que escribe ni por la que dibuja
    const forReader = (text: string) =>
      cast ? fillMarks(text, story.child_name, cast.spell || DEFAULT_SPELL) : text;
    const painterName = cast?.avatar ? 'the child hero' : cast ? HEROES[cast.heroId] : story.child_name;
    const forPainter = (text: string) =>
      cast ? fillMarks(text, cast.avatar ? 'el protagonista' : painterName, DEFAULT_SPELL) : text;

    // Moderate output
    const allText = [storyContent.titulo, ...storyContent.paginas.map((p) => p.texto)].join(' ');
    if (!(await isSafeForKids(allText))) {
      throw new Error('El contenido generado no pasó los filtros de seguridad. Intenta con otro tema.');
    }

    // Deduct text generation credits (premium only)
    const textDeducted = await deductCredits(
      userId, CREDIT_COSTS.generateText, 'story_text', storyId, 'Generación de texto'
    );
    if (textDeducted) creditsSpent += CREDIT_COSTS.generateText;

    // Build character descriptions string for consistent characters across pages
    const characterDescriptions = storyContent.personajes?.length
      ? storyContent.personajes.map((c) => {
          const agePrefix = c.edad_estimada ? ` (${c.edad_estimada})` : '';
          return forPainter(`${c.nombre}${agePrefix}: ${c.descripcion_visual}`);
        }).join('. ')
      : undefined;

    // Se guardan para poder regenerar imágenes más adelante
    const updatedTraits = { ...traits, characterDescriptions };
    await db.run(
      'UPDATE stories SET title = ?, traits = ? WHERE id = ?',
      forReader(storyContent.titulo), JSON.stringify(updatedTraits), storyId
    );

    // Paso 2: guardar las páginas con su texto. Si algo falla después, el cuento no se pierde.
    const totalPages = storyContent.paginas.length;
    const pages = storyContent.paginas.map((page, index) => ({
      id: uuid(),
      number: index + 1,
      text: forReader(page.texto),
      prompt: cast
        ? buildSofiaImagePrompt({
            ...cast,
            heroName: painterName,
            scene: forPainter(page.descripcion_escena),
            pageText: forPainter(page.texto),
            sideCharacters: characterDescriptions,
            artStyle: traits?.artStyle,
            colorPalette: traits?.colorPalette,
            pageNumber: index + 1,
            totalPages,
          })
        : buildImagePrompt({
            sceneDescription: page.descripcion_escena,
            childName: story.child_name,
            ageGroup: story.child_age_group,
            pageNumber: index + 1,
            totalPages,
            artStyle: traits?.artStyle,
            colorPalette: traits?.colorPalette,
            characterDescriptions,
          }),
    }));
    for (const page of pages) {
      await db.run(
        'INSERT INTO pages (id, story_id, page_number, text, image_prompt) VALUES (?, ?, ?, ?, ?)',
        page.id, storyId, page.number, page.text, page.prompt
      );
    }

    // Paso 3: ilustrar todas las páginas en paralelo, guardando cada una apenas termina.
    await db.run(
      "UPDATE stories SET status = 'generating_images', generation_progress = 35, updated_at = datetime('now') WHERE id = ?",
      storyId
    );
    let imagesSaved = 0;
    await Promise.all(
      pages.map(async (page) => {
        try {
          const url = await generateAndSaveImage({
            prompt: page.prompt,
            quality: imageQuality,
            storyId,
            pageNumber: page.number,
            references: cast && castReferences(cast),
          });
          await db.run('UPDATE pages SET image_url = ? WHERE id = ?', url, page.id);
          imagesSaved += 1;
        } catch (err) {
          // La página queda sin imagen y el lector ofrece crearla de nuevo
          console.error(`[Imagen] Falló la página ${page.number} del cuento ${storyId}:`, (err as Error).message);
        }
        await db.run(
          "UPDATE stories SET generation_progress = MIN(95, generation_progress + ?), updated_at = datetime('now') WHERE id = ?",
          Math.floor(60 / totalPages), storyId
        );
      })
    );

    // Solo se cobran las imágenes que existen
    const imgCost = getImageCost(imageQuality);
    if (imagesSaved > 0) {
      const charged = await deductCredits(
        userId, imgCost * imagesSaved, 'story_image', storyId, `${imagesSaved} imágenes`
      );
      if (charged) creditsSpent += imgCost * imagesSaved;
    }

    // Paso 4: listo
    await db.run('UPDATE stories SET status = ?, generation_progress = 100 WHERE id = ?', 'ready', storyId);

    await trackEvent('story_generate_completed', userId, {
      storyId,
      creditsSpent,
      imageQuality,
      pages: totalPages,
      imagesSaved,
    });

    if (creditsSpent > 0) {
      await trackEvent('credits_spent', userId, {
        amount: creditsSpent,
        source: 'story_generation',
        storyId,
      });
    }
  } catch (err) {
    // Refund credits if generation failed partway through
    if (creditsSpent > 0) {
      const { addPurchasedCredits } = await import('@/lib/wallet');
      await addPurchasedCredits(userId, creditsSpent, `refund_${storyId}`);
      console.log(`Refunded ${creditsSpent} credits for failed story ${storyId}`);
    }
    throw err;
  }
}
