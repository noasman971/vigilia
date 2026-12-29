// Évêques : la table tenue à la main, et ce qui en part vers l'app.
import { describe, expect, it } from 'vitest';
import { readBishopTable, writeBishops } from '../../src/dioceses/bishop-table.ts';
import type { DioceseEntry } from '../../src/dioceses/french-dioceses.ts';
import { listDifferences } from '../../src/dioceses/wikidata-check.ts';

const entry = (id: string, wikidata: string): DioceseEntry => ({
  id,
  name: `Diocèse de ${id}`,
  wikidata,
  limits: [1],
});
const ENTRIES = [entry('ici', 'Q1'), entry('la', 'Q2'), entry('ailleurs', 'Q3')];
const REVIEW = { by: 'Une Personne', on: '2026-12-30' };
const latin = (accusative: string) => ({ accusative, source: 'AAS 118 (2026), p. 12' });
const makeTable = (changes: Record<string, unknown> = {}) => ({
  checkedOn: '2026-12-29',
  latinNames: {
    Nomen: { ablative: 'Nomine', attested: '', review: REVIEW },
    Alterum: { ablative: 'Altero', attested: 'Un livre, p. 3', review: null },
  },
  bishops: {
    ici: { name: 'Prénom Un', french: 'Prénom', wikidata: 'Q11', latin: latin('Nomen') },
    la: {
      name: 'Autre Deux',
      french: 'Autre',
      wikidata: 'Q12',
      latin: latin('Nomen Alterum'),
      from: '2027-02-20',
    },
    ailleurs: { nobody: 'Siège vacant depuis le 1er mars 2026.' },
  },
  ...changes,
});
const read = (changes?: Record<string, unknown>) => readBishopTable(makeTable(changes), ENTRIES);

describe('table des évêques', () => {
  it('ne donne à l’app un prénom latin que si chacun de ses mots est relu', () => {
    const { date, dioceses } = writeBishops(read(), ENTRIES);
    expect(date).toBe('2026-12-29');
    expect(dioceses).toEqual([
      {
        ...{ id: 'ici', name: 'Diocèse de ici' },
        bishop: { name: 'Prénom Un', french: 'Prénom', latin: { accusative: 'Nomen', ablative: 'Nomine' } },
      },
      {
        ...{ id: 'la', name: 'Diocèse de la' },
        bishop: { name: 'Autre Deux', french: 'Autre', latin: null, from: '2027-02-20' },
      },
      { id: 'ailleurs', name: 'Diocèse de ailleurs', bishop: null },
    ]);
  });

  it('garde un prénom composé relu, mot à mot', () => {
    const latinNames = {
      Nomen: { ablative: 'Nomine', attested: '', review: REVIEW },
      Alterum: { ablative: 'Altero', attested: '', review: REVIEW },
    };
    expect(writeBishops(read({ latinNames }), ENTRIES).dioceses[1]?.bishop?.latin).toEqual({
      accusative: 'Nomen Alterum',
      ablative: 'Nomine Altero',
    });
  });

  it('refuse un diocèse sans ligne, une ligne sans diocèse, un prénom sans ablatif, une page mal écrite', () => {
    const { bishops } = makeTable();
    const { ici, ...others } = bishops;
    expect(() => read({ bishops: others })).toThrow('il manque le diocèse « ici »');
    expect(() => read({ bishops: { ...bishops, inconnu: bishops.ailleurs } })).toThrow('« inconnu »');
    expect(() => read({ latinNames: {} })).toThrow('« Nomen » (ici) sans ablatif');
    const badPage = { ...ici, latin: { accusative: 'Nomen', source: 'AAS 2026' } };
    expect(() => read({ bishops: { ...bishops, ici: badPage } })).toThrow();
  });
});

describe('comparaison avec Wikidata', () => {
  const binding = (see: string, person: string, label: string) => ({
    see: { value: `http://www.wikidata.org/entity/${see}` },
    person: { value: `http://www.wikidata.org/entity/${person}` },
    personLabel: { value: label },
  });
  const compare = (...bindings: ReturnType<typeof binding>[]) =>
    listDifferences({ results: { bindings } }, read(), ENTRIES);

  it('dit chaque siège où les deux ne nomment pas la même personne', () => {
    expect(
      compare(
        binding('Q1', 'Q11', 'Prénom Un'),
        binding('Q2', 'Q99', 'Tiers'),
        binding('Q3', 'Q98', 'Nommé'),
      ),
    ).toEqual([
      'Diocèse de la : Autre Deux ici, Tiers dans Wikidata.',
      'Diocèse de ailleurs : personne ici, Nommé dans Wikidata.',
    ]);
  });

  it('dit aussi un siège vacant des deux côtés : il est à suivre', () => {
    const answers = [binding('Q1', 'Q11', 'Prénom Un'), binding('Q2', 'Q12', 'Autre Deux')];
    expect(compare(...answers)).toEqual(['Diocèse de ailleurs : personne ici, personne dans Wikidata.']);
  });
});
