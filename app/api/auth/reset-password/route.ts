import { NextResponse } from 'next/server';
import { hash } from 'bcryptjs';
import db, { initializeDb } from '@/lib/db';
import { resetPasswordSchema } from '@/lib/validators';
import { matchesResetCode, MAX_RESET_ATTEMPTS } from '@/lib/password-reset';

const INVALID = 'Código inválido o vencido. Revisa el correo o pide uno nuevo.';

export async function POST(req: Request) {
  try {
    await initializeDb();
    const parsed = resetPasswordSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos inválidos' },
        { status: 400 }
      );
    }

    const { email, token, password } = parsed.data;
    const reset = await db.get<{ id: string; user_id: string; token: string; expires_at: string }>(
      `SELECT r.id, r.user_id, r.token, r.expires_at
       FROM password_resets r JOIN users u ON u.id = r.user_id
       WHERE LOWER(u.email) = ? AND r.used = 0
       ORDER BY r.created_at DESC LIMIT 1`,
      email
    );

    if (!reset || new Date(reset.expires_at) < new Date()) {
      return NextResponse.json({ error: INVALID }, { status: 400 });
    }

    // Se cuenta el intento antes de comparar, para que no sirva probar en paralelo
    const counted = await db.run(
      'UPDATE password_resets SET attempts = attempts + 1 WHERE id = ? AND used = 0 AND attempts < ?',
      reset.id, MAX_RESET_ATTEMPTS
    );
    if (!counted) {
      return NextResponse.json(
        { error: 'Demasiados intentos con este código. Pide uno nuevo.' },
        { status: 429 }
      );
    }

    if (!matchesResetCode(reset.id, token, reset.token)) {
      return NextResponse.json({ error: INVALID }, { status: 400 });
    }

    const passwordHash = await hash(password, 12);
    const claimed = await db.run('UPDATE password_resets SET used = 1 WHERE id = ? AND used = 0', reset.id);
    if (!claimed) return NextResponse.json({ error: INVALID }, { status: 400 });

    await db.run(
      "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?",
      passwordHash, reset.user_id
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
