// Texte d'une mémoire, d'après horas/specials/orationes.pl de Divinum Officium (`getcommemoratio` l. 726-829) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoire d'un office empêché ou concurrent (phase 5, lot L11 ; `docs/office.md`, 8.2 ; CR n. 251, 252) : le titre,
 * l'antienne du *Benedictus* ou du *Magnificat*, le verset, l'oraison. Chaque texte se cherche du côté de la mémoire,
 * puis de l'autre, puis dans ses communs ; le verset, enfin, dans le psautier.
 *
 * Quelles mémoires se disent, et dans quel ordre : `HourOffice.commemorations` (lots P11 et L7). Ici, un texte qui
 * manque est une absence ; DO, lui, tait la mémoire sans oraison ni antienne, et écrit « versus missing » (l. 750, 796
 * et 810).
 *
 * Non portés, sans cas en 1960 : les papes, et les versets de l'octave de l'Épiphanie (`Tempora/Epi1-0a`,
 * `Sancti/01-12t` ; l. 765 et 800-803) et du samedi de la Vierge avant une fête du commun des vierges (l. 703, 720).
 * Aucun de ces offices n'est dit en 1960 un jour où la branche joue (2020-2050, oracle des heures).
 */
import type { FileId } from '@vigilia/content-schema';
import { readOfficeRule } from '../office-rule.ts';
import type { HourAbsence, HourCommemoration, HourContext } from '../office-types.ts';
import { openOfficeFile } from '../../text/text-resolution.ts';
import { completeAntiphon, completeVersicle } from '../texts/alleluia-endings.ts';
import { findPsalterAntiphonOrVersicle, MAJOR_SPECIAL_FILE } from '../texts/antiphon-and-versicle.ts';
import { insertOfficeName } from '../texts/office-name.ts';
import {
  isCommonOfSaints,
  readFileText,
  readOfficeText,
  type OfficeText,
  type OfficeTexts,
} from '../texts/office-texts.ts';
import { openCommemoration, readCommonSection, type OpenedCommemoration } from './commemorated-office.ts';
import {
  buildCommemorationItems,
  describeCommemorationTitle,
  type CommemorationScript,
} from './commemoration-script.ts';
import { insertOwnName, markInitial, noteOrationRule, readOwnName } from './oration-context.ts';

/** De quoi lire une mémoire. */
type CommemorationReading = {
  readonly texts: OfficeTexts;
  readonly commemoration: HourCommemoration;
  readonly opened: OpenedCommemoration;
  /**
   * Fichier dont le nom décide des antiennes du temps (`$wday`) : celui du dimanche, si la mémoire en prend l'oraison
   * (l. 731-732 : DO change la variable même).
   */
  readonly namedFile: string;
};

/** Oraison trouvée, et le fichier dont le nom sert ensuite. */
type FoundCollect = { readonly text: OfficeText | null; readonly namedFile: string };

/** Dimanche dont une férie commémorée reprend l'oraison (« Oratio Dominica » ; l. 730-737). */
function describeSundayFile(file: string): string {
  return file.replace(/-[0-9]/, '-0').replace('Epi1-0', 'Epi1-0a');
}

/** Note qu'une partie vient du commun de l'office commémoré, ou de la fête qu'il reprend. */
function noteFoundInCommon(texts: OfficeTexts, items: string, file: FileId): void {
  const source = isCommonOfSaints(file) ? 'common' : 'cited-office';
  noteOrationRule(texts, `oration.commemoration-from-${source}`, { items, file });
}

/** Oraison : de l'office, du dimanche que sa règle demande, de l'un de ses côtés, du commun. */
function findCollect(
  texts: OfficeTexts,
  commemoration: HourCommemoration,
  opened: OpenedCommemoration,
): FoundCollect {
  const { file, side, ruleLines } = commemoration;
  const own = readOfficeText(texts, opened.office, 'Oratio');
  if (own !== null) return { text: insertOwnName(texts, own, opened.office), namedFile: file };
  const isSunday = readOfficeRule(ruleLines).oration.hasSundayCollect;
  const namedFile = isSunday ? describeSundayFile(file) : file;
  const sunday = isSunday ? openOfficeFile(texts.reader, namedFile) : null;
  const found =
    readOfficeText(texts, sunday, 'OratioW') ??
    readOfficeText(texts, sunday, 'Oratio') ??
    readOfficeText(texts, opened.office, `Oratio ${side}`) ??
    readOfficeText(texts, opened.office, `Oratio ${4 - side}`);
  if (found !== null) return { text: insertOwnName(texts, found, opened.office), namedFile };
  const common = readCommonSection(texts, opened, 'Oratio');
  if (common === null) return { text: null, namedFile };
  noteFoundInCommon(texts, 'oraison', common.file);
  return { text: insertOwnName(texts, common, opened.office), namedFile };
}

/**
 * Antienne « O » de la mémoire d'une férie de l'Avent (l. 781-795) : à Vêpres du 17 au 23 décembre ; à Laudes, les 21 et
 * 23, leur antienne propre. `null` : un autre jour, ou un autre office.
 */
function describeAdventAntiphon({ texts, namedFile }: CommemorationReading): string | null {
  const { date, hour } = texts.day;
  if (date.month !== 12 || !/tempora/i.test(namedFile)) return null;
  if (hour === 'vespers') return date.day >= 17 && date.day <= 23 ? `Adv Ant ${date.day}` : null;
  return hour === 'lauds' && (date.day === 21 || date.day === 23) ? `Adv Ant ${date.day}L` : null;
}

/** Texte du psautier ou de l'ordinaire, et la règle qui le dit. */
function readSeasonal(texts: OfficeTexts, section: string): OfficeText | HourAbsence {
  noteOrationRule(texts, 'oration.commemoration-from-psalter', { items: 'antienne' });
  return (
    readFileText(texts, MAJOR_SPECIAL_FILE, section) ?? { kind: 'absence', file: MAJOR_SPECIAL_FILE, section }
  );
}

/** Antienne telle que la base la donne (l. 763-795). */
function findAntiphon(reading: CommemorationReading): OfficeText | HourAbsence {
  const { texts, commemoration, opened, namedFile } = reading;
  const { side, file } = commemoration;
  const advent = describeAdventAntiphon(reading);
  if (advent !== null) return readSeasonal(texts, advent);

  const read = (candidate: number) => readOfficeText(texts, opened.office, `Ant ${candidate}`);
  const own = read(side);
  if (own !== null) return own;
  if (/Epi[2-6]-0/.test(namedFile)) return readSeasonal(texts, 'Feria Ant 3');
  const other = read(4 - side);
  if (other !== null) return other;
  const common = readCommonSection(texts, opened, `Ant ${side}`);
  if (common === null) return { kind: 'absence', file, section: `Ant ${side}` };
  noteFoundInCommon(texts, 'antienne', common.file);
  return common;
}

/** Antienne dite : nom du saint, alléluia du temps pascal, sans l'astérisque de l'intonation. */
function readAntiphon(reading: CommemorationReading): OfficeText | HourAbsence {
  const { texts, opened } = reading;
  const found = findAntiphon(reading);
  if ('kind' in found) return found;
  const named = insertOfficeName(texts, found, readOwnName(texts, opened.office));
  const said = completeAntiphon(texts, named);
  return { ...said, text: said.text.replace(/\s*\*\s*/, ' ') };
}

/** Verset et réponse (l. 798-811). */
function readVersicle({ texts, commemoration, opened }: CommemorationReading): OfficeText | HourAbsence {
  const { side, file } = commemoration;
  const sections = [`Versum ${side}`, `Versum ${4 - side}`];
  for (const section of sections) {
    const own = readOfficeText(texts, opened.office, section);
    if (own !== null) return completeVersicle(texts, own);
  }
  for (const section of sections) {
    const common = readCommonSection(texts, opened, section);
    if (common === null) continue;
    noteFoundInCommon(texts, 'verset', common.file);
    return completeVersicle(texts, common);
  }
  const seasonal = findPsalterAntiphonOrVersicle(texts, 'Versum', side);
  if (seasonal === null) return { kind: 'absence', file, section: `Versum ${side}` };
  noteOrationRule(texts, 'oration.commemoration-from-psalter', { items: 'verset' });
  return completeVersicle(texts, seasonal);
}

/**
 * Mémoire d'un office, sans sa conclusion.
 * @param context Contexte de l'heure.
 * @param commemoration Mémoire de cette heure.
 */
export function readOfficeCommemoration(
  { texts }: HourContext,
  commemoration: HourCommemoration,
): CommemorationScript {
  const opened = openCommemoration(texts, commemoration);
  const { text, namedFile } = findCollect(texts, commemoration, opened);
  const reading = { texts, commemoration, opened, namedFile };
  const { title } = opened;
  noteOrationRule(texts, 'oration.commemoration', { title: 'kind' in title ? title.file : title.text });
  return buildCommemorationItems({
    title: describeCommemorationTitle(texts, title),
    antiphon: readAntiphon(reading),
    versicle: readVersicle(reading),
    collect:
      text === null
        ? { kind: 'absence', file: commemoration.file, section: 'Oratio' }
        : { ...text, text: markInitial(text.text) },
  });
}
