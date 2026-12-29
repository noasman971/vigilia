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

const CISTERCIAN_1951 = 'Monastic Tridentinum Cisterciensis 1951';
const MONASTIC_1963 = 'Monastic - 1963';
const MONASTIC_BARROUX = 'Monastic - 1963 - Barroux';
const TRIDENTINE_1570 = 'Tridentine - 1570';

/**
 * Formes de conditions des six gabarits des heures (horas/Ordinarium), sur des lignes factices. Résultats
 * attendus : ceux de `process_conditional_lines` de Divinum Officium, exécuté sur ces mêmes lignes le
 * 24 décembre 2026 (Perl de Git, commit épinglé, sujets du jour imposés).
 */
const HOUR_TEMPLATE_FORMS: ReadonlyArray<
  readonly [
    name: string,
    lines: string[],
    version: string,
    subjects: Record<string, string>,
    expected: string[],
  ]
> = [
  [
    'omittitur vrai : ôte le bloc, et les lignes vides avant lui',
    ['a', '', 'b', 'c', '(sed rubrica 196 aut rubrica 1955 omittitur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd'],
  ],
  [
    'omittitur faux : garde le bloc',
    ['a', '', 'b', 'c', '(sed rubrica cisterciensis omittitur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', '', 'b', 'c', 'd'],
  ],
  [
    'omittitur : « _ » seul ferme un bloc',
    ['a', 'b', '_', 'c', '(rubrica 196 omittitur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'b', 'd'],
  ],
  [
    'omittitur après une ligne vide : rien que les lignes vides',
    ['a', 'b', '', '(rubrica 196 omittitur)', 'c'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'b', 'c'],
  ],
  [
    'omittitur vrai : ôte toutes les lignes vides avant le bloc, « _ » compris',
    ['a', '', '_', '', 'b', '(sed rubrica 196 omittitur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd'],
  ],
  [
    'deinde dicuntur, puis omittuntur vrai : ôte jusqu’au « deinde »',
    ['a', '(deinde dicuntur)', 'b', '', 'c', '(sed rubrica 196 aut rubrica 1955 omittuntur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd'],
  ],
  [
    'deinde dicuntur, puis omittuntur faux',
    ['a', '(deinde dicuntur)', 'b', '', 'c', '(sed rubrica 196 aut rubrica 1955 omittuntur)', 'd'],
    TRIDENTINE_1570,
    {},
    ['a', 'b', '', 'c', 'd'],
  ],
  [
    'omittuntur sans borne : ôte tout ce qui précède',
    ['a', '', 'b', '(sed rubrica 196 omittuntur)', 'c'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['c'],
  ],
  [
    'deinde dicitur : la borne arrête omittitur',
    ['a', 'b', '(deinde dicitur)', 'c', '(sed rubrica 196 omittitur)', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'b', 'd'],
  ],
  [
    'sed … dicitur vrai : remplace une ligne',
    ['a', 'b', '(sed rubrica 196 dicitur)', 'c', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'c', 'd'],
  ],
  [
    'sed … dicitur faux : saute une ligne',
    ['a', 'b', '(sed rubrica 196 dicitur)', 'c', 'd'],
    TRIDENTINE_1570,
    {},
    ['a', 'b', 'd'],
  ],
  [
    'loco hujus versus dicitur vrai : remplace le bloc',
    ['a', '', 'b', 'c', '(sed rubrica 196 loco hujus versus dicitur)', 'd', 'e', '', 'f'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd', 'e', '', 'f'],
  ],
  [
    'loco hujus versus dicitur faux : saute jusqu’à la ligne vide',
    ['a', '', 'b', 'c', '(sed rubrica 196 loco hujus versus dicitur)', 'd', 'e', '', 'f'],
    TRIDENTINE_1570,
    {},
    ['a', '', 'b', 'c', 'f'],
  ],
  [
    'atque dicitur semper : une ligne gardée, rien d’ôté',
    ['a', '(sed rubrica cisterciensis dicitur)', 'b', '(atque dicitur semper)', 'c', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'c', 'd'],
  ],
  [
    'deinde … dicuntur faux, puis atque dicuntur semper : la suite reprend',
    ['a', '(deinde rubrica cisterciensis dicuntur)', 'b', '', 'c', '(atque dicuntur semper)', 'd', '', 'e'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd', '', 'e'],
  ],
  [
    'si … dicuntur faux dans un bloc deinde faux',
    [
      'a',
      '(deinde rubrica cisterciensis dicuntur)',
      'b',
      '(si rubrica 1951 dicuntur)',
      '',
      'c',
      '(atque dicuntur semper)',
      'd',
    ],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'd'],
  ],
  [
    'si … dicuntur vrai dans un bloc deinde vrai',
    [
      'a',
      '(deinde rubrica cisterciensis dicuntur)',
      'b',
      '(si rubrica 1951 dicuntur)',
      '',
      'c',
      '(atque dicuntur semper)',
      'd',
    ],
    CISTERCIAN_1951,
    {},
    ['a', 'b', '', 'c', 'd'],
  ],
  [
    'si … dicuntur, puis numquam omittitur (Prime)',
    [
      'a',
      '(deinde rubrica cisterciensis dicuntur)',
      'b',
      '(si rubrica 1951 dicuntur)',
      '',
      'c',
      '(numquam omittitur)',
      '(atque dicuntur semper)',
      'd',
    ],
    CISTERCIAN_1951,
    { tempore: 'post Pentecosten' },
    ['a', 'b', '', 'c', 'd'],
  ],
  [
    'numquam omittitur : toujours faux, rien d’ôté',
    ['a', '', 'b', '(numquam omittitur)', 'c'],
    DEFAULT_RUBRICS_VERSION,
    { tempore: 'post Pentecosten' },
    ['a', '', 'b', 'c'],
  ],
  [
    'condition devant sa ligne, vraie',
    ['a', '(rubrica 1960) b', 'c'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'b', 'c'],
  ],
  [
    'condition devant sa ligne, fausse : cette ligne seule',
    ['a', '(nisi rubrica 196) b', 'c'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['a', 'c'],
  ],
  [
    '« sed » ôte la ligne retenue avant lui, pas la ligne sautée',
    ['a', '(rubrica cisterciensis)', 'b', '(sed rubrica 196)', 'c', 'd'],
    DEFAULT_RUBRICS_VERSION,
    {},
    ['c', 'd'],
  ],
  [
    '« ^Monastic » : ancré au début de la version',
    ['a', '(sed rubrica ^Monastic)', 'b', 'c'],
    MONASTIC_1963,
    {},
    ['b', 'c'],
  ],
  [
    'nisi : Monastica nisi votiva C12, office du jour',
    ['a', '(sed rubrica Monastica nisi votiva C12 aut rubrica cisterciensis)', 'b', 'c'],
    MONASTIC_1963,
    { votiva: 'Hodie' },
    ['b', 'c'],
  ],
  [
    'nisi : Monastica nisi votiva C12, petit office',
    ['a', '(sed rubrica Monastica nisi votiva C12 aut rubrica cisterciensis)', 'b', 'c'],
    MONASTIC_1963,
    { votiva: 'C12' },
    ['a', 'c'],
  ],
  [
    'et : die Tridui Sacri, le jour même',
    ['a', '', 'b', '(sed rubrica cisterciensis et die Tridui Sacri omittitur)', 'c'],
    CISTERCIAN_1951,
    { die: 'Tridui Sacri in Parasceve' },
    ['a', 'c'],
  ],
  [
    'et : die Tridui Sacri, un autre jour',
    ['a', '', 'b', '(sed rubrica cisterciensis et die Tridui Sacri omittitur)', 'c'],
    CISTERCIAN_1951,
    { die: '' },
    ['a', '', 'b', 'c'],
  ],
  [
    'sujet absent : « Vigilia Paschalis » se lit sur « tempore », vrai',
    ['a', '', 'b', '(sed Vigilia Paschalis omittitur)', 'c'],
    DEFAULT_RUBRICS_VERSION,
    { tempore: 'Vigilia Paschalis' },
    ['a', 'c'],
  ],
  [
    'sujet absent : « Vigilia Paschalis » se lit sur « tempore », faux',
    ['a', '', 'b', '(sed Vigilia Paschalis omittitur)', 'c'],
    DEFAULT_RUBRICS_VERSION,
    { tempore: 'Octava Paschæ' },
    ['a', '', 'b', 'c'],
  ],
  [
    'et sans sujet : « Barroux et post Octavam Paschæ »',
    ['a', '(rubrica Barroux et post Octavam Paschæ)', 'b', 'c'],
    MONASTIC_BARROUX,
    { tempore: 'post Octavam Paschæ' },
    ['a', 'b', 'c'],
  ],
];

describe('processConditionalLines : formes des gabarits des heures', () => {
  test.each(HOUR_TEMPLATE_FORMS)('%s', (_name, lines, rubricsVersion, subjects, expected) => {
    const result = processConditionalLines(lines, { rubricsVersion, subjects });
    expect(result).toEqual({ lines: expected, isDayDependent: false });
  });

  test('« Vigilia Paschalis » sans le jour : réponse inconnue, le texte reste à résoudre', () => {
    const lines = ['a', '', 'b', '(sed Vigilia Paschalis omittitur)', 'c'];
    expect(processConditionalLines(lines)).toEqual({ lines: ['a', '', 'b', 'c'], isDayDependent: true });
  });
});
