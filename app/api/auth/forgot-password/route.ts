import { NextResponse } from 'next/server';
import { v4 as uuid } from 'uuid';
import db, { initializeDb } from '@/lib/db';
import { forgotPasswordSchema } from '@/lib/validators';
import { isEmailConfigured, sendPasswordResetEmail } from '@/lib/email';
import {
  createResetCode,
  hashResetCode,
  MAX_RESETS_PER_15_MIN,
  MAX_RESETS_PER_DAY,
  RESET_CODE_MINUTES,
} from '@/lib/password-reset';

export async function POST(req: Request) {
  try {
    const parsed = forgotPasswordSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos inválidos' },
        { status: 400 }
      );
    }

    if (!isEmailConfigured()) {
      console.error('Recuperación de contraseña: faltan SMTP_USER y SMTP_PASS');
      return NextResponse.json(
        { error: 'El envío de correos no está disponible por ahora. Intenta más tarde.' },
        { status: 503 }
      );
    }

    await initializeDb();
    const user = await db.get<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE LOWER(email) = ?',
      parsed.data.email
    );

    // Misma respuesta exista o no la cuenta
    if (!user) return NextResponse.json({ ok: true });

    const recent = await db.get<{ quarter: number; day: number }>(
      `SELECT COUNT(CASE WHEN created_at >= datetime('now', '-15 minutes') THEN 1 END) AS quarter,
              COUNT(*) AS day
       FROM password_resets WHERE user_id = ? AND created_at >= datetime('now', '-1 day')`,
      user.id
    );
    if ((recent?.quarter || 0) >= MAX_RESETS_PER_15_MIN || (recent?.day || 0) >= MAX_RESETS_PER_DAY) {
      return NextResponse.json(
        { error: 'Pediste demasiados códigos. Espera unos minutos e intenta de nuevo.' },
        { status: 429 }
      );
    }

    const id = uuid();
    const code = createResetCode();
    const expiresAt = new Date(Date.now() + RESET_CODE_MINUTES * 60 * 1000).toISOString();

    await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0', user.id);
    await db.run(
      'INSERT INTO password_resets (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)',
      id, user.id, hashResetCode(id, code), expiresAt
    );

    try {
      await sendPasswordResetEmail(user.email, code);
    } catch (err) {
      console.error('No se pudo enviar el correo de recuperación:', (err as Error).message);
      return NextResponse.json(
        { error: 'No pudimos enviar el correo. Intenta de nuevo en unos minutos.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Forgot password error:', error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
