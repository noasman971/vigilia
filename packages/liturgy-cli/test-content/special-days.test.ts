// Jours à part (docs/office.md, section 10 ; lot L15) sur la base publique : un exemple par genre de jour, à chacune des
// huit heures, choisi pour ce qu'il a de propre. Trois contrôles :
// 1. ce que l'heure omet, remplace ou dit à part, et les psaumes qu'elle prend, relus dans le Code et les *Variationes* ;
// 2. ce qu'un jour prend à un autre (« reliqua ut die 1 ianuarii », VAR n. 22a) : les textes sont comparés entre eux ;
// 3. l'explication : elle dit chacune de ces particularités, et là seulement.
// L'égalité avec Divinum Officium, 2020-2050 : `npm run liturgie:heures`. Aucun texte liturgique n'est écrit ici.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  computeHour,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRuleCatalogueEntry,
  OFFICE_HOURS,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
  type HourInput,
  type HourPart,
  type HourPartKey,
  type OfficeHour,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const INPUT: HourInput = {
  data: readCalendarData(database.rows),
  texts: createTextLookup(database.rows),
  settings: parseEngineSettings({}),
};

const compute = (date: string, hour: OfficeHour, input: HourInput = INPUT): ComposedHour =>
  computeHour(parseCivilDate(date), hour, input);

const listItems = (parts: readonly HourPart[]) =>
  parts.flatMap(({ blocks }) => blocks.flatMap(({ items }) => items));

/** Particularités que dit l'explication, en mots courts. */
const RULE_WORDS: Readonly<Record<string, string>> = {
  'specialday.prelude': 'rubrique de tête',
  'hour.whole-hour-written': 'écrite en entier',
  'hour.own-oration': 'oraison de l’office',
  'hour.own-conclusion': 'conclusion propre',
  'hour.greater-litanies': 'litanies',
  'matins.three-nocturns': 'trois nocturnes',
  'matins.one-nocturn': 'un nocturne',
  'matins.three-psalms': 'nocturne de trois psaumes',
  'matins.without-blessings': 'sans bénédictions',
  'matins.te-deum': 'Te Deum',
  'matins.te-deum-omitted': 'pas de Te Deum',
  'minorhour.without-antiphon': 'sans antienne',
  'minorhour.pentecost-hymn': 'Veni Creator',
  'minorhour.athanasian-creed': 'symbole de S. Athanase',
  'compline.easter-canticle-antiphons': 'antiennes de Pâques au cantique',
  'lauds.ferial-preces': 'preces',
  'vespers.ferial-preces': 'preces',
};

/** Psaumes d'une heure : leur nombre, puis leurs numéros, un psaume coupé une seule fois. De 210 à 234 : cantiques de DO. */
function describePsalms(parts: readonly HourPart[]): string {
  const numbers = listItems(parts).flatMap((item) => (item.kind === 'psalm' ? [item.psalm.number] : []));
  return `${numbers.length} : ${numbers.filter((number, index) => number !== numbers[index - 1]).join(' ')}`;
}

/** Fin des psaumes, si ce n'est pas le *Glória Patri*. */
function describeDoxology(parts: readonly HourPart[]): readonly string[] {
  const doxologies = new Set(
    // Le cantique des trois enfants (210) n'en a jamais (CR n. 201).
    listItems(parts).flatMap((item) =>
      item.kind === 'psalm' && item.psalm.number !== 210 ? [item.doxology] : [],
    ),
  );
  return [...doxologies].flatMap((doxology) =>
    doxology === 'gloria' ? [] : [doxology === 'none' ? 'sans Gloria' : 'Requiem'],
  );
}

/** Parties entières que la règle omet, ou qu'un autre texte remplace, chacune avec son numéro du Code. */
function describeOmissions(parts: readonly HourPart[], reason: 'rule' | 'replaced'): readonly string[] {
  const omitted = parts.flatMap(({ key, omission }) =>
    omission?.reason === reason ? [`${key} ${omission.codeNumbers.join(', ')}`] : [],
  );
  return omitted.length === 0 ? [] : [`${reason === 'rule' ? 'omis' : 'remplacé'} : ${omitted.join(', ')}`];
}

/** Ce qu'une heure a de particulier : son office, ses psaumes, puis ce qui s'omet, se remplace ou se dit à part. */
function describeHour({ office, parts, explanation }: ComposedHour): readonly string[] {
  const said = explanation.steps.flatMap(({ ruleId, parameters }) => {
    if (ruleId === 'hour.versicle-instead-of-chapter') return [`${String(parameters['said'])} pour capitule`];
    return RULE_WORDS[ruleId] ?? [];
  });
  return [
    ('file' in office ? office.file : '').replace('Tempora/', '').replace('Commune/', ''),
    describePsalms(parts),
    [
      ...new Set(said),
      ...describeDoxology(parts),
      ...describeOmissions(parts, 'rule'),
      ...describeOmissions(parts, 'replaced'),
    ].join(' ; '),
  ];
}

// Ce que plusieurs heures ont en commun.
const TRIDUUM_SMALL_HOUR = [
  'sans antienne',
  'sans Gloria',
  'omis : opening 180, hymn 185, chapter 240, short-responsory 243, versicle 205, conclusion 180',
].join(' ; ');
const TRIDUUM_PRIME = [
  'sans antienne',
  'oraison de l’office',
  'sans Gloria',
  'omis : opening 180, hymn 185, chapter 240, short-responsory 243, versicle 205, martyrology 173, chapter-office 173, short-lesson 173, conclusion 180',
].join(' ; ');
const TRIDUUM_MATINS = [
  'trois nocturnes',
  'sans bénédictions',
  'pas de Te Deum',
  'sans Gloria',
  'omis : opening 180, invitatory 182, hymn 185, conclusion 180',
].join(' ; ');
const TRIDUUM_LAUDS = [
  'un verset pour capitule',
  'sans Gloria',
  'omis : opening 180, preces 260, conclusion 180',
  'remplacé : chapter 240, hymn 185',
].join(' ; ');
const TRIDUUM_VESPERS = [
  'sans Gloria',
  'omis : opening 180, chapter 240, hymn 185, versicle 205, preces 260, conclusion 180',
].join(' ; ');
const EASTER_SMALL_HOUR = [
  'sans antienne',
  'une antienne pour capitule',
  'omis : hymn 185',
  'remplacé : chapter 240, short-responsory 243',
].join(' ; ');
const EASTER_LAUDS = [
  'une antienne pour capitule',
  'omis : preces 260',
  'remplacé : chapter 240, hymn 185',
].join(' ; ');
const DEAD_MATINS = [
  'trois nocturnes',
  'sans bénédictions',
  'pas de Te Deum',
  'conclusion propre',
  'Requiem',
  'omis : opening 180, hymn 185',
].join(' ; ');
const DEAD_LAUDS = [
  'un verset pour capitule',
  'conclusion propre',
  'Requiem',
  'omis : opening 180, preces 260',
  'remplacé : chapter 240, hymn 185',
].join(' ; ');

/** Jour choisi, et chacune de ses heures : office | psaumes | particularités. */
type SpecialDay = { readonly title: string } & Readonly<Record<OfficeHour, string>>;

const SPECIAL_DAYS: Readonly<Record<string, SpecialDay>> = {
  '2026-04-02': {
    title: 'Jeudi saint',
    matins: `Quad6-4r | 9 : 68 69 70 71 72 73 74 75 76 | ${TRIDUUM_MATINS}`,
    lauds: `Quad6-4r | 6 : 50 89 35 224 146 231 | ${TRIDUUM_LAUDS}`,
    prime: `Quad6-4r | 3 : 53 118 | ${TRIDUUM_PRIME}`,
    terce: `Quad6-4r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    sext: `Quad6-4r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    none: `Quad6-4r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    vespers: `Quad6-4r | 6 : 115 119 139 140 141 232 | rubrique de tête ; ${TRIDUUM_VESPERS}`,
    compline: 'Quad6-4r | 4 : 4 90 133 233 | écrite en entier ; sans Gloria',
  },
  '2026-04-04': {
    title: 'Samedi saint',
    matins: `Quad6-6r | 9 : 4 14 15 23 26 29 53 75 87 | ${TRIDUUM_MATINS}`,
    lauds: `Quad6-6r | 6 : 50 91 63 222 150 231 | ${TRIDUUM_LAUDS}`,
    prime: `Quad6-6r | 3 : 53 118 | ${TRIDUUM_PRIME}`,
    terce: `Quad6-6r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    sext: `Quad6-6r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    none: `Quad6-6r | 3 : 118 | ${TRIDUUM_SMALL_HOUR}`,
    vespers: `Quad6-6r | 6 : 115 119 139 140 141 232 | ${TRIDUUM_VESPERS}`,
    compline: 'Quad6-6r | 4 : 4 90 133 233 | écrite en entier ; sans Gloria',
  },
  '2026-04-05': {
    title: 'Pâques',
    matins: 'Pasc0-0 | 3 : 1 2 3 | rubrique de tête ; nocturne de trois psaumes ; Te Deum ; omis : hymn 185',
    lauds: `Pasc0-0 | 6 : 92 99 62 210 148 231 | rubrique de tête ; ${EASTER_LAUDS}`,
    prime: `Pasc0-0 | 3 : 53 118 | ${EASTER_SMALL_HOUR}`,
    terce: `Pasc0-0 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    sext: `Pasc0-0 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    none: `Pasc0-0 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    vespers: `Pasc0-0 | 6 : 109 110 111 112 113 232 | ${EASTER_LAUDS}`,
    compline:
      'Pasc0-0 | 4 : 4 90 133 233 | sans antienne ; antiennes de Pâques au cantique ; omis : hymn 185, chapter 240, short-responsory 243, versicle 205',
  },
  '2026-04-11': {
    title: 'samedi de Pâques : l’octave finit après None',
    matins: 'Pasc0-6 | 3 : 1 2 3 | nocturne de trois psaumes ; Te Deum ; omis : hymn 185',
    lauds: `Pasc0-6 | 6 : 92 99 62 210 148 231 | ${EASTER_LAUDS}`,
    prime: `Pasc0-6 | 3 : 53 118 | ${EASTER_SMALL_HOUR}`,
    terce: `Pasc0-6 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    sext: `Pasc0-6 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    none: `Pasc0-6 | 3 : 118 | ${EASTER_SMALL_HOUR}`,
    vespers: 'Pasc1-0 | 6 : 143 144 232',
    compline: 'Pasc1-0 | 4 : 87 102 233',
  },
  '2026-05-24': {
    title: 'Pentecôte',
    matins: 'Pasc7-0 | 3 : 47 67 103 | nocturne de trois psaumes ; Te Deum',
    lauds: 'Pasc7-0 | 6 : 92 99 62 210 148 231',
    prime: 'Pasc7-0 | 3 : 53 118',
    terce: 'Pasc7-0 | 3 : 118 | Veni Creator',
    sext: 'Pasc7-0 | 3 : 118',
    none: 'Pasc7-0 | 3 : 118',
    vespers: 'Pasc7-0 | 6 : 109 110 111 112 113 232',
    compline: 'Pasc7-0 | 4 : 4 90 133 233',
  },
  '2026-05-27': {
    title: 'mercredi des Quatre-Temps de la Pentecôte',
    matins: 'Pasc7-3 | 3 : 47 67 103 | nocturne de trois psaumes ; Te Deum',
    lauds: 'Pasc7-3 | 6 : 92 99 62 210 148 231',
    prime: 'Pasc7-3 | 3 : 53 118',
    terce: 'Pasc7-3 | 3 : 118 | Veni Creator',
    sext: 'Pasc7-3 | 3 : 118',
    none: 'Pasc7-3 | 3 : 118',
    vespers: 'Pasc7-3 | 6 : 109 110 111 112 113 232',
    compline: 'Pasc7-3 | 4 : 4 90 133 233',
  },
  '2026-05-31': {
    title: 'Trinité',
    matins: 'Pent01-0r | 9 : 8 18 23 46 47 71 95 96 97 | trois nocturnes ; Te Deum',
    lauds: 'Pent01-0r | 6 : 92 99 62 210 148 231',
    prime: 'Pent01-0r | 4 : 53 118 234 | symbole de S. Athanase',
    terce: 'Pent01-0r | 3 : 118',
    sext: 'Pent01-0r | 3 : 118',
    none: 'Pent01-0r | 3 : 118',
    vespers: 'Pent01-0r | 6 : 109 110 111 112 113 232',
    compline: 'Pent01-0r | 4 : 4 90 133 233',
  },
  '2026-11-02': {
    title: 'Commémoration des défunts',
    matins: `Sancti/11-02 | 9 : 5 6 7 22 24 26 39 40 41 | ${DEAD_MATINS}`,
    lauds: `Sancti/11-02 | 6 : 50 64 62 222 150 231 | ${DEAD_LAUDS}`,
    prime: 'Sancti/11-02 | 3 : 87 27 31 | écrite en entier ; Requiem',
    terce: 'Sancti/11-02 | 3 : 37 55 | écrite en entier ; Requiem',
    sext: 'Sancti/11-02 | 3 : 69 84 85 | écrite en entier ; Requiem',
    none: 'Sancti/11-02 | 3 : 101 | écrite en entier ; Requiem',
    vespers: `Sancti/11-02 | 6 : 114 119 120 129 137 232 | ${DEAD_LAUDS}`,
    compline: 'Sancti/11-02 | 4 : 122 141 142 233 | écrite en entier ; Requiem',
  },
  '2024-11-02': {
    title: 'Commémoration des défunts un samedi : elle finit après None',
    matins: `Sancti/11-02 | 9 : 5 6 7 22 24 26 39 40 41 | ${DEAD_MATINS}`,
    lauds: `Sancti/11-02 | 6 : 50 64 62 222 150 231 | ${DEAD_LAUDS}`,
    prime: 'Sancti/11-02 | 3 : 87 27 31 | écrite en entier ; Requiem',
    terce: 'Sancti/11-02 | 3 : 37 55 | écrite en entier ; Requiem',
    sext: 'Sancti/11-02 | 3 : 69 84 85 | écrite en entier ; Requiem',
    none: 'Sancti/11-02 | 3 : 101 | écrite en entier ; Requiem',
    vespers: 'Epi4-0 | 6 : 143 144 232',
    compline: 'Epi4-0 | 4 : 87 102 233',
  },
  '2026-12-24': {
    title: 'vigile de Noël',
    matins: 'Sancti/12-24 | 9 : 61 65 67 68 | un nocturne ; pas de Te Deum',
    lauds: 'Sancti/12-24 | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/12-24 | 3 : 53 118',
    terce: 'Sancti/12-24 | 3 : 118',
    sext: 'Sancti/12-24 | 3 : 118',
    none: 'Sancti/12-24 | 3 : 118',
    vespers: 'Sancti/12-25 | 6 : 109 110 111 112 116 232',
    compline: 'Sancti/12-25 | 4 : 4 90 133 233',
  },
  '2023-12-24': {
    title: 'vigile de Noël un dimanche',
    matins: 'Sancti/12-24s | 9 : 1 2 3 8 9 10 | un nocturne ; pas de Te Deum',
    lauds: 'Sancti/12-24s | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/12-24s | 3 : 53 118',
    terce: 'Sancti/12-24s | 3 : 118',
    sext: 'Sancti/12-24s | 3 : 118',
    none: 'Sancti/12-24s | 3 : 118',
    vespers: 'Sancti/12-25 | 6 : 109 110 111 112 116 232',
    compline: 'Sancti/12-25 | 4 : 4 90 133 233',
  },
  '2026-12-25': {
    title: 'Noël',
    matins: 'Sancti/12-25 | 9 : 2 18 44 47 71 84 88 95 97 | trois nocturnes ; Te Deum',
    lauds: 'Sancti/12-25 | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/12-25 | 3 : 53 118',
    terce: 'Sancti/12-25 | 3 : 118',
    sext: 'Sancti/12-25 | 3 : 118',
    none: 'Sancti/12-25 | 3 : 118',
    vespers: 'Sancti/12-25 | 6 : 109 110 111 129 131 232',
    compline: 'Sancti/12-25 | 4 : 4 90 133 233',
  },
  '2026-12-29': {
    title: 'jour dans l’octave de Noël',
    matins: 'Nat29 | 9 : 2 18 44 47 71 84 88 95 97 | un nocturne ; Te Deum',
    lauds: 'Nat29 | 6 : 92 99 62 210 148 231',
    prime: 'Nat29 | 3 : 24',
    terce: 'Nat29 | 3 : 39',
    sext: 'Nat29 | 3 : 40 41',
    none: 'Nat29 | 3 : 43',
    vespers: 'Nat29 | 6 : 109 110 111 129 131 232',
    compline: 'Nat29 | 4 : 4 90 133 233',
  },
  '2027-12-26': {
    title: 'dimanche dans l’octave de Noël',
    matins: 'Nat1-0 | 9 : 2 18 44 47 71 84 88 95 97 | un nocturne ; Te Deum',
    lauds: 'Nat1-0 | 6 : 92 99 62 210 148 231',
    prime: 'Nat1-0 | 3 : 117 118',
    terce: 'Nat1-0 | 3 : 118',
    sext: 'Nat1-0 | 3 : 118',
    none: 'Nat1-0 | 3 : 118',
    vespers: 'Nat1-0 | 6 : 109 110 111 129 131 232',
    compline: 'Nat1-0 | 4 : 4 90 133 233',
  },
  '2026-01-02': {
    title: 'férie du temps de Noël',
    matins: 'Nat02 | 9 : 77 78 80 82 | un nocturne ; Te Deum',
    lauds: 'Nat02 | 6 : 98 142 84 215 147 231',
    prime: 'Nat02 | 3 : 21',
    terce: 'Nat02 | 3 : 79 81',
    sext: 'Nat02 | 3 : 83 86',
    none: 'Nat02 | 3 : 88',
    vespers: 'Nat02 | 6 : 138 139 140 141 232',
    compline: 'Nat02 | 4 : 76 85 233',
  },
  '2026-01-06': {
    title: 'Épiphanie',
    matins:
      'Sancti/01-06 | 9 : 28 45 46 65 71 85 94 95 96 | trois nocturnes ; Te Deum ; omis : opening 180, invitatory 182, hymn 185',
    lauds: 'Sancti/01-06 | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/01-06 | 3 : 53 118',
    terce: 'Sancti/01-06 | 3 : 118',
    sext: 'Sancti/01-06 | 3 : 118',
    none: 'Sancti/01-06 | 3 : 118',
    vespers: 'Sancti/01-06 | 6 : 109 110 111 112 113 232',
    compline: 'Sancti/01-06 | 4 : 4 90 133 233',
  },
  '2026-01-12': {
    title: 'férie du temps de l’Épiphanie',
    matins: 'Sancti/01-12 | 9 : 13 14 16 17 19 20 29 | un nocturne ; Te Deum',
    lauds: 'Sancti/01-12 | 6 : 46 5 28 211 116 231',
    prime: 'Sancti/01-12 | 3 : 23 18',
    terce: 'Sancti/01-12 | 3 : 26 27',
    sext: 'Sancti/01-12 | 3 : 30',
    none: 'Sancti/01-12 | 3 : 31 32',
    vespers: 'Sancti/01-12 | 6 : 114 115 119 120 121 232',
    compline: 'Sancti/01-12 | 4 : 6 7 233',
  },
  '2026-01-13': {
    title: 'Baptême du Seigneur',
    matins: 'Sancti/01-13 | 9 : 28 45 46 65 71 85 86 95 96 | trois nocturnes ; Te Deum',
    lauds: 'Sancti/01-13 | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/01-13 | 3 : 24',
    terce: 'Sancti/01-13 | 3 : 39',
    sext: 'Sancti/01-13 | 3 : 40 41',
    none: 'Sancti/01-13 | 3 : 43',
    vespers: 'Sancti/01-13 | 6 : 109 110 111 112 113 232',
    compline: 'Sancti/01-13 | 4 : 4 90 133 233',
  },
  '2026-05-13': {
    title: 'vigile de l’Ascension',
    matins: 'Pasc5-3 | 9 : 44 45 47 48 49 50 | un nocturne ; Te Deum',
    lauds: 'Pasc5-3 | 6 : 96 64 100 213 145 231',
    prime: 'Pasc5-3 | 3 : 25 51 52',
    terce: 'Pasc5-3 | 3 : 53 54',
    sext: 'Pasc5-3 | 3 : 55 56 57',
    none: 'Pasc5-3 | 3 : 58 59',
    vespers: 'Pasc5-4 | 6 : 109 110 111 112 116 232',
    compline: 'Pasc5-4 | 4 : 4 90 133 233',
  },
  '2026-05-22': {
    title: 'férie après l’Ascension',
    matins: 'Pasc6-5 | 9 : 77 78 80 82 | un nocturne ; Te Deum',
    lauds: 'Pasc6-5 | 6 : 98 142 84 215 147 231',
    prime: 'Pasc6-5 | 3 : 21',
    terce: 'Pasc6-5 | 3 : 79 81',
    sext: 'Pasc6-5 | 3 : 83 86',
    none: 'Pasc6-5 | 3 : 88',
    vespers: 'Pasc6-5 | 6 : 138 139 140 141 232',
    compline: 'Pasc6-5 | 4 : 76 85 233',
  },
  '2026-05-23': {
    title: 'vigile de la Pentecôte',
    matins: 'Pasc6-6r | 9 : 104 105 106 | un nocturne ; Te Deum',
    lauds: 'Pasc6-6r | 6 : 149 91 63 216 150 231',
    prime: 'Pasc6-6r | 3 : 93 107',
    terce: 'Pasc6-6r | 3 : 101',
    sext: 'Pasc6-6r | 3 : 103',
    none: 'Pasc6-6r | 3 : 108',
    vespers: 'Pasc7-0 | 6 : 109 110 111 112 116 232',
    compline: 'Pasc7-0 | 4 : 4 90 133 233',
  },
  '2026-06-23': {
    title: 'vigile de S. Jean-Baptiste',
    matins: 'Sancti/06-23 | 9 : 34 36 37 38 | un nocturne ; pas de Te Deum',
    lauds: 'Sancti/06-23 | 6 : 50 42 66 222 134 231',
    prime: 'Sancti/06-23 | 3 : 24',
    terce: 'Sancti/06-23 | 3 : 39',
    sext: 'Sancti/06-23 | 3 : 40 41',
    none: 'Sancti/06-23 | 3 : 43',
    vespers: 'Sancti/06-24 | 6 : 109 110 111 112 116 232',
    compline: 'Sancti/06-24 | 4 : 4 90 133 233',
  },
  '2026-11-09': {
    title: 'dédicace, IIe classe',
    matins: 'Sancti/11-09 | 9 : 23 45 47 83 86 87 90 95 98 | trois nocturnes ; Te Deum',
    lauds: 'Sancti/11-09 | 6 : 92 99 62 210 148 231',
    prime: 'Sancti/11-09 | 3 : 23 18',
    terce: 'Sancti/11-09 | 3 : 26 27',
    sext: 'Sancti/11-09 | 3 : 30',
    none: 'Sancti/11-09 | 3 : 31 32',
    vespers: 'Sancti/11-09 | 6 : 109 110 111 112 147 232',
    compline: 'Sancti/11-09 | 4 : 4 90 133 233',
  },
  '2026-11-18': {
    title: 'dédicace, IIIe classe',
    matins: 'Sancti/11-18r | 9 : 44 45 47 48 49 50 | un nocturne ; Te Deum',
    lauds: 'Sancti/11-18r | 6 : 96 64 100 213 145 231',
    prime: 'Sancti/11-18r | 3 : 25 51 52',
    terce: 'Sancti/11-18r | 3 : 53 54',
    sext: 'Sancti/11-18r | 3 : 55 56 57',
    none: 'Sancti/11-18r | 3 : 58 59',
    vespers: 'Sancti/11-18r | 6 : 127 128 129 130 131 232',
    compline: 'Sancti/11-18r | 4 : 33 60 233',
  },
  '2025-08-09': {
    title: 'samedi de la Vierge',
    matins: 'C10 | 9 : 104 105 106 | un nocturne ; Te Deum',
    lauds: 'C10 | 6 : 149 91 63 216 150 231',
    prime: 'C10 | 3 : 93 107',
    terce: 'C10 | 3 : 101',
    sext: 'C10 | 3 : 103',
    none: 'C10 | 3 : 108',
    vespers: 'Pent09-0 | 6 : 143 144 232',
    compline: 'Pent09-0 | 4 : 87 102 233',
  },
  '2026-09-23': {
    title: 'Quatre-Temps de septembre',
    matins: 'Pent17-3 | 9 : 44 45 47 48 49 | un nocturne ; pas de Te Deum',
    lauds: 'Pent17-3 | 6 : 50 64 100 223 145 231 | preces',
    prime: 'Pent17-3 | 3 : 25 51 52',
    terce: 'Pent17-3 | 3 : 53 54',
    sext: 'Pent17-3 | 3 : 55 56 57',
    none: 'Pent17-3 | 3 : 58 59',
    vespers: 'Pent17-3 | 6 : 127 128 129 130 131 232 | preces',
    compline: 'Pent17-3 | 4 : 33 60 233',
  },
  '2026-04-25': {
    title: 'S. Marc, litanies majeures',
    matins: 'Sancti/04-25 | 9 : 18 33 44 46 60 63 74 96 98 | trois nocturnes ; Te Deum',
    lauds: 'Sancti/04-25 | 7 : 92 99 62 210 148 231 69 | litanies',
    prime: 'Sancti/04-25 | 3 : 93 107',
    terce: 'Sancti/04-25 | 3 : 101',
    sext: 'Sancti/04-25 | 3 : 103',
    none: 'Sancti/04-25 | 3 : 108',
    vespers: 'Sancti/04-25 | 6 : 109 112 115 125 138 232',
    compline: 'Sancti/04-25 | 4 : 4 90 133 233',
  },
};

describe.each(Object.entries(SPECIAL_DAYS))('%s, $title', (date, day) => {
  test.each(OFFICE_HOURS)('%s', (hour) => {
    const [file, psalms, particularities = ''] = day[hour].split(' | ');
    expect(describeHour(compute(date, hour))).toEqual([file, psalms, particularities]);
  });
});

test('défunts remis au 3 novembre : les huit heures du 2, sous leur propre fichier', () => {
  for (const hour of OFFICE_HOURS) {
    const [file, ...rest] = describeHour(compute('2025-11-03', hour));
    expect(file, hour).toBe('Sancti/11-03sec');
    expect(rest, hour).toEqual(describeHour(compute('2026-11-02', hour)).slice(1));
  }
});

/** Texte d'une partie ; vide si elle est omise. */
const readPart = (date: string, hour: OfficeHour, key: HourPartKey): string =>
  listItems(compute(date, hour).parts.filter((part) => part.key === key))
    .map((item) => ('text' in item ? item.text : JSON.stringify(item)))
    .join('\n');

const SMALL_HOURS = ['terce', 'sext', 'none'] as const;
const WHOLE_COMPLINE = [
  'psalmody',
  'hymn',
  'chapter',
  'short-responsory',
  'versicle',
  'gospel-canticle',
  'oration',
  'marian-antiphon',
] as const;

/** Parties qu'un jour prend à un autre : heure par heure. */
type Shared = Readonly<Partial<Record<OfficeHour, readonly HourPartKey[]>>>;

/** Ce que prend l'heure, sauf ses psaumes et ses antiennes : la suite de l'office. */
const RELIQUA: Shared = {
  matins: ['invitatory', 'hymn'],
  lauds: ['chapter', 'hymn', 'versicle'],
  prime: ['short-responsory', 'versicle', 'short-lesson'],
  ...Object.fromEntries(SMALL_HOURS.map((hour) => [hour, ['chapter', 'short-responsory', 'versicle']])),
  vespers: ['chapter', 'hymn', 'versicle'],
};
const PSALMS_AND_CANTICLE = ['psalmody', 'gospel-canticle'] as const;

/** Jour, jour dont il prend les textes, parties, et la phrase écrite qui le demande (numéros à vérifier). */
const TAKEN_FROM: readonly (readonly [rule: string, date: string, reference: string, shared: Shared])[] = [
  [
    'VAR n. 19c : vigile de Noël un dimanche, Laudes et petites heures comme en semaine',
    '2023-12-24',
    '2024-12-24',
    {
      lauds: ['psalmody', 'chapter', 'hymn', 'versicle', 'gospel-canticle', 'oration'],
      prime: ['psalmody', 'chapter', 'short-responsory', 'versicle'],
      terce: ['psalmody', 'chapter', 'short-responsory', 'versicle', 'oration'],
      sext: ['psalmody', 'chapter', 'short-responsory', 'versicle', 'oration'],
      none: ['psalmody', 'chapter', 'short-responsory', 'versicle', 'oration'],
    },
  ],
  [
    'CR n. 175 : octave de Noël, tout comme à Noël, sauf Matines et les psaumes des petites heures',
    '2026-12-29',
    '2026-12-25',
    {
      ...RELIQUA,
      lauds: [...RELIQUA.lauds!, ...PSALMS_AND_CANTICLE, 'oration'],
      vespers: [...RELIQUA.vespers!, ...PSALMS_AND_CANTICLE],
      compline: WHOLE_COMPLINE,
    },
  ],
  [
    'VAR n. 22a : 2 janvier, le reste comme le 1er',
    '2026-01-02',
    '2026-01-01',
    {
      ...RELIQUA,
      lauds: [...RELIQUA.lauds!, 'gospel-canticle', 'oration'],
      vespers: [...RELIQUA.vespers!, 'gospel-canticle', 'oration'],
    },
  ],
  [
    'VAR n. 23a : 8 janvier, le reste comme à l’Épiphanie',
    '2026-01-08',
    '2026-01-06',
    { lauds: ['oration'] },
  ],
  [
    'VAR n. 23a : 12 janvier, l’antienne du Magníficat est celle des IIes Vêpres de l’Épiphanie',
    '2026-01-12',
    '2026-01-06',
    {
      ...Object.fromEntries(Object.entries(RELIQUA).filter(([hour]) => hour !== 'matins')),
      vespers: [...RELIQUA.vespers!, 'gospel-canticle'],
    },
  ],
  [
    'VAR n. 24 : 13 janvier, Laudes, Vêpres et Complies comme à l’Épiphanie',
    '2026-01-13',
    '2026-01-06',
    {
      ...Object.fromEntries(Object.entries(RELIQUA).filter(([hour]) => hour !== 'matins')),
      lauds: [...RELIQUA.lauds!, ...PSALMS_AND_CANTICLE],
      vespers: [...RELIQUA.vespers!, ...PSALMS_AND_CANTICLE],
      compline: WHOLE_COMPLINE,
    },
  ],
  [
    'VAR n. 24 : 13 janvier un dimanche, la Sainte Famille sans mémoire',
    '2030-01-13',
    '2026-01-11',
    { lauds: ['psalmody', 'chapter', 'hymn', 'versicle', 'gospel-canticle', 'oration'] },
  ],
  [
    'VAR n. 29a : férie après l’Ascension, le reste comme à l’Ascension',
    '2026-05-22',
    '2026-05-14',
    {
      ...RELIQUA,
      lauds: [...RELIQUA.lauds!, 'gospel-canticle', 'oration'],
      vespers: [...RELIQUA.vespers!, 'gospel-canticle', 'oration'],
    },
  ],
  [
    'VAR n. 30a : dimanche après l’Ascension, les parties de l’Ordinaire comme à l’Ascension',
    '2026-05-17',
    '2026-05-14',
    {
      matins: ['invitatory', 'hymn'],
      lauds: ['hymn'],
      prime: ['short-responsory', 'versicle', 'short-lesson'],
      ...Object.fromEntries(SMALL_HOURS.map((hour) => [hour, ['short-responsory', 'versicle']])),
      vespers: ['hymn'],
      compline: WHOLE_COMPLINE,
    },
  ],
  [
    'VAR n. 32 : vigile de la Pentecôte, l’oraison du dimanche après l’Ascension',
    '2026-05-23',
    '2026-05-17',
    { lauds: ['oration'], terce: ['oration'], sext: ['oration'], none: ['oration'] },
  ],
  [
    'VAR n. 33 : Fête-Dieu, Prime dit le verset de l’ordinaire',
    '2026-06-04',
    '2026-06-16',
    { prime: ['short-responsory', 'versicle'] },
  ],
];

describe('ce qu’un jour prend à un autre', () => {
  test.each(TAKEN_FROM)('%s (%s, %s)', (_, date, reference, shared) => {
    for (const [hour, keys] of Object.entries(shared) as [OfficeHour, readonly HourPartKey[]][]) {
      for (const key of keys) {
        const text = readPart(reference, hour, key);
        expect(text, `${hour} ${key} : vide, ne prouverait rien`).not.toBe('');
        expect(readPart(date, hour, key), `${hour} ${key}`).toBe(text);
      }
    }
  });

  test('dimanche après l’Ascension : DO échange les versets de Laudes et de Vêpres (question 32, ADR 0010)', () => {
    const [sunday, ascension] = ['2026-05-17', '2026-05-14'];
    const lauds = readPart(ascension, 'lauds', 'versicle');
    const vespers = readPart(ascension, 'vespers', 'versicle');
    expect(lauds).not.toBe(vespers);
    expect(readPart(sunday, 'lauds', 'versicle')).toBe(vespers);
    expect(readPart(sunday, 'vespers', 'versicle')).toBe(lauds);
    // La férie qui suit garde ceux de la fête (VAR n. 29a).
    expect(readPart('2026-05-22', 'lauds', 'versicle')).toBe(lauds);
    expect(readPart('2026-05-22', 'vespers', 'versicle')).toBe(vespers);
  });

  test('VAR n. 37 : Quatre-Temps de septembre, le Magníficat redit l’antienne du Benedíctus', () => {
    const readAntiphon = (date: string, hour: OfficeHour) =>
      readPart(date, hour, 'gospel-canticle').split('\n')[0];
    for (const date of ['2026-09-23', '2026-09-25']) {
      expect(readAntiphon(date, 'vespers')).toMatch(/^Ant\. /u);
      expect(readAntiphon(date, 'vespers')).toBe(readAntiphon(date, 'lauds'));
    }
  });

  test('VAR n. 20, 52 et 57 : le psaume 88 s’arrête où le Code le dit', () => {
    const readEnds = (date: string) =>
      listItems(compute(date, 'matins').parts).flatMap((item) =>
        item.kind === 'psalm' && item.psalm.number === 88
          ? [item.text.trimEnd().split('\n').at(-1)!.split(' ')[0]]
          : [],
      );
    expect(readEnds('2026-12-25')).toEqual(['88:37']);
    expect(readEnds('2026-12-29')).toEqual(['88:37']);
    expect(readEnds('2026-08-06')).toEqual(['88:19']);
    // Christ-Roi : deux parts.
    expect(readEnds('2026-10-25')).toEqual(['88:30', '88:37']);
  });
});

/**
 * Usages de Divinum Officium que le Code contredit ou ne dit pas : suivis, dits propres à lui, et soumis au propriétaire (ADR
 * 0010, section 10). Leurs jours sont nommés : une heure égale à Divinum Officium n'en dit rien.
 */
describe('usages de Divinum Officium, de 2020 à 2050', () => {
  const settings = parseEngineSettings({ policy: 'divinum-officium' });
  /** Jours où ces heures notent une règle, chacun avec son office. */
  const listDays = (hours: readonly OfficeHour[], ruleIds: readonly string[]) => {
    const found = Object.fromEntries(ruleIds.map((id) => [id, [] as string[]]));
    for (let year = 2020; year <= 2050; year += 1) {
      for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
        const date = convertDayOfYearToDate(year, dayOfYear);
        for (const hour of hours) {
          const { office, explanation } = computeHour(date, hour, { ...INPUT, settings });
          const file = 'file' in office ? office.file : '';
          for (const { ruleId } of explanation.steps) found[ruleId]?.push(`${formatCivilDate(date)} ${file}`);
        }
      }
    }
    return found;
  };

  test('Matines : le samedi 16 juillet, le lundi des Rogations, et les deux saints sans ancienne troisième leçon', () => {
    const [carmel, rogations, alone, joined] = [
      'matins.weekday-blessings-on-carmel-saturday',
      'matins.gospel-blessing-on-rogation-monday',
      'matins.second-lesson-alone',
      'matins.second-lesson-joined',
    ] as const;
    const days = listDays(['matins'], [carmel, rogations, alone, joined]);
    expect(days[carmel]).toEqual(
      ['2022', '2033', '2039', '2044', '2050'].map((year) => `${year}-07-16 Sancti/07-16sab`),
    );
    expect(days[rogations]).toEqual(
      [
        ...['2022-05-23', '2024-05-06', '2027-05-03', '2028-05-22'],
        ...['2032-05-03', '2033-05-23', '2044-05-23', '2049-05-24'],
      ].map((date) => `${date} Tempora/Pasc5-1r`),
    );
    const countDays = (day: string) => days[alone]!.filter((found) => found.slice(5) === day).length;
    expect([countDays('01-25 Sancti/01-25r'), countDays('10-24 Sancti/10-24')]).toEqual([27, 26]);
    expect(days[alone]).toHaveLength(27 + 26);
    expect(days[joined]!.filter((day) => days[alone]!.includes(day))).toEqual([]);
    expect(days[joined]!.length).toBeGreaterThan(5000);
  }, 300_000);

  test('dimanche après l’Ascension : le verset de Laudes et de Vêpres, ce dimanche seulement', () => {
    const [lauds, vespers] = [
      'lauds.sunday-after-ascension-versicle',
      'vespers.sunday-after-ascension-versicle',
    ] as const;
    const days = listDays(['lauds', 'vespers'], [lauds, vespers]);
    expect(new Set(Object.values(days).flatMap((all) => all.map((day) => day.slice(11))))).toEqual(
      new Set(['Tempora/Pasc6-0']),
    );
    // Laudes et secondes Vêpres chaque année ; premières Vêpres, sauf deux fois.
    expect([days[lauds]!.length, days[vespers]!.length]).toEqual([31, 60]);
  }, 300_000);

  test('21 août : l’invitatoire dit la première ligne de [Name], jamais sa ligne « Invit= » (question 35)', () => {
    const [name] = INPUT.texts.findVariants('horas', 'Sancti/08-21', 'Name', 'la');
    const [first, genitive] = name!.text.trimEnd().split('\n');
    expect(genitive).toMatch(/^Invit=/u);
    const invitatory = readPart('2026-08-21', 'matins', 'invitatory');
    expect(invitatory).toContain(first);
    expect(invitatory).not.toContain(genitive!.replace('Invit=', ''));
  });
});

describe('ce que dit l’explication', () => {
  /** Numéros que donnent les parties omises, et que nulle règle notée ne cite ; paramètres restés vides. */
  const listProblems = (date: string, hour: OfficeHour): readonly string[] => {
    const { parts, explanation } = compute(date, hour);
    const rules = explanation.steps.map(({ ruleId }) => getRuleCatalogueEntry(ruleId));
    const cited = new Set(rules.flatMap(({ citations }) => citations.map(({ number }) => number)));
    const numbers = parts.flatMap(({ omission }) => omission?.codeNumbers ?? []);
    const phrases = explanation.steps.map(({ parameters }, index) =>
      rules[index]!.summary.replace(/\{(\w+)\}/gu, (placeholder, name: string) =>
        String(parameters[name] ?? placeholder),
      ),
    );
    return [
      ...numbers.filter((number) => !cited.has(number)).map((number) => `n. ${number} non cité`),
      ...phrases.filter((phrase) => /\{\w+\}/u.test(phrase)),
    ].map((problem) => `${date} ${hour} : ${problem}`);
  };

  test('chaque numéro d’une partie omise est cité, chaque phrase est entière', () => {
    const problems = Object.keys(SPECIAL_DAYS).flatMap((date) =>
      OFFICE_HOURS.flatMap((hour) => listProblems(date, hour)),
    );
    expect(problems).toEqual([]);
  });

  /** Phrases d'une heure, entières, dont la règle a ce nom. */
  const listPhrases = (date: string, hour: OfficeHour, name: RegExp): readonly string[] =>
    compute(date, hour).explanation.steps.flatMap(({ ruleId, parameters }) =>
      name.test(ruleId)
        ? [
            getRuleCatalogueEntry(ruleId).summary.replace(/\{(\w+)\}/gu, (_, key: string) =>
              String(parameters[key]),
            ),
          ]
        : [],
    );

  test('14 septembre : le répons bref et le verset ne se lisent pas au même endroit, la phrase le dit', () => {
    for (const hour of SMALL_HOURS) {
      expect(listPhrases('2026-09-14', hour, /responsory/u), hour).toEqual([
        'Répons bref : celui de l’office. Verset : celui de Sancti/05-03, que l’office de ce jour reprend.',
      ]);
    }
  });

  test('Quatre-Temps de septembre : l’oraison est dite de la semaine du mois, où elle se lit', () => {
    for (const [date, file] of [
      ['2026-09-23', 'Tempora/093-3'],
      ['2026-09-25', 'Tempora/093-5'],
      ['2026-09-26', 'Tempora/093-6'],
    ] as const) {
      expect(listPhrases(date, 'lauds', /own-collect/u)).toEqual([`Oraison de l’office lui-même (${file}).`]);
      const [oration] = compute(date, 'lauds').parts.filter(({ key }) => key === 'oration');
      const files = listItems([oration!]).flatMap((item) => ('sources' in item ? item.sources : []));
      expect(files.filter(({ section }) => section === 'Oratio').map((source) => source.file)).toEqual([
        file,
      ]);
    }
  });

  test('« verset » ou « antienne » à la place du capitule : ce que le texte est', () => {
    const readFirstWord = (date: string, hour: OfficeHour) => readPart(date, hour, 'versicle').split(' ')[0];
    expect(readFirstWord('2026-04-02', 'lauds')).toBe('V.');
    expect(readFirstWord('2026-11-02', 'lauds')).toBe('V.');
    for (const hour of ['lauds', 'prime', 'vespers'] as const) {
      expect(readFirstWord('2026-04-05', hour)).toBe('Ant.');
    }
  });

  test('toute une année : ces particularités ne se disent que ces jours-là', () => {
    const STRUCTURE = /^(?:specialday\.prelude|hour\.)/u;
    const days = new Map<string, Set<string>>();
    for (let dayOfYear = 1; dayOfYear <= 365; dayOfYear += 1) {
      const date = formatCivilDate(convertDayOfYearToDate(2026, dayOfYear));
      for (const hour of OFFICE_HOURS) {
        const { parts, explanation } = compute(date, hour);
        const noted = explanation.steps.filter(({ ruleId }) => STRUCTURE.test(ruleId));
        for (const { ruleId } of noted) days.set(ruleId, (days.get(ruleId) ?? new Set()).add(date.slice(5)));
        // Une rubrique de tête, et une seule règle qui la dit : l'une ne va jamais sans l'autre.
        const hasPrelude = parts.some(({ key }) => key === 'prelude');
        expect(
          noted.some(({ ruleId }) => ruleId === 'specialday.prelude'),
          `${date} ${hour}`,
        ).toBe(hasPrelude);
      }
    }
    const triduum = ['04-02', '04-03', '04-04'];
    const easter = ['04-05', '04-06', '04-07', '04-08', '04-09', '04-10', '04-11'];
    expect(Object.fromEntries([...days].map(([ruleId, dates]) => [ruleId, [...dates]]))).toEqual({
      // 11 décembre : la règle de S. Damase écrit « Omit Preces ».
      'hour.section-omitted': ['01-06', ...triduum, ...easter, '11-02', '12-11'],
      'hour.versicle-instead-of-chapter': [...triduum, ...easter, '11-02'],
      // Complies du samedi de Pâques sont déjà du dimanche qui suit.
      'hour.compline-without-chapter': easter.slice(0, -1),
      'hour.own-oration': triduum,
      'hour.whole-hour-written': [...triduum, '11-02'],
      'hour.own-conclusion': ['11-02'],
      'hour.greater-litanies': ['04-25'],
      'specialday.prelude': ['04-02', '04-03', '04-05'],
    });
  }, 300_000);
});

describe('un texte absent de la base est dit absent', () => {
  /** La base, sans une section. */
  const hideSection = (hiddenFile: string, hiddenSection: string): HourInput => ({
    ...INPUT,
    texts: {
      hasFile: (domain, file) => INPUT.texts.hasFile(domain, file),
      findVariants: (domain, file, section, language) =>
        file === hiddenFile && section === hiddenSection
          ? []
          : INPUT.texts.findVariants(domain, file, section, language),
    },
  });

  test.each([
    ['2026-04-05', 'lauds', 'versicle', 'Tempora/Pasc0-0', 'Versum 2'],
    ['2026-05-24', 'terce', 'hymn', 'Psalterium/Special/Minor Special', 'Hymnus Pasc7 Tertia'],
    ['2026-11-02', 'lauds', 'conclusion', 'Sancti/11-02', 'Conclusio'],
    // Leçons réunies : la seconde des deux, à l'Écriture du jour, puis à la vie du saint.
    ['2026-01-26', 'matins', 'nocturns', 'Tempora/Epi3-1', 'Lectio3'],
    ['2026-01-26', 'matins', 'nocturns', 'Sancti/01-26', 'Lectio6'],
    ['2026-03-25', 'matins', 'nocturns', 'Sancti/03-25', 'Ant Matutinum 12'],
    ['2026-01-26', 'terce', 'short-responsory', 'Commune/C2-1', 'Responsory Breve Tertia'],
    ['2026-01-01', 'prime', 'martyrology', 'Martyrologium/01-02', 'Martyrologium'],
    ['2026-04-05', 'prime', 'martyrology', 'Martyrologium/Mobile', 'Pasc0-1'],
    ['2026-12-10', 'prime', 'short-responsory', 'Psalterium/Special/Prima Special', 'Responsory Adv'],
  ] as const)('%s, %s, %s : %s [%s]', (date, hour, key, file, section) => {
    const listAbsences = (input: HourInput) =>
      compute(date, hour, input).parts.flatMap((part) =>
        listItems([part]).flatMap((item) => (item.kind === 'absence' ? [{ key: part.key, item }] : [])),
      );
    expect(listAbsences(INPUT)).toEqual([]);
    // Une antienne se dit avant et après son psaume : son absence aussi.
    const found = listAbsences(hideSection(file, section));
    expect(found).toHaveLength(section.startsWith('Ant ') ? 2 : 1);
    for (const absence of found) expect(absence).toEqual({ key, item: { kind: 'absence', file, section } });
  });
});
