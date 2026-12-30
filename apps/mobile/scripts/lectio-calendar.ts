/**
 * Calendrier de la lectio du jour : chaque jour d'une période, son évangile, et la méditation que l'app y montrerait. Sert à savoir ce
 * qui reste à écrire. Le choix est celui de l'app (`readLectioOfDay`), pas un second. Pur ; la commande est `list-lectio.ts`.
 */
import type { DayMeditation } from '@vigilia/content-schema';
import { GRAVURE_RATIOS } from '../src/gravures/gravure-names.ts';
import { addDays } from '../src/liturgy/day-view.ts';
import type { AppEngine } from '../src/liturgy/engine.ts';
import { findLectioMass } from '../src/screens/day-lectio/lectio-mass.ts';
import { readLectioOfDay } from '../src/screens/day-lectio/lectio-of-day.ts';

export type Period = { readonly from: string; readonly to: string };

/** `own` : écrite pour la messe de ce jour ; `shared` : écrite pour une autre, au même évangile ; `none` : sans évangile à part. */
export type LectioState = 'own' | 'shared' | 'missing' | 'none';

export type LectioDay = {
  readonly date: string;
  /** Formulaire de la messe, à écrire dans `days`. */
  readonly day: string;
  readonly reference: string | null;
  /** Jours qui ont cet évangile, dans l'année qui commence avec la période. */
  readonly returns: number;
  readonly state: LectioState;
  readonly meditation: DayMeditation | null;
};

const YEAR = 365;

function listDates({ from, to }: Period): readonly string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function findState(reference: string | null, day: string, meditation: DayMeditation | null): LectioState {
  if (meditation !== null) return meditation.days.includes(day) ? 'own' : 'shared';
  return reference === null ? 'none' : 'missing';
}

/** Les jours d'une période, dans l'ordre. */
export function listLectioDays(
  engine: AppEngine,
  meditations: readonly DayMeditation[],
  period: Period,
): readonly LectioDay[] {
  const returns = new Map<string, number>();
  for (const date of listDates({ from: period.from, to: addDays(period.from, YEAR - 1) })) {
    const { reference } = readLectioOfDay(engine, [], date);
    if (reference !== null) returns.set(reference, (returns.get(reference) ?? 0) + 1);
  }
  return listDates(period).map((date) => {
    const { reference, meditation } = readLectioOfDay(engine, meditations, date);
    const day = findLectioMass(engine.plan(date))?.file ?? '';
    const count = returns.get(reference ?? '') ?? 0;
    return { date, day, reference, returns: count, state: findState(reference, day, meditation), meditation };
  });
}

const STATES: Readonly<Record<LectioState, string>> = {
  own: 'écrite pour ce jour',
  shared: 'reprise d’un autre jour',
  missing: 'à écrire',
  none: 'sans évangile à part',
};

function describeMeditation({ state, meditation }: LectioDay): string {
  if (meditation === null) return STATES[state];
  const { title, gravure } = meditation;
  const unknown = gravure in GRAVURE_RATIOS ? '' : ` ; gravure inconnue : ${gravure}`;
  return `${STATES[state]} : ${title}${unknown}`;
}

/** Une ligne par jour, en colonnes, puis le compte. */
export function renderLectioDays(days: readonly LectioDay[]): readonly string[] {
  const rows = days.map((day) => [
    day.date,
    day.day,
    day.reference ?? '—',
    day.returns === 0 ? '—' : `${day.returns} jour${day.returns > 1 ? 's' : ''}`,
    describeMeditation(day),
  ]);
  const widths = [0, 1, 2, 3].map((column) => Math.max(0, ...rows.map((row) => row[column]?.length ?? 0)));
  const count = (state: LectioState) => days.filter((day) => day.state === state).length;
  const gospels = new Set(days.flatMap(({ reference }) => reference ?? [])).size;
  return [
    ...rows.map((row) => row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join('  ')),
    `${days.length} jours, ${gospels} évangiles : ${count('own')} écrite pour son jour, ${count('shared')} reprise, ` +
      `${count('missing')} à écrire, ${count('none')} sans évangile.`,
  ];
}

/** Une date qui existe. Un 30 février est refusé, au lieu de devenir le 2 mars. */
function isDate(value: string | undefined): value is string {
  if (value === undefined || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const read = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(read.getTime()) && read.toISOString().startsWith(value);
}

/** Période des options : `--mois 2027-02`, ou `--from` et `--to`. `null` : elle ne se lit pas. */
export function readPeriod(options: readonly string[]): Period | null {
  const read = (name: string) => (options.includes(name) ? options[options.indexOf(name) + 1] : undefined);
  const month = read('--mois');
  const first = month === undefined ? read('--from') : `${month}-01`;
  if (!isDate(first)) return null;
  if (month !== undefined) {
    const next = addDays(first, 31).slice(0, 7);
    return { from: first, to: addDays(`${next}-01`, -1) };
  }
  const last = read('--to');
  return isDate(last) && last >= first ? { from: first, to: last } : null;
}
