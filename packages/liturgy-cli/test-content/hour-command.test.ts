// `liturgy-cli hour` sur la base publique (ADR 0010, lot L17) : la sortie dit les textes de `composeHour`, tous, dans
// l'ordre, et rien d'autre que les lignes de l'outil ; ce qui manque à une heure est dit, jamais tu. Aucun test ne nomme
// les heures que le moteur sait composer : l'attente se lit dans l'heure rendue. Politique ou option données par la
// commande, état d'une entrée donné par le test : une réponse du propriétaire ne change rien ici.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeHour,
  computeHourOffice,
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  OFFICE_HOURS,
  openHourContext,
  parseCivilDate,
  parseEngineSettings,
  type ComposedHour,
  type HourItem,
  type HourPart,
  type OfficeHour,
  type RubricDecisionStatus,
} from '@vigilia/liturgy-engine';
import {
  EXIT_CODES,
  runCommandLine,
  type CommandEnvironment,
  type HourCompleteness,
  type OpenedEngineData,
} from '../src/index.ts';

const forcedStates = vi.hoisted(() => new Map<string, RubricDecisionStatus>());
vi.mock('@vigilia/liturgy-engine', async (importOriginal) => {
  const { overlayRegisterStates } = await import('../test/support/register-state.ts');
  return overlayRegisterStates(await importOriginal(), forcedStates);
});
beforeEach(() => forcedStates.clear());

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancer d'abord « npm run contenu:construire ».`,
  );
}
const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());

const opened: OpenedEngineData = {
  data: readCalendarData(database.rows),
  texts: createTextLookup(database.rows),
  close: () => undefined,
};
const environment: CommandEnvironment = { openEngineData: () => opened };

const FIDELITY = ['--policy', 'divinum-officium'];

/** Sortie de `hour`, sous la politique de fidélité, code 0 exigé. */
function runHour(date: string, hour: OfficeHour, ...options: string[]): string {
  const result = runCommandLine(['hour', date, hour, ...FIDELITY, ...options], environment);
  expect([result.exitCode, result.stderr]).toEqual([EXIT_CODES.success, '']);
  return result.stdout;
}

/** Heure composée par le moteur, sans passer par la commande. */
function compose(
  date: string,
  hour: OfficeHour,
  more: { overrides?: Record<string, string>; isPriest?: boolean } = {},
) {
  const settings = parseEngineSettings({ policy: 'divinum-officium', overrides: more.overrides ?? {} });
  const input = { ...opened, settings, isPriest: more.isPriest ?? false };
  return composeHour(
    openHourContext(computeHourOffice(parseCivilDate(date), hour, opened.data, settings), input),
  );
}

const listItems = (parts: readonly HourPart[]): readonly HourItem[] =>
  parts.flatMap(({ blocks }) => blocks.flatMap(({ items }) => items));
const listTexts = (parts: readonly HourPart[]) =>
  listItems(parts).flatMap((item) => ('text' in item ? [item.text] : []));

/** Fin des parties : premier bloc de décision, explication, ou note des numéros du Code. */
const END_OF_PARTS =
  /\n\n(?:Décision (?:à valider|en attente) : |Explication \(|Numéros du Code des rubriques |$)/u;
const START_OF_PART = /\n\n(?=\[[a-z-]+\](?: |\n))/u;

/** Parties lues dans la sortie : ligne du nom, puis les textes sans les lignes de l'outil. */
function readRenderedParts(stdout: string): readonly { name: string; text: string }[] {
  const [body = ''] = `${stdout}\n`.split(END_OF_PARTS);
  return body
    .split(START_OF_PART)
    .slice(1)
    .map((chunk) => {
      const [name = '', ...lines] = chunk.split('\n');
      return { name, text: lines.filter((line) => !/^(?:> |Sources : )/u.test(line)).join('\n') };
    });
}

const describeExpectedParts = ({ parts }: ComposedHour) =>
  parts.map((part) => ({
    name: part.title === null ? `[${part.key}]` : `[${part.key}] ${part.title}`,
    text: listTexts([part]).join('\n'),
  }));

/** Vrai si le moteur a calculé les mémoires de l'heure. */
const areCommemorationsComputed = ({ office }: ComposedHour) =>
  office.kind === 'little-office' || office.commemorations !== null;

/** Ce que chaque ligne « HEURE INCOMPLÈTE » doit dire, lu dans l'heure rendue ; rien si elle est entière. */
function describeExpectedGaps(hour: ComposedHour): readonly string[] {
  const unassembled = hour.parts.filter(({ isAssembled }) => !isAssembled);
  const absences = listItems(hour.parts).filter(({ kind }) => kind === 'absence');
  return [
    ...(unassembled.length > 0 ? [`(${unassembled.length} sur ${hour.parts.length}) : `] : []),
    ...(areCommemorationsComputed(hour) ? [] : ["mémoires que le moteur n'a pas encore calculées"]),
    ...(absences.length > 0 ? [`textes absents de la base (${absences.length}) : `] : []),
  ];
}

/**
 * Onze soirs qui diffèrent : dimanche qui commence, Carême, Passion, triduum, Pâques, fêtes de Ire classe, défunts, et
 * une mémoire retenue par la concurrence que les Vêpres ne disent pas (24 juin 2038).
 */
const DAYS = [
  '2026-01-03',
  '2026-02-18',
  '2026-03-21',
  '2026-04-02',
  '2026-04-05',
  '2026-05-23',
  '2026-08-14',
  '2026-10-07',
  '2026-11-02',
  '2026-12-24',
  '2038-06-24',
];

describe('textes', () => {
  test.each(DAYS)(
    'Complies du %s : les textes de composeHour, dans l’ordre, chacun dans sa partie',
    (date) => {
      const expected = describeExpectedParts(compose(date, 'compline'));
      expect(expected.some(({ text }) => text !== '')).toBe(true);
      expect(readRenderedParts(runHour(date, 'compline', '--explain'))).toEqual(expected);
    },
  );

  test('les huit heures de ces jours : mêmes textes, et ce qui manque est dit en tête', () => {
    for (const date of DAYS) {
      for (const hour of OFFICE_HOURS) {
        const composed = compose(date, hour);
        const stdout = runHour(date, hour);
        expect(readRenderedParts(stdout)).toEqual(describeExpectedParts(composed));
        const missing = describeExpectedGaps(composed);
        const head = stdout.split('\n').slice(1, 2 + missing.length);
        if (missing.length === 0) expect(head[0]).toMatch(/^Composition : heure entière \(/u);
        for (const [index, gap] of missing.entries()) expect(head[index]).toContain(gap);
        expect(head.filter((line) => line.startsWith('HEURE INCOMPLÈTE : '))).toHaveLength(missing.length);
      }
    }
  }, 120_000);

  test('--structure : aucun texte ; mêmes parties', () => {
    for (const date of DAYS) {
      const names = describeExpectedParts(compose(date, 'compline')).map(({ name }) => ({ name, text: '' }));
      expect(readRenderedParts(runHour(date, 'compline', '--structure'))).toEqual(names);
    }
  }, 60_000);

  test('--priest : les textes du récitant prêtre, autres que ceux du laïc', () => {
    const priest = compose('2026-10-07', 'compline', { isPriest: true });
    const stdout = runHour('2026-10-07', 'compline', '--priest');
    expect(readRenderedParts(stdout)).toEqual(describeExpectedParts(priest));
    expect(describeExpectedParts(priest)).not.toEqual(
      describeExpectedParts(compose('2026-10-07', 'compline')),
    );
  });
});

describe('office concurrent', () => {
  const readLine = (date: string, hour: OfficeHour) =>
    runHour(date, hour, '--structure')
      .split('\n')
      .find((line) => line.startsWith('Office concurrent : '));
  const SAID = /, en mémoire à Vêpres$/u;

  /** Vrai si le moteur dit cette mémoire à Vêpres ; faux aussi tant qu'il ne l'a pas calculée. */
  function isSaidAtVespers(date: string): boolean {
    const { office } = compose(date, 'vespers');
    if (office.kind !== 'day') return false;
    return (office.commemorations ?? []).some(({ origin }) => origin === 'concurrent');
  }

  test('« en mémoire à Vêpres » seulement si les Vêpres la disent', () => {
    const wrong: string[] = [];
    for (const date of [...DAYS, '2026-08-15']) {
      for (const hour of ['vespers', 'compline'] as const) {
        if (SAID.test(readLine(date, hour) ?? '') && !isSaidAtVespers(date)) wrong.push(`${date} ${hour}`);
      }
    }
    expect(wrong).toEqual([]);
  }, 60_000);

  test('24 juin 2038 : S. Jean retenu par la concurrence, jamais annoncé en mémoire', () => {
    for (const hour of ['vespers', 'compline'] as const) {
      const line = readLine('2038-06-24', hour);
      expect(line).toContain('(Sancti/06-24), côté 1, ');
      expect(line).not.toMatch(SAID);
    }
  });
});

test('--json relu : l’heure de composeHour, et ce qui lui manque', () => {
  type HourJson = HourCompleteness & { hour: { office: { date: string }; parts: readonly HourPart[] } };
  for (const date of DAYS) {
    for (const hour of OFFICE_HOURS) {
      const composed = compose(date, hour);
      const { parts } = composed;
      const json = JSON.parse(runHour(date, hour, '--json')) as HourJson;
      expect(json.hour.office.date).toBe(date);
      expect(json.hour.parts).toEqual(parts);
      const unassembled = parts.filter(({ isAssembled }) => !isAssembled);
      expect(json.unassembledParts).toEqual(unassembled.map(({ key, title }) => ({ key, title })));
      const absences = listItems(parts).filter(({ kind }) => kind === 'absence');
      expect(json.absentTexts).toHaveLength(absences.length);
      expect(json.areCommemorationsComputed).toBe(areCommemorationsComputed(composed));
      expect(json.isComplete).toBe(describeExpectedGaps(composed).length === 0);
    }
  }
}, 120_000);

test('--rubric : l’option imposée change les Complies de l’octave de Pâques, et le bloc le dit', () => {
  forcedStates.set('easterOctaveNuncDimittis', { state: 'pending' });
  const read = (option: string) => {
    const stdout = runHour('2026-04-08', 'compline', '--rubric', `easterOctaveNuncDimittis=${option}`);
    const composed = compose('2026-04-08', 'compline', { overrides: { easterOctaveNuncDimittis: option } });
    expect(readRenderedParts(stdout)).toEqual(describeExpectedParts(composed));
    expect(stdout).toContain(`\nOptions imposées : easterOctaveNuncDimittis=${option}.\n`);
    expect(stdout).toContain(
      '\nDécision en attente : easterOctaveNuncDimittis (question ouverte au propriétaire)\n',
    );
    expect(stdout).toContain(`\n  Option prise (imposée par --rubric) : ${option} (`);
    return readRenderedParts(stdout);
  };
  const [withAntiphon, without] = [read('do'), read('no-antiphon')];
  const changed = withAntiphon.filter(({ text }, index) => text !== without[index]?.text);
  expect(changed.map(({ name }) => name)).toEqual(['[gospel-canticle] Canticum: Nunc dimittis']);
});

/** Paramètre de phrase laissé tel quel (`{name}`), ou valeur absente rendue en texte. */
const LEFTOVER_PATTERN = /\{[a-zA-Z]+\}|\bundefined\b|\bnull\b|\[object /u;

test('chaque heure de 2026, --explain --structure : code 0, phrases complètes, jamais de partie vide', () => {
  const problems: string[] = [];
  for (let dayOfYear = 1; dayOfYear <= countDaysInYear(2026); dayOfYear++) {
    const date = formatCivilDate(convertDayOfYearToDate(2026, dayOfYear));
    for (const hour of OFFICE_HOURS) {
      const args = ['hour', date, hour, '--explain', '--structure'];
      const { exitCode, stdout, stderr } = runCommandLine(args, environment);
      if (exitCode !== EXIT_CODES.success) problems.push(`${date} ${hour} : code ${exitCode} ${stderr}`);
      const leftover = LEFTOVER_PATTERN.exec(stdout);
      if (leftover !== null) problems.push(`${date} ${hour} : « ${leftover[0]} »`);
      if (/^> Vide : |^Sources : aucune$/mu.test(stdout)) problems.push(`${date} ${hour} : partie vide`);
    }
  }
  expect(problems).toEqual([]);
}, 300_000);
