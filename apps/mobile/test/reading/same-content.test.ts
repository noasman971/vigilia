// Deux blocs refaits à l'identique : mêmes mots, même style, même ordre.
import { describe, expect, it } from 'vitest';
import { isSameContent } from '../../src/reading/same-content.ts';

const makeBlock = () => ({
  ...{ id: 'introit-1', partId: 'introit', isPartTitle: false, spaceBefore: 0.32, spoken: 'Lorem ipsum.' },
  ...{ kind: 'text', runs: [{ face: 'regular', tone: 'ink', text: 'Lorem ipsum.' }], sign: null },
});

describe('un bloc refait à l’identique', () => {
  it('est le même, quel que soit l’ordre de ses champs', () => {
    expect(isSameContent(makeBlock(), makeBlock())).toBe(true);
    const { id, ...others } = makeBlock();
    expect(isSameContent(makeBlock(), { ...others, id })).toBe(true);
  });

  it.each([
    ['un mot change', { runs: [{ face: 'regular', tone: 'ink', text: 'Lorem dolor.' }] }],
    ['l’encre change', { runs: [{ face: 'regular', tone: 'rubric', text: 'Lorem ipsum.' }] }],
    ['un morceau de plus', { runs: [...makeBlock().runs, { face: 'regular', tone: 'ink', text: '' }] }],
    ['le blanc change', { spaceBefore: 0.7 }],
    ['un signe paraît', { sign: '℣' }],
    ['un champ de plus', { paragraphs: undefined }],
  ])('%s : un autre', (_what, change) => {
    expect(isSameContent(makeBlock(), { ...makeBlock(), ...change })).toBe(false);
    expect(isSameContent({ ...makeBlock(), ...change }, makeBlock())).toBe(false);
  });
});

it('ce qui n’est pas un simple objet n’est le même que lui-même', () => {
  const table = new Map([['a', 1]]);
  expect(isSameContent(table, table)).toBe(true);
  expect(isSameContent(table, new Map([['a', 1]]))).toBe(false);
  expect(isSameContent(new Map(), {})).toBe(false);
  expect(isSameContent([], {})).toBe(false);
  expect(isSameContent(null, {})).toBe(false);
  expect(isSameContent(undefined, null)).toBe(false);
  expect(isSameContent(NaN, NaN)).toBe(true);
});
