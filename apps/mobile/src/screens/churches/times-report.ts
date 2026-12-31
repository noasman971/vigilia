/** Courriel qui signale un horaire faux. Il ne dit que l'église, ce que l'app en montre, et ce que la personne écrit. Pur. */
import { writeDate, writeRule } from '../../churches/church-times.ts';
import type { Church } from '../../churches/church-types.ts';
import { readEmberId } from '../../churches/parish-times.ts';
import type { Report } from '../../report/report-address.ts';

export const PROBLEMS = [
  { value: 'wrong', label: 'Heures fausses' },
  { value: 'missing', label: 'Heure oubliée' },
  { value: 'none', label: 'Plus de confession' },
] as const;
export type Problem = (typeof PROBLEMS)[number]['value'];

export type TimesReport = {
  readonly problem: Problem;
  /** Bonnes heures, telles que la personne les écrit. */
  readonly times: string;
  /** Où elle les a vues. */
  readonly proof: string;
};

/** Numéro de l'église dans l'outil qui corrige : `tools/parish-times` le cherche tel quel. */
const writeNumber = ({ source, page = '', id }: Church): string => {
  if (source === 'p') return page;
  return source === 'e' || source === 'i' ? readEmberId(page) : id;
};

const writeShown = ({ rules = [], indication }: Church): string => {
  if (rules.length > 0) return rules.map(writeRule).join(' ; ');
  return indication ?? 'aucune heure';
};

/** Vrai si l'horaire de cette église se corrige chez nous ; les autres relevés ont leur propre lien. */
export const isOurs = ({ source }: Church): boolean => ['m', 'p', 'e', 'i'].includes(source);

export function writeTimesReport(church: Church, { problem, times, proof }: TimesReport): Report {
  const { name, town, url, verified } = church;
  const label = PROBLEMS.find(({ value }) => value === problem)?.label ?? '';
  const lines = [
    ['Église', [name, town].filter((words) => words !== '').join(', ')],
    ['Numéro', writeNumber(church)],
    ['Ce que l’app montre', writeShown(church)],
    ['Vu le', verified ? writeDate(verified) : ''],
    ['Page', url],
    ['Problème', label],
    ['Bonnes heures', times.trim()],
    ['Vu où', proof.trim()],
  ] as const;
  return {
    subject: `Horaire de confession : ${name}`,
    body: lines.flatMap(([title, words]) => (words === '' ? [] : [`${title} : ${words}`])).join('\n'),
  };
}
