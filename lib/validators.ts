import { z } from 'zod';
import { HEROES, WORLDS, GIFTS } from './catalog';

const heroId = z.number().int().min(0).max(HEROES.length - 1);
const worldId = z.number().int().min(0).max(WORLDS.length - 1);
const giftId = z.number().int().min(0).max(GIFTS.length - 1);
const nickname = z.string().trim().max(30, 'Máximo 30 caracteres');
const spell = z.string().trim().max(48, 'Máximo 48 caracteres');
/** Lo que la familia escribe sobre de qué quiere su cuento. */
const idea = z.string().trim().max(200, 'Máximo 200 caracteres');

export const createStorySchema = z.object({
  childName: z.string().min(1, 'El nombre es obligatorio').max(30, 'Máximo 30 caracteres'),
  childAgeGroup: z.enum(['0-2', '3-5', '6-8', '9-12'], {
    error: 'Selecciona un grupo de edad',
  }),
  theme: z.string().min(1, 'El tema es obligatorio').max(100, 'Máximo 100 caracteres'),
  tone: z.enum(['tierno', 'divertido', 'educativo'], {
    error: 'Selecciona un tono',
  }),
  length: z.enum(['breve', 'corto', 'normal', 'medio', 'largo'], {
    error: 'Selecciona un largo',
  }),
  artStyle: z.string().optional(),
  colorPalette: z.string().optional(),
  imageQuality: z.enum(['standard', 'high']).optional(),
  authorName: z.string().max(50, 'Máximo 50 caracteres').optional(),
  dedication: z.string().max(100, 'Máximo 100 caracteres').optional(),
  traits: z.object({
    mascota: z.string().max(30).optional(),
    colorFavorito: z.string().max(30).optional(),
  }).optional(),
  // Creador de Sofia: personaje, mundo y objeto de la casa
  cast: z.object({
    heroId, worldId, giftId, spell: spell.optional(), idea: idea.optional(), avatarId: z.string().uuid().optional(),
  }).optional(),
});

export const guestStorySchema = z.object({
  heroId,
  worldId,
  giftId,
  length: z.enum(['breve', 'normal']),
  idea: idea.optional(),
});

export const avatarSchema = z.object({
  name: z.string().trim().min(1, 'Escribe su nombre').max(20, 'Máximo 20 caracteres'),
  // JPEG reducido en el navegador: unos 300 KB
  photo: z.string().regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, 'Foto inválida').max(3_000_000, 'La foto es muy grande'),
  consent: z.literal(true, { error: 'Falta la autorización de una persona adulta a cargo' }),
});

export const importStorySchema = z.object({
  story: guestStorySchema.omit({ idea: true }).extend({
    id: z.string().uuid(),
    title: z.string().min(1).max(200),
    pages: z.array(z.string().min(1).max(2000)).min(1).max(8),
  }),
  signature: z.string().max(200),
  nickname: nickname.optional(),
  spell: spell.optional(),
});

const storyKey = z.string().min(1).max(64);
export const preferencesSchema = z.object({
  avatar: z.number().int().min(0).max(HEROES.length - 1),
  mute: z.boolean(),
  big: z.boolean(),
  night: z.boolean(),
  voice: z.enum(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer']),
  speed: z.number().min(0.5).max(2),
  favorites: z.array(storyKey).max(500),
  positions: z.record(storyKey, z.number().int().min(0).max(50)).refine((p) => Object.keys(p).length <= 500),
}).partial();

export const registerSchema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres').max(50),
  email: z.string().trim().toLowerCase().email('Correo inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  isAdult: z.literal(true, {
    error: 'Debes confirmar que eres mayor de edad',
  }),
});

export const loginSchema = z.object({
  email: z.string().email('Correo inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

export const reportSchema = z.object({
  reason: z.string().min(5, 'Describe el motivo (mínimo 5 caracteres)').max(500),
});

export const shareSchema = z.object({
  expiresInDays: z.number().int().min(1).max(30),
});

export const updatePagesSchema = z.object({
  pages: z.array(z.object({
    id: z.string(),
    text: z.string().min(1).max(2000),
  })),
});

export const narrateStorySchema = z.object({
  voice: z.enum(['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'], {
    message: 'Selecciona una voz válida',
  }),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo inválido'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo inválido'),
  token: z.string().trim().regex(/^\d{6}$/, 'El código tiene 6 dígitos'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
});

export type CreateStoryInput = z.infer<typeof createStorySchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
