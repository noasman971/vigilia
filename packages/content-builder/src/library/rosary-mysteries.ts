/** Les cinq mystères d'un document du chapelet : titre, passage, référence, offrande, méditation et grâce. */
import { applyFrenchTypography } from './typography.ts';
import { readLine, type WordParagraph } from './word-documents.ts';

/** Mystère et sa méditation, mot pour mot (type `MysteryText` de l'app). */
export type MysteryText = {
  readonly title: string;
  readonly passage: readonly string[];
  readonly reference: string;
  readonly offering: string;
  readonly meditation: readonly string[];
  readonly grace: string;
};

/** Mystère en cours de lecture, avant la typographie. */
type MysteryDraft = {
  readonly title: string;
  readonly passage: string[];
  offering: string;
  readonly meditation: string[];
  grace: string;
};

const MYSTERIES_PER_SERIES = 5;

const MYSTERY_LINE = /^\der? Mystère [^:]+: ?(?<title>[^«]*)(?<passage>.*)$/;
const MEDITATION_LINE = /^Méditation ?: ?(?<offering>.*)$/;
/** « 1 Notre Père, 10 je vous salue marie » : la méditation est finie. */
const DECADE_LINE = /^1 Notre Père, 10 /;
const GRACE_LINE = /^Grâces /;
const PASSAGE_END = /^(?<text>.*?) ?\((?<reference>[^()]+)\)\.?$/;

function readDrafts(document: readonly WordParagraph[]): MysteryDraft[] {
  const drafts: MysteryDraft[] = [];
  let lines: string[] | undefined;
  for (const line of document.map(readLine)) {
    const mystery = MYSTERY_LINE.exec(line)?.groups;
    const offering = MEDITATION_LINE.exec(line)?.groups?.offering;
    const current = drafts.at(-1);
    if (mystery) {
      // Au 3e mystère douloureux, le passage suit le titre dans le même paragraphe.
      const passage = mystery.passage ? [mystery.passage] : [];
      drafts.push({ title: mystery.title ?? '', passage, offering: '', meditation: [], grace: '' });
      lines = passage;
    } else if (current && offering !== undefined) {
      current.offering = offering;
      lines = current.meditation;
    } else if (current && GRACE_LINE.test(line)) {
      current.grace = line;
    } else if (DECADE_LINE.test(line)) {
      lines = undefined;
    } else if (line !== '') {
      lines?.push(line);
    }
  }
  return drafts;
}

/** Ôte les guillemets qui entourent tout le passage, « » ou droits ; un point écrit après eux reste. */
function removeOuterQuotes(passage: readonly string[], where: string): string[] {
  const text = passage.join('\n');
  const inner = /^(?:« ?([\s\S]*?) ?»|"([\s\S]*)")(\.?)$/.exec(text);
  if (inner === null) throw new Error(`${where} : guillemets du passage non reconnus.`);
  return `${inner[1] ?? inner[2] ?? ''}${inner[3] ?? ''}`.split('\n');
}

function finishMystery(draft: MysteryDraft, where: string): MysteryText {
  const end = PASSAGE_END.exec(draft.passage.at(-1) ?? '')?.groups;
  if (end?.text === undefined || end.reference === undefined) {
    throw new Error(`${where} : référence du passage introuvable.`);
  }
  const passage = removeOuterQuotes([...draft.passage.slice(0, -1), end.text], where);
  const mystery = {
    title: applyFrenchTypography(draft.title.trim().replace(/\.$/, '')),
    passage: passage.map(applyFrenchTypography),
    reference: end.reference.replace(/, ?/g, ', '),
    offering: applyFrenchTypography(draft.offering),
    meditation: draft.meditation.map(applyFrenchTypography),
    grace: applyFrenchTypography(draft.grace),
  };
  if (mystery.title === '' || mystery.offering === '' || mystery.meditation.length === 0) {
    throw new Error(`${where} : titre, offrande ou méditation introuvable.`);
  }
  return mystery;
}

/**
 * Lit les mystères d'une série.
 * @param simplified Forme simplifiée : tout, sauf les grâces.
 * @param complete Forme complète : les grâces.
 * @param series Nom de la série, pour les messages.
 */
export function readMysteries(
  simplified: readonly WordParagraph[],
  complete: readonly WordParagraph[],
  series: string,
): MysteryText[] {
  const mysteries = readDrafts(simplified);
  const graces = readDrafts(complete).map(({ grace }) => grace);
  if (mysteries.length !== MYSTERIES_PER_SERIES || graces.length !== MYSTERIES_PER_SERIES) {
    throw new Error(`Chapelet ${series} : cinq mystères attendus dans chaque forme.`);
  }
  return mysteries.map((draft, index) => {
    const where = `Chapelet ${series}, mystère ${index + 1}`;
    const grace = graces[index] ?? '';
    if (grace === '') throw new Error(`${where} : grâce introuvable.`);
    return finishMystery({ ...draft, grace }, where);
  });
}
