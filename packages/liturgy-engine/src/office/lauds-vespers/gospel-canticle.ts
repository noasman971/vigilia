// Cantique évangélique de Laudes et de Vêpres, d'après horas/horas.pl (`ant123_special` l. 479-510, `canticum`
// l. 515-577) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * *Benedíctus* à Laudes, *Magníficat* à Vêpres, chaque jour (CR n. 200, à vérifier), et leur antienne (`docs/office.md`,
 * section 7.1). La première qui convient :
 *
 * 1. du 17 au 23 décembre, à l'office du temps : l'antienne « O » à Vêpres ; à Laudes, celles des 21 et 23 ;
 * 2. les vendredis `Pasc5-5` et `Pasc6-5`, entre l'Ascension et la Pentecôte : question
 *    `fridayBeforePentecostMagnificat` du registre (n. 194) ;
 * 3. celle de l'office, de son commun, ou du psautier (`findAntiphonOrVersicle`, lot L4).
 *
 * L'antienne « Dum esset » des saints Papes (l. 494-506) n'est pas portée : la ligne de règle qui la demande, « OPapæ… »,
 * n'est dans aucun fichier de l'office romain.
 */
import type { FileId } from '@vigilia/content-schema';
import { findLastAppliedDecision } from '../../explanation/explanation-step.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import type { HourAbsence, PsalmAntiphon, PsalmAssignment } from '../office-types.ts';
import { completeAntiphon } from '../texts/alleluia-endings.ts';
import { findAntiphonOrVersicle, MAJOR_SPECIAL_FILE } from '../texts/antiphon-and-versicle.ts';
import { readFileText, type OfficeText } from '../texts/office-texts.ts';
import {
  isLateAdvent,
  isOfficeOfTime,
  noteMajorHourRule,
  noteSharedRule,
  selectTextSide,
  type MajorHour,
  type MajorHourContext,
} from './major-hour-context.ts';
import { isFromPsalter } from './major-hour-texts.ts';

/** *Benedíctus* et *Magníficat*, numérotés comme des psaumes. */
const CANTICLES: Readonly<Record<MajorHour, number>> = { lauds: 231, vespers: 232 };

/** Jours de décembre dont Laudes ont une antienne à elles (« Nolíte timére », « Ecce compléta sunt »). */
const LAUDS_ANTIPHON_DAYS: readonly number[] = [21, 23];

/** Antienne des derniers jours de l'Avent, ou `null`. */
function findLateAdventAntiphon(context: MajorHourContext, hour: MajorHour): OfficeText | null {
  const { day } = context.office.date;
  if (!isLateAdvent(context) || !isOfficeOfTime(context)) return null;
  const isLauds = hour === 'lauds';
  if (isLauds && !LAUDS_ANTIPHON_DAYS.includes(day)) return null;
  const antiphon = readFileText(context.texts, MAJOR_SPECIAL_FILE, `Adv Ant ${day}${isLauds ? 'L' : ''}`);
  if (antiphon !== null)
    noteMajorHourRule(context, isLauds ? 'lauds.late-advent-antiphon' : 'vespers.great-antiphon');
  return antiphon;
}

/** Dimanche qui précède chacun des deux vendredis de la question. */
const PRECEDING_SUNDAYS: Readonly<Record<FileId, FileId>> = {
  'Tempora/Pasc5-5': 'Tempora/Pasc5-0',
  'Tempora/Pasc6-5': 'Tempora/Pasc6-0',
};

/** Antienne des secondes Vêpres d'un dimanche. */
function readSundayAntiphon({ texts }: MajorHourContext, file: FileId): OfficeText | HourAbsence {
  const section = 'Ant 3';
  const antiphon = readFileText(texts, file, section);
  return antiphon === null ? { kind: 'absence', file, section } : completeAntiphon(texts, antiphon);
}

const describeAntiphon = (found: OfficeText | HourAbsence): string =>
  'kind' in found ? 'absente' : found.text.trimEnd();

/**
 * Vendredis entre l'Ascension et la Pentecôte : DO garde l'antienne de l'Ascension ; n. 194 reprend celle du dimanche
 * qui précède « les vendredis du temps pascal ». Les autres vendredis du temps pascal ont déjà celle du dimanche, dans
 * la base.
 */
function decideFridayAntiphon(
  context: MajorHourContext,
  sunday: FileId,
  ordinary: OfficeText | HourAbsence,
): OfficeText | HourAbsence {
  const { decisions } = context.texts.reader;
  const antiphon = applyDecision<'fridayBeforePentecostMagnificat', OfficeText | HourAbsence>(
    'fridayBeforePentecostMagnificat',
    { do: () => ordinary, 'preceding-sunday': () => readSundayAntiphon(context, sunday) },
    decisions,
    describeAntiphon,
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'fridayBeforePentecostMagnificat');
  const isSunday = decision?.option === 'preceding-sunday';
  const rule = isSunday ? 'vespers.preceding-sunday-antiphon' : 'vespers.ascension-antiphon';
  noteMajorHourRule(context, rule, {}, decision);
  return antiphon;
}

/** Antienne choisie, « Allelúja » du temps pascal compris. */
function findCanticleAntiphon(context: MajorHourContext, hour: MajorHour): OfficeText | HourAbsence {
  const { texts, office } = context;
  const special = findLateAdventAntiphon(context, hour);
  if (special !== null) return special;
  const antiphon = findAntiphonOrVersicle(texts, 'Ant', selectTextSide(context, hour));
  const sunday = PRECEDING_SUNDAYS[office.file];
  if (hour === 'vespers' && office.side === 3 && sunday !== undefined) {
    return decideFridayAntiphon(context, sunday, antiphon);
  }
  noteSharedRule(
    context,
    hour,
    isFromPsalter(antiphon) ? 'psalter-canticle-antiphon' : 'proper-canticle-antiphon',
  );
  return antiphon;
}

/** Antienne sur une seule ligne, comme DO l'affiche (`ps` l. 677). */
const sayAntiphon = (found: OfficeText | HourAbsence): PsalmAntiphon =>
  'kind' in found
    ? found
    : { kind: 'said', text: found.text.trimEnd().replace(/~?\n/g, ' '), sources: found.sources };

/**
 * Cantique de Laudes ou de Vêpres, avec son antienne. `psalmSources` est vide : le même chaque jour, aucune liste ne le
 * donne.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function selectGospelCanticle(context: MajorHourContext, hour: MajorHour): PsalmAssignment {
  return {
    antiphon: sayAntiphon(findCanticleAntiphon(context, hour)),
    psalms: [{ number: CANTICLES[hour], from: null, to: null }],
    psalmSources: [],
  };
}
