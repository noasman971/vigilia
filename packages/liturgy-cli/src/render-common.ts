/**
 * Morceaux communs du rendu en texte (`day`, `mass`, `hour`) : date en français, réglages, ligne des années non
 * comparées, titres lus dans la base, mémoires. Aucun texte liturgique n'est écrit ici : un titre vient
 * de l'en-tête [Rank] (ou [Officium]) du fichier, tel que la base le garde.
 */
import type { CalendarData, TextDomain } from '@vigilia/content-reader';
import {
  createHeaderConditionContext,
  findHeaderReadingDomain,
  formatCivilDate,
  parseRankLine,
  readRankLine,
  type CivilDate,
  type Commemoration,
  type ComposedHour,
  type DayOfWeek,
  type EngineSettings,
  type TextSource,
} from '@vigilia/liturgy-engine';

/**
 * Années comparées à Divinum Officium (oracle de `liturgie:comparer`, ADR 0008, section 8). Hors de
 * cette plage, le résultat n'a été confronté à aucune sortie de DO.
 */
export const COMPARED_YEARS = { first: 2020, last: 2050 } as const;

/** Années où le Petit Office a été comparé à Divinum Officium (`docs/office.md`, section 12) : celles-là seulement. */
export const LITTLE_OFFICE_COMPARED_YEARS: readonly number[] = [2024, 2026, 2028, 2035, 2038];

/** Ligne écrite pour une année qui n'a pas été comparée (ADR 0008, section 9). */
export const NOT_COMPARED_LINE = 'Non comparé à Divinum Officium pour cette année.';

/** Note des numéros du Code (décision du propriétaire du 4 décembre 2026, Q-E1). */
export const CODE_NUMBERS_NOTE =
  'Numéros du Code des rubriques (CR) : ceux de la traduction anglaise de l’aide de Divinum Officium, à vérifier.';

/**
 * Note des numéros du Code, précédée d'une ligne vide, si des lignes de règles citent le Code
 * (« CR n. ») ; sinon rien. Seules des lignes de règles sont lues (ligne du tableau n. 91 de `day`,
 * blocs de décision, explication), jamais un texte.
 * @param ruleLines Lignes de règles de la sortie.
 */
export function describeCodeNumbers(ruleLines: readonly string[]): string[] {
  return ruleLines.some((line) => line.includes('CR n. ')) ? ['', CODE_NUMBERS_NOTE] : [];
}

const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;

const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

/** Sens de chaque politique, pour la ligne « Politique ». */
const POLICY_LABELS: Readonly<Record<EngineSettings['policy'], string>> = {
  current: 'réglage courant de chaque décision du registre',
  'divinum-officium': 'option de Divinum Officium partout',
  'written-rubrics': 'lecture des rubriques écrites là où elle existe, Divinum Officium ailleurs',
};

/**
 * Date en français, suivie de sa forme « AAAA-MM-JJ » : « mercredi 7 octobre 2026 (2026-10-07) ».
 * @param date Date civile.
 * @param dayOfWeek Jour de la semaine (0 = dimanche).
 */
export function formatFrenchDate(date: CivilDate, dayOfWeek: DayOfWeek): string {
  const month = MONTH_NAMES[date.month - 1] ?? String(date.month);
  return `${DAY_NAMES[dayOfWeek]} ${date.day} ${month} ${date.year} (${formatCivilDate(date)})`;
}

/**
 * Lignes des réglages : politique, puis options imposées par `--rubric`.
 * @param settings Réglages du calcul.
 */
export function describeSettings(settings: EngineSettings): string[] {
  const lines = [`Politique : ${settings.policy} (${POLICY_LABELS[settings.policy]}).`];
  const overrides = Object.entries(settings.overrides);
  if (overrides.length > 0) {
    lines.push(`Options imposées : ${overrides.map(([id, option]) => `${id}=${option}`).join(', ')}.`);
  }
  return lines;
}

/**
 * Ligne « Non comparé… » si l'année n'a pas été comparée, sinon rien.
 * @param date Date du calcul.
 * @param book Livre rendu : le Petit Office a ses propres années.
 */
export function describeComparison(date: CivilDate, book: ComposedHour['office']['kind'] = 'day'): string[] {
  const { year } = date;
  const isCompared =
    book === 'little-office'
      ? LITTLE_OFFICE_COMPARED_YEARS.includes(year)
      : year >= COMPARED_YEARS.first && year <= COMPARED_YEARS.last;
  return isCompared ? [] : [NOT_COMPARED_LINE];
}

/**
 * Titre d'un office ou d'un formulaire, lu dans son [Rank] (titre pris dans [Officium] s'il y en a un),
 * ou `null`.
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur (`horas` pour l'office, `missa` pour la messe).
 * @param file Fichier.
 * @param date Jour du calcul (conditions des en-têtes).
 */
export function readOfficeTitle(
  data: CalendarData,
  domain: TextDomain,
  file: string,
  date: CivilDate,
): string | null {
  const readingDomain = findHeaderReadingDomain(data, domain, file);
  if (readingDomain === null) return null;
  const line = readRankLine(data, readingDomain, file, createHeaderConditionContext(date, domain));
  const title = line === null ? '' : parseRankLine(line).title.trim();
  return title === '' ? null : title;
}

/**
 * Une mémoire, avec son titre. Le titre n'est ajouté que si l'identifiant est le
 * fichier lui-même : un texte inclus ou une mémoire renommée (grandes litanies, Propagation de la foi)
 * garde son seul identifiant, pour ne pas lui prêter le titre d'un autre office.
 * @param item Mémoire du jour, de la messe ou d'une heure.
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param date Jour dont l'en-tête est lu.
 */
export function describeCommemoration(
  item: Pick<Commemoration, 'id' | 'file'>,
  data: CalendarData,
  domain: TextDomain,
  date: CivilDate,
): string {
  const title = item.id === item.file ? readOfficeTitle(data, domain, item.file, date) : null;
  return title === null ? item.id : `${item.id} (${title})`;
}

/**
 * Mémoires, séparées par « ; », ou « aucune ».
 * @param items Mémoires, dans l'ordre où elles sont dites.
 * @param data Instantané du calendrier.
 * @param domain Domaine du lecteur.
 * @param date Jour du calcul.
 */
export function describeCommemorations(
  items: readonly Commemoration[],
  data: CalendarData,
  domain: TextDomain,
  date: CivilDate,
): string {
  if (items.length === 0) return 'aucune';
  return items.map((item) => describeCommemoration(item, data, domain, date)).join(' ; ');
}

/**
 * Source d'un texte : « missa/Sancti/10-07 [Introitus] », avec sa condition s'il en a une.
 * @param source Source rendue par le moteur.
 */
export function formatTextSource(source: TextSource): string {
  const condition = source.variantCondition === '' ? '' : ` (${source.variantCondition})`;
  return `${source.domain}/${source.file} [${source.section}]${condition}`;
}

/**
 * Fichier et titre : « Beatæ Mariæ Virginis a Rosario (Sancti/10-07) », ou le fichier seul.
 * @param file Fichier gagnant ou formulaire, ou `null`.
 * @param title Titre lu, ou `null`.
 */
export function describeOffice(file: string | null, title: string | null): string {
  if (file === null) return 'aucun gagnant';
  return title === null ? file : `${title} (${file})`;
}
