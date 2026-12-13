import crypto from 'crypto';

export const RESET_CODE_MINUTES = 15;
export const MAX_RESET_ATTEMPTS = 5;
export const MAX_RESETS_PER_15_MIN = 3;
export const MAX_RESETS_PER_DAY = 8;

export function createResetCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/** En la base de datos solo se guarda esta huella, nunca el código. */
export function hashResetCode(resetId: string, code: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Falta NEXTAUTH_SECRET');
  return crypto.createHmac('sha256', secret).update(`${resetId}:${code}`).digest('hex');
}

export function matchesResetCode(resetId: string, code: string, storedHash: string): boolean {
  const a = Buffer.from(hashResetCode(resetId, code));
  const b = Buffer.from(storedHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
