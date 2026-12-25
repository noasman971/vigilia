// Mémoire écrite dans un office, d'après horas/specials/orationes.pl de Divinum Officium (`oratio` l. 269-338, 398-450
// et 510-583) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoire qu'un office écrit lui-même (`[Commemoratio 2]`, sinon `[Commemoratio]` ; phase 5, lot L11 ;
 * `docs/office.md`, 8.2), par exemple les Sept Douleurs le vendredi de la Passion. Ses renvois sont développés
 * (`getrefs`, lot L4), puis le texte est coupé à chaque titre « ! ».
 *
 * La liste des mémoires (`HourOffice.commemorations`) dit laquelle se dit, sans donner son rang dans la section : sa clé
 * de tri en dit la sorte (dimanche, octave, autre), et sa place parmi les mémoires de la même sorte, la pièce.
 */
import {
  computePieceKey,
  isPieceOmitted,
  splitCommemorationPieces,
} from '../../commemorations/embedded-commemorations.ts';
import { hasOfficeSection } from '../../text/text-resolution.ts';
import type { HourCommemoration, HourContext } from '../office-types.ts';
import { expandInsertedReferences } from '../texts/inserted-references.ts';
import { openCelebratedOffice, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { buildWrittenCommemoration, type CommemorationScript } from './commemoration-script.ts';
import { noteOrationRule } from './oration-context.ts';

/** Clé de toute mémoire de dimanche écrite dans un office : la dernière remplace les autres (l. 321-324). */
const SUNDAY_KEY = 3000;

/** Sorte d'une mémoire écrite, d'après sa clé : `3000`, `79…` (octave), `99…`. */
const classifyKey = (key: number): number => Math.floor(key / 1000);

/** Section qui porte la mémoire : celle du côté, sinon la commune (l. 279-290). */
function readEmbeddedText({ texts }: HourContext, { file, side }: HourCommemoration): OfficeText | null {
  const office = openCelebratedOffice(texts.reader, file, side);
  const own = `Commemoratio ${side}`;
  const section = hasOfficeSection(texts.reader, office, own) ? own : 'Commemoratio';
  const inserted = readOfficeText(texts, office, section);
  if (inserted === null) return null;
  const { text, sources } = expandInsertedReferences(texts, inserted, side);
  return { text: text.replace(/\$Oremus\s*\n(?:v. )?/gu, () => '$Oremus\nv. '), sources };
}

/** Pièce que désigne la mémoire, parmi celles que DO garde. */
function selectPiece(
  pieces: readonly string[],
  context: HourContext,
  selected: HourCommemoration,
): string | null {
  const key = Number(selected.key ?? pieces.length + 9900);
  const sameSort = pieces.filter((piece) => classifyKey(computePieceKey(piece, 1)) === classifyKey(key));
  if (key === SUNDAY_KEY) return sameSort.at(-1) ?? null;
  const said = context.office.kind === 'day' ? context.office.commemorations : [];
  const siblings = said.filter(
    ({ origin, file, side, key: other }) =>
      origin === 'embedded' &&
      file === selected.file &&
      side === selected.side &&
      classifyKey(Number(other)) === classifyKey(key),
  );
  // Écrite dans l'office concurrent, une octave prend la clé de toute autre mémoire (l. 436-446).
  const candidates = sameSort.length === 0 ? pieces : sameSort;
  return candidates[Math.max(siblings.indexOf(selected), 0)] ?? null;
}

/**
 * Mémoire écrite dans un office, sans sa conclusion.
 * @param context Contexte de l'heure.
 * @param commemoration Mémoire d'origine `embedded` : `file` est l'office qui contient le texte.
 */
export function readEmbeddedCommemoration(
  context: HourContext,
  commemoration: HourCommemoration,
): CommemorationScript {
  const { file, side } = commemoration;
  const { date } = context.office;
  noteOrationRule(context.texts, 'oration.embedded-commemoration', { file });
  const found = readEmbeddedText(context, commemoration);
  const pieces = splitCommemorationPieces(found?.text ?? '').filter(
    (piece) => !isPieceOmitted(piece, { date, file }),
  );
  const piece = selectPiece(pieces, context, commemoration);
  if (found === null || piece === null) {
    return { items: [{ kind: 'absence', file, section: `Commemoratio ${side}` }], conclusion: null };
  }
  const text = piece.startsWith('!') ? piece : `!${piece}`;
  return buildWrittenCommemoration({ text, sources: found.sources });
}
