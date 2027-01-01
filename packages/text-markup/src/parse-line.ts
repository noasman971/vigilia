/**
 * Une ligne du texte reçu. Les règles se lisent dans l'ordre de `LINE_RULES` : la première qui convient
 * gagne. L'ordre vient de Divinum Officium (`missa/ordo.pl`, `horas/horas.pl`, `resolve_refs`).
 */
import type { Block, BlockKind, MarkName, MarkupContext, Piece } from './markup-types.ts';
import { isScriptureReference } from './scripture-reference.ts';
import { findClosingParenthesis, splitInline, type InlineOptions } from './split-inline.ts';

/** Place de la ligne dans le texte. */
export interface LineContext extends MarkupContext {
  readonly isPassion: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

/** Ce qu'une ligne donne à son bloc. */
export type LineContent = Pick<Block, 'kind' | 'pieces' | 'opening' | 'role' | 'token'>;

/** Ligne analysée. */
export interface ParsedLine {
  readonly content: LineContent;
  /** « ~ » final : la ligne suivante continue celle-ci. */
  readonly joinsNext: boolean;
}

type LineRule = (body: string, context: LineContext) => LineContent | null;

const makeMark = (mark: MarkName, raw: string): Piece => ({ kind: 'mark', mark, raw });

const listMarks = (mark: MarkName, raw: string): Piece[] => (raw === '' ? [] : [makeMark(mark, raw)]);

const splitText = (text: string, context: LineContext, options: Partial<InlineOptions> = {}): Piece[] =>
  splitInline(text, { parentheses: context.parentheses, isPassion: context.isPassion, ...options });

/** Bloc fait d'un préfixe ôté, puis d'un texte. */
const createPrefixedContent = (
  kind: BlockKind,
  prefix: string,
  body: string,
  context: LineContext,
  options: Partial<InlineOptions> = {},
): LineContent => ({
  kind,
  pieces: [makeMark('prefix', prefix), ...splitText(body.slice(prefix.length), context, options)],
});

/** Ligne vide, « _ » qui sépare, « wait16 » (attente de l'ancien site). */
const readEmptyLine: LineRule = (body) => {
  if (body === '') return { kind: 'none', pieces: [] };
  if (/^[_`\s]+$/.test(body)) return { kind: 'separator', pieces: [makeMark('blank', body)] };
  if (/^wait\d+$/.test(body)) return { kind: 'none', pieces: [makeMark('wait', body)] };
  return null;
};

/** Ligne qui tient la place d'un autre texte : jeton, renvoi, marque « manquant ». */
const readStandInLine: LineRule = (body, { isFirst }) => {
  const pieces = [makeMark('prefix', body)];
  if (/^⟦manquant .*⟧$/.test(body)) return { kind: 'missing', pieces };
  if (body.startsWith('@'))
    return { kind: 'token', pieces, token: { sigil: '@', name: body.slice(1), args: null } };
  if (body.startsWith('#') && !isFirst)
    return { kind: 'token', pieces, token: { sigil: '#', name: body.replace(/^#+\s*/, ''), args: null } };
  // « &Alpha; » en tête de ligne est une lettre, pas un jeton.
  if (/^&(?:#\d+|\w+);/.test(body)) return null;
  const call = /^([$&])([^(]*?)\s*(?:\((.*)\))?\.?$/.exec(body);
  if (call === null) return null;
  const sigil = call[1] === '$' ? '$' : '&';
  // DO ôte tous les points du nom : « $Per Dominum. » appelle [Per Dominum].
  return {
    kind: 'token',
    pieces,
    token: { sigil, name: call[2]!.replaceAll('.', ''), args: call[3] ?? null },
  };
};

/** « !*D », « !*&Introibo », « !&AgnusHook » : la suite ne se dit que sous condition (Ordo de la messe). */
const readConditionLine: LineRule = (body, context) => {
  if (context.domain !== 'missa') return null;
  const match = /^!(\*?&[A-Za-z]+|\*[SRDn]*)\s*/.exec(body);
  if (match === null) return null;
  return { ...createPrefixedContent('ordoCondition', match[0], body, context), role: match[1] };
};

/** Titres, et lignes que DO n'affiche qu'à moitié. `!x!!` et `!!!` se lisent avant `!!`, qui les couvre. */
const readHeadingLine: LineRule = (body, context) => {
  const prefix = /^(?:!x!!|!x!|!!!|!!|#+)\s*/.exec(body)?.[0];
  if (prefix === undefined) return null;
  const sign = prefix.trimEnd();
  if (sign === '!x!!')
    return createPrefixedContent('omittedRubric', prefix, body, context, { base: 'rubric' });
  if (sign === '!x!') return createPrefixedContent('omittedTitle', prefix, body, context);
  if (sign === '!!!') {
    const kind = context.domain === 'missa' ? 'consecration' : 'omittedTitle';
    return createPrefixedContent(kind, prefix, body, context);
  }
  return createPrefixedContent('heading', prefix, body, context, { parentheses: 'said' });
};

/** Chœurs des Impropères : « !1 », « !1 et 2 », « !1 Hymnus ». */
const CHOIR = /^(?:1|2|1 et 2)(?: (?:Antiph[oó]na:?|Hymnus))?$/;

/** Intertitres de la base écrits comme des rubriques. Liste fermée ; elle ne change que le style. */
const LABELS: ReadonlySet<string> = new Set([
  'Alia Antiph.',
  'Antiphona',
  'Antiphona.',
  'Antiphona:',
  'Benedictus',
  'Canticum',
  'Canticum trium Puerorum',
  'Commemoratio pro defunctis',
  'Commemoratio pro vivis',
  'Communicantes',
  'CRUX FIDELIS',
  'Hanc igitur',
  'Hymnus',
  'IMPROPERIA',
  'Oratio',
  'Oratio super Populum',
  'Oratio super populum',
  'Postcommunio seu oratio',
  'Præfatio paschalis',
  'Responsorium',
  'Secreta',
  'Sedulius',
  'Tractus',
]);

const isLabel = (text: string) => LABELS.has(text) || /^Lectio(?: \p{L}+)?$/u.test(text);

const isCommemoration = (text: string, section: string) =>
  /^(?:Oratio|Secreta|Postcommunio)/.test(section) &&
  /^(?:Commemoratio |Pro |In Anniversario |Extra Ecclesiam )/.test(text);

/** Dans une leçon de Matines, une ligne « ! » dit d'où vient le texte : « Homilia 8 in Evangelia », « Isa 9:1-6 ». */
const isInLesson = ({ domain, section = '' }: LineContext) =>
  domain === 'horas' && /^Lectio ?\d*$/.test(section);

/** Nature d'une ligne « ! ». DO les met toutes en rouge : une erreur ici ne change que le style. */
function classifyBangLine(text: string, context: LineContext): BlockKind {
  const { isFirst, section = '' } = context;
  if (CHOIR.test(text)) return 'choir';
  if (isInLesson(context) || isScriptureReference(text)) return 'reference';
  if (isFirst && section.startsWith('Prefatio')) return 'prefaceTitle';
  if (isLabel(text)) return 'label';
  return isCommemoration(text, section) ? 'commemoration' : 'rubric';
}

/** Ligne « ! » : référence, titre, mémoire ou rubrique. */
const readBangLine: LineRule = (body, context) => {
  const prefix = /^!\s*/.exec(body)?.[0];
  if (prefix === undefined) return null;
  const text = body.slice(prefix.length);
  const kind = classifyBangLine(text, context);
  if (kind === 'rubric') return createPrefixedContent(kind, prefix, body, context, { base: 'rubric' });
  return { kind, pieces: [makeMark('prefix', prefix), { kind: 'text', text, raw: text }] };
};

/** Ligne entière entre `/:…:/` ou entre parenthèses. */
const readEnclosedLine: LineRule = (body, context) => {
  if (body.startsWith('/:') && body.indexOf(':/') === body.length - 2)
    return { kind: 'rubric', pieces: splitText(body, context) };
  if (!body.startsWith('(') || findClosingParenthesis(body, 0) !== body.length - 1) return null;
  // « (Canticum David * 1 Par. 29:10-13) » : titre de cantique, puis sa source.
  if (/^\([^()*]+\* [^()]+\)$/.test(body)) {
    const title = splitText(body.slice(1, -1), context);
    return { kind: 'psalmTitle', pieces: [makeMark('delimiter', '('), ...title, makeMark('delimiter', ')')] };
  }
  // Dite, la parenthèse reste une pièce de texte : la ligne n'est pas une rubrique.
  const pieces = splitText(body, context);
  const isRubric = pieces.every((piece) => piece.kind === 'rubric' || piece.kind === 'mark');
  return isRubric ? { kind: 'rubric', pieces } : null;
};

/** Préfixes qui disent qui parle, ou quoi. `R.br.` se lit avant `R.`. */
const PREFIXES: readonly (readonly [RegExp, BlockKind])[] = [
  [/^R\.br\.\s*/, 'shortResponse'],
  [/^R\.\s*/, 'response'],
  [/^V\.\s*/, 'versicle'],
  [/^Ant\.\s*/, 'antiphon'],
  [/^Ps\.\s+/, 'psalmIncipit'],
  [/^Benedictio\.\s*/, 'blessing'],
  [/^Absolutio\.\s*/, 'absolution'],
  [/^[SMDOCPA]\.\s*/, 'dialogue'],
];

const readPrefixedLine: LineRule = (body, context) => {
  for (const [pattern, kind] of PREFIXES) {
    const prefix = pattern.exec(body)?.[0];
    if (prefix === undefined) continue;
    const options = { hasDialogueSigns: kind === 'versicle' };
    const content = createPrefixedContent(kind, prefix, body, context, options);
    if (kind !== 'dialogue') return content;
    // Dans une Passion, « C. » en tête est le chroniqueur : une voix, lue avec le reste de la ligne.
    if (context.isPassion && prefix.startsWith('C')) return null;
    return { ...content, role: prefix.charAt(0) };
  }
  return null;
};

/** Verset numéroté : « 21:2 … », « (21:2) … », « 3 … » devant un mot. */
const readVerseLine: LineRule = (body, context) => {
  const pattern = /^(?:\d+:\d+[a-z]?\s+|\(\d+:\d+[a-z]?\)\s*|\d+[a-z]?\s+(?=[\p{L}«“(]))/u;
  const raw = pattern.exec(body)?.[0];
  if (raw === undefined) return null;
  const text = raw.trim().replace(/[()]/g, '');
  return {
    kind: 'verse',
    pieces: [{ kind: 'verseNumber', text, raw }, ...splitText(body.slice(raw.length), context)],
  };
};

/** `v.` : lettrine. `r.` : première lettre rouge (conclusion d'oraison, mais pas seulement). */
const readOpeningLine: LineRule = (body, context) => {
  const prefix = /^[vr]\.\s*/.exec(body)?.[0];
  if (prefix === undefined) return null;
  const opening = prefix.startsWith('v') ? 'initial' : 'firstLetter';
  return { ...createPrefixedContent('text', prefix, body, context), opening };
};

/** « { Anima Christi … } » : prière facultative ; les accolades ne se montrent pas. */
const readBracedLine: LineRule = (body, context) => {
  const open = /^\{\s*(?!:)/.exec(body)?.[0];
  if (open === undefined || !body.endsWith('}')) return null;
  const pieces = splitText(body.slice(open.length, -1), context);
  return { kind: 'text', pieces: [makeMark('delimiter', open), ...pieces, makeMark('delimiter', '}')] };
};

/**
 * Règles, et les caractères par lesquels une ligne doit s'ouvrir pour que chacune puisse convenir. Presque toutes les lignes
 * s'ouvrent par une lettre : elles passent ainsi la plupart des règles sans essayer leurs motifs.
 */
const LINE_RULES: readonly (readonly [openings: string, LineRule])[] = [
  ['⟦@#&$', readStandInLine],
  ['!', readConditionLine],
  ['!#', readHeadingLine],
  ['!', readBangLine],
  ['/(', readEnclosedLine],
  ['RVABPSMDOC', readPrefixedLine],
  ['0123456789(', readVerseLine],
  ['vr', readOpeningLine],
  ['{', readBracedLine],
];

function readBody(body: string, context: LineContext): LineContent {
  const empty = readEmptyLine(body, context);
  if (empty !== null) return empty;
  const first = body.charAt(0);
  for (const [openings, rule] of LINE_RULES) {
    const content = openings.includes(first) ? rule(body, context) : null;
    if (content !== null) return content;
  }
  return { kind: 'text', pieces: splitText(body, context) };
}

/** Longueur d'un texte sans ses espaces de fin. `trimEnd` ôte les mêmes que `\s`, sans essayer un motif à chaque caractère. */
const measureWords = (text: string): number => text.trimEnd().length;

/** Espaces de fin ; un « _ » isolé après elles en fait partie, sauf si la ligne n'a rien d'autre. */
function measureLineEnd(line: string): number {
  const length = measureWords(line);
  if (!line.slice(0, length).endsWith('_') || /^[_\s]*$/.test(line)) return line.length - length;
  const before = measureWords(line.slice(0, length - 1));
  return line.length - (before < length - 1 ? before : length);
}

/** « ~ » final, avec les espaces qui le précèdent. */
const readFinalJoin = (body: string): string =>
  body.endsWith('~') ? body.slice(measureWords(body.slice(0, -1))) : '';

/**
 * Analyse une ligne : espaces de bord, « ~ » et chant en marques, puis les règles.
 * @param line Ligne sans son saut de ligne.
 * @param context Sens des signes, et place de la ligne.
 */
export function parseLine(line: string, context: LineContext): ParsedLine {
  const trimmed = line.trimStart();
  const start = line.slice(0, line.length - trimmed.length);
  const end = trimmed.slice(trimmed.length - measureLineEnd(trimmed));
  let body = trimmed.slice(0, trimmed.length - end.length);
  const finalJoin = readFinalJoin(body);
  body = body.slice(0, body.length - finalJoin.length);
  const initialJoin = body.startsWith('~') ? '~' : '';
  const chant = /^\{:.*?:\}\s*/.exec(body.slice(initialJoin.length))?.[0] ?? '';
  body = body.slice(initialJoin.length + chant.length);
  const content = readBody(body, context);
  const before = [
    ...listMarks('space', start),
    ...listMarks('join', initialJoin),
    ...listMarks('chant', chant),
  ];
  const after = [...listMarks('join', finalJoin), ...listMarks('space', end)];
  return {
    content: { ...content, pieces: [...before, ...content.pieces, ...after] },
    joinsNext: finalJoin !== '' && !context.isLast,
  };
}
