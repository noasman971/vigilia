/**
 * Contrôle du document « rosary » : relu dans l'ordre d'un document Word, il doit donner les mêmes mots que lui, une
 * fois les consignes ôtées (« 3 fois », « 1 Gloire au Père »…).
 */
import type { MysteryText } from './rosary-mysteries.ts';
import type { DevotionText } from './rosary-prayers.ts';
import { splitForms } from './rosary-prayers.ts';
import { MERCY_FILE, SERIES_FILES, type RosaryDocument, type SeriesKey } from './rosary-texts.ts';
import { readLine, type RosarySources, type WordParagraph } from './word-documents.ts';

/** Consignes des documents : elles disent quoi dire, sans être dites. */
const INSTRUCTIONS: readonly RegExp[] = [
  /^Chapelet .*$/,
  /^signe de la Croix$/,
  /^Notre père$/,
  /(?<=^Amen) 3 fois$/,
  /^\der? Mystère [^:]+:/,
  /^Méditation ?:/,
  /^1 Notre Père, 10 je vous salue marie$/,
  /^1 Gloire au Père$/,
  /^« Je vous salue (?:Marie … |\.\.\. )»$/,
  /\(Petit Journal - § \d+\)$/,
  /\(x10\)$/,
];

/** Ce que le contrôle a trouvé. */
export type RosaryReport = {
  /** Mots des quatre formes simplifiées, tous retrouvés. */
  readonly simplifiedWords: number;
  /** Consignes ôtées, et combien de fois, dans les cinq documents. */
  readonly instructions: ReadonlyMap<string, number>;
  /** Endroits où une forme complète ou la Miséricorde ne dit pas le même texte. */
  readonly differences: readonly string[];
};

const readPrayer = ({ paragraphs }: DevotionText): string[] =>
  paragraphs.map((runs) => runs.map(({ text }) => text).join(''));

const readTitledPrayer = (prayer: DevotionText): string[] => [prayer.title, ...readPrayer(prayer)];

const readMystery = ({ title, passage, reference, offering, meditation }: MysteryText): string[] => [
  title,
  ...passage,
  reference,
  offering,
  ...meditation,
];

/** Forme simplifiée, dans l'ordre du document. */
function listSimplifiedTexts({ mysteries, prayers }: RosaryDocument, series: SeriesKey): string[] {
  return [
    ...readTitledPrayer(prayers.credo),
    ...readPrayer(prayers.ave),
    ...readPrayer(prayers['gloria-patri']),
    ...mysteries[series].flatMap((mystery) => [
      ...readMystery(mystery),
      ...readPrayer(prayers['o-my-jesus']),
      ...readPrayer(prayers['o-mary-conceived']),
    ]),
  ];
}

/** Forme complète, dans l'ordre du document. */
function listCompleteTexts({ mysteries, prayers }: RosaryDocument, series: SeriesKey): string[] {
  return [
    ...readTitledPrayer(prayers['holy-spirit']),
    ...readTitledPrayer(prayers.contrition),
    ...readTitledPrayer(prayers.offering),
    ...readTitledPrayer(prayers['nicene-creed']),
    ...readTitledPrayer(prayers['first-small-bead']),
    ...readTitledPrayer(prayers['second-small-bead']),
    ...readTitledPrayer(prayers['third-small-bead']),
    ...readPrayer(prayers['gloria-patri']),
    ...mysteries[series].flatMap((mystery) => [
      ...readMystery(mystery),
      mystery.grace,
      ...readPrayer(prayers['o-my-jesus']),
      ...readPrayer(prayers['jesus-mary']),
      ...readPrayer(prayers['o-mary-conceived']),
    ]),
    ...readTitledPrayer(prayers['final-prayer']),
    ...readPrayer(prayers['final-versicles']),
    ...readTitledPrayer(prayers.litany),
    ...readPrayer(prayers['we-fly-to-you']),
  ];
}

function listMercyTexts({ prayers }: RosaryDocument): string[] {
  const decade = [
    ...readTitledPrayer(prayers['eternal-father']),
    ...readTitledPrayer(prayers['sorrowful-passion']),
  ];
  return [
    ...readTitledPrayer(prayers['mercy-opening']),
    ...readPrayer(prayers['blood-and-water']),
    ...readPrayer(prayers.ave),
    ...readTitledPrayer(prayers.credo),
    ...Array.from({ length: 5 }, () => decade).flat(),
  ];
}

/** Mots et signes de ponctuation, sans ce que la typographie touche : espaces, guillemets, deux-points, points. */
const splitWords = (texts: readonly string[]): string[] =>
  texts
    .join(' ')
    // Le JSON a perdu les sauts de ligne : le nom d'une prière y touche son premier mot.
    .replace(/(?<=\p{Ll})(?=\p{Lu})/gu, ' ')
    .replace(/[\s"“”«»'’.:()]+/g, ' ')
    .replace(/([;!?,])/g, ' $1 ')
    .trim()
    .split(/ +/);

/** Lignes d'un document sans leurs consignes, que `instructions` compte. */
function removeInstructions(document: readonly WordParagraph[], instructions: Map<string, number>): string[] {
  return document.map((paragraph) =>
    INSTRUCTIONS.reduce(
      (line, pattern) =>
        line.replace(pattern, (instruction) => {
          instructions.set(instruction.trim(), (instructions.get(instruction.trim()) ?? 0) + 1);
          return '';
        }),
      readLine(paragraph),
    ),
  );
}

/** Premier mot qui diffère, ou `null`. */
function findDifference(source: readonly string[], written: readonly string[]): string | null {
  const length = Math.max(source.length, written.length);
  for (let index = 0; index < length; index += 1) {
    if (source[index] !== written[index]) {
      return `mot ${index + 1}, « ${source[index] ?? 'fin'} » et non « ${written[index] ?? 'fin'} »`;
    }
  }
  return null;
}

/**
 * Compare le document « rosary » aux cinq documents Word.
 * @throws Un mot d'une forme simplifiée n'est pas à sa place.
 */
export function checkRosary({ find }: RosarySources, rosary: RosaryDocument): RosaryReport {
  const instructions = new Map<string, number>();
  const differences: string[] = [];
  let simplifiedWords = 0;
  const compare = (document: readonly WordParagraph[], texts: readonly string[]) => {
    const source = splitWords(removeInstructions(document, instructions));
    return { words: source.length, difference: findDifference(source, splitWords(texts)) };
  };
  for (const series of ['joyful', 'sorrowful', 'glorious', 'luminous'] as const) {
    const { simplified, complete } = splitForms(find(SERIES_FILES[series]));
    const simple = compare(simplified, listSimplifiedTexts(rosary, series));
    if (simple.difference !== null) throw new Error(`Chapelet ${series}, simplifié : ${simple.difference}.`);
    simplifiedWords += simple.words;
    const { difference } = compare(complete, listCompleteTexts(rosary, series));
    if (difference !== null) differences.push(`${series}, forme complète : ${difference}`);
  }
  const mercy = compare(find(MERCY_FILE), listMercyTexts(rosary));
  if (mercy.difference !== null) differences.push(`Miséricorde : ${mercy.difference}`);
  return { simplifiedWords, instructions, differences };
}
