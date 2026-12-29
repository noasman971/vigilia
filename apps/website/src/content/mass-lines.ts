/**
 * Lignes d'une messe : le texte latin que compose le moteur, découpé pour l'affichage. Ses jetons
 * (docs/messe.md, « Jetons ») deviennent la prière qu'ils nomment ; ses marques d'édition s'en vont. Aucun
 * mot n'est ajouté ni corrigé.
 */

/** Genre d'une ligne : référence ou rubrique, titre, texte, verset, répons. */
export type MassLineKind = 'ref' | 'h' | 't' | 'v' | 'r';

/** Une ligne : son genre, puis son texte. */
export type MassLine = readonly [kind: MassLineKind, text: string];

/** Texte latin d'une prière commune (« Per Dominum »), ou `null` si la base ne l'a pas. */
export type FindPrayer = (name: string) => string | null;

/** Ligne vide entre deux oraisons : la base l'écrit « _ ». */
export const BLANK_LINE = '_';

const HTML_LETTERS: Readonly<Record<string, string>> = { Alpha: 'Α', Omega: 'Ω', Psi: 'Ψ' };

/** Ôte les marques d'édition, comme Divinum Officium à l'affichage, et écrit la croix. */
export const cleanText = (text: string): string =>
  text
    .replace(/\bwait\d+|[`~{}]/g, '')
    .replace(/&#(\d+);/g, (_mark, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&(Alpha|Omega|Psi);/g, (_mark, name: string) => HTML_LETTERS[name] ?? '')
    .replace(/\+{1,3}/g, '✠')
    .replace(/\s+/g, ' ')
    .trim();

function readLine(line: string): MassLine[] {
  const [, mark = '', rest = ''] = /^(!{1,3}|#|[vVrR]\.(?=\s|~|$))?(.*)$/.exec(line) ?? [];
  const text = cleanText(rest);
  if (text === '') return [];
  if (mark === '!') return [['ref', text]];
  if (mark === '#' || mark.startsWith('!')) return [['h', text]];
  return [[mark === 'V.' ? 'v' : mark === 'R.' ? 'r' : 't', text]];
}

/** Lignes du jeton `$Per Dominum` ou `&Gloria`, telles que la page les montre. */
function readToken(token: string, findPrayer: FindPrayer): MassLine[] {
  const name = token === 'DominusVobiscum' ? 'Dominus vobiscum' : token;
  if (name === 'Deo gratias') return [];
  const prayer = findPrayer(name);
  if (prayer === null) throw new Error(`Messe du site : prière absente de la base, « ${name} ».`);
  const lines = prayer.split('\n').map((line) => cleanText(line.replace(/^\w\. /, '')));
  const [first = '', second = ''] = lines;
  if (name === 'Oremus') return [['v', first]];
  if (name === 'Gloria') return [['t', `${first} ${second}`]];
  if (name === 'Laus tibi') return [['t', second]];
  if (/^(Per|Qui) /.test(name)) return [['t', first]];
  return prayer.split('\n').flatMap(readLine);
}

/**
 * Découpe le texte d'une section.
 * @param text Texte composé par le moteur, jetons compris.
 * @param findPrayer Lecture des prières communes de la base.
 * @throws {Error} si une prière nommée par un jeton est absente.
 */
export function splitMassText(text: string, findPrayer: FindPrayer): MassLine[] {
  const lines = text.split('\n').flatMap((raw) => {
    const line = raw.trim();
    const token = /^[$&]([A-Za-z][\w ]*?)\.?$/.exec(line)?.[1];
    return token === undefined ? readLine(line) : readToken(token, findPrayer);
  });
  const isBlank = (line: MassLine | undefined) => line === undefined || line[1] === BLANK_LINE;
  // Une seule marque entre deux textes, et aucune au début ni à la fin.
  const separated = lines.filter((line, index) => !isBlank(line) || !isBlank(lines[index - 1]));
  return isBlank(separated.at(-1)) ? separated.slice(0, -1) : separated;
}
