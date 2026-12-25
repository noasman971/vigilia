/**
 * Heures entières du moteur face à l'oracle des heures (phase 5, lots L8 et L9) : ordre et étiquettes, lignes d'avant
 * l'affichage (clé `script`), puis tout ce que Divinum Officium (DO) affiche. L'office et ses mémoires sont ceux que
 * choisit le moteur : rien n'est pris dans l'oracle. L'office peut aussi venir de l'oracle (`hours-oracle-office.ts`) :
 * seule la composition est alors jugée, ce qui dit de quel côté chercher une différence.
 *
 * Une partie que personne n'a encore écrite est « pas assemblée », comptée comme telle, jamais comme égale.
 */
import {
  buildHourScript,
  composeHour,
  computeHourOffice,
  listScriptSections,
  openHourContext,
  parseCivilDate,
  parseEngineSettings,
  type HourContext,
  type HourProviders,
} from '@vigilia/liturgy-engine';
import { formatCount } from '../fidelity-report.ts';
import { listMonthDates, listMonths, type MonthRange, type OfficeOrigin } from './hours-command.ts';
import { compareHourValues, type HoursAccumulator } from './hours-comparison.ts';
import { displayHour, displayOracleHour } from './hours-display.ts';
import { describeHourId } from './hours-keys.ts';
import type { OracleHour, OracleHourName } from './hours-line.ts';
import { createOracleHourContext, type OfficeBase } from './hours-oracle-office.ts';
import type { HoursOracle } from './hours-outputs.ts';
import { formatHourSection } from './hours-script.ts';

/** Heures dont chaque partie est écrite : les huit, depuis la réunion des lots L12 et L13. */
export const ASSEMBLED_HOURS: readonly OracleHourName[] = [
  'Matutinum',
  'Laudes',
  'Prima',
  'Tertia',
  'Sexta',
  'Nona',
  'Vespera',
  'Completorium',
];

/** Ouvre une heure de l'oracle dans le moteur, un contexte neuf à chaque appel : son carnet sert à une composition. */
export type HourOpener = (oracle: OracleHour) => HourContext;

/**
 * Contextes d'une plage, sous la politique de fidélité.
 * @param base Base publique.
 * @param origin D'où vient l'office : du moteur, qui ne lit alors de l'oracle que la date et l'heure ; ou de l'oracle.
 */
export function createHourOpener(base: OfficeBase, origin: OfficeOrigin): HourOpener {
  if (origin === 'oracle') return (oracle) => createOracleHourContext(oracle, base);
  const input = { ...base, settings: parseEngineSettings({ policy: 'divinum-officium' }) };
  return ({ date, hour }) => {
    const office = computeHourOffice(parseCivilDate(date), describeHourId(hour), input.data, input.settings);
    return openHourContext(office, input);
  };
}

/** Résultat d'une section : `not-assembled`, ou le statut d'une unité comparée. */
export type SectionStatus = ReturnType<typeof compareHourValues> | 'not-assembled';

/** Script d'une heure face à l'oracle. */
export type HourScriptComparison = {
  readonly labels: { readonly reference: readonly string[]; readonly engine: readonly string[] };
  /** Par section, quand les étiquettes sont les mêmes ; vide sinon. */
  readonly sections: readonly {
    readonly label: string;
    readonly status: SectionStatus;
    readonly reference: string;
    readonly engine: string | null;
  }[];
};

/**
 * Compare le script d'une heure, section par section. L'oracle perd les lignes vides que DO pousse seules (`split` de
 * Perl sur une chaîne vide) : le statut `identicalModuloBlankLines` y est donc attendu.
 * @param oracle Heure de l'oracle.
 * @param context Contexte de l'heure, neuf.
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function compareHourScript(
  oracle: OracleHour,
  context: HourContext,
  providers?: HourProviders,
): HourScriptComparison {
  const sections = listScriptSections(buildHourScript(context, providers).sections);
  const labels = {
    reference: oracle.sections.map(({ label }) => label),
    engine: sections.map(({ label }) => label),
  };
  if (labels.reference.join('|') !== labels.engine.join('|')) return { labels, sections: [] };
  return {
    labels,
    sections: sections.map(({ label, text }, index) => {
      const lines = oracle.sections[index]!.script ?? '';
      const engine = text === null ? null : formatHourSection(label, text);
      const reference = formatHourSection(label, lines);
      if (engine === null) return { label, status: 'not-assembled', reference, engine };
      const isEmpty = lines === '' && text!.trim() === '';
      return {
        label,
        status: isEmpty ? 'bothEmpty' : compareHourValues(reference, engine),
        reference,
        engine,
      };
    }),
  };
}

/**
 * Texte d'une heure entière, côté DO et côté moteur, sans mise en page (`hours-display.ts`).
 * @param oracle Heure de l'oracle.
 * @param context Contexte de l'heure, neuf.
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function compareHourText(oracle: OracleHour, context: HourContext, providers?: HourProviders) {
  return { reference: displayOracleHour(oracle), engine: displayHour(composeHour(context, providers)) };
}

/** Ce qui diffère dans une heure. */
export type WholeHourDifference = {
  readonly date: string;
  readonly hour: OracleHourName;
  /** « section <étiquette> », « étiquettes » ou « texte affiché ». */
  readonly what: string;
  readonly reference: string;
  /** `null` : partie pas assemblée. */
  readonly engine: string | null;
};

/** Une heure entière, comparée. */
export type WholeHourComparison = {
  /** Statut de chaque section du script. */
  readonly sections: readonly { readonly label: string; readonly status: SectionStatus }[];
  readonly differences: readonly WholeHourDifference[];
};

/** Statuts d'une section qui n'est pas égale. */
const FAILED_STATUSES: readonly SectionStatus[] = ['different', 'not-assembled'];

/**
 * Compare une heure entière : ses étiquettes, chaque section de son script, et son texte affiché. Un texte vide des deux
 * côtés est une différence : il ne prouverait rien.
 * @param oracle Heure de l'oracle.
 * @param open Contexte de l'heure (`createHourOpener`).
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function compareWholeHour(
  oracle: OracleHour,
  open: HourOpener,
  providers?: HourProviders,
): WholeHourComparison {
  const { date, hour } = oracle;
  const { labels, sections } = compareHourScript(oracle, open(oracle), providers);
  const text = compareHourText(oracle, open(oracle), providers);
  const list = (values: readonly string[]) => values.join(' | ');
  const differences: WholeHourDifference[] = sections
    .filter(({ status }) => FAILED_STATUSES.includes(status))
    .map(({ label, reference, engine }) => ({ date, hour, what: `section ${label}`, reference, engine }));
  if (list(labels.reference) !== list(labels.engine)) {
    const [reference, engine] = [list(labels.reference), list(labels.engine)];
    differences.push({ date, hour, what: 'étiquettes', reference, engine });
  }
  if (text.reference !== text.engine || text.engine === '') {
    differences.push({ date, hour, what: 'texte affiché', ...text });
  }
  return { sections: sections.map(({ label, status }) => ({ label, status })), differences };
}

/** Nombres d'une heure sur la plage. */
export type WholeHourCounts = {
  hours: number;
  /** Heures que l'office écrit en entier (« Special Completorium »), comprises dans `hours`. */
  specialHours: number;
  /** Heures sans aucune différence. */
  identicalHours: number;
  /** Étiquette → statut → nombre de sections. */
  readonly sections: Record<string, Partial<Record<SectionStatus, number>>>;
};

/** Résultat sur la plage. */
export type WholeHoursComparison = {
  readonly countsByHour: ReadonlyMap<OracleHourName, WholeHourCounts>;
  readonly differences: readonly WholeHourDifference[];
};

/**
 * Compare les heures entières d'une plage.
 * @param open Contexte d'une heure (`createHourOpener`).
 * @param names Heures à comparer ; les autres sont passées.
 */
export function createWholeHoursComparison(
  open: HourOpener,
  names: readonly OracleHourName[] = ASSEMBLED_HOURS,
): HoursAccumulator<WholeHoursComparison> {
  const countsByHour = new Map<OracleHourName, WholeHourCounts>(
    names.map((name) => [name, { hours: 0, specialHours: 0, identicalHours: 0, sections: {} }]),
  );
  const differences: WholeHourDifference[] = [];
  return {
    add(oracle) {
      const counts = countsByHour.get(oracle.hour);
      if (counts === undefined) return;
      const compared = compareWholeHour(oracle, open);
      counts.hours++;
      if (oracle.isSpecial) counts.specialHours++;
      if (compared.differences.length === 0) counts.identicalHours++;
      for (const { label, status } of compared.sections) {
        const section = (counts.sections[label] ??= {});
        section[status] = (section[status] ?? 0) + 1;
      }
      differences.push(...compared.differences);
    },
    finish: () => ({ countsByHour, differences }),
  };
}

/**
 * Lit l'oracle mois après mois, et compare ses heures.
 * @param oracle Oracle des heures, déjà contrôlé.
 * @param range Plage de mois.
 * @param open Contexte d'une heure (`createHourOpener`).
 * @param names Heures à comparer ; les autres sont passées.
 * @throws Error en français si un mois manque ou a changé.
 */
export function runWholeHoursComparison(
  oracle: HoursOracle,
  range: MonthRange,
  open: HourOpener,
  names: readonly OracleHourName[] = ASSEMBLED_HOURS,
): WholeHoursComparison {
  const comparison = createWholeHoursComparison(open, names);
  for (const month of listMonths(range)) {
    for (const hour of oracle.readMonth(month)) comparison.add(hour);
  }
  return comparison.finish();
}

/**
 * Problèmes, une phrase chacun : une différence, ou un jour sans son heure.
 * @param comparison Résultat.
 * @param range Plage comparée.
 */
export function listWholeHoursProblems(
  { countsByHour, differences }: WholeHoursComparison,
  range: MonthRange,
): string[] {
  const days = listMonths(range).flatMap(listMonthDates).length;
  const missing = [...countsByHour]
    .filter(([, { hours }]) => hours !== days)
    .map(
      ([name, { hours }]) => `${name} : ${formatCount(hours)} heures lues, ${formatCount(days)} attendues.`,
    );
  return [...missing, ...differences.map(({ date, hour, what }) => `${date} ${hour}, ${what}.`)];
}

/** Statuts d'une section, dans l'ordre et avec les mots du rapport. */
const STATUS_LABELS: Readonly<Record<SectionStatus, string>> = {
  identical: 'identiques',
  identicalModuloBlankLines: 'aux lignes vides près',
  bothEmpty: 'vides des deux côtés',
  different: 'différentes',
  'not-assembled': 'pas assemblées',
};

/**
 * Nombres, une ligne par heure et par section ; aucun texte.
 * @param comparison Résultat.
 */
export function describeWholeHours({ countsByHour }: WholeHoursComparison): string[] {
  return [...countsByHour].flatMap(([name, { hours, specialHours, identicalHours, sections }]) => [
    `${name} : ${formatCount(identicalHours)} heures égales sur ${formatCount(hours)} (étiquettes, lignes, texte affiché), ` +
      `dont ${formatCount(specialHours)} écrites en entier par l'office.`,
    ...Object.entries(sections).map(([label, counts]) => {
      const statuses = Object.entries(STATUS_LABELS) as [SectionStatus, string][];
      const said = statuses.flatMap(([status, words]) =>
        counts[status] === undefined ? [] : [`${formatCount(counts[status])} ${words}`],
      );
      return `- ${label === '' ? 'sans étiquette' : label} : ${said.join(', ')}.`;
    }),
  ]);
}
