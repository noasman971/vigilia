// Clés des heures : noms, valeurs lues, et aucune partie de l'oracle sans clé.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import type { ComparableValue } from '../../src/liturgy/comparable-day.ts';
import { readHoursExpectedCounts } from '../../src/liturgy/hours-expected-counts.ts';
import {
  HOUR_IDS,
  HOUR_KEYS,
  describeHourId,
  findHourKey,
  listUncoveredParts,
  type HourId,
} from '../../src/liturgy/hours-keys.ts';
import {
  HOUR_LIST_PARTS,
  HOUR_TEXT_PARTS,
  ORACLE_HOUR_NAMES,
  type OracleHour,
} from '../../src/liturgy/hours-line.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../../src/liturgy/hours-paths.ts';
import { createHour, createHourContent, createHourState } from './hours-fixtures.ts';

function read(family: string, hour: OracleHour): ComparableValue {
  return findHourKey(family)!.definition.read(hour);
}

describe('familles', () => {
  test('mêmes heures, dans le même ordre, que le moteur', () => {
    expect(HOUR_IDS).toEqual(OFFICE_HOURS);
    expect(ORACLE_HOUR_NAMES.map(describeHourId)).toEqual([...OFFICE_HOURS]);
  });

  test('chaque nom est unique, de la forme hours.<heure>.<clé>, et se retrouve', () => {
    const families = HOUR_KEYS.map(({ family }) => family);
    expect(new Set(families).size).toBe(families.length);
    for (const key of HOUR_KEYS) {
      expect(key.family).toBe(`hours.${key.hour}.${key.definition.key}`);
      expect(findHourKey(key.family)).toBe(key);
    }
    expect(findHourKey('hours.lauds.inconnue')).toBeNull();
    expect(findHourKey('hours.matins.canticle')).toBeNull();
  });

  test('script et text existent pour les huit heures, et disent l’heure entière', () => {
    for (const hour of HOUR_IDS) {
      for (const name of ['script', 'text']) {
        expect(findHourKey(`hours.${hour}.${name}`)!.definition.source).toBe('whole');
      }
    }
  });

  test('prières : une clé partout, sauf à Matines, pour voir aussi celles que Vigilia dirait de trop', () => {
    expect(HOUR_IDS.filter((hour) => findHourKey(`hours.${hour}.preces`) === null)).toEqual(['matins']);
  });
});

describe('README : clés inactives', () => {
  const HOUR_NAMES: Readonly<Record<string, HourId>> = {
    Matines: 'matins',
    Laudes: 'lauds',
    Prime: 'prime',
    Tierce: 'terce',
    Sexte: 'sext',
    None: 'none',
    Vêpres: 'vespers',
    Complies: 'compline',
  };
  const README = readFileSync(join(REPOSITORY_ROOT, 'tools', 'reference', 'README.md'), 'utf8').replace(
    /\s+/gu,
    ' ',
  );
  const { comparedKeys } = readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH);
  const families = HOUR_KEYS.map(({ family }) => family);
  const inactive = families.filter((family) => comparedKeys[family] !== 'active');

  /** Lignes « inactives à Laudes, à Vêpres (4) : `prelude`, `ownConclusion`. » : nombre écrit, et clés nommées. */
  const lines = [
    ...README.matchAll(/- inactives ((?:à \p{L}+(?:, )?)+) \((\d+)\) : ((?:`\w+`(?:, )?)+)\./gu),
  ].map(([, hours, count, keys]) => ({
    count: Number(count),
    families: [...hours!.matchAll(/à (\p{L}+)/gu)].flatMap(([, hour]) =>
      [...keys!.matchAll(/`(\w+)`/gu)].map(([, key]) => `hours.${HOUR_NAMES[hour!]}.${key}`),
    ),
  }));

  test('chacune est nommée, une fois, et le compte est juste', () => {
    expect(lines.flatMap((line) => line.families).sort()).toEqual([...inactive].sort());
    expect(lines.map((line) => line.count)).toEqual(lines.map((line) => line.families.length));
    expect(README).toContain(
      `${families.length - inactive.length} clés actives sur ${families.length}. Des ${inactive.length} autres,`,
    );
  });

  test('prélude et conclusion propre inactives : l’heure entière, qui les contient, est comparée', () => {
    const hours = HOUR_IDS.filter(
      (hour) =>
        inactive.includes(`hours.${hour}.prelude`) || inactive.includes(`hours.${hour}.ownConclusion`),
    );
    for (const hour of hours) {
      expect(inactive).not.toContain(`hours.${hour}.script`);
      expect(inactive).not.toContain(`hours.${hour}.text`);
    }
  });
});

describe('listUncoveredParts', () => {
  test('chaque partie du contenu a une clé dans au moins une heure', () => {
    const parts = new Set(HOUR_KEYS.flatMap(({ definition }) => definition.parts));
    expect(
      [...HOUR_TEXT_PARTS, ...HOUR_LIST_PARTS, 'nocturns', 'lessons'].filter((part) => !parts.has(part)),
    ).toEqual([]);
  });

  test('une partie rendue pour une heure sans clé est signalée, une partie vide non', () => {
    expect(listUncoveredParts(createHour())).toEqual([]);
    const content = createHourContent({ martyrology: 'Textus fictus.', absolutions: ['Absolutio ficta.'] });
    expect(listUncoveredParts(createHour({ content }))).toEqual(['martyrology', 'absolutions']);
  });
});

describe('valeurs', () => {
  test('état : fichiers sans extension, rang en nombre, couleur traduite', () => {
    const state = createHourState({ rank: '2.1', scripture: 'Tempora/Pent99-3.txt', monthWeek: '102-0' });
    const hour = createHour({ state });
    expect(read('hours.lauds.winner', hour)).toBe('Sancti/99-01');
    expect(read('hours.lauds.commune', hour)).toBe('Commune/C99');
    expect(read('hours.lauds.rank', hour)).toBe(2.1);
    expect(read('hours.lauds.color', hour)).toBe('green');
    expect(read('hours.lauds.monthWeek', hour)).toBe('102-0');
    expect(read('hours.matins.scripture', hour)).toBe('Tempora/Pent99-3');
    expect(read('hours.vespers.concurrent', hour)).toBeNull();
    const empty = createHour({ state: createHourState({ rank: null, commune: null }) });
    expect(read('hours.lauds.rank', empty)).toBeNull();
    expect(read('hours.lauds.commune', empty)).toBeNull();
  });

  test('mémoires : identifiants et textes ; null quand oratio n’est pas appelée', () => {
    expect(read('hours.lauds.commemorations', createHour())).toEqual(['Sancti/99-01t']);
    expect(read('hours.lauds.commemorationTexts', createHour())).toEqual(['Commemoratio ficta.\n']);
    const none = createHour({ commemorations: null });
    expect(read('hours.lauds.commemorations', none)).toBeNull();
    expect(read('hours.lauds.commemorationTexts', none)).toBeNull();
  });

  test('parties que Divinum Officium ajoute au gabarit : prélude, litanies, conclusion propre', () => {
    const content = createHourContent({
      prelude: 'Praeludium fictum.',
      litany: 'Litania ficta.',
      ownConclusion: 'Conclusio ficta.',
    });
    const hour = createHour({ content });
    expect(read('hours.lauds.prelude', hour)).toBe('Praeludium fictum.\n');
    expect(read('hours.lauds.litany', hour)).toBe('Litania ficta.\n');
    expect(read('hours.lauds.ownConclusion', hour)).toBe('Conclusio ficta.\n');
    expect(listUncoveredParts(hour)).toEqual([]);
    expect(listUncoveredParts({ ...hour, hour: 'Prima' })).toEqual(['prelude', 'litany', 'ownConclusion']);
  });

  test('Matines : nocturnes, leçons, répons et Te Deum, une place par élément', () => {
    const content = createHourContent({
      nocturns: [
        { psalmody: 'Psalmi primi.', versicle: null },
        { psalmody: 'Psalmi secundi.', versicle: 'Versus secundus.' },
      ],
      lessons: [
        { number: 1, lesson: 'Lectio prima ficta.', responsory: 'Responsorium fictum.', hasTeDeum: false },
        { number: 2, lesson: 'Lectio secunda ficta.', responsory: null, hasTeDeum: true },
      ],
    });
    const hour = createHour({ hour: 'Matutinum', content });
    expect(read('hours.matins.nocturns', hour)).toEqual([
      'Psalmi primi.\n',
      '',
      'Psalmi secundi.\n',
      'Versus secundus.\n',
    ]);
    expect(read('hours.matins.lessons', hour)).toEqual(['Lectio prima ficta.\n', 'Lectio secunda ficta.\n']);
    expect(read('hours.matins.responsories', hour)).toEqual(['Responsorium fictum.\n', '']);
    expect(read('hours.matins.teDeum', hour)).toBe(true);
    expect(read('hours.matins.teDeum', createHour({ hour: 'Matutinum' }))).toBeNull();
  });

  test('appel de psaume : les espaces que le tableau du psautier y laisse ne comptent pas', () => {
    const lines = 'Ant. Ficta.\n&psalm(- 26,7,14)\n&psalm( 27)\n&psalm(28) &psalm( 29)';
    const expected = 'Ant. Ficta.\n&psalm(-26,7,14)\n&psalm(27)\n&psalm(28) &psalm( 29)\n';
    const [section] = createHour().sections;
    const content = createHourContent({ psalmody: lines });
    const hour = createHour({ content, sections: [{ ...section!, script: lines }] });
    expect(read('hours.lauds.psalmody', hour)).toBe(expected);
    expect(read('hours.lauds.script', hour)).toEqual([`#Pars ficta\n${expected}`]);
  });

  test('appel de psaume : l’espace avant la parenthèse, à Matines, non plus', () => {
    const nocturns = [{ psalmody: '&psalm(9,2,11 )\n&psalm(-9,12,21  )\n&psalm(10) ', versicle: null }];
    const hour = createHour({ hour: 'Matutinum', content: createHourContent({ nocturns }) });
    expect(read('hours.matins.nocturns', hour)).toEqual([
      '&psalm(9,2,11)\n&psalm(-9,12,21)\n&psalm(10)\n',
      '',
    ]);
  });

  test('heure entière : étiquettes et lignes d’avant l’affichage, ou texte affiché sans sa mise en page', () => {
    const [section] = createHour().sections;
    const hour = createHour({
      sections: [section!, { ...section!, label: 'Vacua', script: null, display: null }],
    });
    expect(read('hours.lauds.script', hour)).toEqual(['#Pars ficta\nLinea ficta.\n&voca\n', '#Vacua\n']);
    // L'étiquette et les blancs ne comptent pas ; une heure sans aucun texte vaut `null`.
    const display = 'Pars ficta <<{anticipatur}>>\n/:1:/ Linea ficta.<br/>\nTextus.';
    const shown = createHour({
      sections: [
        { ...section!, display },
        { ...section!, display: null },
      ],
    });
    expect(read('hours.lauds.text', shown)).toBe('1Lineaficta.Textus.');
    expect(read('hours.lauds.text', createHour({ sections: [] }))).toBeNull();
  });
});
