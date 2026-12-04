// Tests repris de socle-liturgique/test/socle.test.ts : ils n'ont besoin d'aucune base.
import { describe, expect, test } from 'vitest';
import { DEFAULT_RUBRICS_VERSION, evaluateCondition, processConditionalLines } from '../src/index.ts';

describe('evaluateCondition', () => {
  test('1960 oui, autres rites non, jour inconnu', () => {
    expect(evaluateCondition('rubrica 196')).toBe(true);
    expect(evaluateCondition('rubrica 1570 aut rubrica 1960')).toBe(true);
    expect(evaluateCondition('rubrica cisterciensis')).toBe(false);
    expect(evaluateCondition('nisi rubrica 196')).toBe(false);
    expect(evaluateCondition('communi Summorum Pontificum')).toBe(true);
    expect(evaluateCondition('tempore paschali')).toBe(null);
    expect(evaluateCondition('tempore paschali', { subjects: { tempore: 'Octava Paschæ' } })).toBe(true);
  });

  test('version des rubriques : 1960 par défaut, ou celle du contexte', () => {
    expect(DEFAULT_RUBRICS_VERSION).toBe('Rubrics 1960 - 1960');
    expect(evaluateCondition('rubrica tridentina')).toBe(false);
    expect(evaluateCondition('rubrica tridentina', { rubricsVersion: 'Tridentine - 1570' })).toBe(true);
  });
});

describe('processConditionalLines', () => {
  test('« sed rubrica » remplace la ligne précédente', () => {
    expect(processConditionalLines(['ancien', '(sed rubrica 196)', 'nouveau']).lines).toEqual(['nouveau']);
    expect(processConditionalLines(['ancien', '(sed rubrica cisterciensis)', 'autre', 'fin']).lines).toEqual([
      'ancien',
      'fin',
    ]);
  });

  test('une condition qui dépend du jour garde le texte pour l’app', () => {
    const result = processConditionalLines(['ancien', '(sed tempore paschali)', 'nouveau']);
    expect(result.isDayDependent).toBe(true);
    expect(processConditionalLines(['ancien', '(sed rubrica 196)', 'nouveau']).isDayDependent).toBe(false);
  });
});
