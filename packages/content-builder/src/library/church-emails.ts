/**
 * Adresses électroniques des annuaires d'églises. Une paroisse en écrit parfois une dans ses horaires, souvent celle d'une
 * personne : elles s'ôtent à l'assemblage, quelle que soit la source. Les autres mots restent.
 */

/** Document d'un annuaire : `churches/confessio`, `churches/e12`, `churches/index`. */
const CHURCH_DOCUMENT = /^churches\//u;

/** « nom@paroisse.example », même avec une espace après l'arobase. « Messe @ St. Jean » et « @paroisse » n'en sont pas. */
const EMAIL = /(?:mailto:)?[\p{L}\p{N}._%+-]+@ ?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/gu;

/** Ôte les adresses d'une ligne, et ce qui ne servait qu'à les introduire : « (…) », « : », « , ». */
function removeFromLine(line: string): string {
  const rest = line.replace(EMAIL, '');
  if (rest === line) return line;
  return rest
    .replace(/\(\s*\)/gu, '')
    .replace(/[\s:;,⇒-]+(?=[.,)]|$)/gu, '')
    .replace(/ {2,}/gu, ' ')
    .trim();
}

function removeFromText(text: string): string {
  const rest = text.split('\n').map(removeFromLine).join('\n');
  return rest === text ? text : rest.trim();
}

function removeFrom(value: unknown): unknown {
  if (typeof value === 'string') return value.includes('@') ? removeFromText(value) : value;
  if (Array.isArray(value)) return value.map(removeFrom);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, removeFrom(item)]));
}

/**
 * Document prêt pour la bibliothèque : sans adresse électronique si c'est celui d'un annuaire d'églises, inchangé sinon.
 * Une phrase qui n'était qu'une adresse reste, vide : les églises la désignent par son rang.
 */
export const removeChurchEmails = <T>(name: string, content: T): T =>
  CHURCH_DOCUMENT.test(name) ? (removeFrom(content) as T) : content;
