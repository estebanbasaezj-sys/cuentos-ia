// Personajes, mundos, objetos y cuentos de la casa. Lo usan el navegador y el servidor.

export const HEROES = ['Chispa', 'Lía', 'Milo', 'Leo', 'Pipo', 'Luna'] as const;

export const WORLDS = [
  'Bosque mágico',
  'Espacio',
  'Bajo el mar',
  'Reino encantado',
  'Dinosaurios',
  'Isla pirata',
  'Dulcilandia',
  'Nieve y hielo',
  'Entre nubes',
] as const;

export const GIFTS = ['Llave de oro', 'Pincel mágico', 'Estrella fugaz'] as const;

export const DEFAULT_SPELL = 'Chispas y cosquillas';

/**
 * El apodo y las palabras mágicas que escribe la familia no se envían a la IA: el modelo usa
 * estas marcas y la app las reemplaza después.
 */
export const HERO_MARK = '{HEROE}';
export const SPELL_MARK = '{FRASE}';

export function fillMarks(text: string, heroName: string, spell: string): string {
  return text
    .replace(/\{\s*H[EÉ]ROE\s*\}/gi, () => heroName)
    .replace(/\{\s*FRASE\s*\}/gi, () => spell);
}

/** Largos que ofrece el creador. Los marcados como premium solo se muestran a quien los tiene. */
export const STORY_LENGTHS = [
  { value: 'breve', pages: 3, premium: false },
  { value: 'normal', pages: 5, premium: false },
  { value: 'medio', pages: 6, premium: true },
  { value: 'largo', pages: 8, premium: true },
] as const;

export type StoryLength = (typeof STORY_LENGTHS)[number]['value'];

export const art = (name: string) => `/art/${name}.webp`;

/** Ilustraciones de la casa para un cuento de invitado, en el orden de sus páginas. */
export function guestPics(heroId: number, worldId: number, giftId: number, length: 'breve' | 'normal'): string[] {
  const pics = [`world${worldId}`, `clue${worldId}`, `gift${giftId}`, `face${heroId}`, `ending${worldId}`].map(art);
  return length === 'breve' ? [pics[0], pics[2], pics[4]] : pics;
}

const TALE_TEXTS: string[][] = [
  [
    'La estrella que tenía hipo',
    'Chispa estaba contando estrellas cuando una cayó sobre un tronco. —Me llamo Luz y tengo… ¡hip!',
    'Cada hipito la hacía saltar. Al tercero quedó colgada de un árbol como una pera amarilla.',
    'Chispa quiso atraparla con su bufanda, se enredó las patas e inventó sin querer el baile del tallarín.',
    'Luz se rio tanto que se olvidó del hipo. De un último brinco volvió al cielo. Ahora parpadea cada vez que Chispa baila.',
  ],
  [
    'Milo y las burbujas de luz',
    'Milo quería encender los faroles del castillo. Pero cada vez que soplaba salían corazones de jabón.',
    '—¡La fiesta empieza pronto! —suspiró. Una luciérnaga aterrizó en su nariz. —¿Me llevas a volar?',
    'Milo sopló muy suave. Una a una, las luciérnagas subieron a bordo de burbujas transparentes.',
    'Cientos de corazones iluminaron el patio. Por primera vez en la historia del castillo, los faroles bailaron.',
  ],
  [
    'El baile de la Luna',
    'Lía y Pipo recibieron una invitación plateada. «Hoy, a medianoche, gran baile en la Luna».',
    'Llegaron puntuales, pero la radio no sonaba. Pipo revisó hasta el último tornillo de su antena.',
    '—¡Espera! —dijo Lía. Bajo sus botas sentía un pum, pum, pa. Pipo apoyó las manos en el suelo.',
    'Era el latido de la Luna. Dieron saltos tan largos que entre un paso y otro alcanzaban a contar tres estrellas.',
  ],
  [
    'El camino de las luciérnagas',
    'Miga y Coco ya iban a dormir cuando una lucecita les hizo señas desde el jardín.',
    'Siguieron a la luciérnaga por un puente. Al otro lado, una amiga suya estaba atrapada en una gota de rocío.',
    'Miga sostuvo la hoja y Coco le hizo cosquillas con la cola. ¡Plip! La gota rodó hasta el río.',
    'Las luciérnagas encendieron un camino de regreso a casa. Cuando los dos se acurrucaron en su canasto, apagaron las luces una a una.',
  ],
];

/** Cuentos de la portada. Su narración está grabada en public/voz. */
export const TALES = TALE_TEXTS.map(([title, ...pages], i) => ({
  id: `t${i}`,
  title,
  pages,
  pics: [`tale${i}`, `p2-${i}`, `p3-${i}`, `p4-${i}`].map(art),
  audio: pages.map((_, p) => `/voz/t${i}-${p}.mp3`),
}));
