/** Grandes fêtes : quels jours la liste retient, d'après leur titre latin et leur classe. Un choix de mise en page. Pur. */
import type { LiturgicalClassNumber, LiturgicalColor } from '@vigilia/liturgy-engine';
import { readOfficeTitle } from './day-view.ts';
import type { AppEngine } from './engine.ts';

/** Une grande fête. */
export type GreatFeast = {
  readonly date: string;
  /** Titre latin de l'office. */
  readonly title: string;
  readonly color: LiturgicalColor | null;
  readonly classNumber: LiturgicalClassNumber | null;
};

/** Vigiles, jours d'une octave, Quatre-Temps, premiers jours de la Semaine sainte. */
const PASSED_OVER = /Vigilia|octavam|Quattuor|Hebdomadæ Sanctæ|in Albis/iu;
const GREAT_SUNDAYS = /Resurrectionis|^Dominica Pentecostes|Palmis|Trinitatis/u;
/** Fêtes de 2e classe retenues ; celles de 1re classe le sont toutes. */
const SECOND_CLASS_FEASTS =
  /Purificatione|Visitatione|Transfiguratione|Exaltatione|Familiæ|Nominis Jesu|Nativitate Beatæ/u;

/** Vrai si la liste des grandes fêtes retient ce jour. */
export function isGreatFeast({ title, classNumber }: Pick<GreatFeast, 'title' | 'classNumber'>): boolean {
  if (PASSED_OVER.test(title)) return false;
  if (title.startsWith('Dominica')) return GREAT_SUNDAYS.test(title);
  return classNumber === 1 || SECOND_CLASS_FEASTS.test(title);
}

/**
 * Le jour, s'il est une grande fête ; sinon `null`.
 * @throws RangeError si la date n'existe pas ou n'est pas de 1583 à 4099.
 */
export function readGreatFeast(engine: Pick<AppEngine, 'day'>, date: string): GreatFeast | null {
  const day = engine.day(date);
  const title = readOfficeTitle(day);
  const { classNumber } = day.office.liturgicalClass;
  return isGreatFeast({ title, classNumber })
    ? { date, title, classNumber, color: day.color?.color ?? null }
    : null;
}
