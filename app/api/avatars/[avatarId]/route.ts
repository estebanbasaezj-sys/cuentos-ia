import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { del } from '@vercel/blob';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';

/** Borra el personaje y su dibujo. Los cuentos ya ilustrados conservan sus páginas. */
export async function DELETE(_req: Request, { params }: { params: { avatarId: string } }) {
  try {
    await initializeDb();
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const avatar = await db.get<{ image_url: string }>(
      'SELECT image_url FROM avatars WHERE id = ? AND user_id = ?',
      params.avatarId, userId
    );
    if (!avatar) return NextResponse.json({ error: 'No encontrado' }, { status: 404 });

    await db.run('DELETE FROM avatars WHERE id = ? AND user_id = ?', params.avatarId, userId);
    if (process.env.BLOB_READ_WRITE_TOKEN && avatar.image_url.startsWith('http')) {
      await del(avatar.image_url).catch((err) => console.error('[Avatar] No se pudo borrar el dibujo:', err.message));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete avatar error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
