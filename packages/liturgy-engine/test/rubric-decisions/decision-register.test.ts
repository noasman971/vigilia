// Méta-tests du registre des décisions de rubriques (ADR 0008, section 7.4, point 3), sans I/O. Le
// méta-test qui compare le registre du moteur à docs/decisions-rubriques.md est dans tools/reference
// (test/liturgy/decision-register-files.test.ts) : il lit des fichiers.
import { describe, expect, it } from 'vitest';
import { RUBRIC_SOURCES, type RubricCitation } from '../../src/explanation/citations.ts';
import {
  DECISION_POINTS_OF_THE_HOURS,
  DECISION_POINTS_OUTSIDE_PHASE_2,
  DECISION_POINTS_PENDING,
  hasDecisionPoint,
  isDecisionOfTheHours,
} from '../../src/rubric-decisions/decision-points-pending.ts';
import {
  findRubricDecision,
  getRubricDecision,
  isRubricDecisionId,
  listRubricDecisionOptions,
  RUBRIC_DECISION_IDS,
  RUBRIC_DECISIONS,
  type RubricDecisionId,
} from '../../src/rubric-decisions/decision-register.ts';
import type { DaySet, RubricDecision } from '../../src/rubric-decisions/decision-types.ts';

const DECISIONS: readonly RubricDecision[] = RUBRIC_DECISIONS;

/** Groupe attendu selon la phase (sections du registre). */
const GROUPS_OUTSIDE_PHASE_2 = {
  3: 'display-phase-3',
  5: 'office-phase-5',
  'out-of-phase': 'out-of-phase',
  local: 'local',
} as const;

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (match === null) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const lengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= lengths[month - 1]!;
}

function listDaySetProblems(id: string, name: string, set: DaySet): string[] {
  if (set.kind === 'measured') {
    const count = set.expectedCount;
    return count === null || (Number.isInteger(count) && count >= 0)
      ? []
      : [`${id}.${name} : nombre invalide`];
  }
  const problems = set.dates
    .filter((date) => !isCalendarDate(date) || date < '2020-01-01' || date > '2050-12-31')
    .map((date) => `${id}.${name} : date hors de 2020-2050 ou invalide (${date})`);
  if (new Set(set.dates).size !== set.dates.length) problems.push(`${id}.${name} : date en double`);
  return problems;
}

function isValidCitation(citation: RubricCitation): boolean {
  const hasNumber = typeof citation.number === 'string' && citation.number.length > 0;
  const hasPlace = typeof citation.place === 'string' && citation.place.length > 0;
  return RUBRIC_SOURCES.includes(citation.source) && hasNumber !== hasPlace;
}

function count(predicate: (decision: RubricDecision) => boolean): number {
  return DECISIONS.filter(predicate).length;
}

describe('registre : identifiants et options', () => {
  it('85 entrées, identifiants uniques en camelCase', () => {
    expect(DECISIONS).toHaveLength(85);
    expect(new Set(RUBRIC_DECISION_IDS).size).toBe(85);
    for (const id of RUBRIC_DECISION_IDS) expect(id).toMatch(/^[a-z][A-Za-z0-9]*$/u);
  });

  it('recherche par identifiant', () => {
    expect(isRubricDecisionId('massPrecedenceRanks')).toBe(true);
    expect(isRubricDecisionId('occurrenceTable')).toBe(false);
    expect(findRubricDecision('occurrenceTable')).toBeNull();
    expect(getRubricDecision('roseVestments').group).toBe('color');
  });

  it('option « do » partout, en premier ; identifiants d’options en minuscules et tirets', () => {
    for (const decision of DECISIONS) {
      expect(decision.doOption).toBe('do');
      expect(listRubricDecisionOptions(decision)[0]).toBe('do');
      for (const option of listRubricDecisionOptions(decision)) expect(option).toMatch(/^[a-z][a-z0-9-]*$/u);
    }
  });

  it('nombre d’options selon la sorte et la phase (conventions du registre, « Sortes »)', () => {
    for (const decision of DECISIONS) {
      const options = listRubricDecisionOptions(decision).length;
      if (decision.kind === 'confirmation') expect(options, decision.id).toBe(1);
      else if (decision.phase === 2 && (decision.kind === 'disagreement' || decision.kind === 'latent')) {
        expect(options, decision.id).toBeGreaterThanOrEqual(2);
      } else expect(options, decision.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('groupe cohérent avec la phase', () => {
    for (const decision of DECISIONS) {
      const expected =
        decision.phase === 2
          ? ['calendar', 'commemorations', 'mass', 'color', 'text']
          : [GROUPS_OUTSIDE_PHASE_2[decision.phase]];
      expect(expected, decision.id).toContain(decision.group);
    }
  });
});

describe('registre : lectures et états (politique A)', () => {
  it('writtenRubricsOption est une option ou null ; non nulle si et seulement si la lecture est explicite', () => {
    for (const decision of DECISIONS) {
      const written = decision.writtenRubricsOption;
      if (written !== null) expect(listRubricDecisionOptions(decision), decision.id).toContain(written);
      expect(written !== null, decision.id).toBe(decision.readingIsExplicit);
    }
  });

  it('état : provisional avec writtenRubricsOption si la lecture est explicite, pending sinon, tant que le propriétaire n’a pas répondu', () => {
    for (const decision of DECISIONS) {
      const { status } = decision;
      if (status.state === 'decided') {
        expect(listRubricDecisionOptions(decision), decision.id).toContain(status.option);
        expect(status.decidedOn, decision.id).toSatisfy(isCalendarDate);
      } else if (status.state === 'provisional') {
        expect(decision.readingIsExplicit, decision.id).toBe(true);
        expect(status.option, decision.id).toBe(decision.writtenRubricsOption);
      } else expect(decision.readingIsExplicit, decision.id).toBe(false);
    }
  });

  it('disagreesOn nul si et seulement si confirmation, une seule option, ou point hors de la phase 2 pas écrit', () => {
    for (const decision of DECISIONS) {
      const hasNoChoice =
        decision.kind === 'confirmation' ||
        listRubricDecisionOptions(decision).length === 1 ||
        (decision.phase !== 2 && !hasDecisionPoint(decision.id as RubricDecisionId));
      expect(decision.disagreesOn === null, decision.id).toBe(hasNoChoice);
    }
  });

  it('jours : dates réelles de 2020-2050, sans double ; nombres attendus entiers', () => {
    const problems = DECISIONS.flatMap((decision) => [
      ...listDaySetProblems(decision.id, 'appliesOn', decision.appliesOn),
      ...(decision.disagreesOn === null
        ? []
        : listDaySetProblems(decision.id, 'disagreesOn', decision.disagreesOn)),
    ]);
    expect(problems).toEqual([]);
  });

  it('règles citées : une source connue, un numéro ou un repère ; lignes de DO nommées', () => {
    for (const decision of DECISIONS) {
      const citations = [
        ...decision.rules,
        ...Object.values(decision.options).flatMap((option) => option.rules),
      ];
      for (const citation of citations) expect(isValidCitation(citation), decision.id).toBe(true);
      for (const source of decision.doSource) expect(source.file, decision.id).not.toBe('');
    }
  });
});

describe('registre : comptes attendus (ADR 0008, section 7.6 ; changent sur réponse du propriétaire ou question nouvelle)', () => {
  it('writtenRubricsOption : autre que do 22, do 14, nulle 49', () => {
    expect(count((d) => d.writtenRubricsOption !== null && d.writtenRubricsOption !== 'do')).toBe(22);
    expect(count((d) => d.writtenRubricsOption === 'do')).toBe(14);
    expect(count((d) => d.writtenRubricsOption === null)).toBe(49);
  });

  it('états : provisional 36, pending 49, decided 0', () => {
    expect(count((d) => d.status.state === 'provisional')).toBe(36);
    expect(count((d) => d.status.state === 'pending')).toBe(49);
    expect(count((d) => d.status.state === 'decided')).toBe(0);
  });

  it('disagreesOn : dates 22, mesuré 29, nul 34', () => {
    expect(count((d) => d.disagreesOn?.kind === 'dates')).toBe(22);
    expect(count((d) => d.disagreesOn?.kind === 'measured')).toBe(29);
    expect(count((d) => d.disagreesOn === null)).toBe(34);
  });

  it('phases : 49 entrées de la phase 2, 22 de la phase 5, 10 de la phase 3, 2 hors phase, 2 locales', () => {
    expect(count((d) => d.phase === 2)).toBe(49);
    expect(count((d) => d.phase === 5)).toBe(22);
    expect(count((d) => d.phase === 3)).toBe(10);
    expect(count((d) => d.phase === 'out-of-phase')).toBe(2);
    expect(count((d) => d.phase === 'local')).toBe(2);
  });
});

describe('points de décision en attente', () => {
  it('DECISION_POINTS_PENDING : décisions de la phase 2, sans double', () => {
    expect(new Set(DECISION_POINTS_PENDING).size).toBe(DECISION_POINTS_PENDING.length);
    for (const id of DECISION_POINTS_PENDING) expect(getRubricDecision(id).phase, id).toBe(2);
  });

  it('DECISION_POINTS_OUTSIDE_PHASE_2 : l’encensement de l’ordinaire, seul', () => {
    expect(DECISION_POINTS_OUTSIDE_PHASE_2).toEqual(['lowMassIncensation']);
    for (const id of DECISION_POINTS_OUTSIDE_PHASE_2) expect(getRubricDecision(id).phase, id).toBe(3);
  });

  it('DECISION_POINTS_OF_THE_HOURS : décisions de la phase 5, sans double, jamais dans les autres listes', () => {
    expect(new Set(DECISION_POINTS_OF_THE_HOURS).size).toBe(DECISION_POINTS_OF_THE_HOURS.length);
    for (const id of DECISION_POINTS_OF_THE_HOURS) {
      expect(getRubricDecision(id).phase, id).toBe(5);
      expect(isDecisionOfTheHours(id), id).toBe(true);
      expect(DECISION_POINTS_OUTSIDE_PHASE_2, id).not.toContain(id);
    }
    expect(isDecisionOfTheHours('seasonCommemoration')).toBe(false);
  });

  it('hasDecisionPoint : phase 2 et hors de la liste, ou point écrit hors de la phase 2', () => {
    for (const id of RUBRIC_DECISION_IDS) {
      const isPhase2Point = getRubricDecision(id).phase === 2 && !DECISION_POINTS_PENDING.includes(id);
      const isWrittenElsewhere = DECISION_POINTS_OUTSIDE_PHASE_2.includes(id) || isDecisionOfTheHours(id);
      const expected = isPhase2Point || isWrittenElsewhere;
      expect(hasDecisionPoint(id), id).toBe(expected);
    }
    expect(hasDecisionPoint('sungMassCommemorations')).toBe(false);
    expect(hasDecisionPoint('leoninePrayers')).toBe(false);
  });
});
