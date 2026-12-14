import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v4 as uuid } from 'uuid';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { DEFAULT_SPELL, HEROES, WORLDS, fillMarks, guestPics } from '@/lib/catalog';
import { canSaveToLibrary } from '@/lib/feature-gate';
import { isGuestStorySigned } from '@/lib/guest';
import { moderateInputs } from '@/lib/moderation';
import { trackEvent } from '@/lib/telemetry';
import { importStorySchema } from '@/lib/validators';

/** Guarda en la cuenta un cuento que la familia creó antes de registrarse. */
export async function POST(req: Request) {
  try {
    await initializeDb();
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    const userId = (session.user as { id: string }).id;

    const parsed = importStorySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isGuestStorySigned(parsed.data.story, parsed.data.signature)) {
      return NextResponse.json({ error: 'No reconocemos este cuento' }, { status: 400 });
    }
    const { story, nickname, spell } = parsed.data;

    const existing = await db.get<{ user_id: string }>('SELECT user_id FROM stories WHERE id = ?', story.id);
    if (existing) {
      // Repetir el guardado no crea copias; tampoco se lleva un cuento ya guardado por otra familia
      return existing.user_id === userId
        ? NextResponse.json({ storyId: story.id })
        : NextResponse.json({ error: 'Este cuento ya está guardado en otra cuenta' }, { status: 409 });
    }

    const gate = await canSaveToLibrary(userId);
    if (!gate.allowed) {
      return NextResponse.json({ error: 'Biblioteca llena', gate }, { status: 403 });
    }

    const heroName = nickname || HEROES[story.heroId];
    const magicWords = spell || DEFAULT_SPELL;
    const check = moderateInputs({ childName: heroName, theme: magicWords });
    if (!check.safe) return NextResponse.json({ error: check.message }, { status: 400 });

    const cast = { heroId: story.heroId, worldId: story.worldId, giftId: story.giftId, spell: magicWords };
    await db.run(
      `INSERT INTO stories (id, user_id, title, child_name, child_age_group, theme, tone, length, traits, status, generation_progress, content_type)
       VALUES (?, ?, ?, ?, '3-5', ?, 'divertido', ?, ?, 'ready', 100, 'invitado')`,
      story.id, userId, fillMarks(story.title, heroName, magicWords), heroName, WORLDS[story.worldId],
      story.length, JSON.stringify({ cast })
    );
    const pics = guestPics(story.heroId, story.worldId, story.giftId, story.length);
    for (const [i, text] of story.pages.entries()) {
      await db.run(
        'INSERT INTO pages (id, story_id, page_number, text, image_url) VALUES (?, ?, ?, ?, ?)',
        uuid(), story.id, i + 1, fillMarks(text, heroName, magicWords), pics[i] ?? null
      );
    }
    await trackEvent('guest_story_imported', userId, { storyId: story.id });

    return NextResponse.json({ storyId: story.id }, { status: 201 });
  } catch (error) {
    console.error('Import story error:', error);
    return NextResponse.json({ error: 'No se pudo guardar el cuento' }, { status: 500 });
  }
}
