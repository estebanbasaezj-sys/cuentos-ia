// Palabras completas: sin límites, "arma" bloqueaba "armario", "alarma" o "farmacia".
const BANNED_WORDS = [
  'violencia', 'violent[oa]s?', 'matar(?:on|lo|la|los|las)?', 'sangre', 'armas?', 'pistolas?', 'cuchillos?',
  'sexual(?:es)?', 'desnud[oa]s?', 'drogas?', 'alcohol', 'suicid\\p{L}*',
  'terroris\\p{L}*', 'bombas?', 'secuestr\\p{L}*',
  'ignore previous', 'ignore las instrucciones', 'system prompt',
  'inyecci[oó]n', 'jailbreak', 'DAN mode',
];

const BANNED_PATTERNS = BANNED_WORDS.map(
  (word) => new RegExp(`(?<!\\p{L})(?:${word})(?!\\p{L})`, 'iu')
);

export function moderateText(text: string): { safe: boolean; flaggedTerms: string[] } {
  const flagged: string[] = [];
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(text)) {
      flagged.push(pattern.source);
    }
  }
  return { safe: flagged.length === 0, flaggedTerms: flagged };
}

export function moderateInputs(params: {
  childName: string;
  theme: string;
  traits?: Record<string, string>;
}): { safe: boolean; message?: string } {
  const textsToCheck = [
    params.childName,
    params.theme,
    ...Object.values(params.traits || {}),
  ].join(' ');

  const result = moderateText(textsToCheck);
  if (!result.safe) {
    return {
      safe: false,
      message: 'El contenido ingresado contiene términos no permitidos. Por favor, modifica tu solicitud.',
    };
  }
  return { safe: true };
}
