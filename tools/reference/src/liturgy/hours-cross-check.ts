/**
 * Contrôle croisé des deux oracles : à Laudes, l'oracle des heures et celui du calendrier
 * (`horas-<année>.jsonl`) lisent le même état après `precedence`, par deux scripts. Le gagnant, les
 * mémoires et les autres champs communs doivent donc être égaux. Une différence accuse un des scripts, jamais
 * Vigilia.
 */
import type { OfficeDayLine } from './oracle-line.ts';
import type { OracleHour } from './hours-line.ts';

/** Champs communs aux deux oracles, hors du gagnant et des mémoires. */
const SHARED_STATE_FIELDS = [
  'rank',
  'rankLine',
  'title',
  'classLabel',
  'color',
  'commune',
  'communeType',
  'week',
  'temporal',
  'dayOfWeek',
  'rule',
] as const;

/** Nombres du contrôle. */
export type HoursCrossCheckCounts = {
  /** Laudes confrontées. */
  days: number;
  sameWinner: number;
  sameState: number;
  sameCommemorations: number;
  /** Laudes dont l'oracle des heures ne dit pas les mémoires (`oratio` non appelée). */
  withoutCommemorations: number;
};

/** Résultat du contrôle : nombres, et une phrase par différence. */
export type HoursCrossCheck = {
  readonly counts: HoursCrossCheckCounts;
  readonly problems: readonly string[];
};

/** Une chaîne vide vaut `null` : l'oracle du calendrier la garde telle quelle. */
function toComparable(value: unknown): string {
  return JSON.stringify(value === '' || value === undefined ? null : value);
}

function describeCommemorations(items: readonly { key: string; source: string }[]): string {
  return items.map(({ key, source }) => `${key}=${source}`).join(' ; ');
}

/** Champs communs qui diffèrent entre les deux lignes d'un jour. */
function listDifferingFields(hour: OracleHour, office: OfficeDayLine): string[] {
  return SHARED_STATE_FIELDS.filter(
    (field) => toComparable(hour.state[field]) !== toComparable(office[field]),
  );
}

/** Crée le contrôle, jour après jour. */
export function createHoursCrossCheck(): {
  /**
   * Confronte Laudes d'un jour.
   * @param hour Laudes de l'oracle des heures.
   * @param office Ligne du même jour dans l'oracle du calendrier ; absente : un problème.
   */
  add(hour: OracleHour, office: OfficeDayLine | undefined): void;
  finish(): HoursCrossCheck;
} {
  const counts = { days: 0, sameWinner: 0, sameState: 0, sameCommemorations: 0, withoutCommemorations: 0 };
  const problems: string[] = [];
  return {
    add(hour, office) {
      if (office === undefined) {
        problems.push(`${hour.date} : jour absent de l'oracle du calendrier.`);
        return;
      }
      counts.days++;
      if (hour.state.winner === office.winner) counts.sameWinner++;
      else problems.push(`${hour.date} : gagnant ${hour.state.winner}, et ${office.winner} au calendrier.`);
      const fields = listDifferingFields(hour, office);
      if (fields.length === 0) counts.sameState++;
      else problems.push(`${hour.date} : ${fields.join(', ')} diffère(nt) du calendrier.`);
      if (hour.commemorations === null) {
        counts.withoutCommemorations++;
        return;
      }
      const [left, right] = [hour.commemorations, office.commemorations].map(describeCommemorations);
      if (left === right) counts.sameCommemorations++;
      else problems.push(`${hour.date} : mémoires « ${left} », et « ${right} » au calendrier.`);
    },
    finish: () => ({ counts, problems }),
  };
}
