// Mémoire d'une vigile, d'après horas/specials/orationes.pl de Divinum Officium (`vigilia_commemoratio` l. 833-889)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoire d'une vigile à Laudes (phase 5, lot L11 ; `docs/office.md`, 8.2 ; CR n. 252) : antienne et verset de la férie,
 * au psautier, et l'oraison propre. Quand elle se dit : lot L7. Aucun cas en 2020-2050 ; confronté à DO par `test:oracle`.
 *
 * Non porté : `[Oratio Vigilia]` (l. 866-867), absente de la base.
 */
import type { FileId } from '@vigilia/content-schema';
import { readOfficeHeaders } from '../../calendar/office-string.ts';
import type { HourAbsence, HourCommemoration, HourContext } from '../office-types.ts';
import { MAJOR_SPECIAL_FILE } from '../texts/antiphon-and-versicle.ts';
import { readFileText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';
import {
  buildCommemorationItems,
  describeCommemorationTitle,
  type CommemorationScript,
} from './commemoration-script.ts';
import { insertOwnName, noteOrationRule } from './oration-context.ts';

/** Commun des vigiles des apôtres. */
const VIGIL_COMMON: FileId = 'Commune/C1v';

/** Section du psautier, ou son absence. */
function readFerial(texts: OfficeTexts, section: string): OfficeText | HourAbsence {
  return (
    readFileText(texts, MAJOR_SPECIAL_FILE, section) ?? { kind: 'absence', file: MAJOR_SPECIAL_FILE, section }
  );
}

/** Oraison de la vigile, sinon celle du commun des vigiles des apôtres (l. 858-865). */
function findCollect(texts: OfficeTexts, file: FileId, commune: string | null): OfficeText | null {
  const own = readFileText(texts, file, 'Oratio');
  if (own !== null || !/^(?:ex|vide) C1v/.test(commune ?? '')) return own;
  const common = readFileText(texts, VIGIL_COMMON, 'Oratio');
  if (common === null) return null;
  noteOrationRule(texts, 'oration.commemoration-from-common', { items: 'oraison', file: VIGIL_COMMON });
  return insertOwnName(texts, common, { file, overlay: null });
}

/** Oraison sans la ligne de titre « !… » qu'elle peut porter, et ce titre (l. 872). */
function splitWrittenTitle(collect: OfficeText): {
  readonly title: string | null;
  readonly collect: OfficeText;
} {
  const match = /^[^!]*(!.*)\n([\s\S]*)$/u.exec(collect.text);
  if (match === null) return { title: null, collect };
  return { title: match[1]!, collect: { ...collect, text: match[2]! } };
}

/**
 * Mémoire d'une vigile, sans sa conclusion.
 * @param context Contexte de l'heure.
 * @param commemoration Mémoire d'origine `vigil`.
 */
export function readVigilCommemoration(
  { texts }: HourContext,
  { file }: HourCommemoration,
): CommemorationScript {
  const { data, conditions } = texts.reader;
  const rank = readOfficeHeaders(data, 'horas', file, conditions)?.rank ?? null;
  const titled = readFileText(texts, file, 'Officium') ?? readFileText(texts, file, 'Rank');
  const title: OfficeText = { text: rank?.title ?? '', sources: titled?.sources ?? [] };
  noteOrationRule(texts, 'oration.vigil-commemoration', { title: title.text });
  const found = findCollect(texts, file, rank?.commune ?? null);
  const written = found === null ? null : splitWrittenTitle(found);
  return buildCommemorationItems({
    title:
      written === null || written.title === null
        ? describeCommemorationTitle(texts, title, ':')
        : { kind: 'script', text: `_\n${written.title}`, sources: written.collect.sources },
    antiphon: removeIntonationMark(readFerial(texts, 'Feria Ant 2')),
    versicle: readFerial(texts, 'Feria Versum 2'),
    collect:
      written === null
        ? { kind: 'absence', file, section: 'Oratio' }
        : { ...written.collect, text: `v. ${written.collect.text}` },
  });
}

/** Antienne sans l'astérisque de l'intonation (l. 886). */
function removeIntonationMark(antiphon: OfficeText | HourAbsence): OfficeText | HourAbsence {
  return 'kind' in antiphon ? antiphon : { ...antiphon, text: antiphon.text.replace(/\s*\*\s*/, ' ') };
}
