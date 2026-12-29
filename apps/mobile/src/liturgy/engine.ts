/**
 * Moteur liturgique de l'app : le moteur est sans état, l'app garde ses derniers résultats.
 *
 * Une même demande rend le même objet : un composant qui le reçoit ne se redessine pas pour rien.
 */
import type { CalendarData, TextLookup } from '@vigilia/content-reader';
import {
  composeMass,
  composeOrdinary,
  computeHour,
  computeHourOffice,
  computeLiturgicalDay,
  computeLittleOfficeHour,
  listEngineSettingsProblems,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type ComposedHour,
  type ComposedMass,
  type ComposedOrdinary,
  type EngineSettings,
  type HourOffice,
  type LiturgicalDay,
  type MassPlan,
  type OfficeHour,
} from '@vigilia/liturgy-engine';
import type { AppSettings } from '../preferences/settings.ts';

/** Calculs dont l'app a besoin. Dates au format « 2026-12-23 ». */
export type AppEngine = {
  day(date: string): LiturgicalDay;
  plan(date: string): MassPlan;
  /** Les propres du jour. */
  mass(date: string, massNumber: number): ComposedMass;
  /** La messe entière, au fil. */
  ordinary(date: string, massNumber: number): ComposedOrdinary;
  /**
   * Une heure de l'office, entière. Le récitant n'est ni prêtre ni diacre : c'est la valeur du moteur (CR n. 247), et
   * aucun réglage de l'app n'en dit plus.
   */
  hour(date: string, hour: OfficeHour): ComposedHour;
  /** Une heure du Petit Office de la Sainte Vierge, entière, telle qu'elle se dit ce jour-là. */
  littleOfficeHour(date: string, hour: OfficeHour): ComposedHour;
  /** L'office qu'une heure dit, sans ses textes. */
  hourOffice(date: string, hour: OfficeHour): HourOffice;
};

/** Une année affichée, et de quoi en regarder une autre. Un jour ou un plan pèse quelques Ko. */
const KEPT_DAYS = 400;
const KEPT_MASSES = 20;
const KEPT_HOURS = 20;

/** Garde les `limit` derniers résultats demandés. */
function createMemo<T>(limit: number): (key: string, compute: () => T) => T {
  const results = new Map<string, { readonly value: T }>();
  return (key, compute) => {
    const result = results.get(key) ?? { value: compute() };
    // Remis à la fin : le premier de la carte est toujours le moins récemment demandé.
    results.delete(key);
    results.set(key, result);
    for (const oldest of results.keys()) {
      if (results.size <= limit) break;
      results.delete(oldest);
    }
    return result.value;
  };
}

/** Moteur sur une base ouverte, pour des réglages donnés. D'autres réglages demandent un autre moteur. */
export function createAppEngine(data: CalendarData, texts: TextLookup, settings: EngineSettings): AppEngine {
  const days = createMemo<LiturgicalDay>(KEPT_DAYS);
  const plans = createMemo<MassPlan>(KEPT_DAYS);
  const masses = createMemo<ComposedMass>(KEPT_MASSES);
  const ordinaries = createMemo<ComposedOrdinary>(KEPT_MASSES);
  const hours = createMemo<ComposedHour>(KEPT_HOURS);
  const plan = (date: string) => plans(date, () => planMass(parseCivilDate(date), data, settings));
  return {
    day: (date) => days(date, () => computeLiturgicalDay(parseCivilDate(date), data, settings)),
    plan,
    mass: (date, massNumber) =>
      masses(`${date}|${massNumber}`, () => composeMass(plan(date), massNumber, data, texts, settings)),
    ordinary: (date, massNumber) =>
      ordinaries(`${date}|${massNumber}`, () =>
        composeOrdinary(plan(date), massNumber, data, texts, settings),
      ),
    hour: (date, hour) =>
      hours(`${date}|${hour}`, () => computeHour(parseCivilDate(date), hour, { data, texts, settings })),
    littleOfficeHour: (date, hour) =>
      hours(`${date}|${hour}|little-office`, () =>
        computeLittleOfficeHour(parseCivilDate(date), hour, { data, texts, settings }),
      ),
    // Rien de gardé : un quart de milliseconde, une fois par page.
    hourOffice: (date, hour) => computeHourOffice(parseCivilDate(date), hour, data, settings),
  };
}

/**
 * Réglages du moteur tirés de ceux de l'app : les noms du pape et de l'évêque, chacun s'il est complet.
 * Un nom à moitié saisi est ignoré : le texte garde « N. », jamais une forme fausse.
 */
export function selectEngineSettings(settings: Pick<AppSettings, 'popeName' | 'bishopName'>): EngineSettings {
  const { popeName, bishopName } = settings;
  return parseEngineSettings({
    ...(listEngineSettingsProblems({ popeName }).length === 0 ? { popeName } : {}),
    ...(listEngineSettingsProblems({ bishopName }).length === 0 ? { bishopName } : {}),
  });
}
