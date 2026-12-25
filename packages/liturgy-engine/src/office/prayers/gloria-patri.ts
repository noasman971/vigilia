// Glória Patri de l'office, d'après horasscripts.pl (`Gloria`, `Gloria1`, `Gloria2`, l. 88-108) et horas.pl
// (`adjust_refs` l. 301-318) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * *Glória Patri* à la fin d'un psaume, dans un répons, à l'invitatoire (`docs/office.md`, section 4.4) :
 * « Réquiem ætérnam » à l'office des défunts, rien au triduum (psaumes) ni au temps de la Passion (répons,
 * invitatoire de l'office du temps).
 */
import type { HourAbsence, HourPartKey } from '../office-types.ts';
import {
  isInvitatoryGloriaOmitted,
  isPsalmGloriaOmitted,
  isResponsoryGloriaOmitted,
  type PrayerContext,
} from './prayer-context.ts';
import { notePsalmodyRule, type PsalmodyRuleId } from './prayer-rules.ts';
import {
  OFFICE_PRAYERS_FILE,
  readGloriaOmittedNotice,
  readPrayerText,
  type PrayerOmission,
  type PrayerText,
} from './prayer-texts.ts';

/** Où il se dit. Dans DO : « &Gloria », « &Gloria1 », « &Gloria2 ». */
export type GloriaPlace = 'psalm' | 'responsory' | 'invitatory';

/** Ce qui change d'une place à l'autre : l'appel, la section, le temps qui l'omet, et la règle de l'omission. */
type GloriaForm = {
  readonly token: string;
  readonly section: string;
  readonly isOmitted: (office: PrayerContext['office']) => boolean;
  readonly omissionRule: PsalmodyRuleId;
  readonly reason: PrayerOmission['reason'];
  readonly codeNumbers: readonly string[];
};

const FORMS: Readonly<Record<GloriaPlace, GloriaForm>> = {
  psalm: {
    token: '&Gloria',
    section: 'Gloria',
    isOmitted: isPsalmGloriaOmitted,
    omissionRule: 'psalmody.triduum-without-gloria',
    reason: 'office',
    codeNumbers: ['201'],
  },
  responsory: {
    token: '&Gloria1',
    section: 'Gloria1',
    isOmitted: isResponsoryGloriaOmitted,
    omissionRule: 'psalmody.passiontide-responsory-without-gloria',
    reason: 'season',
    codeNumbers: ['230', '245'],
  },
  invitatory: {
    token: '&Gloria2',
    section: 'Gloria',
    isOmitted: isInvitatoryGloriaOmitted,
    omissionRule: 'psalmody.passiontide-invitatory-without-gloria',
    reason: 'season',
    codeNumbers: [],
  },
};

/** Partie de l'heure où il se dit. */
function findPart(place: GloriaPlace, hour: PrayerContext['office']['hour']): HourPartKey {
  if (place === 'invitatory') return 'invitatory';
  if (hour === 'matins') return 'nocturns';
  return place === 'psalm' ? 'psalmody' : 'short-responsory';
}

/**
 * Glória Patri, ou ce qui en tient lieu.
 * @param context Contexte de l'heure.
 * @param place Où il se dit.
 * @param part Partie de l'heure, pour une omission ; à défaut, celle que disent la place et l'heure.
 */
export function readGloriaPatri(
  context: PrayerContext,
  place: GloriaPlace,
  part: HourPartKey = findPart(place, context.office.hour),
): PrayerText | PrayerOmission | HourAbsence {
  const { office, rules, reader } = context;
  const { recorder } = reader.decisions;
  const form = FORMS[place];
  if (rules.office.hasRequiemInsteadOfGloria) {
    notePsalmodyRule(recorder, 'psalmody.requiem-instead-of-gloria');
    return readPrayerText(reader, OFFICE_PRAYERS_FILE, 'Requiem');
  }
  if (!form.isOmitted(office)) return readPrayerText(reader, OFFICE_PRAYERS_FILE, form.section);
  notePsalmodyRule(recorder, form.omissionRule);
  const { token, reason, codeNumbers } = form;
  return { kind: 'omission', part, reason, codeNumbers, token, notice: readGloriaOmittedNotice(reader) };
}
