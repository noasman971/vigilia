// La table versionnée des évêques, telle que la commande la lira.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readBishopTable } from '../../src/dioceses/bishop-table.ts';
import { FRENCH_DIOCESES } from '../../src/dioceses/french-dioceses.ts';

const text = readFileSync(new URL('../../src/dioceses/bishops.json', import.meta.url), 'utf8');
const table = readBishopTable(JSON.parse(text), FRENCH_DIOCESES);
const bishops = Object.entries(table.bishops).flatMap(([id, bishop]) =>
  'nobody' in bishop ? [] : [{ id, ...bishop }],
);

describe('bishops.json', () => {
  it('nomme chaque évêque une seule fois, par le début de son nom', () => {
    expect(new Set(bishops.map(({ name }) => name)).size).toBe(bishops.length);
    expect(bishops.filter(({ name, french }) => !name.startsWith(`${french} `))).toEqual([]);
  });

  it('écrit les noms montrés par l’app avec l’apostrophe courbe', () => {
    expect(bishops.filter(({ name, french }) => `${name}${french}`.includes("'"))).toEqual([]);
  });

  it('cite un volume des Acta de la bonne année : le premier est de 1909', () => {
    const wrong = bishops.filter(({ latin }) => {
      const [, volume, year] = /^AAS (\d+) \((\d+)\)/u.exec(latin?.source ?? '') ?? [];
      return latin !== null && Number(volume) + 1908 !== Number(year);
    });
    expect(wrong).toEqual([]);
  });

  it('ne garde aucun prénom latin qui ne serve plus', () => {
    const used = new Set(bishops.flatMap(({ latin }) => latin?.accusative.split(' ') ?? []));
    expect(Object.keys(table.latinNames).filter((word) => !used.has(word))).toEqual([]);
  });

  it('dit où chaque ablatif se lit', () => {
    expect(Object.values(table.latinNames).filter(({ attested }) => attested === '')).toEqual([]);
  });
});
