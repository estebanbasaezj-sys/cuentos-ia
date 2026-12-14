import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import db, { initializeDb } from '@/lib/db';
import { authOptions } from '@/lib/auth';
import { preferencesSchema } from '@/lib/validators';

async function currentUserId(): Promise<string | null> {
  await initializeDb();
  const session = await getServerSession(authOptions);
  return (session?.user as { id: string } | undefined)?.id ?? null;
}

async function readPreferences(userId: string): Promise<Record<string, unknown>> {
  const row = await db.get<{ preferences: string | null }>('SELECT preferences FROM users WHERE id = ?', userId);
  try {
    return row?.preferences ? JSON.parse(row.preferences) : {};
  } catch {
    return {};
  }
}

/** Avatar, favoritos, página en la que quedó cada cuento y ajustes de lectura. */
export async function GET() {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    return NextResponse.json({ preferences: await readPreferences(userId) });
  } catch (error) {
    console.error('Read preferences error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const userId = await currentUserId();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const parsed = preferencesSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });

    const merged = { ...(await readPreferences(userId)), ...parsed.data };
    await db.run('UPDATE users SET preferences = ? WHERE id = ?', JSON.stringify(merged), userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Save preferences error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
