/** Une partition lue et contrôlée : ce que le dessin doit rendre, ni plus ni moins. */
export interface GabcScore {
  /** Titre, pris dans l'en-tête `name`. */
  name: string;
  /** Mention au-dessus de l'initiale, prise dans l'en-tête `annotation` (souvent le mode). */
  annotation: string | undefined;
  /** Corps de la partition, sans l'en-tête. */
  body: string;
  /** Texte chanté, sans balise, syllabe après syllabe. */
  syllables: string[];
  /** Place de chaque note sur la portée, dans l'ordre : 0 pour « c », 1 pour « d »… */
  staffPositions: number[];
}

/** Partition refusée : une faute, ou un signe que le paquet ne prend pas en charge. */
export class GabcError extends Error {
  override name = 'GabcError';
}

const HEADER_END_PATTERN = /^%%[ \t]*$/m;
const HEADER_LINE_PATTERN = /^([\w-]+)[ \t]*:(.*?);;?[ \t]*$/;
const SEGMENT_PATTERN = /([^()]*)\(([^()]*)\)/y;
const UNSUPPORTED_TEXT_PATTERN = /[<>{}[\]$\\~^|]/;

/**
 * Signes admis entre parenthèses. Chacun a été essayé un par un avec exsurge-ts 2.8.7, qui ignore sans
 * rien dire un signe inconnu : ce qui n'est pas dans cette liste est donc refusé.
 */
const CLEF = /[cf]b?[1-4]/y;
const ACCIDENTAL = /[a-m][xy#]/y;
const CUSTOS = /[a-m]\+|z0/y;
const SEPARATOR = /::|:|;[1-6]?|,|`|\^|\/\/|\/0|\/|!|[zZ]|\s/y;
const NOTE = /-?([a-mA-M])(?:[~<>=oOwWrR]|s{1,3}|v{1,3}|_{1,2}|\.{1,2}|'[01]?)*/y;

/** Place de la lettre « c » dans l'alphabet : l'interligne sous la première ligne vaut 0. */
const ZERO_POSITION_CODE = 'c'.charCodeAt(0);

function matchAt(pattern: RegExp, text: string, position: number): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(text);
}

/** Nombre de notes d'un signe : « vv » et « sss » répètent la note, les autres n'en font qu'une. */
function countRepeatedNotes(sign: string): number {
  return Math.max(1, ...(sign.match(/v+|s+/g) ?? []).map((repeated) => repeated.length));
}

function readNoteGroup(group: string): number[] {
  const positions: number[] = [];
  let index = 0;
  while (index < group.length) {
    const other = [CLEF, ACCIDENTAL, CUSTOS, SEPARATOR]
      .map((pattern) => matchAt(pattern, group, index))
      .find((match) => match !== null);
    const match = other ?? matchAt(NOTE, group, index);
    if (!match) throw new GabcError(`Signe non pris en charge dans « (${group}) » : « ${group[index]} ».`);
    if (!other) {
      const position = (match[1] ?? '').toLowerCase().charCodeAt(0) - ZERO_POSITION_CODE;
      positions.push(...Array.from({ length: countRepeatedNotes(match[0]) }, () => position));
    }
    index += match[0].length;
  }
  return positions;
}

function readSyllable(text: string): string {
  const plainText = text.replace(/<i>([^<>]*)<\/i>/g, '$1');
  const unsupported = UNSUPPORTED_TEXT_PATTERN.exec(plainText);
  if (unsupported) {
    throw new GabcError(`Balise ou signe non pris en charge dans le texte « ${text.trim()} ».`);
  }
  return plainText.trim();
}

function readBody(body: string): Pick<GabcScore, 'syllables' | 'staffPositions'> {
  const syllables: string[] = [];
  const staffPositions: number[] = [];
  let index = 0;
  while (index < body.length) {
    const segment = matchAt(SEGMENT_PATTERN, body, index);
    if (!segment) break;
    const syllable = readSyllable(segment[1] ?? '');
    if (syllable !== '') syllables.push(syllable);
    staffPositions.push(...readNoteGroup(segment[2] ?? ''));
    index += segment[0].length;
  }
  const rest = body.slice(index).trim();
  if (rest !== '') throw new GabcError(`Parenthèse manquante ou en trop, vers « ${rest.slice(0, 30)} ».`);
  return { syllables, staffPositions };
}

function readHeader(header: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const line of header.split('\n').filter((candidate) => !/^\s*(%.*)?$/.test(candidate))) {
    const match = HEADER_LINE_PATTERN.exec(line);
    if (!match) throw new GabcError(`Ligne d'en-tête illisible : « ${line.trim()} ».`);
    const key = match[1] ?? '';
    if (fields.has(key)) throw new GabcError(`En-tête « ${key} » donné deux fois.`);
    fields.set(key, (match[2] ?? '').trim());
  }
  return fields;
}

/**
 * Lit une partition GABC et la contrôle. Rien n'est corrigé ni deviné : une faute arrête la lecture.
 * @param source Fichier GABC entier, en-tête compris.
 * @throws {GabcError} Si la partition est fautive, vide, sans titre, ou porte un signe inconnu.
 */
export function readGabc(source: string): GabcScore {
  const text = source.replace(/\r\n?/g, '\n').normalize('NFC');
  const headerEnd = HEADER_END_PATTERN.exec(text);
  if (!headerEnd) throw new GabcError('En-tête absent : la ligne « %% » manque.');
  const fields = readHeader(text.slice(0, headerEnd.index));
  const name = fields.get('name');
  if (!name) throw new GabcError("Titre absent : l'en-tête « name » manque.");
  const body = text.slice(headerEnd.index + headerEnd[0].length).trim();
  if (!/^\([cf]b?[1-4]\)/.test(body)) throw new GabcError('La partition ne commence pas par une clé.');
  const { syllables, staffPositions } = readBody(body);
  if (staffPositions.length === 0) throw new GabcError('La partition ne contient aucune note.');
  return { name, annotation: fields.get('annotation') || undefined, body, syllables, staffPositions };
}
