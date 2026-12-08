import { NextResponse } from 'next/server';
import db, { initializeDb } from '@/lib/db';
import type { Story } from '@/types';

export async function GET(req: Request, { params }: { params: { jobId: string } }) {
  try {
    await initializeDb();
    const story = await db.get<Story>(
      'SELECT * FROM stories WHERE id = ?',
      params.jobId
    );

    if (!story) {
      return NextResponse.json({ error: 'No encontrado' }, { status: 404 });
    }

    // Recover from orphaned/stuck generations (e.g., function timeout/crash).
    if (story.status === 'generating_text' || story.status === 'generating_images') {
      const updatedAt = new Date(String(story.updated_at).replace(' ', 'T') + 'Z');
      const isValidDate = !Number.isNaN(updatedAt.getTime());
      const staleMs = 20 * 60 * 1000;

      if (isValidDate && Date.now() - updatedAt.getTime() > staleMs) {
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
