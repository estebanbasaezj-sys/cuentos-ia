import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import db, { initializeDb } from '@/lib/db';
import type { Story } from '@/types';

export async function GET(req: Request, { params }: { params: { jobId: string } }) {
  try {
    await initializeDb();
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    const story = await db.get<Story>(
      'SELECT * FROM stories WHERE id = ?',
      params.jobId
    );

    if (!story || story.user_id !== (session.user as { id: string }).id) {
      return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    }

    // Recover from orphaned/stuck generations (e.g., function timeout/crash).
    if (story.status === 'generating_text' || story.status === 'generating_images') {
      const updatedAt = new Date(String(story.updated_at).replace(' ', 'T') + 'Z');
      const isValidDate = !Number.isNaN(updatedAt.getTime());
      const staleMs = 6 * 60 * 1000; // la función dura como máximo 5 minutos

      if (isValidDate && Date.now() - updatedAt.getTime() > staleMs) {
        // Si el texto ya está guardado, el cuento se puede leer y completar sus imágenes
        const saved = await db.get<{ cnt: number }>(
          'SELECT COUNT(*) AS cnt FROM pages WHERE story_id = ?', params.jobId
        );
        if (saved?.cnt) {
          await db.run(
            "UPDATE stories SET status = 'ready', generation_progress = 100, updated_at = datetime('now') WHERE id = ?",
            params.jobId
          );
          return NextResponse.json({ status: 'ready', progress: 100, title: story.title, error: null });
        }

        const timeoutMessage = 'La generacion se quedo sin tiempo. Intenta nuevamente.';
        await db.run(
          "UPDATE stories SET status = ?, error_message = ?, updated_at = datetime('now') WHERE id = ?",
          'failed',
          timeoutMessage,
          params.jobId
        );
        return NextResponse.json({
          status: 'failed',
          progress: story.generation_progress,
          title: story.title,
          error: timeoutMessage,
        });
      }
    }

    return NextResponse.json({
      status: story.status,
      progress: story.generation_progress,
      title: story.title,
      error: story.error_message,
    });
  } catch (error) {
    console.error('Status error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
