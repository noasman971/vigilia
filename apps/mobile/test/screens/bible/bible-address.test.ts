// Adresses de la Bible : celles d'avant (« psaume ») mènent encore au même verset, celles d'aujourd'hui se relisent.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  describePassage,
  linkToNote,
  linkToPassage,
  readPassage,
  readVersesParam,
  type BibleParams,
} from '../../../src/screens/bible/bible-address.ts';

const PLACE = { bible: 'crampon', book: 'jn', chapter: 3 } as const;
afterEach(() => vi.useRealTimers());

describe('ce qu’une adresse demande', () => {
  it.each<[string, BibleParams, ReturnType<typeof readPassage>]>([
    ['/bible', {}, null],
    [
      '/bible?psaume=109&verset=3, d’avant les quatre Bibles',
      { psaume: '109', verset: '3' },
      { bible: null, book: 'ps', chapter: 109, verse: 3 },
    ],
    ['/bible?psaume=22', { psaume: '22' }, { bible: null, book: 'ps', chapter: 22, verse: null }],
    [
      '/bible?livre=jn&chapitre=1&verset=14&version=fillion',
      { livre: 'jn', chapitre: '1', verset: '14', version: 'fillion' },
      { bible: 'fillion', book: 'jn', chapter: 1, verse: 14 },
    ],
    [
      '/bible?livre=1co&chapitre=13, sans version',
      { livre: '1co', chapitre: '13' },
      { bible: null, book: '1co', chapter: 13, verse: null },
    ],
    ['/bible?livre=jn, sans chapitre', { livre: 'jn' }, { bible: null, book: 'jn', chapter: 1, verse: null }],
  ])('%s', (_address, params, passage) => {
    expect(readPassage(params)).toEqual(passage);
  });

  it.each<[string, BibleParams]>([
    ['un psaume qui n’est pas un nombre', { psaume: 'neuf' }],
    ['un psaume négatif', { psaume: '-3' }],
    ['un psaume répété', { psaume: ['22', '50'] }],
    ['un livre qui n’est pas une clé', { livre: '../secret' }],
    ['un livre répété', { livre: ['jn', 'lc'] }],
    ['un verset seul', { verset: '3' }],
  ])('%s ne demande rien', (_name, params) => {
    expect(readPassage(params)).toBeNull();
  });

  it('un verset ou une version illisibles n’empêchent pas d’ouvrir le chapitre', () => {
    expect(readPassage({ livre: 'jn', chapitre: '3', verset: '3; DROP', version: 'A B' })).toEqual({
      ...{ bible: null, book: 'jn', chapter: 3, verse: null },
    });
  });
});

describe('adresses écrites par l’app', () => {
  it('un lien se relit tel quel, avec ou sans verset', () => {
    expect(readPassage(linkToPassage(PLACE, 16).params)).toEqual({ ...PLACE, verse: 16 });
    expect(readPassage(linkToPassage(PLACE, null).params)).toEqual({ ...PLACE, verse: null });
  });

  it('aucun paramètre du passage d’avant ne reste : ni son psaume, ni son verset, ni son appel', () => {
    const former: BibleParams = { ...linkToPassage(PLACE, 16).params, psaume: '109' };
    const next: BibleParams = { ...former, ...describePassage({ ...PLACE, chapter: 4 }, null) };
    expect(readPassage(next)).toEqual({ ...PLACE, chapter: 4, verse: null });
    expect(next.appel).toBeUndefined();
  });

  it('deux appuis sur la même ligne d’une liste sont deux demandes : la page revient au verset', () => {
    vi.useFakeTimers();
    const first = linkToPassage(PLACE, 16);
    vi.advanceTimersByTime(1500);
    expect(linkToPassage(PLACE, 16).params.appel).not.toBe(first.params.appel);
  });

  it('la note garde sa Bible, son chapitre et ses versets', () => {
    const { pathname, params } = linkToNote(PLACE, [14, 15]);
    expect(pathname).toBe('/bible/note');
    expect(readPassage(params)).toEqual({ ...PLACE, verse: null });
    expect(readVersesParam(params.versets)).toEqual([14, 15]);
  });
});

describe('versets d’une note', () => {
  it.each<[string, string | string[] | undefined, readonly number[]]>([
    ['un seul', '3', [3]],
    ['dans le désordre : remis dans l’ordre du chapitre', '15,2,14', [2, 14, 15]],
    ['l’un illisible : aucun, plutôt qu’une note sur d’autres versets', '14,x', []],
    ['vide', '', []],
    ['absent', undefined, []],
    ['répété', ['14', '15'], []],
  ])('%s', (_name, param, verses) => {
    expect(readVersesParam(param)).toEqual(verses);
  });
});
