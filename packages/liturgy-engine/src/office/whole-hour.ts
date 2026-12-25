// Heure que l'office écrit en entier, d'après specials.pl (`specials` l. 37-38, `loadspecial` l. 775-783) et
// horasscripts.pl (`special` l. 731-753) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Heure écrite en entier : `[Special <Heure>]` de l'office (phase 5, lot L8 ; `docs/office.md`, 11.6). Complies du
 * triduum, petites heures et Complies du 2 novembre, Petit Office. Le gabarit ne sert plus : le texte a ses propres
 * lignes de titre, et ses appels « &special('…', 'Latin') », qui disent une section de l'office, ou une section du
 * gabarit nommée par « # » (martyrologe de Prime, le 2 novembre).
 */
import { noteRuleOnce } from '../explanation/note-rule-once.ts';
import {
  createPart,
  createScriptItem,
  HOUR_SECTION_TITLES,
  type HourScriptItem,
  type HourScriptText,
  type HourSectionTitle,
} from './hour-provider.ts';
import { markAssembled, type HourScriptSection } from './hour-script-section.ts';
import { readTitleLine } from './hour-template.ts';
import type { HourContext, HourOfficeBase } from './office-types.ts';
import { DIVINUM_OFFICIUM_HOURS } from './texts/office-day.ts';
import { readOfficeText } from './texts/office-texts.ts';

/** « &special('Oratio mortuorum', 'Latin') ». */
const SPECIAL_CALL = /^\s*&special\('(.+?)'\s*,\s*'Latin'\)\s*$/;

/** Nom de la section : « Special Laudes 2 », « Special Vespera 1 », « Special Prima » (`sp` l. 37). */
function nameWholeHour({ hour, side }: HourOfficeBase): string {
  const suffix = hour === 'lauds' ? ' 2' : hour === 'vespers' ? ` ${side}` : '';
  return `Special ${DIVINUM_OFFICIUM_HOURS[hour]}${suffix}`;
}

/** Morceau d'un texte coupé : des lignes jointes, ou ce qu'une ligne reconnue vaut. */
type CutPiece = { readonly text: string } | { readonly match: string };

/** Texte coupé aux lignes que `read` reconnaît (titre, appel) ; `read` rend `null` pour les autres. */
function cutAtLines(text: string, read: (line: string) => string | null): readonly CutPiece[] {
  const pieces: CutPiece[] = [];
  let lines: string[] = [];
  const flush = (): void => {
    if (lines.length > 0) pieces.push({ text: lines.join('\n') });
    lines = [];
  };
  for (const line of text.split('\n')) {
    const match = read(line);
    if (match === null) {
      lines.push(line);
      continue;
    }
    flush();
    pieces.push({ match });
  }
  flush();
  return pieces;
}

type OpenSection = { readonly label: string | null; readonly items: HourScriptItem[] };

const closeSection = ({ label, items }: OpenSection): HourScriptSection => ({
  title: null,
  label,
  parts: items.length === 0 ? [] : [markAssembled(createPart('special', items))],
});

/** Sections de textes qui se suivent, la première sous l'étiquette donnée ; chaque ligne « #Titre » en ouvre une. */
function splitAtTitles(items: readonly HourScriptItem[], label: string | null): readonly HourScriptSection[] {
  const sections: OpenSection[] = [{ label, items: [] }];
  for (const item of items) {
    const pieces = item.kind === 'script' ? cutAtLines(item.text, readTitleLine) : [];
    if (item.kind !== 'script') sections.at(-1)!.items.push(item);
    for (const piece of pieces) {
      if ('match' in piece) sections.push({ label: piece.match, items: [] });
      else sections.at(-1)!.items.push({ ...item, text: piece.text } as HourScriptText);
    }
  }
  return sections.filter((section) => section.label !== null || section.items.length > 0).map(closeSection);
}

/**
 * Heure écrite en entier par l'office, ses appels « &special(…) » encore écrits.
 * @param context Contexte de l'heure.
 * @returns Ses sections, ou `null` : l'office n'en écrit pas, et le gabarit sert.
 */
export function readWholeHour({ texts, office, reader }: HourContext): readonly HourScriptSection[] | null {
  const section = nameWholeHour(office);
  const found = readOfficeText(texts, texts.winner, section);
  if (found === null) return null;
  noteRuleOnce(reader.decisions.recorder, 'hour.whole-hour-written', { section });
  const text = found.text.replace(/\n+$/, '');
  return splitAtTitles([{ kind: 'script', text, sources: found.sources }], null);
}

/** Ce que dit un appel : des morceaux de l'office, ou une section du gabarit à assembler. */
type SpecialCallValue = HourScriptItem | HourSectionTitle;

/** Valeur de « &special('nom') » (`special`) : section de l'office ; sinon « #Titre » ; sinon une absence. */
function readSpecialCall({ texts, office }: HourContext, name: string): SpecialCallValue {
  const item = createScriptItem(readOfficeText(texts, texts.winner, name), office.file, name);
  const title = HOUR_SECTION_TITLES.find((candidate) => `#${candidate}` === name);
  return item.kind === 'absence' && title !== undefined ? title : item;
}

/** Morceau coupé à ses appels « &special(…) », chacun remplacé par ce qu'il dit. */
function listSpecialValues(context: HourContext, item: HourScriptItem): readonly SpecialCallValue[] {
  if (item.kind !== 'script') return [item];
  return cutAtLines(item.text, (line) => SPECIAL_CALL.exec(line)?.[1] ?? null).map((piece) =>
    'match' in piece ? readSpecialCall(context, piece.match) : { ...item, text: piece.text },
  );
}

/**
 * Section d'une heure écrite en entier, ses appels « &special(…) » remplacés par ce qu'ils disent.
 * @param context Contexte de l'heure.
 * @param section Section rendue par `readWholeHour`.
 * @param buildSection Assemble une section du gabarit (le martyrologe).
 */
export function expandWholeHourSection(
  context: HourContext,
  section: HourScriptSection,
  buildSection: (title: HourSectionTitle) => readonly HourScriptSection[],
): readonly HourScriptSection[] {
  const expanded: HourScriptSection[] = [];
  let label = section.label;
  let items: HourScriptItem[] = [];
  const flush = (): void => {
    expanded.push(...splitAtTitles(items, label));
    label = null;
    items = [];
  };
  const values = section.parts.flatMap(({ blocks }) =>
    blocks.flatMap((block) => block.items.flatMap((item) => listSpecialValues(context, item))),
  );
  for (const value of values) {
    if (typeof value !== 'string') {
      items.push(value);
      continue;
    }
    flush();
    expanded.push(...buildSection(value));
  }
  flush();
  return expanded;
}
