// Contrôles de la comparaison qui lisent le registre des décisions (ADR 0008, sections 7.5 et 8.7).
import { describe, expect, it } from 'vitest';
import {
  DECISION_POINTS_OF_THE_HOURS,
  DECISION_POINTS_OUTSIDE_PHASE_2,
  RUBRIC_POLICY_IDS,
} from '@vigilia/liturgy-engine';
import {
  categorizeAttribution,
  checkDisagreementDays,
  listDecisionTraceProblems,
  listDisagreeingDates,
  measureDecisionDisagreements,
} from '../../src/liturgy/decision-checks.ts';
import {
  ENGINE_DECISION_REGISTER,
  describeDecisionOptionProblem,
} from '../../src/liturgy/decision-register-view.ts';
import { RUBRIC_POLICIES, type AppliedDecisionTrace } from '../../src/liturgy/vigilia-side.ts';
import {
  CERTA_DECISIO,
  CONFIRMATIO,
  EXPECTANS_DECISIO,
  FICTA_DECISIO,
  createFixtureDecisions,
  createTrace,
} from './decision-fixtures.ts';

const FULL_RANGE = { first: '2020-01-01', last: '2050-12-31', excludedDates: new Set<string>() };

function trace(decisionId: string, optionsDisagree = true): AppliedDecisionTrace {
  return createTrace(decisionId, 'rubricae', optionsDisagree);
}

describe('catégorie d’un écart attribué', () => {
  const view = createFixtureDecisions([FICTA_DECISIO, CERTA_DECISIO]);

  it('owner-decision si une décision n’est pas prise, documented-choice si toutes le sont', () => {
    expect(categorizeAttribution(view, [])).toBeNull();
    expect(categorizeAttribution(view, ['fictaDecisio'])).toBe('owner-decision');
    expect(categorizeAttribution(view, ['certaDecisio'])).toBe('documented-choice');
    expect(categorizeAttribution(view, ['certaDecisio', 'fictaDecisio'])).toBe('owner-decision');
  });
});

describe('mesure par décision', () => {
  it('décisions à disagreesOn non nul et point écrit, 0 par défaut ; les autres non mesurées', () => {
    const view = createFixtureDecisions([FICTA_DECISIO, CERTA_DECISIO, EXPECTANS_DECISIO, CONFIRMATIO]);
    const traces = new Map([['2030-01-01', [trace('fictaDecisio'), trace('confirmatio', false)]]]);
    expect(measureDecisionDisagreements(view, traces, [])).toEqual({
      counts: {
        certaDecisio: { optionsDisagreeDays: 0, attributedDifferences: 0 },
        fictaDecisio: { optionsDisagreeDays: 1, attributedDifferences: 0 },
      },
      unmeasured: ['expectansDecisio'],
    });
  });

  it('jours de désaccord par décision, triés, une fois par jour', () => {
    const traces = new Map([
      ['2030-01-02', [trace('fictaDecisio'), trace('fictaDecisio')]],
      ['2030-01-01', [trace('fictaDecisio'), trace('certaDecisio', false)]],
    ]);
    expect(listDisagreeingDates(traces)).toEqual(new Map([['fictaDecisio', ['2030-01-01', '2030-01-02']]]));
  });
});

describe('traces face au registre', () => {
  it('un même problème dans les deux passes, le même jour : un jour ; option de fidélité autre que do', () => {
    const view = createFixtureDecisions();
    const pending = createTrace('expectansDecisio', 'do', false);
    const fidelity = new Map([
      ['2030-01-02', [pending, trace('fictaDecisio')]],
      ['2030-01-01', [pending]],
    ]);
    const settings = new Map([['2030-01-02', [pending, trace('fictaDecisio')]]]);
    expect(listDecisionTraceProblems(view, { fidelity, settings })).toEqual([
      'décision consultée sans point de décision écrit (DECISION_POINTS_PENDING, ou hors de la phase 2) : expectansDecisio (2 jour(s), premier 2030-01-01)',
      'option rubricae prise par fictaDecisio (passe de fidélité, attendu do) (1 jour(s), premier 2030-01-02)',
    ]);
  });
});

describe('issues d’une trace', () => {
  it('une issue par option du registre ; optionsDisagree suit les issues', () => {
    const view = createFixtureDecisions([FICTA_DECISIO]);
    const missing = { ...createTrace('fictaDecisio'), outcomes: { rubricae: 'Textus secundus' } };
    const extra = { ...createTrace('fictaDecisio'), outcomes: { do: 'a', rubricae: 'b', inventa: 'c' } };
    const inconsistent = { ...createTrace('fictaDecisio'), optionsDisagree: false };
    const settings = new Map([
      ['2030-01-01', [missing]],
      ['2030-01-02', [extra]],
      ['2030-01-03', [inconsistent]],
      ['2030-01-04', [createTrace('fictaDecisio')]],
    ]);
    expect(listDecisionTraceProblems(view, { fidelity: new Map(), settings })).toEqual([
      'issues de la trace (passe des réglages) : fictaDecisio donne rubricae, attendu do, rubricae (1 jour(s), premier 2030-01-01)',
      'issues de la trace (passe des réglages) : fictaDecisio donne do, inventa, rubricae, attendu do, rubricae (1 jour(s), premier 2030-01-02)',
      'optionsDisagree ne suit pas les issues de la trace (passe des réglages) : fictaDecisio (1 jour(s), premier 2030-01-03)',
    ]);
  });
});

describe('jours de désaccord face au registre', () => {
  const none = new Map<string, AppliedDecisionTrace[]>();
  const both = (traces: Map<string, AppliedDecisionTrace[]>) => ({ fidelity: traces, settings: traces });

  it('liste exacte : jours ôtés et hors de l’intervalle laissés de côté', () => {
    const view = createFixtureDecisions([CERTA_DECISIO]);
    const scope = { first: '2030-01-01', last: '2030-12-31', excludedDates: new Set(['2030-01-01']) };
    expect(checkDisagreementDays(view, both(none), scope)).toEqual({ problems: [], warnings: [] });
    expect(checkDisagreementDays(view, both(none), { ...scope, excludedDates: new Set() }).problems).toEqual([
      'jour de disagreesOn où les options de certaDecisio ne divergent pas : 2030-01-01',
    ]);
  });

  it('nombre mesuré : avertissement s’il diffère du registre, seulement sur 2020-2050 entier', () => {
    const counted = { ...FICTA_DECISIO, disagreesOn: { kind: 'measured', expectedCount: 2 } as const };
    const view = createFixtureDecisions([counted]);
    const traces = new Map([['2030-01-01', [trace('fictaDecisio')]]]);
    expect(checkDisagreementDays(view, both(traces), FULL_RANGE)).toEqual({
      problems: [],
      warnings: [
        "fictaDecisio : 1 jour(s) de désaccord mesuré(s), 2 au registre (disagreesOn, measured) : relire l'entrée",
      ],
    });
    const partial = { ...FULL_RANGE, first: '2030-01-01', last: '2030-12-31' };
    expect(checkDisagreementDays(view, both(traces), partial).warnings).toEqual([]);
  });

  it('nombre mesuré : compté sur la passe de fidélité, pas sur celle des réglages', () => {
    const counted = { ...FICTA_DECISIO, disagreesOn: { kind: 'measured', expectedCount: 2 } as const };
    const view = createFixtureDecisions([counted]);
    const fidelity = new Map([
      ['2030-01-01', [trace('fictaDecisio')]],
      ['2030-01-02', [trace('fictaDecisio')]],
    ]);
    const settings = new Map([['2030-01-01', [trace('fictaDecisio')]]]);
    // Fidélité : 2 jours, comme le registre ; réglages : 1 jour. Seul l'avertissement entre passes.
    expect(checkDisagreementDays(view, { fidelity, settings }, FULL_RANGE)).toEqual({
      problems: [],
      warnings: [
        "fictaDecisio : jours de désaccord différents sous current (d'autres réglages changent le chemin) : current seulement aucun ; divinum-officium seulement 1 jour(s), premier 2030-01-02",
      ],
    });
  });

  it('contrôle sur la passe de fidélité ; jours propres à une passe : avertissement', () => {
    const view = createFixtureDecisions([CERTA_DECISIO]);
    const scope = { first: '2030-01-01', last: '2030-12-31', excludedDates: new Set<string>() };
    const fidelity = new Map([['2030-01-01', [trace('certaDecisio')]]]);
    const settings = new Map([['2030-01-05', [trace('certaDecisio')]]]);
    expect(checkDisagreementDays(view, { fidelity, settings }, scope)).toEqual({
      problems: [],
      warnings: [
        "certaDecisio : jours de désaccord différents sous current (d'autres réglages changent le chemin) : current seulement 1 jour(s), premier 2030-01-05 ; divinum-officium seulement 1 jour(s), premier 2030-01-01",
      ],
    });
    expect(checkDisagreementDays(view, { fidelity: settings, settings: fidelity }, scope).problems).toEqual([
      'jour de disagreesOn où les options de certaDecisio ne divergent pas : 2030-01-01',
      'jour où les options de certaDecisio divergent, absent de disagreesOn : 2030-01-05',
    ]);
  });

  it('jour propre à une passe mais ôté : aucun avertissement', () => {
    const view = createFixtureDecisions([CERTA_DECISIO]);
    const scope = { first: '2030-01-01', last: '2030-12-31', excludedDates: new Set(['2030-01-05']) };
    const fidelity = new Map([['2030-01-01', [trace('certaDecisio')]]]);
    const settings = new Map([
      ['2030-01-01', [trace('certaDecisio')]],
      ['2030-01-05', [trace('certaDecisio')]],
    ]);
    expect(checkDisagreementDays(view, { fidelity, settings }, scope)).toEqual({
      problems: [],
      warnings: [],
    });
    expect(checkDisagreementDays(view, { fidelity: settings, settings: fidelity }, scope)).toEqual({
      problems: [],
      warnings: [],
    });
  });

  it('disagreesOn null : une divergence dans l’une ou l’autre passe est un problème', () => {
    const view = createFixtureDecisions([CONFIRMATIO]);
    const traces = new Map([['2030-01-02', [trace('confirmatio')]]]);
    const expected = [
      'options de confirmatio divergentes alors que disagreesOn est null : 1 jour(s), premier 2030-01-02',
    ];
    expect(checkDisagreementDays(view, { fidelity: none, settings: traces }, FULL_RANGE).problems).toEqual(
      expected,
    );
    expect(checkDisagreementDays(view, { fidelity: traces, settings: none }, FULL_RANGE).problems).toEqual(
      expected,
    );
    expect(checkDisagreementDays(view, both(traces), FULL_RANGE).problems).toEqual(expected);
  });

  it('disagreesOn null : une divergence un jour ôté seulement n’est pas un problème', () => {
    const view = createFixtureDecisions([CONFIRMATIO]);
    const traces = new Map([['2030-01-02', [trace('confirmatio')]]]);
    const scope = { ...FULL_RANGE, excludedDates: new Set(['2030-01-02']) };
    expect(checkDisagreementDays(view, { fidelity: none, settings: traces }, scope).problems).toEqual([]);
    expect(checkDisagreementDays(view, { fidelity: traces, settings: none }, scope).problems).toEqual([]);
  });
});

/** Points de décision écrits au lot P09 (calendrier : transferts, temporal, sanctoral). */
const P09_DECISION_POINTS = [
  'holyNamePlacement',
  'leapYearFeasts',
  'twentyThreeSundaysAfterPentecost',
  'septemberEmberDays',
  'annunciationAndJosephAfterEaster',
  'transferArrivalDayCommemorations',
  'lordsFeastOnSundayCommemoration',
  'carmelOnSaturday',
  'purificationOnPreLentSunday',
  'allSoulsOnSunday',
  'vigilsOmitted',
  'missionSundayCollect',
] as const;

/** Points de décision écrits au lot P11 (commémoraisons). */
const P11_DECISION_POINTS = [
  'seasonCommemoration',
  'rogationsGreaterLitanies',
  'commemorationOrder',
  'commemorationCountLowerClasses',
  'massCommemorationLimitChoice',
] as const;

/** Points de décision écrits au lot P12 (rangs de la messe, couronnement, plan de la messe). */
const P12_DECISION_POINTS = [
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
] as const;

/**
 * Points de décision écrits au lot P13 : conditions des textes (confirmation, `disagreesOn` nul) ; à la
 * relecture, second tour, deux de plus : `coronationOnMissionSunday` (latent, aucun jour en 2020-2050)
 * et `secretPostcommunionCommemorations` (désaccord, 4 jours).
 */
const P13_DECISION_POINTS = [
  'nonRubrica1960Condition',
  'coronationOnMissionSunday',
  'secretPostcommunionCommemorations',
] as const;

/** Points de décision écrits au lot P14 (couleur ; quatre de plus à sa relecture). */
const P14_DECISION_POINTS = [
  'roseVestments',
  'dayColorSource',
  'triduumOfficeColor',
  'easterVigilMassColor',
  'pentecostVigilOfficeColor',
  'sacredHeartColor',
  'dedicationFeasts',
  'trinityAndCorpusChristiColor',
] as const;

/** Points de décision écrits au lot P10 (occurrence, préséance, classe). */
const P10_DECISION_POINTS = [
  'holyNameSundayJanuary5Commemoration',
  'saturdayJanuary12Office',
  'saturdayOfOurLadyInChristmastide',
  'christmasOctaveSundayCommemoration',
  'holyFamilyJanuary13Sunday',
  'lordsFeastsList',
  'immaculateOnAdventSunday',
  'ascensionVigilMassRank',
  'saturdayOfficeClass',
] as const;

describe('registre du moteur vu par la comparaison', () => {
  it('85 décisions ; quarante-neuf points de décision aux lots P09 à P14, un en phase 3 : les 35 à disagreesOn non nul sont mesurées', () => {
    expect(ENGINE_DECISION_REGISTER.size).toBe(85);
    const written = [...ENGINE_DECISION_REGISTER.values()].filter((item) => item.hasDecisionPoint);
    expect(written.map((item) => item.id).sort()).toEqual(
      [
        ...P09_DECISION_POINTS,
        ...P10_DECISION_POINTS,
        ...P11_DECISION_POINTS,
        ...P12_DECISION_POINTS,
        ...P13_DECISION_POINTS,
        ...P14_DECISION_POINTS,
        ...DECISION_POINTS_OUTSIDE_PHASE_2,
      ].sort(),
    );
    const measurement = measureDecisionDisagreements(ENGINE_DECISION_REGISTER, new Map(), []);
    expect(Object.keys(measurement.counts).sort()).toEqual(
      [
        'annunciationAndJosephAfterEaster',
        'ascensionVigilMassRank',
        'christmasOctaveSundayCommemoration',
        'commemorationCountLowerClasses',
        'commemorationOrder',
        'coronationOnMissionSunday',
        'holyNameSundayJanuary5Commemoration',
        'lordsFeastsList',
        'massCommemorationLimitChoice',
        'missionSundayCollect',
        'rogationsGreaterLitanies',
        'saturdayJanuary12Office',
        'seasonCommemoration',
        'secretPostcommunionCommemorations',
        ...P12_DECISION_POINTS,
        'roseVestments',
        'dayColorSource',
        'triduumOfficeColor',
        'easterVigilMassColor',
        'pentecostVigilOfficeColor',
        'sacredHeartColor',
        'dedicationFeasts',
        'trinityAndCorpusChristiColor',
        ...DECISION_POINTS_OUTSIDE_PHASE_2,
      ].sort(),
    );
    expect(measurement.unmeasured).toEqual([]);
  });

  it('décisions des heures (lot L7) : point écrit, mais jamais consulté par le calendrier ni par la messe', () => {
    for (const id of DECISION_POINTS_OF_THE_HOURS) {
      expect(ENGINE_DECISION_REGISTER.get(id)?.hasDecisionPoint, id).toBe(false);
    }
  });

  it('--decision : refusé tant que le point de décision n’est pas écrit, ou s’il ne joue que dans les heures', () => {
    // Entrée de la phase 5 : pas de point de décision avant son lot.
    expect(describeDecisionOptionProblem(ENGINE_DECISION_REGISTER, 'january12Scripture', 'do')).toBe(
      "january12Scripture n'a pas encore de point de décision dans le moteur : l'option n'aurait aucun effet",
    );
    expect(
      describeDecisionOptionProblem(
        ENGINE_DECISION_REGISTER,
        'septemberEmberUnderMatthew',
        'laudes-and-vespers',
      ),
    ).toBe(
      "septemberEmberUnderMatthew ne joue que dans les heures de l'office : l'option ne changerait ni le calendrier ni la messe",
    );
    expect(
      describeDecisionOptionProblem(ENGINE_DECISION_REGISTER, 'roseVestments', 'violet-or-rose'),
    ).toBeNull();
    expect(describeDecisionOptionProblem(createFixtureDecisions(), 'fictaDecisio', 'do')).toBeNull();
  });

  it('politiques de la comparaison : celles du moteur', () => {
    expect([...RUBRIC_POLICIES].sort()).toEqual([...RUBRIC_POLICY_IDS].sort());
  });
});
