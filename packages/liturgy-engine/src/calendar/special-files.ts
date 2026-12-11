/**
 * Fichiers nommés par le code ou par les tables de transfert de Divinum Officium (ADR 0008, section
 * 5.3). Chaque constante donne sa ligne de DO (commit `12159e71…`, relu le 10 décembre 2026) et les
 * domaines où le fichier existe en latin. Un test avec la base
 * (`packages/liturgy-cli/test-content/special-files.test.ts`) vérifie qu'ils sont dans l'instantané.
 */
import type { FileId, TextDomain } from '@vigilia/content-schema';

/** Un fichier nommé par DO, et où il doit exister. */
export type SpecialFile = {
  readonly file: FileId;
  readonly domains: readonly TextDomain[];
  /** Ligne de DO qui le nomme. */
  readonly doSource: string;
};

const BOTH: readonly TextDomain[] = ['horas', 'missa'];

/** Fichiers nommés par DO, par rôle. */
export const SPECIAL_FILES = {
  /** T1 : Saint Nom de Jésus (`Transfer/a.txt` à `g.txt` l. 2). */
  holyName: { file: 'Tempora/Nat2-0', domains: BOTH, doSource: 'Transfer/a.txt à g.txt l. 2' },
  /** T2 : Christ-Roi (`Transfer/a.txt` à `g.txt`, `10-DUr`). */
  christTheKing: { file: 'Sancti/10-DUr', domains: BOTH, doSource: 'Transfer/a.txt à g.txt (10-DUr)' },
  /** T3 : dimanche dans l'octave de Noël (`Transfer/a.txt`, `c.txt` à `g.txt`). */
  christmasOctaveSunday: { file: 'Tempora/Nat1-0', domains: BOTH, doSource: 'Transfer/a.txt, c.txt à g.txt' },
  /** T3 : le même, un 29 décembre (`Transfer/f.txt`). */
  christmasOctaveSunday29: { file: 'Tempora/Nat1-0a', domains: BOTH, doSource: 'Transfer/f.txt (12-29)' },
  /** T4 : vigile de Noël un dimanche (`Transfer/a.txt` l. 34). */
  christmasEveSunday: { file: 'Sancti/12-24s', domains: BOTH, doSource: 'Transfer/a.txt l. 34' },
  /** T6 : S. Laurent un dimanche, vigile du 9 (`Transfer/e.txt` l. 21). */
  lawrenceVigilCommemoration: { file: 'Sancti/08-09cc', domains: BOTH, doSource: 'Transfer/e.txt l. 21' },
  /** T8 : 16 juillet un samedi (`Transfer/b.txt` l. 19) ; office seulement, la messe se replie. */
  carmelSaturday: { file: 'Sancti/07-16sab', domains: ['horas'], doSource: 'Transfer/b.txt l. 19' },
  /** T9 : Défunts un dimanche, reportés au 3 (`Transfer/e.txt` l. 38). */
  allSoulsMonday: { file: 'Sancti/11-03sec', domains: BOTH, doSource: 'Transfer/e.txt l. 38' },
  /** T10 : Purification de la Septuagésime à la Quinquagésime (`Transfer/323.txt` l. 10). */
  purificationPreLent: { file: 'Sancti/02-02-quadp', domains: BOTH, doSource: 'Transfer/323.txt l. 10' },
  /** T13 : S. Joseph artisan transféré (`Transfer/323.txt` l. 34). */
  josephWorker: { file: 'Sancti/05-01r', domains: BOTH, doSource: 'Transfer/323.txt l. 34' },
  /** T17 : dimanche des Missions, 20 octobre (`Transfer/f.txt` l. 22) ; messe seulement. */
  propagationCommon: { file: 'Commune/Propaganda', domains: ['missa'], doSource: 'Transfer/f.txt l. 22' },
  /** Mémoire de la Propagation, dimanches du 18 au 24 octobre (`pr` l. 486). Lot P11. */
  propagationSunday: { file: 'Tempora/10-DUP', domains: ['missa'], doSource: 'pr l. 486' },
  /** Bissextile : S. Pierre Damien gardé les 22 et 23 février (`hc` l. 233-235). */
  peterDamianLeapYear: { file: 'Sancti/02-23r', domains: BOTH, doSource: 'hc l. 234' },
  /** Bissextile : vigile de S. Matthias ôtée les 22 et 23 février (`hc` l. 234-235). */
  matthiasVigilLeapYear: { file: 'Sancti/02-23o', domains: BOTH, doSource: 'hc l. 234-235' },
  /** Messe des féries de la semaine `Epi1` avant le 13 janvier (`hc` l. 1768-1777). Lot P10. */
  epiphanyWeekCommune: { file: 'Tempora/Epi1-0a', domains: BOTH, doSource: 'hc l. 1768-1777' },
  /** Graduel du dimanche repris après la Pentecôte (`getitem`, `pr` l. 857-903). Lot P13. */
  pentecostSundayFallback: { file: 'Tempora/Pent01-0a', domains: ['missa'], doSource: 'pr l. 857-903' },
} as const satisfies Readonly<Record<string, SpecialFile>>;

/**
 * Valeurs de transfert qui ôtent l'office du jour : fichiers qui n'existent pas (`X-X` des tables de
 * la lettre dominicale, `X/X` des tables de Pâques). DO compose `Sancti/X-X`, ne le trouve pas, et le
 * saint du jour reste sans rang (`hc` l. 222-249).
 */
export const REMOVAL_TRANSFER_VALUES = ['X-X', 'X/X'] as const;
