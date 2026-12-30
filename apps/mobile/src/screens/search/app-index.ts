/** Tout ce que l'app contient, à chercher par son nom : prières, chapelets, heures, saints, livres. Pur. */
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { Href } from 'expo-router';
import { foldName } from '../../churches/church-geometry.ts';
import { CATALOGUE_IDS } from '../../companion/public-devotions.ts';
import type { CompanionPrayer, Devotions, Rosaries } from '../../companion/texts.ts';
import { ANGELUS_ID } from '../../devotions/angelus.ts';
import { getPrayer, PRAYERS } from '../../devotions/prayer-catalogue.ts';
import type { Book } from '../../library/library-types.ts';
import { formatHourAddress, nameHour, nameHourInLatin } from '../office/hours.ts';
import { addressCompanionPrayer, DEVOTION_LINKS } from '../prayers/prayer-list.ts';

export type AppEntry = {
  readonly title: string;
  /** « Prière », « Chapelet », « Saint »… */
  readonly kind: string;
  readonly href: Href;
  /** Vrai : l'écran d'un onglet, où l'on revient au lieu de l'empiler. */
  readonly isTab?: boolean;
  /** Mots où l'on cherche aussi, sans les montrer. */
  readonly words: string;
};

export type AppIndexSources = {
  readonly devotions: Devotions;
  readonly rosaries: Rosaries;
  /** Écrans que cette app n'a pas, faute de leurs textes. */
  readonly absent?: ReadonlySet<Href>;
  readonly books: readonly Book[];
  /** Bible française où s'ouvre un livre ; `null` : aucune. */
  readonly bible: string | null;
};

const PLACES: readonly AppEntry[] = [
  { title: 'La messe du jour', kind: 'Aujourd’hui', href: '/messe', isTab: true, words: 'missel' },
  {
    title: 'Lectio divina',
    kind: 'Aujourd’hui',
    href: '/lectio',
    words: 'bible lecture méditer plan',
  },
  { title: 'L’évangile du jour', kind: 'Aujourd’hui', href: '/evangile', words: '' },
  {
    ...{ title: 'Les huit heures', kind: 'Office', href: '/office/comprendre' },
    words: 'comprendre expliquer bréviaire office divin',
  },
  { title: 'Examen de conscience', kind: 'Confession', href: '/examen', words: 'péché faute commandements' },
  { title: 'Se confesser pas à pas', kind: 'Confession', href: '/examen/guide', words: 'prêtre absolution' },
  { title: 'Où se confesser', kind: 'Confession', href: '/eglises', words: 'église prêtre horaires' },
  { title: 'Mon cahier', kind: 'Confession', href: '/cahier', words: 'résolution pénitence' },
  { title: 'Rappel de confession', kind: 'Confession', href: '/rappel', words: '' },
  { title: 'Calendrier', kind: 'Calendrier', href: '/calendrier', words: 'mois jour date changer' },
  { title: 'Grandes fêtes', kind: 'Calendrier', href: '/fetes', words: 'année' },
  { title: 'Mes intentions', kind: 'Moi', href: '/moi', isTab: true, words: 'prier pour' },
  { title: 'Mes versets', kind: 'Moi', href: '/bible/versets', words: 'signets notes' },
  { title: 'Réglages', kind: 'Moi', href: '/reglages', words: 'lumière taille langue' },
];

/** Prières qui ont leur entrée à part : celles du matin et du soir par leur moment, l'Angélus par ses dévotions. */
const ENTERED_APART: ReadonlySet<string> = new Set(['matin', 'soir', ANGELUS_ID]);

/** Nom d'une prière de la bibliothèque au catalogue, ou rien : elle se trouve aussi par lui. */
function nameInCatalogue(id: string): string {
  const known = CATALOGUE_IDS.get(id);
  return known === undefined ? '' : getPrayer(known).title;
}

const listCompanionPrayers = (prayers: readonly CompanionPrayer[]): readonly AppEntry[] =>
  prayers
    .filter(({ id }) => !ENTERED_APART.has(id))
    .map(({ id, title, latin, french }) => ({
      ...{ title, kind: 'Prière', href: addressCompanionPrayer(id) },
      words: `${nameInCatalogue(id)} ${latin} ${french}`,
    }));

/** Prières du catalogue que la liste précédente n'a pas déjà, sous le nom de la bibliothèque. */
function listCataloguePrayers(prayers: readonly CompanionPrayer[]): readonly AppEntry[] {
  const known = new Set(prayers.map(({ id }) => CATALOGUE_IDS.get(id)));
  return PRAYERS.filter(({ id }) => !known.has(id)).map(({ id, title }) => ({
    ...{ title, kind: 'Prière', href: { pathname: '/priere/[id]', params: { id } }, words: '' },
  }));
}

/** Angélus et neuvaine ; le chapelet a déjà ses entrées. */
const listDevotions = (prayers: readonly CompanionPrayer[]): readonly AppEntry[] =>
  DEVOTION_LINKS.filter(({ address }) => address !== '/chapelet').map(({ title, address }) => {
    const text = address === '/angelus' ? prayers.find(({ id }) => id === ANGELUS_ID) : undefined;
    return { title, kind: 'Prière', href: address, words: `${text?.latin ?? ''} ${text?.french ?? ''}` };
  });

export function listAppEntries({
  devotions,
  rosaries,
  books,
  bible,
  absent = new Set(),
}: AppIndexSources): readonly AppEntry[] {
  const moment = (id: string, title: string, words: string): AppEntry => ({
    ...{ title, kind: 'Prière', href: { pathname: '/moment/[id]', params: { id } }, words },
  });
  return [
    moment('matin', 'Prière du matin', ''),
    moment('soir', 'Prière du soir', 'nuit'),
    ...listCompanionPrayers(devotions.prayers),
    ...listDevotions(devotions.prayers),
    ...listCataloguePrayers(devotions.prayers),
    ...rosaries.rosaries.map(({ id, title, detail }): AppEntry => ({
      ...{ title, kind: 'Chapelet', href: { pathname: '/chapelet', params: { chapelet: id } } },
      words: `${detail} rosaire mystères`,
    })),
    ...OFFICE_HOURS.map((hour): AppEntry => ({
      ...{ title: nameHour(hour), kind: 'Office', isTab: true },
      ...{ words: `${nameHourInLatin(hour)} bréviaire heures` },
      href: { pathname: '/office', params: { heure: formatHourAddress(hour) } },
    })),
    ...PLACES.filter(({ href }) => !absent.has(href)),
    ...devotions.saints.map(({ day, name, detail, life }): AppEntry => ({
      ...{ title: name, kind: 'Saint', href: { pathname: '/saint/[jour]', params: { jour: day } } },
      words: `${detail} ${life}`,
    })),
    ...(bible === null ? [] : books).map(({ id, name, latinName }): AppEntry => ({
      ...{ title: name, kind: 'Bible', isTab: true, words: latinName },
      href: { pathname: '/bible', params: { livre: id, chapitre: '1', verset: '1', version: bible ?? '' } },
    })),
  ];
}

const FIRST_TITLES = [
  'Le chapelet',
  'Examen de conscience',
  'Complies',
  'Souvenez-vous',
  'Acte de contrition',
  'L’évangile du jour',
] as const;

/** « Pour commencer » : ce qu'on ouvre le plus. */
export const listFirstEntries = (entries: readonly AppEntry[]): readonly AppEntry[] =>
  FIRST_TITLES.flatMap((title) => entries.find((entry) => entry.title === title) ?? []);

const RESULT_COUNT = 14;
/** Un mot en tête du titre, plus loin dans le titre, ou ailleurs. */
const WEIGHT = { start: 4, title: 3, words: 1 } as const;
const SHORTEST_ELSEWHERE = 3;

/** Poids d'un mot dans une entrée ; 0 : il n'y est pas. Un mot se cherche par son début. */
function weigh(word: string, title: string, others: string): number {
  const pattern = new RegExp(`(?<![a-z0-9])${word}`, 'u');
  const place = title.search(pattern);
  if (place === 0) return WEIGHT.start;
  if (place > 0) return WEIGHT.title;
  return word.length >= SHORTEST_ELSEWHERE && pattern.test(others) ? WEIGHT.words : 0;
}

/** Entrées qui ont tous les mots tapés, les plus proches d'abord ; `null` : rien n'est tapé. */
export function searchEntries(entries: readonly AppEntry[], typed: string): readonly AppEntry[] | null {
  const words = foldName(typed).match(/[a-z0-9]+/gu);
  if (words === null) return null;
  return entries
    .map((entry) => {
      const title = foldName(entry.title);
      const others = foldName(`${entry.words} ${entry.kind}`);
      const weights = words.map((word) => weigh(word, title, others));
      return { entry, note: weights.includes(0) ? 0 : weights.reduce((sum, weight) => sum + weight, 0) };
    })
    .filter(({ note }) => note > 0)
    .sort((one, other) => other.note - one.note)
    .slice(0, RESULT_COUNT)
    .map(({ entry }) => entry);
}
