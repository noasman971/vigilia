// Plan de la messe (lot P12) sur la base publique, 2020-2050 : jours où `planMass` consulte les points de
// décision de la messe, égaux à appliesOn du registre (« dates » : mêmes jours sous les deux politiques ;
// « measured » : expectedCount, sous la politique de fidélité seulement, car d'autres options changent
// le chemin du calcul) ; chaque modèle de phrase des étapes reçoit ses paramètres. Messes « Full text » :
// aucune clé de l'Ordo. Puis les exemples que le registre promet : couronnement les 18 et 19 mai 2023,
// Credo les 26 et 28 décembre, rangs de la messe le 9 mars 2049. Exige content/build/public.sqlite
// (npm run test:contenu).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  convertDayOfYearToDate,
  countDaysInYear,
  formatCivilDate,
  getRubricDecision,
  getRuleCatalogueEntry,
  hasDecisionPoint,
  parseCivilDate,
  parseEngineSettings,
  planMass,
  type EngineSettings,
  type EngineSettingsInput,
  type ExplanationStep,
  type MassPlan,
  type RubricDecisionId,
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

/** Décisions que consulte `planMass` en plus de celles du calendrier (lot P12). */
const MASS_DECISIONS: readonly RubricDecisionId[] = [
  'massPrecedenceRanks',
  'papalCoronationAnniversary',
  'credoSecondClassFeasts',
  'credoThirdClassMarianFeasts',
  'adventPreface',
  'dataPrefaces',
  'prefaceFromCommemoration',
  'firstClassFeastOnSundayPreface',
  'saturdayOfOurLadyChristmastidePreface',
  'palmSundayLastGospel',
  'pentecostVigilHancIgitur',
  'massNumbersShown',
];

const SETTINGS: readonly (readonly [string, EngineSettings])[] = [
  ['divinum-officium', { policy: 'divinum-officium', overrides: {} }],
  ['current', { policy: 'current', overrides: {} }],
];

/** Étapes du jour, puis de chaque messe. */
function listPlanSteps(plan: MassPlan): ExplanationStep[] {
  return [plan.explanation, ...plan.masses.map((mass) => mass.explanation)].flatMap((item) => item.steps);
}

/** Paramètres d'un modèle de phrase (« {key} ») absents de l'étape. */
function listMissingParameters(step: ExplanationStep): string[] {
  const names = [...getRuleCatalogueEntry(step.ruleId).summary.matchAll(/\{(\w+)\}/gu)].map(
    (match) => match[1]!,
  );
  return names.filter((name) => !Object.hasOwn(step.parameters, name));
}

/** Jours de consultation des décisions de la messe, et problèmes de paramètres, sur 2020-2050. */
function measureConsultedDays(settings: EngineSettings) {
  const consulted = new Map<string, Set<string>>();
  const parameterProblems = new Set<string>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      const plan = planMass(date, data, settings);
      const decisions = [plan.explanation, ...plan.masses.map((mass) => mass.explanation)].flatMap(
        (item) => item.decisions,
      );
      for (const decision of decisions) {
        if (!(MASS_DECISIONS as readonly string[]).includes(decision.decisionId)) continue;
        const days = consulted.get(decision.decisionId) ?? new Set();
        consulted.set(decision.decisionId, days.add(formatCivilDate(date)));
      }
      for (const step of listPlanSteps(plan)) {
        for (const name of listMissingParameters(step)) parameterProblems.add(`${step.ruleId} {${name}}`);
      }
    }
  }
  return { consulted, parameterProblems: [...parameterProblems] };
}

/** Compare les jours consultés à appliesOn. */
function expectDays(id: RubricDecisionId, days: readonly string[], isFidelity: boolean): void {
  const { appliesOn } = getRubricDecision(id);
  if (appliesOn.kind === 'measured') {
    if (isFidelity) expect(days.length, id).toBe(appliesOn.expectedCount);
  } else if (appliesOn.kind === 'examples') {
    expect(days, id).toEqual(expect.arrayContaining([...appliesOn.dates]));
  } else expect(days, id).toEqual([...appliesOn.dates].sort());
}

describe('jours de consultation des décisions de la messe, 2020-2050', () => {
  test('chaque décision de la liste a son point de décision écrit', () => {
    for (const id of MASS_DECISIONS) expect(hasDecisionPoint(id), id).toBe(true);
  });

  test.each(SETTINGS)(
    '%s : égaux à appliesOn ; chaque phrase a ses paramètres',
    (name, settings) => {
      const { consulted, parameterProblems } = measureConsultedDays(settings);
      expect([...consulted.keys()].sort()).toEqual([...MASS_DECISIONS].sort());
      for (const id of MASS_DECISIONS) {
        expectDays(id, [...(consulted.get(id) ?? [])].sort(), name === 'divinum-officium');
      }
      expect(parameterProblems).toEqual([]);
    },
    180_000,
  );
});

/** Première messe d'un jour, sous des réglages. */
function planFirstMass(date: string, input: EngineSettingsInput) {
  const plan = planMass(parseCivilDate(date), data, parseEngineSettings(input));
  const mass = plan.masses[0];
  if (mass === undefined) throw new Error(`Aucune messe le ${date}.`);
  return { plan, mass };
}

const MAY_18 = { papalCoronationAnniversary: 'may-18-with-impediments' };

test('messes « Full text » de 2020-2050 : aucune clé de l’Ordo, ni étape ni décision hors de la couleur', () => {
  const settings = parseEngineSettings({ policy: 'current' });
  const found = new Map<string, number>();
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const plan = planMass(convertDayOfYearToDate(year, dayOfYear), data, settings);
      for (const mass of plan.masses) {
        // Hors de ces messes, le Gloria et le Credo sont toujours affirmés, dits ou omis.
        expect([mass.gloria === null, mass.credo === null]).toEqual([mass.isFullText, mass.isFullText]);
        if (!mass.isFullText) continue;
        found.set(mass.file ?? '', (found.get(mass.file ?? '') ?? 0) + 1);
        const { preface, communicantes, hancIgitur, dismissal, lastGospel, coronation, propagation } = mass;
        const keys = { preface, communicantes, hancIgitur, dismissal, lastGospel, coronation, propagation };
        expect(Object.values(keys).filter((value) => value !== null)).toEqual([]);
        expect(mass.commemorations).toEqual([]);
        const { steps, decisions } = mass.explanation;
        const others = steps.filter((step) => !step.ruleId.startsWith('color.'));
        expect(others.map((step) => step.ruleId)).toEqual(['mass.full-text']);
        const colorDecisions = ['dayColorSource', 'easterVigilMassColor'];
        expect(decisions.filter((item) => !colorDecisions.includes(item.decisionId))).toEqual([]);
      }
    }
  }
  expect(Object.fromEntries(found)).toEqual({ 'Tempora/Quad6-5r': 31, 'Tempora/Quad6-6r': 31 });
}, 180_000);

describe('exemples du registre (base publique)', () => {
  test('couronnement, 18 mai 2023 (Ascension) : DO dit l’oraison, may-18-with-impediments non', () => {
    expect(planFirstMass('2023-05-18', { policy: 'divinum-officium' }).mass.coronation).toEqual({
      popeName: null,
    });
    const impeded = planFirstMass('2023-05-18', { policy: 'divinum-officium', overrides: MAY_18 });
    expect(impeded.plan.day.precedenceSlot).toBe(3);
    expect(impeded.mass.coronation).toBeNull();
  });

  test('couronnement, 19 mai 2023 : DO ne dit rien, may-18-with-impediments renvoie l’oraison', () => {
    expect(planFirstMass('2023-05-19', { policy: 'divinum-officium' }).mass.coronation).toBeNull();
    expect(
      planFirstMass('2023-05-19', { policy: 'divinum-officium', overrides: MAY_18 }).mass.coronation,
    ).toEqual({ popeName: null });
  });

  test.each(['2026-12-26', '2026-12-28'])(
    'Credo le %s sous les deux options de credoSecondClassFeasts (n. 475d)',
    (date) => {
      for (const option of ['do', 'listed-feasts-only']) {
        const overrides = { credoSecondClassFeasts: option };
        expect(planFirstMass(date, { policy: 'current', overrides }).mass.credo, option).toBe(true);
      }
    },
  );

  test('Credo le 10 août 2026 (S. Laurent) : DO oui, listed-feasts-only non', () => {
    expect(planFirstMass('2026-08-10', { policy: 'divinum-officium' }).mass.credo).toBe(true);
    expect(planFirstMass('2026-08-10', { policy: 'written-rubrics' }).mass.credo).toBe(false);
  });

  test('9 mars 2049 : la messe de S. Françoise sous do, la férie de Carême sous office-ranks', () => {
    expect(planFirstMass('2049-03-09', { policy: 'divinum-officium' }).mass.file).toBe('Sancti/03-09');
    const written = planFirstMass('2049-03-09', { policy: 'written-rubrics' });
    expect(written.mass.file).toBe('Tempora/Quad1-2');
    expect(written.plan.day.occurrence.winner.ruleId).toBe('occurrence.office-ranks-for-mass');
  });

  test('Noël : trois messes, messe 1 montrée sous do', () => {
    const { plan } = planFirstMass('2026-12-25', { policy: 'divinum-officium' });
    expect(plan.masses.map((mass) => mass.file)).toEqual([
      'Sancti/12-25m1',
      'Sancti/12-25m2',
      'Sancti/12-25m3',
    ]);
    expect(plan.shownMassNumber).toBe(1);
  });
});
