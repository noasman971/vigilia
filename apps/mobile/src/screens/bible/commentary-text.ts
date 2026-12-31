/**
 * Texte d'un commentaire, prêt à dessiner. Dans la bibliothèque, ⟦ ⟧ entoure les mots en italique dans le livre, et
 * ⸨3⸩ appelle une note. Aucun mot n'est changé. Pur.
 */
import type { CommentaryNote } from '../../companion/texts.ts';

export type CommentaryPiece = {
  readonly text: string;
  /** `lemma` : les mots commentés, en tête d'un alinéa ; `call` : appel de note. */
  readonly kind: 'text' | 'italic' | 'lemma' | 'call';
};
export type CommentaryBlock = { readonly isHeading: boolean; readonly pieces: readonly CommentaryPiece[] };

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const protect = (text: string): string =>
  text.replace(/ ([;:!?»])/gu, `${NO_BREAK_SPACE}$1`).replace(/« /gu, `«${NO_BREAK_SPACE}`);

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/æ/gu, 'ae')
    .replace(/œ/gu, 'oe')
    .replace(/j/gu, 'i')
    .replace(/v/gu, 'u');

/** Coupe aux italiques et aux appels de note. Une italique en tête d'alinéa nomme les mots commentés. */
export function readPieces(source: string): readonly CommentaryPiece[] {
  return protect(source)
    .split(/(⟦[^⟧]*⟧|\s*⸨\d+⸩)/u)
    .flatMap((part, index): CommentaryPiece[] => {
      if (part === '') return [];
      const call = /⸨(\d+)⸩/u.exec(part);
      if (call !== null) return [{ kind: 'call', text: call[1] ?? '' }];
      if (!part.startsWith('⟦')) return [{ kind: 'text', text: part }];
      const isFirst = index === 1 && source.startsWith('⟦');
      return [{ kind: isFirst ? 'lemma' : 'italic', text: part.slice(1, -1) }];
    });
}

/** Un alinéa court qui finit par une référence, « XIX, 1 – XX, 7. », est un titre. */
const isTitle = (text: string): boolean =>
  text.length < 130 && /[IVXLC]+, ?\d+[a-z]?(-\d+[a-z]?)?\.$/u.test(text);

/**
 * Commentaire d'un verset.
 * @param words Texte commenté : les mots repris en tête d'un alinéa s'y retrouvent.
 */
export function layoutNotes(notes: readonly CommentaryNote[], words: string): readonly CommentaryBlock[] {
  const known = new Set(fold(words).match(/[a-z]+/gu));
  const mark = (text: string) => {
    const lead = /^([^⟦⟧.…:(;]{3,48})(…|\.|(?= :))/u.exec(text)?.[1];
    const quoted = lead === undefined ? null : fold(lead).match(/[a-z]+/gu);
    const isQuoted = quoted !== null && quoted.every((word) => known.has(word));
    return isQuoted && lead !== undefined ? `⟦${lead}⟧${text.slice(lead.length)}` : text;
  };
  return notes.flatMap((note): CommentaryBlock[] => {
    const text = note.at(-1) ?? '';
    if (isTitle(text)) return [{ isHeading: true, pieces: readPieces(mark(text)) }];
    return text
      .split(/ [–—] (?=⟦|[A-ZÉÈÀÆŒ])/u)
      .map((paragraph) => ({ isHeading: false, pieces: readPieces(mark(paragraph)) }));
  });
}

/** Citation d'un Père : une carte. */
export type Citation = {
  /** Vide : le livre ne nomme personne (les mots de l'Évangile, la suite d'un texte). Rien n'est deviné. */
  readonly author: string;
  /** Vide : ouvrage inconnu. */
  readonly work: string;
  /** Alinéas de la citation. */
  readonly paragraphs: readonly (readonly CommentaryPiece[])[];
  /** Rang de son premier alinéa parmi les notes du passage. */
  readonly rank: number;
};

/** Fin d'un alinéa coupé en pleine phrase. Après une parenthèse ou deux points, rien n'est sûr. */
const CUT_END = /[\p{L},;](?:\s|⟧|⸨\d+⸩)*$/u;
/** Les mots de l'Évangile s'ouvrent par un guillemet : ils ne sont pas la suite d'une citation. */
const QUOTED_START = /^[\s⟦]*[«“"]/u;

/**
 * Citations de la Chaîne d'or, dans son ordre, chacune avec le nom que le livre lui donne. Un alinéa sans nom qui suit une
 * phrase coupée est la suite de la citation d'avant ; dans le doute, il reste à part.
 */
export function layoutCitations(notes: readonly CommentaryNote[]): readonly Citation[] {
  const citations: (Omit<Citation, 'paragraphs'> & { paragraphs: (readonly CommentaryPiece[])[] })[] = [];
  let isCut = false;
  for (const [rank, [author = '', work = '', text = '']] of notes.entries()) {
    const isContinued = isCut && author === '' && work === '' && !QUOTED_START.test(text);
    if (isContinued) citations.at(-1)?.paragraphs.push(readPieces(text));
    else citations.push({ author, work, paragraphs: [readPieces(text)], rank });
    isCut = CUT_END.test(text);
  }
  return citations;
}

/** Introduction : « # » ouvre un titre. */
export const layoutIntroduction = (paragraphs: readonly string[]): readonly CommentaryBlock[] =>
  paragraphs.map((text) => ({
    isHeading: text.startsWith('# '),
    pieces: readPieces(text.replace(/^# /u, '')),
  }));
