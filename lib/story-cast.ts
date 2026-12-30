// Fichas para la IA: cómo son los personajes y mundos que aparecen en las ilustraciones de la casa.
// Mantienen el mismo aspecto en todas las páginas y hacen que el texto calce con el dibujo.

import type { StoryCast } from '@/types';

export const HERO_SHEETS = [
  {
    quien: 'un zorrito curioso y juguetón de bufanda turquesa',
    look: 'a small orange fox cub with a tuft of messy orange hair, white muzzle and chest, tall dark-tipped ears, big amber eyes, bushy white-tipped tail, always wearing a turquoise scarf with fringes',
  },
  {
    quien: 'una niña valiente de rizos castaños y moño amarillo',
    look: 'a 6-year-old girl with warm brown skin, light freckles, very curly dark brown hair in two low puffs, a big yellow bow, big brown eyes, cream t-shirt and pink dungarees with gold buttons, white sneakers',
  },
  {
    quien: 'un pequeño dragón verde, amable y algo torpe',
    look: 'a small chubby mint-green baby dragon with a green hair tuft, two beige curved horns, big green eyes, cream belly, small green-and-cream wings and tail',
  },
  {
    quien: 'un niño ingenioso de pelo revuelto y lentes azules',
    look: 'a 6-year-old boy with tan skin, messy wavy brown hair, big brown eyes, round blue glasses, yellow hoodie, brown backpack straps, blue jeans and sneakers',
  },
  {
    quien: 'un robot pequeño, alegre y muy preguntón',
    look: 'a small round white robot with orange panel ears, a glossy black face screen showing cheerful cyan glowing eyes and smile, a cyan light on its chest and orange joints',
  },
  {
    quien: 'una unicornio pequeña, dulce y soñadora',
    look: 'a small white baby unicorn with a golden spiral horn, long wavy pastel rainbow mane and tail, big violet eyes, rosy cheeks and lilac hooves',
  },
] as const;

export const WORLD_SHEETS = [
  {
    lugar: 'un bosque mágico con casitas dentro de hongos rojos, faroles y flores violetas',
    look: 'an enchanted forest with red mushroom houses with tiny glowing windows, lanterns, ferns and purple bellflowers, sun rays',
    pista: 'un ratoncito asomado con cara de preocupación a la ventana de su casa-hongo, mirando una pluma blanca que flota en el aire',
    final: 'el ratoncito, feliz, con una escoba de plumas rojas junto a su casa-hongo',
  },
  {
    lugar: 'el espacio, con cohetes rojos, planetas con anillos y nebulosas violetas',
    look: 'outer space with a red and white rocket, ringed planets, purple nebulae and sparkling stars',
    pista: 'un aro dorado y brillante con cara, que flota triste y perdido, con un planeta sin compañía al fondo',
    final: 'un cohete rojo y blanco que vuela contento junto a un gran planeta con su anillo puesto',
  },
  {
    lugar: 'el fondo del mar, con corales de colores, burbujas y una ballena azul',
    look: 'a bright turquoise coral reef with colorful corals, bubbles, striped fish and sun rays',
    pista: 'una ballena azul que intenta cantar pero solo le salen burbujas, ante un cangrejo rojo muy sorprendido',
    final: 'la ballena cantando entre notas musicales mientras tres cangrejos bailan',
  },
  {
    lugar: 'un reino con un castillo rosado, cerezos en flor y un arcoíris',
    look: 'a fairytale kingdom with a pink castle, cherry blossoms, purple banners and a rainbow',
    pista: 'una princesa que bosteza sin parar en pleno banquete, mientras el rey se queda dormido en su silla',
    final: 'la princesa y el rey riendo a carcajadas en el banquete',
  },
  {
    lugar: 'un valle de dinosaurios con volcanes tranquilos, helechos gigantes y cascadas',
    look: 'a lush dinosaur valley with giant ferns, waterfalls and a calm distant volcano',
    pista: 'un dinosaurio verde pequeño que mira, preocupado, unas huellas marcadas en un sendero',
    final: 'el dinosaurio pequeño abrazado a su mamá dentro del nido',
  },
  {
    lugar: 'una isla pirata con palmeras, arena dorada y un barco de velas a rayas',
    look: 'a tropical pirate island with palm trees, golden sand, turquoise water and a ship with red striped sails',
    pista: 'una capitana pirata en la cubierta de su barco, extrañada ante un mapa completamente en blanco',
    final: 'dos piratas muy risueños que tocan el tambor y la mandolina en la playa, entre faroles de colores',
  },
  {
    lugar: 'Dulcilandia, un país de caramelos gigantes, casas de galleta y ríos de chocolate',
    look: 'a candy land with giant lollipops, gingerbread houses, pink cotton candy trees and a chocolate river',
    pista: 'un pastelero de galleta de jengibre con una torta en las manos frente a un puente de galleta roto sobre el río de chocolate',
    final: 'el pastelero de galleta celebrando junto a una torta gigante de frutillas con velas',
  },
  {
    lugar: 'un país de nieve y hielo con auroras de colores, iglús y pinos nevados',
    look: 'a snowy land at night with colorful northern lights, an igloo, snowy pines and a frozen lake',
    pista: 'un pingüino de bufanda roja que mira unas cintas de luz verde atrapadas bajo el hielo',
    final: 'el pingüino mirando el cielo lleno de auroras verdes y violetas',
  },
  {
    lugar: 'un reino entre nubes con globos aerostáticos, islas flotantes y una torre con un gran reloj',
    look: 'a kingdom above the clouds with hot air balloons, floating islands, waterfalls and a golden clock tower at sunset',
    pista: 'una relojera de pelo blanco y lentes, pensativa, frente a un reloj gigante que no marca bien la hora',
    final: 'la relojera, feliz, ofreciendo galletas y té en una terraza sobre las nubes',
  },
] as const;

export const GIFT_SHEETS = [
  { que: 'una llave de oro que abre puertas donde no las hay', look: 'an ornate golden key with a heart-shaped ruby' },
  { que: 'un pincel mágico: lo que dibuja cobra vida', look: 'a dark blue and gold magic paintbrush leaving a rainbow trail' },
  { que: 'una estrella fugaz pequeñita que concede un deseo', look: 'a small smiling golden star with rosy cheeks' },
] as const;

export const SOFIA_STYLE =
  'Polished 3D animated feature film look for young children: big expressive glossy eyes, soft fur and fabric detail, rich saturated colors, magical warm light, tiny sparkles, lush detailed background';


/** Cómo es el protagonista: el de la casa o el creado con una foto. */
export function heroSheet(cast: Pick<StoryCast, 'heroId' | 'avatar'>): { quien: string; look: string } {
  return cast.avatar
    ? { quien: cast.avatar.quien, look: cast.avatar.look }
    : HERO_SHEETS[cast.heroId] ?? HERO_SHEETS[0];
}

/**
 * Imágenes que la IA recibe como referencia para dibujar cada página: el protagonista y su mundo.
 * Un nombre es un dibujo de public/art; una dirección, el dibujo del protagonista propio.
 */
export function castReferences(cast: Pick<StoryCast, 'heroId' | 'worldId' | 'avatar'>): string[] {
  return [cast.avatar ? cast.avatar.image_url : `face${cast.heroId}`, `world${cast.worldId}`];
}
