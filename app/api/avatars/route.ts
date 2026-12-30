import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v4 as uuid } from 'uuid';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { avatarSchema } from '@/lib/validators';
import { moderateText } from '@/lib/moderation';
import { canCreateAvatar } from '@/lib/feature-gate';
import { describeAvatar, drawAvatar, isSafePhoto } from '@/lib/openai';
import { saveMedia } from '@/lib/storage';
import { trackEvent } from '@/lib/telemetry';
import type { Avatar } from '@/types';

export const maxDuration = 180;

async function currentUser(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}

export async function GET() {
  try {
    await initializeDb();
    const userId = await currentUser();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const avatars = await db.all<Avatar>(
      'SELECT id, name, image_url FROM avatars WHERE user_id = ? ORDER BY created_at DESC',
      userId
    );
    return NextResponse.json({ avatars });
  } catch (error) {
    console.error('List avatars error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

/**
 * Crea un protagonista a partir de una foto. La foto solo vive en esta petición: la ven el moderador
 * y la IA que dibuja, y no se guarda ni se escribe en los registros. Se guarda el dibujo.
 * El nombre tampoco se envía a la IA.
 */
export async function POST(req: Request) {
  try {
    await initializeDb();
    const userId = await currentUser();
    if (!userId) {
      return NextResponse.json(
        { error: 'Necesitas una cuenta', gate: { allowed: false, reason: 'avatar_account', paywallType: 'account' } },
        { status: 401 }
      );
    }

    const parsed = avatarSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Datos inválidos' }, { status: 400 });
    }
    const { name, photo } = parsed.data;
    if (!moderateText(name).safe) {
      return NextResponse.json({ error: 'Probemos con otro nombre.' }, { status: 400 });
    }

    const gate = await canCreateAvatar(userId);
    if (!gate.allowed) {
      return NextResponse.json({ error: 'Límite alcanzado', gate }, { status: 403 });
    }

    if (!(await isSafePhoto(photo))) {
      return NextResponse.json(
        { error: 'No pudimos usar esa foto. Prueba con otra donde se vea bien la cara, con luz de día.' },
        { status: 422 }
      );
    }

    // Se cuenta antes de dibujar: un intento fallido también cuesta
    await trackEvent('avatar_created', userId);

    let drawing: Buffer;
    try {
      drawing = await drawAvatar(Buffer.from(photo.slice(photo.indexOf(',') + 1), 'base64'));
    } catch (err) {
      console.error('[Avatar] No se pudo dibujar:', (err as Error).message);
      return NextResponse.json(
        { error: 'La IA no pudo dibujar esta foto. Prueba con otra, de frente y con buena luz.' },
        { status: 502 }
      );
    }

    // Sin descripción el personaje igual sirve: la IA lo dibuja mirando la referencia
    const sheet = await describeAvatar(drawing).catch((err) => {
      console.error('[Avatar] No se pudo describir:', (err as Error).message);
      return { look: 'the child from the reference image, same face, hair and clothes', quien: 'un niño o una niña muy curioso' };
    });

    const id = uuid();
    const imageUrl = await saveMedia(`avatars/${userId}/${id}.jpg`, drawing, 'image/jpeg');
    await db.run(
      'INSERT INTO avatars (id, user_id, name, image_url, look, quien) VALUES (?, ?, ?, ?, ?, ?)',
      id, userId, name, imageUrl, sheet.look, sheet.quien
    );

    const avatar: Avatar = { id, name, image_url: imageUrl };
    return NextResponse.json({ avatar }, { status: 201 });
  } catch (error) {
    console.error('Create avatar error:', (error as Error).message);
    return NextResponse.json({ error: 'No pudimos crear el personaje. Intenta de nuevo.' }, { status: 500 });
  }
}
