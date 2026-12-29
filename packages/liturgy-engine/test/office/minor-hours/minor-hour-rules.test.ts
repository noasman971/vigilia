// Numéros du Code que citent les règles des petites heures et de Complies. Écrits à la main d'après l'aide de Divinum
// Officium (« Breviary 1960.html », n. 158-177 et 244-245), pas recopiés du catalogue ; à vérifier (Q-E1). Leurs lignes de
// DO : `tools/reference/test-oracle/minor-hour-rule-citations.test.ts`.
import { describe, expect, test } from 'vitest';
import { MINOR_HOUR_RULES } from '../../../src/explanation/rule-catalogue-office-minor-hours.ts';

const readNumbers = (ruleId: keyof typeof MINOR_HOUR_RULES) =>
  MINOR_HOUR_RULES[ruleId].citations.map(({ number }) => number);

describe('numéros du Code', () => {
  test.each([
    ['minorhour.weekday-psalms'],
    ['minorhour.psalter-antiphon'],
    ['minorhour.season-antiphon'],
    ['minorhour.paschal-antiphon'],
    ['compline.weekday-psalms'],
  ] as const)('%s sert aussi à une férie : n. 171', (ruleId) => {
    expect(readNumbers(ruleId)).toContain('171');
  });

  test('petites heures de la férie : jamais l’office du dimanche (n. 166), sauf Complies du samedi (n. 166b)', () => {
    expect(readNumbers('minorhour.weekday-psalms')).toEqual(['168', '169', '171', '175']);
    expect(readNumbers('compline.weekday-psalms')).toEqual(['166', '169', '171']);
  });

  test('répons bref : d’où il vient (n. 244), pas comment il se dit (n. 245)', () => {
    expect(readNumbers('minorhour.season-responsory')).toEqual(['244']);
    expect(readNumbers('minorhour.proper-responsory')).toEqual(['244']);
    expect(readNumbers('minorhour.proper-responsory-and-versicle')).toEqual(['244']);
  });
});
