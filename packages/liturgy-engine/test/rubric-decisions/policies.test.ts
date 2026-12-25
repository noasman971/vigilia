// Politiques de rubriques et réglages du moteur (ADR 0008, sections 3.5 et 7.2).
import { describe, expect, it } from 'vitest';
import {
  RUBRIC_DECISIONS,
  RUBRIC_DECISION_IDS,
  getRubricDecision,
} from '../../src/rubric-decisions/decision-register.ts';
import type { RubricDecision } from '../../src/rubric-decisions/decision-types.ts';
import {
  describeCurrentOption,
  selectDecisionOption,
  selectPolicyOption,
} from '../../src/rubric-decisions/policies.ts';
import {
  DEFAULT_ENGINE_SETTINGS,
  isRubricPolicyId,
  listEngineSettingsProblems,
  parseEngineSettings,
  type EngineSettings,
} from '../../src/settings.ts';

const DECISIONS: readonly RubricDecision[] = RUBRIC_DECISIONS;

/** Les 22 réglages courants autres que `do` (ADR 0008, section 7.6 ; trois de l'office, lot L7 de la phase 5). */
const CURRENT_OPTIONS_OTHER_THAN_DO = {
  massPrecedenceRanks: 'office-ranks',
  saturdayJanuary12Office: 'saturday-office',
  ascensionVigilMassRank: 'feast',
  missionSundayCollect: 'sub-unica',
  rogationsGreaterLitanies: 'privileged',
  papalCoronationAnniversary: 'configured',
  commemorationOrder: 'precedence-table',
  commemorationCountLowerClasses: 'two',
  massCommemorationLimitChoice: 'first-by-order',
  credoSecondClassFeasts: 'listed-feasts-only',
  credoThirdClassMarianFeasts: 'no-credo',
  adventPreface: 'trinity-or-common',
  prefaceFromCommemoration: 'never',
  roseVestments: 'violet-or-rose',
  dayColorSource: 'office-and-mass',
  triduumOfficeColor: 'violet',
  pentecostVigilOfficeColor: 'white-until-mass',
  dedicationFeasts: 'all-dedications',
  sungMassCommemorations: 'privileged-only',
  sameClassConcurrence: 'preceding-day',
  secondClassFeastBeforeFirstClass: 'nothing-of-day',
  holyWeekAntiphonAlleluia: 'omitted',
};

describe('politiques', () => {
  it('divinum-officium : do partout', () => {
    for (const decision of DECISIONS) expect(selectPolicyOption(decision, 'divinum-officium')).toBe('do');
  });

  it('written-rubrics : writtenRubricsOption, sinon do, quel que soit l’état', () => {
    for (const decision of DECISIONS) {
      expect(selectPolicyOption(decision, 'written-rubrics')).toBe(decision.writtenRubricsOption ?? 'do');
    }
  });

  it('current : option de l’état provisional ou decided, do pour pending', () => {
    for (const decision of DECISIONS) {
      const expected = decision.status.state === 'pending' ? 'do' : decision.status.option;
      expect(selectPolicyOption(decision, 'current'), decision.id).toBe(expected);
      expect(describeCurrentOption(decision)).toBe(expected);
    }
  });

  it('current égale written-rubrics pour chaque entrée non décidée (politique A, ADR 0008, 7.2)', () => {
    for (const decision of DECISIONS.filter((item) => item.status.state !== 'decided')) {
      expect(selectPolicyOption(decision, 'current'), decision.id).toBe(
        selectPolicyOption(decision, 'written-rubrics'),
      );
    }
  });

  it('réglages courants autres que do : les 22 de l’ADR 0008, section 7.6', () => {
    const current = Object.fromEntries(
      DECISIONS.map((decision) => [decision.id, describeCurrentOption(decision)]).filter(
        ([, option]) => option !== 'do',
      ),
    );
    expect(current).toEqual(CURRENT_OPTIONS_OTHER_THAN_DO);
  });
});

describe('option d’une décision avec des réglages', () => {
  it('politique, puis option imposée', () => {
    const settings: EngineSettings = { policy: 'current', overrides: {} };
    expect(selectDecisionOption('massPrecedenceRanks', settings)).toEqual({
      option: 'office-ranks',
      isOverride: false,
    });
    expect(selectDecisionOption('holyNameSundayJanuary5Commemoration', settings).option).toBe('do');
    const forced: EngineSettings = { policy: 'current', overrides: { massPrecedenceRanks: 'do' } };
    expect(selectDecisionOption('massPrecedenceRanks', forced)).toEqual({ option: 'do', isOverride: true });
    expect(selectDecisionOption('roseVestments', forced).option).toBe('violet-or-rose');
  });

  it('option imposée inconnue (réglages non contrôlés) : erreur', () => {
    const settings: EngineSettings = { policy: 'current', overrides: { massPrecedenceRanks: 'rubricae' } };
    expect(() => selectDecisionOption('massPrecedenceRanks', settings)).toThrow(/Option imposée inconnue/u);
  });
});

describe('réglages du moteur', () => {
  it('par défaut : current, aucune option imposée, figés', () => {
    expect(DEFAULT_ENGINE_SETTINGS).toEqual({ policy: 'current', overrides: {} });
    expect(Object.isFrozen(DEFAULT_ENGINE_SETTINGS)).toBe(true);
    expect(parseEngineSettings({})).toEqual(DEFAULT_ENGINE_SETTINGS);
  });

  it('politiques connues', () => {
    expect(isRubricPolicyId('written-rubrics')).toBe(true);
    expect(isRubricPolicyId('rubriques-ecrites')).toBe(false);
  });

  it('contrôle : politique, décision et option inconnues', () => {
    expect(
      listEngineSettingsProblems({
        policy: 'courante',
        overrides: { occurrenceTable: 'do', massPrecedenceRanks: 'rubricae', roseVestments: 'do' },
      }),
    ).toEqual([
      'politique inconnue : « courante » (divinum-officium, written-rubrics, current)',
      'décision inconnue : « occurrenceTable »',
      'option inconnue pour massPrecedenceRanks : « rubricae » (options : do, office-ranks)',
    ]);
    expect(() => parseEngineSettings({ overrides: { occurrenceTable: 'do' } })).toThrow(
      /Réglages du moteur invalides :\n- décision inconnue/u,
    );
  });

  it('réglages contrôlés : politique et options imposées gardées', () => {
    const settings = parseEngineSettings({
      policy: 'divinum-officium',
      overrides: { papalCoronationAnniversary: 'may-18-with-impediments' },
    });
    expect(settings).toEqual({
      policy: 'divinum-officium',
      overrides: { papalCoronationAnniversary: 'may-18-with-impediments' },
    });
    expect(selectDecisionOption('papalCoronationAnniversary', settings).option).toBe(
      'may-18-with-impediments',
    );
    expect(selectDecisionOption('roseVestments', settings).option).toBe('do');
  });

  it('couronnement (lot P12) : jour contrôlé, réglage figé, sans nom (relecture de P13, second tour)', () => {
    const settings = parseEngineSettings({ policy: 'current', papalCoronation: { month: 2, day: 28 } });
    expect(settings.papalCoronation).toEqual({ month: 2, day: 28 });
    expect(Object.isFrozen(settings.papalCoronation)).toBe(true);
    expect(parseEngineSettings({}).papalCoronation).toBeUndefined();
    expect(listEngineSettingsProblems({ papalCoronation: { month: 13, day: 1 } })).toEqual([
      'couronnement : jour invalide (13-1)',
    ]);
    expect(listEngineSettingsProblems({ papalCoronation: { month: 4, day: 31 } })).toEqual([
      'couronnement : jour invalide (4-31)',
    ]);
    // Forme du premier tour (nom dans le réglage du couronnement) : refusée, le nom se donne à part.
    const withName = { month: 4, day: 30, popeName: { accusative: 'Pium', ablative: 'Pio' } };
    expect(listEngineSettingsProblems({ papalCoronation: withName })).toEqual([
      'couronnement : le nom du pape se donne à part (réglage popeName)',
    ]);
  });

  it('couronnement : 29 février refusé (relecture de P12 ; anniversaire des années communes non réglé)', () => {
    expect(listEngineSettingsProblems({ papalCoronation: { month: 2, day: 29 } })).toEqual([
      'couronnement : 29 février refusé (années communes non réglées)',
    ]);
    expect(() => parseEngineSettings({ papalCoronation: { month: 2, day: 29 } })).toThrow(
      /29 février refusé/u,
    );
  });

  it('noms du pape et de l’évêque (relecture de P13, second tour) : deux formes, sans espaces de bord, figés, sans date', () => {
    const PIUS = { accusative: 'Pium', ablative: 'Pio' };
    const PETRUS = { accusative: 'Petrum', ablative: 'Petro' };
    const settings = parseEngineSettings({
      popeName: { accusative: ' Pium ', ablative: 'Pio ' },
      bishopName: { accusative: 'Petrum', ablative: ' Petro' },
    });
    expect(settings.popeName).toEqual(PIUS);
    expect(settings.bishopName).toEqual(PETRUS);
    expect(settings.papalCoronation).toBeUndefined();
    expect(Object.isFrozen(settings.popeName) && Object.isFrozen(settings.bishopName)).toBe(true);
    expect(parseEngineSettings({}).popeName).toBeUndefined();
    expect(parseEngineSettings({}).bishopName).toBeUndefined();
    const problems = (popeName: unknown, bishopName: unknown = PETRUS) =>
      listEngineSettingsProblems({
        popeName: popeName as typeof PIUS,
        bishopName: bishopName as typeof PIUS,
      });
    expect(problems({ accusative: 'Pium', ablative: '  ' })).toEqual(['nom du pape vide (ablative)']);
    expect(problems({ ablative: 'Pio' })).toEqual(['nom du pape vide (accusative)']);
    expect(problems({ accusative: 'Pium\nPio', ablative: 'Pio' })).toEqual([
      'nom du pape sur plusieurs lignes (accusative)',
    ]);
    // Une chaîne (déclinée comme DO) : refusée.
    expect(problems('Pius')).toEqual(['nom du pape attendu sous deux formes (accusative, ablative)']);
    expect(problems(PIUS, { accusative: 'Petrum' })).toEqual(["nom de l'évêque vide (ablative)"]);
  });

  it('chaque décision du registre a une option sous chaque politique', () => {
    for (const id of RUBRIC_DECISION_IDS) {
      for (const policy of ['divinum-officium', 'written-rubrics', 'current'] as const) {
        const { option } = selectDecisionOption(id, { policy, overrides: {} });
        expect(Object.keys(getRubricDecision(id).options)).toContain(option);
      }
    }
  });
});
