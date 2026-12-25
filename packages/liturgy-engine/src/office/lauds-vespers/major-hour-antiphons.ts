// Antiennes de Laudes et de Vêpres, d'après horas/specials/psalmi.pl (`psalmi_major` l. 398-478, 632-650) de Divinum
// Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Quelles antiennes portent les psaumes de Laudes et de Vêpres (`docs/office.md`, section 4.2 ; CR n. 166-177, à
 * vérifier). La première qui convient :
 *
 * 1. celles de l'office : `[Ant Laudes]`, `[Ant Vespera]` ; aux secondes Vêpres, `[Ant Vespera 3]` d'abord ;
 * 2. celles de son commun, s'il est « ex » ;
 * 3. à Laudes, du 17 au 23 décembre hors dimanche, celles de la férie (`[Day2 Laudes3]`) ;
 * 4. celles du psautier, avec leurs psaumes : `null` ici.
 *
 * Au temps pascal, un office sans antiennes à lui n'en a qu'une, « Allelúja », pour les cinq psaumes
 * (`hasSingleAlleluia`).
 */
import { requiresAlleluia } from '../texts/alleluia-endings.ts';
import { DIVINUM_OFFICIUM_HOURS } from '../texts/office-day.ts';
import { readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { findProperText } from '../texts/proper-text.ts';
import { isLateAdvent, type MajorHour, type MajorHourContext } from './major-hour-context.ts';
import { readPsalterLines, splitPsalmodyLines, type PsalmodyLine } from './psalmody-lines.ts';

/** Antiennes trouvées hors du psautier. */
export type MajorHourAntiphons = {
  readonly lines: readonly PsalmodyLine[];
  /** `common` : du commun, dont la règle donne alors aussi le cinquième psaume. `late-advent` : 17 au 23 décembre. */
  readonly origin: 'proper' | 'common' | 'late-advent';
};

/** Sections cherchées, dans l'ordre. */
function listAntiphonSections({ office }: MajorHourContext, hour: MajorHour): readonly string[] {
  const section = `Ant ${DIVINUM_OFFICIUM_HOURS[hour]}`;
  return hour === 'vespers' && office.side === 3 ? [`${section} 3`, section] : [section];
}

/** Première section qu'une lecture trouve, ou `null`. */
function findFirst(
  sections: readonly string[],
  read: (section: string) => OfficeText | null,
): OfficeText | null {
  for (const section of sections) {
    const found = read(section);
    if (found !== null) return found;
  }
  return null;
}

/** Antiennes de l'office, sinon de son commun « ex ». L'office passe en entier avant le commun (l. 443-478). */
function findOwnAntiphons(context: MajorHourContext, hour: MajorHour): MajorHourAntiphons | null {
  const { texts } = context;
  const sections = listAntiphonSections(context, hour);
  const proper = findFirst(sections, (section) => readOfficeText(texts, texts.winner, section));
  const found =
    proper ?? findFirst(sections, (section) => findProperText(texts, section, { followsVide: false }));
  const lines = found === null ? [] : splitPsalmodyLines(found);
  return lines.length === 0 ? null : { lines, origin: proper === null ? 'common' : 'proper' };
}

/** Laudes des grandes féries de l'Avent (l. 402-409). */
function findLateAdventAntiphons(context: MajorHourContext, hour: MajorHour): MajorHourAntiphons | null {
  const { dayOfWeek } = context.office;
  if (hour !== 'lauds' || dayOfWeek === 0 || !isLateAdvent(context)) return null;
  const lines = readPsalterLines(context.texts, `Day${dayOfWeek} Laudes3`);
  return 'kind' in lines ? null : { lines, origin: 'late-advent' };
}

/**
 * Antiennes qui remplacent celles du psautier, ou `null`.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function findMajorHourAntiphons(
  context: MajorHourContext,
  hour: MajorHour,
): MajorHourAntiphons | null {
  return findOwnAntiphons(context, hour) ?? findLateAdventAntiphons(context, hour);
}

/**
 * Vrai si « Allelúja » tient lieu des cinq antiennes : temps pascal, office sans antiennes propres ni commun « ex »
 * (l. 632-650). L'office de la Vierge le samedi n'a jamais que lui.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function hasSingleAlleluia({ texts }: MajorHourContext, hour: MajorHour): boolean {
  const { commune } = texts.day;
  if (!requiresAlleluia(texts) || /ex/i.test(commune?.type ?? '')) return false;
  if (/C10/.test(commune?.file ?? '')) return true;
  return readOfficeText(texts, texts.winner, `Ant ${DIVINUM_OFFICIUM_HOURS[hour]}`) === null;
}
