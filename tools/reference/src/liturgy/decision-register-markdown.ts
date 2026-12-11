/**
 * Lecture de `docs/decisions-rubriques.md`, le registre des décisions de rubriques qui fait foi
 * (ADR 0008, sections 7.1 et 7.4). Le méta-test de fichiers
 * (`test/liturgy/decision-register-files.test.ts`) s'en sert pour vérifier que le registre du moteur
 * (`decision-register.ts`) dit la même chose.
 *
 * Forme lue (conventions du registre, « Champs de chaque entrée ») : après « ## Vue d'ensemble », une
 * section `### <id>` par entrée, avec une liste de champs fixe, dans un ordre fixe. Un champ est une
 * ligne « - Nom : valeur » ; ses éléments sont en retrait de deux espaces, leurs sous-éléments de
 * quatre ; une ligne de quatre espaces sans tiret prolonge l'élément précédent (listes de dates).
 * Aucun texte liturgique n'est lu : le registre n'en contient pas.
 */
import { readFileSync } from 'node:fs';

/** Champs d'une entrée, dans l'ordre du registre. */
export const DECISION_MARKDOWN_FIELDS = [
  'Sorte',
  'Phase',
  'Groupe',
  'Question',
  'Règles citées',
  'Comportement de DO',
  'Lignes de DO',
  'Lecture des rubriques',
  '`readingIsExplicit`',
  'Options',
  '`writtenRubricsOption`',
  'Réglage courant',
  'État',
  '`appliesOn`',
  '`disagreesOn`',
  'Notes',
] as const;

/** Un ensemble de jours tel qu'écrit : sorte, nombre (`null` : « à mesurer »), dates, note. */
export type MarkdownDaySet = {
  kind: 'dates' | 'examples' | 'measured';
  count: number | null;
  dates: string[];
  note: string | null;
};

/** Une option telle qu'écrite. */
export type MarkdownDecisionOption = { id: string; label: string; rules: string[] };

/** Une entrée telle qu'écrite. Règles et lignes de DO : chaînes du registre, séparées par « ; ». */
export type MarkdownDecision = {
  id: string;
  kind: string;
  phase: string;
  group: string;
  question: string;
  rules: string[];
  doBehaviour: string;
  doSource: string[];
  readingOfRubrics: string;
  readingIsExplicit: boolean;
  options: MarkdownDecisionOption[];
  writtenRubricsOption: string | null;
  currentOption: string;
  state: string;
  /** Date de la réponse du propriétaire (état `decided` seulement), sinon `null`. */
  decidedOn: string | null;
  /** Note de la réponse du propriétaire (état `decided` seulement), sinon `null`. */
  decisionNote: string | null;
  appliesOn: MarkdownDaySet;
  disagreesOn: MarkdownDaySet | null;
  notes: string;
  /** Noms des champs, dans l'ordre lu. */
  fieldNames: string[];
};

/** Une ligne du tableau « Vue d'ensemble ». */
export type MarkdownOverviewRow = {
  id: string;
  kind: string;
  phase: string;
  currentOption: string;
  state: string;
  disagreeingDays: string;
};

/** Le registre lu. */
export type DecisionRegisterMarkdown = { decisions: MarkdownDecision[]; overview: MarkdownOverviewRow[] };

/** Un élément d'un champ : son texte, et ses sous-éléments. */
type FieldItem = { text: string; children: string[] };

/** Un champ : sa valeur sur la ligne, et ses éléments. */
type Field = { name: string; value: string; items: FieldItem[] };

const OVERVIEW_HEADING = "## Vue d'ensemble";
const FIELD_PATTERN = /^- (.+?) :(?: (.*))?$/u;
const ITEM_PATTERN = /^ {2}- (.*)$/u;
const CHILD_PATTERN = /^ {4}- (.*)$/u;
const CONTINUATION_PATTERN = /^ {4}(?! |- )(.*)$/u;
const NONE = '—';
const OPTION_RULES_PREFIX = 'Règles : ';

/** Valeur sans ses accents graves : « `dates` » → « dates ». */
function unwrapCode(value: string): string {
  const match = /^`([^`]*)`$/u.exec(value.trim());
  return match === null ? value.trim() : match[1]!;
}

/** Liste « a ; b ; c », ou vide pour « — ». */
export function splitRegisterList(value: string): string[] {
  return value.trim() === NONE ? [] : value.split(' ; ').map((item) => item.trim());
}

function appendToLastItem(field: Field, text: string, line: string): void {
  const item = field.items.at(-1);
  if (item === undefined) throw new Error(`Registre : ligne hors d'un élément : « ${line} »`);
  if (item.children.length > 0) item.children[item.children.length - 1] += ` ${text}`;
  else item.text += ` ${text}`;
}

function readFieldLine(fields: Field[], line: string): void {
  const field = FIELD_PATTERN.exec(line);
  if (field !== null) {
    fields.push({ name: field[1]!, value: field[2] ?? '', items: [] });
    return;
  }
  const last = fields.at(-1);
  if (last === undefined) throw new Error(`Registre : ligne hors d'un champ : « ${line} »`);
  const item = ITEM_PATTERN.exec(line);
  const child = CHILD_PATTERN.exec(line);
  const continuation = CONTINUATION_PATTERN.exec(line);
  if (item !== null) last.items.push({ text: item[1]!, children: [] });
  else if (child !== null) {
    const parent = last.items.at(-1);
    if (parent === undefined) throw new Error(`Registre : sous-élément sans élément : « ${line} »`);
    parent.children.push(child[1]!);
  } else if (continuation !== null) appendToLastItem(last, continuation[1]!.trim(), line);
  else throw new Error(`Registre : ligne illisible : « ${line} »`);
}

function readFields(lines: readonly string[]): Field[] {
  const fields: Field[] = [];
  for (const line of lines) if (line.trim() !== '') readFieldLine(fields, line);
  return fields;
}

function requireField(fields: readonly Field[], name: string, id: string): Field {
  const field = fields.find((item) => item.name === name);
  if (field === undefined) throw new Error(`Registre, ${id} : champ « ${name} » absent.`);
  return field;
}

/** Texte d'un élément « Nom : valeur » d'un champ (`null` s'il manque). */
function readItemValue(field: Field, name: string): string | null {
  const prefix = `${name} : `;
  const item = field.items.find((candidate) => candidate.text.startsWith(prefix));
  return item === undefined ? null : item.text.slice(prefix.length);
}

function readDaySet(field: Field, id: string): MarkdownDaySet | null {
  const value = field.value.trim();
  if (value === '`null`') return null;
  const match = /^`(dates|examples|measured)` \((\d+|à mesurer)\)$/u.exec(value);
  if (match === null) throw new Error(`Registre, ${id} : ${field.name} illisible : « ${value} »`);
  const datesText = readItemValue(field, 'Dates');
  return {
    kind: match[1] as MarkdownDaySet['kind'],
    count: match[2] === 'à mesurer' ? null : Number(match[2]),
    dates:
      datesText === null || datesText === 'aucune' ? [] : datesText.split(', ').map((date) => date.trim()),
    note: readItemValue(field, 'Note'),
  };
}

function readOptions(field: Field, id: string): MarkdownDecisionOption[] {
  return field.items.map((item) => {
    const match = /^`([^`]+)` : (.*)$/u.exec(item.text);
    if (match === null) throw new Error(`Registre, ${id} : option illisible : « ${item.text} »`);
    const rules = item.children.find((child) => child.startsWith(OPTION_RULES_PREFIX));
    return {
      id: match[1]!,
      label: match[2]!,
      rules: rules === undefined ? [] : splitRegisterList(rules.slice(OPTION_RULES_PREFIX.length)),
    };
  });
}

/**
 * État : « `pending` », « `provisional` », ou « `decided` (AAAA-MM-JJ : note) » (réponse du
 * propriétaire : sa date, puis sa note).
 */
function readState(field: Field, id: string): Pick<MarkdownDecision, 'state' | 'decidedOn' | 'decisionNote'> {
  const match = /^`([a-z]+)`(?: \((.*)\))?$/u.exec(field.value.trim());
  if (match === null) throw new Error(`Registre, ${id} : état illisible : « ${field.value} »`);
  if (match[1] !== 'decided') return { state: match[1]!, decidedOn: null, decisionNote: null };
  const decided = /^(\d{4}-\d{2}-\d{2}) : (.+)$/u.exec(match[2] ?? '');
  if (decided === null) throw new Error(`Registre, ${id} : état decided sans « (AAAA-MM-JJ : note) ».`);
  return { state: 'decided', decidedOn: decided[1]!, decisionNote: decided[2]! };
}

function readNullableCode(value: string): string | null {
  const unwrapped = unwrapCode(value);
  return unwrapped === 'null' ? null : unwrapped;
}

function readDecision(id: string, lines: readonly string[]): MarkdownDecision {
  const fields = readFields(lines);
  const field = (name: string) => requireField(fields, name, id);
  const value = (name: string) => field(name).value.trim();
  const appliesOn = readDaySet(field('`appliesOn`'), id);
  if (appliesOn === null) throw new Error(`Registre, ${id} : appliesOn ne peut pas être null.`);
  return {
    id,
    kind: unwrapCode(value('Sorte')),
    phase: unwrapCode(value('Phase')),
    group: unwrapCode(value('Groupe')),
    question: value('Question'),
    rules: splitRegisterList(value('Règles citées')),
    doBehaviour: value('Comportement de DO'),
    doSource: splitRegisterList(value('Lignes de DO')),
    readingOfRubrics: value('Lecture des rubriques'),
    readingIsExplicit: unwrapCode(value('`readingIsExplicit`')) === 'true',
    options: readOptions(field('Options'), id),
    writtenRubricsOption: readNullableCode(value('`writtenRubricsOption`')),
    currentOption: unwrapCode(value('Réglage courant')),
    ...readState(field('État'), id),
    appliesOn,
    disagreesOn: readDaySet(field('`disagreesOn`'), id),
    notes: value('Notes'),
    fieldNames: fields.map((item) => item.name),
  };
}

function readOverviewRow(line: string): MarkdownOverviewRow {
  const cells = line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());
  const id = /^\[`([^`]+)`\]/u.exec(cells[0] ?? '')?.[1];
  if (id === undefined || cells.length !== 6)
    throw new Error(`Registre : ligne de la vue d'ensemble illisible : « ${line} »`);
  return {
    id,
    kind: unwrapCode(cells[1]!),
    phase: unwrapCode(cells[2]!),
    currentOption: unwrapCode(cells[3]!),
    state: unwrapCode(cells[4]!),
    disagreeingDays: cells[5]!,
  };
}

/** Sections `### <id>` qui suivent la vue d'ensemble, avec leurs lignes. */
function splitSections(lines: readonly string[]): { id: string; lines: string[] }[] {
  const sections: { id: string; lines: string[] }[] = [];
  for (const line of lines) {
    const heading = /^### (\S+)$/u.exec(line);
    if (heading !== null) sections.push({ id: heading[1]!, lines: [] });
    else if (line.startsWith('## ')) continue;
    else sections.at(-1)?.lines.push(line);
  }
  return sections;
}

/**
 * Lit le texte du registre.
 * @param text Contenu de `docs/decisions-rubriques.md`.
 * @throws Error en français si la forme attendue n'est pas suivie.
 */
export function parseDecisionRegisterMarkdown(text: string): DecisionRegisterMarkdown {
  const lines = text.replace(/\r\n/gu, '\n').split('\n');
  const start = lines.indexOf(OVERVIEW_HEADING);
  if (start < 0) throw new Error(`Registre : section « ${OVERVIEW_HEADING} » absente.`);
  const rest = lines.slice(start + 1);
  const firstSection = rest.findIndex((line) => line.startsWith('## '));
  const overviewLines = firstSection < 0 ? rest : rest.slice(0, firstSection);
  return {
    overview: overviewLines.filter((line) => line.startsWith('| [`')).map(readOverviewRow),
    decisions: splitSections(firstSection < 0 ? [] : rest.slice(firstSection)).map((section) =>
      readDecision(section.id, section.lines),
    ),
  };
}

/**
 * Lit le registre.
 * @param path Chemin de `docs/decisions-rubriques.md`.
 */
export function readDecisionRegisterMarkdown(path: string): DecisionRegisterMarkdown {
  return parseDecisionRegisterMarkdown(readFileSync(path, 'utf8'));
}
