import crypto from 'crypto';

export interface GuestStory {
  id: string;
  heroId: number;
  worldId: number;
  giftId: number;
  length: 'breve' | 'normal';
  title: string;
  pages: string[];
}

function hmac(value: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Falta NEXTAUTH_SECRET');
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

/** Firma el cuento para que, al guardarlo en una cuenta, solo se acepte lo que escribió el servidor. */
export function signGuestStory(s: GuestStory): string {
  return hmac(JSON.stringify(['invitado', s.id, s.heroId, s.worldId, s.giftId, s.length, s.title, s.pages]));
}

export function isGuestStorySigned(story: GuestStory, signature: string): boolean {
  const a = Buffer.from(signGuestStory(story));
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Identifica la conexión solo durante el día: no se guarda la dirección IP ni sirve para seguir a nadie. */
export function guestKey(req: Request): string {
  const ip =
    req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  return `invitado:${hmac(`${new Date().toISOString().slice(0, 10)}:${ip}`).slice(0, 24)}`;
}
