// Jour comparable, clés d'unité, comparaison clé par clé et propres (ADR 0008, sections 8.3 et 8.6).
import { describe, expect, it } from 'vitest';
import {
  KEY_FAMILIES,
  describeUnitKey,
  isOrdinaryFamily,
  isProperFamily,
  isTextFamily,
  readUnitKey,
  toComparableMass,
  toComparableOffice,
  toComparableProperTexts,
  type ComparableDay,
  type KeyFamily,
} from '../../src/liturgy/comparable-day.ts';
import { collectReferenceValues, compareSideValues } from '../../src/liturgy/compare-days.ts';
import { compareProperTexts } from '../../src/liturgy/compare-propers.ts';
import { normalizeProperText } from '../../src/liturgy/normalize-liturgy.ts';
import { readLiturgyExpectedCounts } from '../../src/liturgy/liturgy-expected-counts.ts';
import { LITURGY_EXPECTED_COUNTS_PATH } from '../../src/liturgy/oracle-paths.ts';
import type { SideValues } from '../../src/liturgy/vigilia-side.ts';
import { createMassLine, createOfficeLine, createProperLine } from './oracle-fixtures.ts';

describe('clés d’unité', () => {
  it('écrit et relit l’office, une messe et une section des propres', () => {
    const office = describeUnitKey({ date: '2030-05-01', domain: 'horas', massNumber: null }, 'horas.winner');
    const mass = describeUnitKey({ date: '2030-05-01', domain: 'missa', massNumber: 2 }, 'missa.gloria');
    const proper = describeUnitKey(
      { date: '2030-05-01', domain: 'missa', massNumber: 1 },
      'missa.propers.Introitus',
    );
    expect([office, mass, proper]).toEqual([
      '2030-05-01|horas|winner',
      '2030-05-01|missa:2|gloria',
      '2030-05-01|missa:1|propers.Introitus',
    ]);
    expect(readUnitKey(proper)).toEqual({ date: '2030-05-01', family: 'missa.propers.Introitus' });
  });

  it('refuse une unité mal formée ou une clé inconnue', () => {
    for (const unit of [
      '2030-05-01|horas|gloria',
      '2030-05-01|missa|winner',
      '2030-05-01|missa:0|winner',
      'x',
    ]) {
      expect(readUnitKey(unit)).toBeNull();
    }
  });

  it('compte 42 familles : 8 de l’office, 19 de la messe, 12 sections des propres, 3 de l’ordinaire', () => {
    expect(KEY_FAMILIES).toHaveLength(42);
    expect(KEY_FAMILIES.filter(isTextFamily)).toHaveLength(15);
    expect(KEY_FAMILIES.filter(isOrdinaryFamily)).toHaveLength(3);
    const sections = KEY_FAMILIES.filter(isProperFamily);
    expect(sections).toHaveLength(12);
    // Parties ajoutées par la règle : avant et après les dix sections de l'Ordo.
    expect([sections[0], sections[11]]).toEqual(['missa.propers.Prelude', 'missa.propers.PostMissam']);
  });

  it('chaque famille est comparée : aucune ne reste hors de comparedKeys', () => {
    expect(readLiturgyExpectedCounts(LITURGY_EXPECTED_COUNTS_PATH).comparedKeys).toEqual(
      Object.fromEntries(KEY_FAMILIES.map((family) => [family, 'active'])),
    );
  });
});

describe('toComparable…', () => {
  it('normalise l’office : gagnant, classe, couleur, commémoraisons', () => {
    const office = toComparableOffice(
      createOfficeLine('2030-05-01', {
        winner: 'Latin/Sancti/99-01.txt',
        color: 'black',
        commemorations: [{ key: '1', source: 'getcommemoratio:Tempora/PentEpi4-0.txt' }],
      }),
    );
    expect(office).toMatchObject({
      winner: 'Sancti/99-01',
      classNumber: 2,
      classLabel: 'II. classis',
      color: 'white',
      laudesCommemorations: ['Tempora/Epi4-0'],
    });
  });

  it('normalise la messe ; le gagnant garde son suffixe de formulaire', () => {
    const mass = toComparableMass(
      createMassLine('2030-05-01', { winner: 'Sancti/99-01m1.txt', color: 'purple' }),
    );
    expect(mass).toMatchObject({
      winner: 'Sancti/99-01m1',
      color: 'violet',
      commemorations: ['Sancti/99-01t'],
    });
  });

  it('formulaire de la messe (relecture de P12) : nom de la messe, rang, règle, commun sans « .txt »', () => {
    const mass = toComparableMass(
      createMassLine('2030-05-01', { massChoice: 'forma brevior', color: 'red' }),
    );
    expect(mass).toMatchObject({
      massChoice: 'forma brevior',
      rankLine: 'Titulus fictus;;Duplex;;5;;ex C99',
      rule: ['ex C99;', '9 lectiones'],
      commune: 'Commune/C99',
    });
    expect(
      toComparableMass(createMassLine('2030-05-01', { commune: null, color: 'red' })).commune,
    ).toBeNull();
  });

  it('garde les sections comparées, null compris, et ignore les autres', () => {
    const texts = toComparableProperTexts([
      createProperLine('2030-05-01', { section: 'Prelude', text: 'Prima.\n_\n!Rubrica\n&Gloria\n\n' }),
      createProperLine('2030-05-01', { section: 'PostMissam', text: null }),
      createProperLine('2030-05-01', { text: 'Textus.  \n\n\n' }),
      createProperLine('2030-05-01', { section: 'Communio', text: null }),
      createProperLine('2030-05-01', { section: 'Communicantes', text: 'Alter.' }),
      createProperLine('2030-05-01', {
        section: 'Oratio',
        text: 'v. Orémus.\n\n\nTextus.\n$Qui tecum\n\n\n',
      }),
    ]);
    expect(texts).toEqual({
      Prelude: 'Prima.\n_\n!Rubrica\n&Gloria\n',
      PostMissam: null,
      Introitus: 'Textus.\n',
      Communio: null,
      Oratio: '$Oremus\n\nTextus.\n$Qui tecum\n',
    });
  });
});

// Les lignes factices de P01 ont la couleur « white », que Divinum Officium n'écrit jamais : on la remplace.
function createDay(): ComparableDay {
  return {
    date: '2030-05-01',
    office: toComparableOffice(createOfficeLine('2030-05-01', { color: 'red' })),
    masses: new Map([[1, toComparableMass(createMassLine('2030-05-01', { color: 'red' }))]]),
    propers: new Map([[1, toComparableProperTexts([createProperLine('2030-05-01')])]]),
    ordinary: new Map([[1, { script: '&collect', calls: '', text: 'Textus.' }]]),
  };
}

function toSideValues(entries: Array<[string, KeyFamily, string | null]>): SideValues {
  return new Map(entries.map(([unit, family, value]) => [unit, { family, value }]));
}

describe('collectReferenceValues', () => {
  it('ne prend que les familles actives ; une section absente vaut null', () => {
    const values = collectReferenceValues(
      createDay(),
      new Set<KeyFamily>(['horas.winner', 'missa.propers.Introitus', 'missa.propers.Lectio']),
    );
    expect([...values.keys()]).toEqual([
      '2030-05-01|horas|winner',
      '2030-05-01|missa:1|propers.Introitus',
      '2030-05-01|missa:1|propers.Lectio',
    ]);
    expect(values.get('2030-05-01|missa:1|propers.Lectio')?.value).toBeNull();
  });

  it('ordinaire : une valeur par clé active', () => {
    const values = collectReferenceValues(
      createDay(),
      new Set<KeyFamily>(['missa.ordinary.script', 'missa.ordinary.text']),
    );
    expect([...values]).toEqual([
      ['2030-05-01|missa:1|ordinary.script', { family: 'missa.ordinary.script', value: '&collect' }],
      ['2030-05-01|missa:1|ordinary.text', { family: 'missa.ordinary.text', value: 'Textus.' }],
    ]);
  });

  it('rend une table vide sans clé active', () => {
    expect(collectReferenceValues(createDay(), new Set()).size).toBe(0);
  });
});

describe('compareSideValues', () => {
  it('identique, différent, et valeur d’un seul côté', () => {
    const reference = toSideValues([
      ['d|horas|winner', 'horas.winner', 'Sancti/99-01'],
      ['d|horas|title', 'horas.title', 'Titulus'],
    ]);
    const vigilia = toSideValues([
      ['d|horas|winner', 'horas.winner', 'Sancti/99-01'],
      ['d|horas|title', 'horas.title', 'Alius'],
      ['d|missa:2|winner', 'missa.winner', 'Sancti/99-02'],
    ]);
    const statuses = compareSideValues(reference, vigilia).map((outcome) => [outcome.unit, outcome.status]);
    expect(statuses).toEqual([
      ['d|horas|title', 'different'],
      ['d|horas|winner', 'identical'],
      ['d|missa:2|winner', 'different'],
    ]);
  });

  it('compare les listes élément par élément', () => {
    const reference: SideValues = new Map([
      ['u', { family: 'horas.laudesCommemorations', value: ['A/1', 'B/2'] }],
    ]);
    const same: SideValues = new Map([
      ['u', { family: 'horas.laudesCommemorations', value: ['A/1', 'B/2'] }],
    ]);
    const order: SideValues = new Map([
      ['u', { family: 'horas.laudesCommemorations', value: ['B/2', 'A/1'] }],
    ]);
    expect(compareSideValues(reference, same)[0]?.status).toBe('identical');
    expect(compareSideValues(reference, order)[0]?.status).toBe('different');
  });
});

describe('compareProperTexts', () => {
  it('égalité stricte, puis aux lignes vides près', () => {
    expect(compareProperTexts('Textus.\n', 'Textus.\n')).toBe('identical');
    expect(compareProperTexts('Textus.\n\nAlter.\n', 'Textus.\nAlter.\n')).toBe('identicalModuloBlankLines');
    expect(compareProperTexts('Textus.\n', 'Alter.\n')).toBe('different');
  });

  it('null des deux côtés est identique ; d’un seul côté, différent', () => {
    expect(compareProperTexts(null, null)).toBe('identical');
    expect(compareProperTexts('Textus.\n', null)).toBe('different');
  });
});

// Oraisons dans la forme de l'oracle réel (propers-2020.jsonl, textes remplacés par du remplissage),
// face au jeton que garde le moteur ; les deux côtés passent par normalizeProperText.
describe('oraisons : « v. Orémus. » de Divinum Officium face au jeton $Oremus', () => {
  const compareOration = (reference: string, vigilia: string) =>
    compareProperTexts(normalizeProperText('Oratio', reference), normalizeProperText('Oratio', vigilia));
  const doWithCommemoration =
    'v. Orémus.\n\n\nTextus primus.\n$Qui tecum\n\n\n_\nv. Orémus.\n\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum\n';

  it('séparateur et invitation de DO égaux au jeton, dans les deux sens', () => {
    const vigilia =
      '$Oremus\n\nTextus primus.\n$Qui tecum\n\n_\n$Oremus\n\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum';
    expect(compareOration(doWithCommemoration, vigilia)).toBe('identical');
    expect(compareOration(vigilia, doWithCommemoration)).toBe('identical');
    expect(compareOration(doWithCommemoration, vigilia.replaceAll('\n\n', '\n'))).toBe(
      'identicalModuloBlankLines',
    );
  });

  it('une invitation ou un « _ » d’un seul côté reste un écart', () => {
    const withoutSecondOremus =
      '$Oremus\nTextus primus.\n$Qui tecum\n_\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum\n';
    const withoutSeparator =
      '$Oremus\nTextus primus.\n$Qui tecum\n$Oremus\n!Commemoratio Ficta\nv. Textus secundus.\n$Per Dominum\n';
    expect(compareOration(doWithCommemoration, withoutSecondOremus)).toBe('different');
    expect(compareOration(doWithCommemoration, withoutSeparator)).toBe('different');
  });

  it('leçon des Quatre-Temps : un $Oremus des données omis par Vigilia reste un écart', () => {
    const doEmberLesson = '_\n!!Oratio\n$Oremus\nV. Versus.\nR. Responsum.\n\nTextus.\n$Per Dominum\n';
    expect(
      compareOration(doEmberLesson, '_\n!!Oratio\nV. Versus.\nR. Responsum.\nTextus.\n$Per Dominum\n'),
    ).toBe('different');
    expect(compareOration(doEmberLesson, doEmberLesson.replace('$Oremus', 'v. Orémus.'))).toBe('identical');
  });
});
