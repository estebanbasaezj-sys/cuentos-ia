import { ART_STYLES, COLOR_PALETTES } from './constants';
import { HERO_MARK, SPELL_MARK } from './catalog';
import { WORLD_SHEETS, GIFT_SHEETS, SOFIA_STYLE, heroSheet } from './story-cast';
import type { AvatarSheet } from '@/types';

export function buildStoryPrompt(params: {
  childName: string;
  ageGroup: string;
  theme: string;
  tone: string;
  pageCount: number;
  traits?: { mascota?: string; colorFavorito?: string };
}): string {
  const traitsLines: string[] = [];
  if (params.traits?.mascota) traitsLines.push(`Incluye a su mascota: ${params.traits.mascota}.`);
  if (params.traits?.colorFavorito) traitsLines.push(`Su color favorito es ${params.traits.colorFavorito}.`);

  return `Eres un escritor experto de cuentos infantiles en español latinoamericano.
Genera un cuento de ${params.pageCount} páginas para un niño/a de ${params.ageGroup} años llamado/a ${params.childName}.

Tema: ${params.theme}
Tono: ${params.tone}
${traitsLines.length > 0 ? traitsLines.join('\n') : ''}

REGLAS ESTRICTAS:
- Cada página debe tener 2-4 oraciones claras con vocabulario adecuado a la edad.
- La última frase de cada página debe conectar naturalmente con la siguiente.
- Final feliz y mensaje positivo.
- PROHIBIDO: violencia, contenido sexual, instrucciones peligrosas, datos de contacto reales, contenido aterrador.
- Usa español latinoamericano neutro.

RESPONDE ÚNICAMENTE con JSON válido (sin markdown, sin bloques de código), con esta estructura exacta:
{
  "titulo": "Título del cuento",
  "personajes": [
    {
      "nombre": "Nombre",
      "edad_estimada": "5 años",
      "genero": "niña",
      "descripcion_visual": "Descripción física EXTREMADAMENTE detallada..."
    }
  ],
  "paginas": [
    { "numero": 1, "texto": "Texto de la página 1...", "descripcion_escena": "Descripción visual breve de la escena para ilustración. Menciona a los personajes por nombre." }
  ]
}

REGLAS CRITICAS PARA PERSONAJES (las ilustraciones dependen de esto):
- Para el protagonista, estima la edad segun el grupo de edad (${params.ageGroup} años).
- Incluye "edad_estimada" y "genero" como campos separados.
- La descripcion_visual DEBE incluir en este orden exacto:
  1) Género y edad exacta
  2) Etnia/tono de piel específico
  3) Tipo, largo y color EXACTO del pelo, con peinado específico
  4) Forma y color de ojos
  5) Ropa COMPLETA: parte superior, parte inferior, calzado (todo con colores y detalles)
  6) Accesorios si los hay (cintas, lentes, collares, etc)
  7) Constitución física (altura, complexión)
- EJEMPLO: "niña de 5 años, piel morena clara con pecas en las mejillas, pelo castaño oscuro largo hasta la cintura con dos trenzas adornadas con cintas rojas, ojos grandes color café claro con pestañas largas, vestido azul cielo con estampado de margaritas blancas y cuello redondo, medias blancas hasta la rodilla, zapatos rojos de hebilla, complexión delgada y estatura baja para su edad"
- El personaje SIEMPRE usa la misma ropa en TODAS las páginas del cuento. No cambies su apariencia.
- En cada descripcion_escena, menciona a los personajes por nombre y describe qué están haciendo.
- Incluye al protagonista y a cualquier otro personaje relevante (amigos, mascotas, familiares).`;
}

export function buildImagePrompt(params: {
  sceneDescription: string;
  childName: string;
  ageGroup: string;
  pageNumber: number;
  totalPages?: number;
  artStyle?: string;
  colorPalette?: string;
  characterDescriptions?: string;
}): string {
  const stylePrompt = (ART_STYLES.find((s) => s.value === params.artStyle) || ART_STYLES[0]).prompt;
  const colorPrompt = (COLOR_PALETTES.find((c) => c.value === params.colorPalette) || COLOR_PALETTES[0]).prompt;

  let charBlock: string;
  if (params.characterDescriptions) {
    // Split by character entries and format each one prominently
    const characters = params.characterDescriptions.split(/\.\s*(?=[A-ZÁ-Ú])/);
    const charLines = characters
      .filter(c => c.trim())
      .map(c => `[CHARACTER - DO NOT ALTER APPEARANCE] ${c.trim()}`)
      .join('\n');

    charBlock = `
=== MANDATORY CHARACTER APPEARANCES (must match EXACTLY on every page) ===
${charLines}
=== END CHARACTER APPEARANCES ===

CRITICAL: The characters above MUST look IDENTICAL to their descriptions in every illustration. Same skin tone, same hair style and color, same clothing, same eye color. Do NOT change any physical feature. This is page ${params.pageNumber}${params.totalPages ? ` of ${params.totalPages}` : ''} of the same story.`;
  } else {
    charBlock = `The main character is a child named ${params.childName}, approximately ${params.ageGroup} years old.`;
  }

  return `Children's book illustration for young children.

Art style: ${stylePrompt}
Color palette: ${colorPrompt}

${charBlock}

SCENE (page ${params.pageNumber}): ${params.sceneDescription}

RULES:
- Follow the character descriptions EXACTLY - do not change any physical feature
- Follow the scene description - include all animals, objects, and elements described
- Safe, cheerful, age-appropriate content for children
- NO text, words, letters, or numbers in the image
- Professional children's book quality illustration`;
}

// ==================== Creador de Sofia: personaje + mundo + objeto ====================

export function buildSofiaStoryPrompt(params: {
  heroId: number;
  worldId: number;
  giftId: number;
  ageGroup: string;
  tone: string;
  pageCount: number;
  /** Tema libre que escribió la familia, si lo hay. */
  idea?: string;
  traits?: { mascota?: string; colorFavorito?: string };
  /** true: el cuento se ilustra con los dibujos de la casa y debe calzar con ellos. */
  houseArt?: boolean;
  /** Protagonista creado con una foto. */
  avatar?: AvatarSheet;
}): string {
  const hero = heroSheet(params);
  const world = WORLD_SHEETS[params.worldId];
  const gift = GIFT_SHEETS[params.giftId];

  const extras: string[] = [];
  if (params.idea) {
    extras.push(
      `LO MÁS IMPORTANTE: la familia pidió un cuento sobre «${params.idea}». La historia entera debe tratar de eso; ` +
        'el mundo y el objeto mágico están al servicio de esa idea.'
    );
  }
  if (params.traits?.mascota) extras.push(`Aparece su mascota: ${params.traits.mascota}.`);
  if (params.traits?.colorFavorito) extras.push(`El color ${params.traits.colorFavorito} tiene un papel en la historia.`);

  const scenes = [
    `${HERO_MARK} llega a ${world.lugar} y descubre que algo curioso ocurre.`,
    `Se ve a ${world.pista}. Ese personaje cuenta su problema.`,
    `${HERO_MARK} encuentra ${gift.que} y dice ${SPELL_MARK}.`,
    `${HERO_MARK} usa el objeto con una idea ingeniosa.`,
    `Se ve a ${world.final}. Todo termina bien.`,
  ];
  const houseScenes = params.pageCount === 3
    ? [`${scenes[0]} Conoce a ${world.pista}.`, `${scenes[2]} Lo usa con una idea ingeniosa.`, scenes[4]]
    : scenes;

  const sceneRules = params.houseArt
    ? `Los dibujos ya existen. Cada página debe calzar con el suyo, pero inventa tú la causa, la idea y los diálogos:
${houseScenes.map((scene, i) => `Página ${i + 1}: ${scene}`).join('\n')}`
    : 'Inventa una trama propia de este mundo, con un problema pequeño y concreto, un personaje nuevo que pide ayuda y una solución ingeniosa.';

  return `Escribe un cuento original de ${params.pageCount} páginas para leer en voz alta a niños de ${params.ageGroup} años.

PROTAGONISTA: ${HERO_MARK}, ${hero.quien}. Escribe siempre su nombre exactamente así: ${HERO_MARK}, con llaves, también en el título y en las escenas.
MUNDO: ${world.lugar}.
OBJETO MÁGICO: ${gift.que}. Es clave para resolver la historia.
PALABRAS MÁGICAS: ${HERO_MARK} las dice una sola vez, al usar el objeto. Escríbelas exactamente así: «¡${SPELL_MARK}!», con las llaves. La app las cambia por las que eligió la familia: no inventes otras palabras mágicas.
TONO: ${params.tone}.
${extras.join('\n')}

${sceneRules}

ESTILO:
- Cada página tiene 2 o 3 oraciones cortas, de 25 a 45 palabras en total, con vocabulario para la edad.
- No describas cómo se ve ${HERO_MARK} (pelo, ropa, lentes): eso ya lo muestran los dibujos.
- Humor, detalles sorprendentes y sonidos. Diálogos con raya (—). Nada de moralejas explícitas.
- El final resuelve el problema y deja una imagen divertida o tierna.
- Cada "descripcion_escena" muestra exactamente el momento que cuenta el texto de ESA página: los mismos
  personajes, objetos y acciones, en el mismo lugar. Nada que el texto no diga y nada de otra página.
- Español latinoamericano neutro.
- PROHIBIDO: violencia, miedo intenso, peligro real, contenido sexual, marcas, datos personales o de contacto.

RESPONDE ÚNICAMENTE con JSON válido, con esta estructura:
{
  "titulo": "Título corto y llamativo, de 3 a 6 palabras",
  "personajes": [{ "nombre": "Nombre", "descripcion_visual": "Solo personajes secundarios: especie, colores, ropa y tamaño" }],
  "paginas": [{ "texto": "Texto de la página", "descripcion_escena": "Qué se ve en la ilustración: quién está, qué hace y dónde" }]
}`;
}

export function buildSofiaImagePrompt(params: {
  heroId: number;
  avatar?: AvatarSheet;
  /** Texto de la página, para que el dibujo cuente lo mismo. */
  pageText?: string;
  worldId: number;
  giftId: number;
  heroName: string;
  scene: string;
  sideCharacters?: string;
  artStyle?: string;
  colorPalette?: string;
  pageNumber: number;
  totalPages: number;
}): string {
  const custom = ART_STYLES.find((s) => s.value === params.artStyle && s.value !== 'sofia');
  const palette = COLOR_PALETTES.find((c) => c.value === params.colorPalette);

  return `Children's storybook illustration, page ${params.pageNumber} of ${params.totalPages}.
Reference image 1 is the main character, ${params.heroName}. Reference image 2 is the world where the story happens.
Draw a NEW wide scene, keeping exactly the same character design.

${custom
    ? `Art style: ${custom.prompt}. Repaint everything in this style: use the references only for the character's features, clothes and the place, NOT for their 3D rendering.`
    : `Art style: same as the references. ${SOFIA_STYLE}`}
${palette ? `Color palette: ${palette.prompt}` : ''}
Main character: ${params.heroName}, ${heroSheet(params).look}. Same appearance and clothes on every page.
World: ${WORLD_SHEETS[params.worldId].look}.
Magic object, only if the scene mentions it: ${GIFT_SHEETS[params.giftId].look}.
${params.sideCharacters ? `Other characters, same look on every page: ${params.sideCharacters}` : ''}

SCENE: ${params.scene}
${params.pageText ? `
This page of the book reads (in Spanish): «${params.pageText}»
The picture must show this exact moment, with every character and object it mentions.
` : ''}
RULES: full bodies visible, main action centered, cheerful and safe for young children, nothing scary, only one ${params.heroName}, NO text, letters, numbers, logos or frames.`;
}
