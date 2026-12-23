// Composition des propres (lot P13) sur la base publique : chaque messe de 2026 se compose sans
// exception sous les deux politiques, dix sections chacune (aucune pour « Full text » :
// `added-parts.test.ts`), sans marque `⟦manquant` ; jours où le plan ou la composition consulte
// `nonRubrica1960Condition` en 2020-2050 : égaux à appliesOn du registre (`measured`, politique de
// fidélité ; plan seulement, chaque vigile de l'Ascension). Les 10 clés sous « non rubrica 1960 »
// (missa `Tempora/Pasc5-3`, `Pasc5-3t`) lues avec le contexte complet de la vigile : fausses, comme chez
// DO, chacune tracée (relecture de P13). Second tour : coronationOnMissionSunday (latente) jamais
// consultée en 2020-2050 ; secretPostcommunionCommemorations consultée les jours de son disagreesOn (vigile de l'Ascension, S. Bernardin ou S. Pascal Baylon à la
// collecte, aucune mémoire à la secrète ni à la postcommunion chez DO) ; les quatre 10 mai de DO hors de
// cette fenêtre (1961, 1972, 2051, 2056 : S. Antonin à la collecte, Ss. Gordien et Épimaque à la
// secrète et à la postcommunion), sous les deux options.
// Exige content/build/public.sqlite (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  composeMass,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  createTextConditionContext,
  formatCivilDate,
  getRubricDecision,
  listAppliedDecisions,
  listRecordedSteps,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  PROPER_SECTIONS,
  readSection,
  type EngineSettings,
  type MassPlan,
} from '@vigilia/liturgy-engine';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);
const texts = createTextLookup(database.rows);

const POLICIES: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', parseEngineSettings({ policy: 'divinum-officium' })],
  ['current', parseEngineSettings({ policy: 'current' })],
];

/** Jours d'une année. */
function listYearDays(year: number) {
  return Array.from({ length: countDaysInYear(year) }, (_, index) => convertDayOfYearToDate(year, index + 1));
}

/** Décisions notées par le plan du jour et de chacune de ses messes. */
function listPlanDecisionIds(plan: MassPlan): string[] {
  const explanations = [plan.explanation, ...plan.masses.map((mass) => mass.explanation)];
  return explanations.flatMap((explanation) => explanation.decisions.map((decision) => decision.decisionId));
}

/** Compose chaque messe d'un jour ; rend les problèmes trouvés et les décisions consultées. */
function composeDay(date: ReturnType<typeof convertDayOfYearToDate>, settings: EngineSettings) {
  const problems: string[] = [];
  const decisionIds: string[] = [];
  const plan = planMass(date, data, settings);
  const planDecisionIds = listPlanDecisionIds(plan);
  for (const mass of plan.masses) {
    const composed = composeMass(plan, mass.massNumber, data, texts, settings);
    const expected = mass.isFullText ? [] : PROPER_SECTIONS;
    const label = `${formatCivilDate(date)} messe ${mass.massNumber}`;
    if (composed.sections.length !== expected.length)
      problems.push(`${label} : ${composed.sections.length} sections`);
    for (const section of composed.sections) {
      if (section.text.includes('⟦manquant'))
        problems.push(`${label} ${section.section} : marque « manquant »`);
    }
    decisionIds.push(...composed.explanation.decisions.map((decision) => decision.decisionId));
  }
  return { problems, decisionIds, planDecisionIds };
}

/** Les 10 clés sous « non rubrica 1960 » (relevé de la base, relecture de P13). */
const NON_RUBRICA_KEYS = ['Tempora/Pasc5-3', 'Tempora/Pasc5-3t'].flatMap((file) =>
  [
    'Commemoratio Oratio',
    'Commemoratio Secreta',
    'Commemoratio Postcommunio',
    'Secreta Mariæ',
    'Postcommunio Mariæ',
  ].map((section) => ({ file, section })),
);

describe('composeMass sur la base publique', () => {
  test.each(POLICIES)(
    '2026, %s : chaque messe composée, sans marque « manquant »',
    (_name, settings) => {
      const problems = listYearDays(2026).flatMap((date) => composeDay(date, settings).problems);
      expect(problems).toEqual([]);
    },
    120_000,
  );

  test('jours consultés en 2020-2050 : nonRubrica1960Condition (plan seulement) et secretPostcommunionCommemorations égaux au registre ; coronationOnMissionSunday jamais', () => {
    const settings = POLICIES[0]![1];
    const days: string[] = [];
    const composedDays: string[] = [];
    const secretDays: string[] = [];
    const coronationDays: string[] = [];
    for (let year = 2020; year <= 2050; year++) {
      for (const date of listYearDays(year)) {
        const { decisionIds, planDecisionIds } = composeDay(date, settings);
        const all = [...decisionIds, ...planDecisionIds];
        const day = formatCivilDate(date);
        if (all.includes('nonRubrica1960Condition')) days.push(day);
        if (decisionIds.includes('nonRubrica1960Condition')) composedDays.push(day);
        if (decisionIds.includes('secretPostcommunionCommemorations')) secretDays.push(day);
        if (all.includes('coronationOnMissionSunday')) coronationDays.push(day);
      }
    }
    const { appliesOn } = getRubricDecision('nonRubrica1960Condition');
    expect(appliesOn.kind).toBe('measured');
    if (appliesOn.kind === 'measured') expect(days.length).toBe(appliesOn.expectedCount);
    expect(days).toContain('2026-05-13');
    expect(composedDays).toEqual([]);
    const secret = getRubricDecision('secretPostcommunionCommemorations');
    expect(secret.appliesOn).toMatchObject({ kind: 'measured', expectedCount: secretDays.length });
    expect(secret.disagreesOn).toMatchObject({ kind: 'dates', dates: secretDays });
    expect(getRubricDecision('coronationOnMissionSunday').appliesOn).toMatchObject({ expectedCount: 0 });
    expect(coronationDays).toEqual([]);
  }, 300_000);
});

/** Compose la messe 1 d'un jour ; rend le plan, la messe composée et les traces de la décision. */
function composeFirstMass(date: string, settings: EngineSettings) {
  const plan = planMass(parseCivilDate(date), data, settings);
  const composed = composeMass(plan, 1, data, texts, settings);
  const traces = composed.explanation.decisions.filter(
    (decision) => decision.decisionId === 'secretPostcommunionCommemorations',
  );
  const sources = (section: string) =>
    composed.sections
      .find((item) => item.section === section)
      ?.sources.map((source) => `${source.file}:${source.section}`) ?? [];
  return { plan, composed, traces, sources };
}

describe('secretPostcommunionCommemorations : jours de 2020-2050', () => {
  const DAYS = [
    ['2020-05-20', 'Sancti/05-20'],
    ['2023-05-17', 'Sancti/05-17'],
    ['2034-05-17', 'Sancti/05-17'],
    ['2045-05-17', 'Sancti/05-17'],
  ] as const;

  test.each(DAYS)(
    '%s, option do : %s à la collecte, aucune mémoire à la secrète ni à la postcommunion',
    (date, file) => {
      const { plan, composed, traces, sources } = composeFirstMass(date, POLICIES[0]![1]);
      expect(plan.masses[0]?.file).toBe('Tempora/Pasc5-3');
      expect(plan.masses[0]?.commemorations.map((item) => item.file)).toEqual([file]);
      expect(sources('Oratio')).toContain(`${file}:Oratio`);
      for (const section of ['Secreta', 'Postcommunio']) {
        const text = composed.sections.find((item) => item.section === section)?.text ?? '';
        expect(text).not.toContain('!Commemoratio');
        // Sa [Rule] est lue (« sub unica »), mais pas dite : elle n'entre pas dans les sources.
        expect(sources(section).filter((source) => source.startsWith('Sancti/'))).toEqual([]);
      }
      expect(traces.map((trace) => [trace.option, trace.outcomes])).toEqual([
        ['do', { do: 'aucune', 'same-as-collect': file }],
        ['do', { do: 'aucune', 'same-as-collect': file }],
      ]);
    },
  );
});

describe('secretPostcommunionCommemorations : les 10 mai de DO hors de 2020-2050', () => {
  const DAYS = ['1961-05-10', '1972-05-10', '2051-05-10', '2056-05-10'];

  test.each(DAYS)(
    '%s, option do : Sancti/05-10 à la collecte, Sancti/05-10o à la secrète et à la postcommunion',
    (date) => {
      const { plan, traces, sources } = composeFirstMass(date, POLICIES[0]![1]);
      expect(plan.masses[0]?.file).toBe('Tempora/Pasc5-3');
      expect(plan.masses[0]?.commemorations.map((item) => item.file)).toEqual(['Sancti/05-10']);
      expect(sources('Oratio')).toContain('Sancti/05-10:Oratio');
      expect(sources('Secreta')).toContain('Sancti/05-10o:Secreta');
      expect(sources('Postcommunio')).toContain('Sancti/05-10o:Postcommunio');
      expect(traces.map((trace) => [trace.option, trace.outcomes])).toEqual([
        ['do', { do: 'Sancti/05-10o', 'same-as-collect': 'Sancti/05-10' }],
        ['do', { do: 'Sancti/05-10o', 'same-as-collect': 'Sancti/05-10' }],
      ]);
    },
  );

  test.each(DAYS)(
    '%s, option same-as-collect : secrète et postcommunion de Sancti/05-10 marquées absentes',
    (date) => {
      const settings = parseEngineSettings({
        policy: 'current',
        overrides: { secretPostcommunionCommemorations: 'same-as-collect' },
      });
      const { composed, sources } = composeFirstMass(date, settings);
      const read = (section: string) =>
        composed.sections.find((item) => item.section === section)?.text ?? '';
      expect(read('Secreta')).toContain('⟦manquant Sancti/05-10:Secreta⟧');
      expect(read('Postcommunio')).toContain('⟦manquant Sancti/05-10:Postcommunio⟧');
      expect(sources('Secreta')).not.toContain('Sancti/05-10o:Secreta');
      expect(sources('Postcommunio')).not.toContain('Sancti/05-10o:Postcommunio');
    },
  );
});

describe('nonRubrica1960Condition sur les 10 clés, vigile de l’Ascension (2026-05-13)', () => {
  test.each(POLICIES)(
    '%s : chaque clé fausse avec le contexte complet du jour, et tracée',
    (_name, settings) => {
      const plan = planMass(parseCivilDate('2026-05-13'), data, settings);
      const mass = plan.masses[0]!;
      expect(mass.file).toBe('Tempora/Pasc5-3');
      expect(listPlanDecisionIds(plan)).toContain('nonRubrica1960Condition');
      const decisions = { settings, recorder: createExplanationRecorder() };
      const conditions = createTextConditionContext({
        date: plan.date,
        dayOfWeek: plan.dayOfWeek,
        week: 'Pasc5',
        massNumber: 1,
        winnerFile: mass.file,
        winnerTitle: mass.rankLine?.title ?? '',
        winnerRule: mass.rule.text,
        retainedCommemoration: plan.day.precedence.retainedCommemoration,
        commune: mass.commune,
      });
      expect(conditions.subjects?.['tempore']).toBe('post Octavam Paschæ');
      const reader = {
        data,
        texts,
        domain: 'missa' as const,
        date: plan.date,
        conditions,
        decisions,
        sources: [],
      };
      for (const { file, section } of NON_RUBRICA_KEYS) {
        expect(
          texts.findVariants('missa', file, section, 'la').map((variant) => variant.variantCondition),
        ).toEqual(['non rubrica 1960']);
        expect(readSection(reader, file, section), `${file} [${section}]`).toBeNull();
      }
      const steps = listRecordedSteps(decisions.recorder);
      expect(steps.map((step) => [step.ruleId, step.parameters['truth']])).toEqual(
        NON_RUBRICA_KEYS.map(() => ['texts.non-rubrica-1960', 'fausse']),
      );
      expect(listAppliedDecisions(decisions.recorder).map((trace) => trace.option)).toEqual(
        NON_RUBRICA_KEYS.map(() => 'do'),
      );
    },
  );
});
