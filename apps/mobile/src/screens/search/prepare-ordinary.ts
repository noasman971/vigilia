/** Préparation des prières de l'ordinaire à chercher, sans bloquer l'écran. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { ComposedOrdinary, MassPart, MassPlan } from '@vigilia/liturgy-engine';
import type { PrayerNames } from '@vigilia/text-markup';
import { computeInSlices, type SliceSignal } from '../../liturgy/compute-range.ts';
import type { AppEngine } from '../../liturgy/engine.ts';
import { findShownMass } from '../../liturgy/shown-mass.ts';
import {
  createOrdinaryIndex,
  indexPrayer,
  type IndexedPrayer,
  type OrdinaryIndex,
} from '../../search/ordinary.ts';
import type { MassOccurrence } from '../../search/types.ts';
import { findWitnessDates, listGloriaDates } from '../../search/witness-dates.ts';
import type { MassAddress } from '../mass/mass-place.ts';
import { selectMass } from '../mass/mass-request.ts';
import { listPartPrayers } from './ordinary-prayers.ts';

export type OrdinarySources = {
  readonly engine: Pick<AppEngine, 'plan' | 'ordinary'>;
  readonly texts: TextLookup;
  readonly names: PrayerNames;
};

/** Messe où un résultat mène d'abord. */
export type TodayMass = {
  /** « 2026-12-23 ». */
  readonly today: string;
  /** `null` : aucune, le moteur refuse ce jour. */
  readonly massNumber: number | null;
};

type WitnessPart = { readonly part: MassPart; readonly occurrence: MassOccurrence };
type Engine = OrdinarySources['engine'];

/** Un jour que le moteur refuse ne répond pas : les autres suffisent, et l'écran de ce jour dira l'erreur. */
function tryToCompute<T>(compute: () => T): T | null {
  try {
    return compute();
  } catch {
    return null;
  }
}

/** Messe d'aujourd'hui à ouvrir : celle que la personne suivait, sinon celle que ce jour montre d'abord. */
export function findTodayMass(
  engine: Pick<Engine, 'plan'>,
  today: string,
  followedMassNumber: number | null,
): TodayMass {
  const plan = tryToCompute(() => engine.plan(today));
  const mass = plan === null ? null : selectMass(plan, followedMassNumber);
  return { today, massNumber: mass?.massNumber ?? null };
}

const saysGloria = (plan: MassPlan) => findShownMass(plan)?.gloria === true;

/**
 * Messes qui, ensemble, disent tout l'ordinaire, celle qu'on ouvrira de préférence d'abord.
 * @returns `null` si l'arrêt a été demandé.
 */
export async function listWitnessMasses(
  engine: Pick<Engine, 'plan'>,
  { today, massNumber }: TodayMass,
  signal: SliceSignal,
): Promise<readonly MassAddress[] | null> {
  const readPlan = (date: string) => tryToCompute(() => engine.plan(date));
  const gloriaDates: string[] = [];
  const onGloriaDate = (date: string) => {
    if (gloriaDates.length > 0) return;
    const plan = readPlan(date);
    if (plan !== null && saysGloria(plan)) gloriaDates.push(date);
  };
  if (!(await computeInSlices(listGloriaDates(today), { signal, isBackground: true, onItem: onGloriaDate })))
    return null;

  const { nextSunday, allSouls, easter, holyThursday } = findWitnessDates(today);
  const masses = new Map<string, MassAddress>();
  const add = (date: string, number: number) =>
    void masses.set(`${date}|${number}`, { date, massNumber: number });
  if (massNumber !== null) add(today, massNumber);
  const onDate = (date: string) => {
    const plan = readPlan(date);
    const shown = plan === null ? null : findShownMass(plan);
    if (plan === null || shown === null) return;
    for (const mass of date === holyThursday ? plan.masses : [shown]) add(date, mass.massNumber);
  };
  const dates = [nextSunday, ...gloriaDates, allSouls, easter, holyThursday];
  if (!(await computeInSlices(dates, { signal, isBackground: true, onItem: onDate }))) return null;
  return [...masses.values()];
}

/** Parties d'une messe. Aucune pour un texte continu (Vendredi et Samedi saints) : c'est un propre. */
function listWitnessParts(engine: Engine, { date, massNumber }: MassAddress): readonly WitnessPart[] {
  const mass: ComposedOrdinary | null = tryToCompute(() => engine.ordinary(date, massNumber));
  if (mass === null || mass.isFullText) return [];
  const occurrence: MassOccurrence = { date, massNumber, role: 'ordinary' };
  return mass.parts.map((part) => ({ part, occurrence }));
}

/**
 * Compose les messes témoins (`listWitnessMasses`) et prépare leurs prières.
 * @param signal Arrêt demandé : écran quitté, autre jour, autres réglages.
 * @returns `null` si l'arrêt a été demandé.
 */
export async function prepareOrdinary(
  { engine, texts, names }: OrdinarySources,
  todayMass: TodayMass,
  signal: SliceSignal,
): Promise<OrdinaryIndex | null> {
  const masses = await listWitnessMasses(engine, todayMass, signal);
  if (masses === null) return null;
  const parts: WitnessPart[] = [];
  const onMass = (mass: MassAddress) => void parts.push(...listWitnessParts(engine, mass));
  if (!(await computeInSlices(masses, { signal, isBackground: true, onItem: onMass }))) return null;
  const prayers: IndexedPrayer[] = [];
  const onPart = ({ part, occurrence }: WitnessPart) =>
    void prayers.push(...listPartPrayers(part, { occurrence, texts, names }).map(indexPrayer));
  if (!(await computeInSlices(parts, { signal, isBackground: true, onItem: onPart }))) return null;
  return createOrdinaryIndex(prayers);
}
