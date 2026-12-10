// Classement des écarts de la comparaison liturgique (ADR 0008, section 8.7).
import { describe, expect, it } from 'vitest';
import type { UnitOutcome } from '../../src/liturgy/compare-days.ts';
import {
  applyLiturgyClassifications,
  liturgyClassificationsFileSchema,
  recordComparableValue,
  type LiturgyClassification,
} from '../../src/liturgy/liturgy-classifications.ts';
import { computeTextFingerprint } from '../../src/liturgy/normalize-liturgy.ts';

const WINNER_DIFFERENCE: UnitOutcome = {
  unit: '2030-05-01|horas|winner',
  family: 'horas.winner',
  status: 'different',
  referenceValue: 'Sancti/99-01',
  vigiliaValue: 'Sancti/99-02',
};

function createClassification(overrides: Partial<LiturgyClassification> = {}): LiturgyClassification {
  return {
    category: 'documented-choice',
    reason: 'raison factice',
    evidence: ['Fichier factice, l. 1'],
    vigiliaValue: 'Sancti/99-02',
    referenceValue: 'Sancti/99-01',
    ...overrides,
  };
}

describe('schéma du fichier', () => {
  it('accepte un objet vide et un classement valide', () => {
    expect(liturgyClassificationsFileSchema.safeParse({}).success).toBe(true);
    const file = { '2030-05-01|horas|winner': createClassification({ decisionId: 'occurrenceTable' }) };
    expect(liturgyClassificationsFileSchema.safeParse(file).success).toBe(true);
  });

  it('refuse une unité inconnue, une catégorie inconnue, la raison réservée de la garde R1', () => {
    const cases = [
      { '2030-05-01|horas|gloria': createClassification() },
      { '2030-05-01|horas|winner': { ...createClassification(), category: 'autre' } },
      { '2030-05-01|horas|winner': createClassification({ reason: 'r1-pending-temporal-substitutions' }) },
      { '2030-05-01|horas|winner': createClassification({ evidence: [] }) },
    ];
    for (const file of cases) expect(liturgyClassificationsFileSchema.safeParse(file).success).toBe(false);
  });

  it('exige un texte des propres en empreinte, jamais en clair', () => {
    const unit = '2030-05-01|missa:1|propers.Introitus';
    const fingerprint = computeTextFingerprint('Textus.\n');
    const clear = {
      [unit]: createClassification({ vigiliaValue: 'Textus.\n', referenceValue: fingerprint }),
    };
    const hashed = { [unit]: createClassification({ vigiliaValue: null, referenceValue: fingerprint }) };
    expect(liturgyClassificationsFileSchema.safeParse(clear).success).toBe(false);
    expect(liturgyClassificationsFileSchema.safeParse(hashed).success).toBe(true);
  });
});

describe('recordComparableValue', () => {
  it('rend l’empreinte d’un texte des propres, la valeur sinon', () => {
    expect(recordComparableValue('missa.propers.Introitus', 'Textus.\n')).toBe(
      computeTextFingerprint('Textus.\n'),
    );
    expect(recordComparableValue('missa.propers.Introitus', null)).toBeNull();
    expect(recordComparableValue('horas.winner', 'Sancti/99-01')).toBe('Sancti/99-01');
  });
});

describe('applyLiturgyClassifications', () => {
  const never = () => null;

  it('classe un écart dont les valeurs sont celles du classement', () => {
    const result = applyLiturgyClassifications(
      [WINNER_DIFFERENCE],
      { [WINNER_DIFFERENCE.unit]: createClassification() },
      never,
    );
    expect(result.differences[0]).toMatchObject({ category: 'documented-choice', isAutomatic: false });
    expect(result.stale).toEqual([]);
  });

  it('un classement dont les valeurs ont changé est périmé, et l’écart reste non classé', () => {
    const classifications = {
      [WINNER_DIFFERENCE.unit]: createClassification({ vigiliaValue: 'Sancti/99-03' }),
    };
    const result = applyLiturgyClassifications([WINNER_DIFFERENCE], classifications, never);
    expect(result.differences[0]?.category).toBe('unclassified');
    expect(result.stale).toEqual([{ unit: WINNER_DIFFERENCE.unit, reason: 'values-changed' }]);
  });

  it('un classement sans écart est périmé', () => {
    const result = applyLiturgyClassifications(
      [],
      { [WINNER_DIFFERENCE.unit]: createClassification() },
      never,
    );
    expect(result.stale).toEqual([{ unit: WINNER_DIFFERENCE.unit, reason: 'no-longer-different' }]);
    expect(result.skipped).toEqual([]);
  });

  it('un classement d’un jour ôté de la comparaison est laissé de côté, pas périmé', () => {
    const other = '2030-05-02|missa:1|winner';
    const classifications = {
      [WINNER_DIFFERENCE.unit]: createClassification(),
      [other]: createClassification(),
    };
    const result = applyLiturgyClassifications([], classifications, never, new Set(['2030-05-01']));
    expect(result.skipped).toEqual([WINNER_DIFFERENCE.unit]);
    expect(result.stale).toEqual([{ unit: other, reason: 'no-longer-different' }]);
  });

  it('le classement automatique ne joue que sans classement écrit', () => {
    const automatic = () => ({ category: 'vigilia-bug' as const, reason: 'auto', evidence: ['l. 1'] });
    const result = applyLiturgyClassifications([WINNER_DIFFERENCE], {}, automatic);
    expect(result.differences[0]).toMatchObject({ category: 'vigilia-bug', isAutomatic: true });
    const written = applyLiturgyClassifications(
      [WINNER_DIFFERENCE],
      { [WINNER_DIFFERENCE.unit]: createClassification({ vigiliaValue: 'Sancti/99-03' }) },
      automatic,
    );
    expect(written.differences[0]?.category).toBe('unclassified');
  });

  it('compare un texte des propres par son empreinte', () => {
    const outcome: UnitOutcome = {
      unit: '2030-05-01|missa:1|propers.Introitus',
      family: 'missa.propers.Introitus',
      status: 'different',
      referenceValue: 'Textus.\n',
      vigiliaValue: 'Alter.\n',
    };
    const classification = createClassification({
      referenceValue: computeTextFingerprint('Textus.\n'),
      vigiliaValue: computeTextFingerprint('Alter.\n'),
    });
    const result = applyLiturgyClassifications([outcome], { [outcome.unit]: classification }, never);
    expect(result.differences[0]?.category).toBe('documented-choice');
  });
});
