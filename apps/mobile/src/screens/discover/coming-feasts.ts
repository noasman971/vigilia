/** Prochaines grandes fêtes, d'après les titres et les classes que rend le moteur. Pur. */
import { computeDayOfWeek, parseCivilDate, type LiturgicalColor } from '@vigilia/liturgy-engine';
import { addDays, describeColor, readOfficeTitle } from '../../liturgy/day-view.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { capitalize, formatLongDate, WEEKDAY_NAMES } from '../../ui/liturgical-words.ts';

/** Une fête à venir. */
export type ComingFeast = {
  readonly date: string;
  readonly title: string;
  readonly color: LiturgicalColor | null;
};

/** Jours de 1re classe qui n'ont pas leur ligne ici : vigiles, jours d'une octave, féries de la Semaine sainte. */
const OTHER_DAY_PATTERN = /Vigilia|octavam|Quattuor|Hebdomadæ Sanctæ|in Albis/iu;
const SUNDAY_PATTERN = /^Dominica/u;
const GREAT_SUNDAY_PATTERN = /Resurrectionis|^Dominica Pentecostes|Palmis|Trinitatis/u;
/** Fêtes de 2e classe que la liste garde. */
const KEPT_FEAST_PATTERN =
  /Purificatione|Visitatione|Transfiguratione|Exaltatione|Familiæ|Nominis Jesu|Nativitate Beatæ/u;

/** Vrai pour une grande fête : un choix de liste (maquette du 26 décembre 2026), pas une règle. */
export function isGreatFeast(title: string, classNumber: number | null): boolean {
  if (OTHER_DAY_PATTERN.test(title)) return false;
  if (SUNDAY_PATTERN.test(title)) return GREAT_SUNDAY_PATTERN.test(title);
  return classNumber === 1 || KEPT_FEAST_PATTERN.test(title);
}

/** La fête d'un jour, ou `null` : ce jour n'en est pas une, ou ne se calcule pas. */
export function readGreatFeast(engine: Pick<AppEngine, 'day'>, date: string): ComingFeast | null {
  try {
    const day = engine.day(date);
    const title = readOfficeTitle(day);
    if (!isGreatFeast(title, day.office.liturgicalClass.classNumber)) return null;
    return { date, title, color: describeColor(day.color)?.color ?? null };
  } catch {
    return null;
  }
}

/** Jours où chercher : deux grandes fêtes ne sont jamais à plus de six semaines l'une de l'autre. */
const LOOK_AHEAD = 150;

/** Jours à parcourir, à partir de demain. */
export const listDaysAhead = (today: string): readonly string[] =>
  Array.from({ length: LOOK_AHEAD }, (_, index) => addDays(today, index + 1));

const MILLISECONDS_IN_DAY = 86_400_000;

/** Jours d'une date à une autre, sans fuseau. */
const countDays = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / MILLISECONDS_IN_DAY);

/** « Demain », « Mercredi, dans 4 jours », puis la date au-delà d'une semaine. */
export function describeFeastDelay(date: string, today: string): string {
  const count = countDays(today, date);
  if (count === 1) return 'Demain';
  const isSoon = count < 7;
  const weekday = capitalize(WEEKDAY_NAMES[computeDayOfWeek(parseCivilDate(date))]);
  return `${isSoon ? weekday : formatLongDate(date, false)}, dans ${count} jours`;
}
