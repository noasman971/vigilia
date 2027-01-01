// Chapitre à faire lire : ses phrases ne se cherchent que si on l'écoute.
import type { BookLine } from '@vigilia/content-schema';
import { expect, it, vi } from 'vitest';
import { describeListenedChapter, findListeningStart } from '../../src/listening/listened-chapter.ts';
import { findFirstUnit, listBookUnits } from '../../src/listening/spoken-text.ts';

const LINES: readonly BookLine[] = ['La mer est grande. Elle brille.', 'Le bateau avance.'];
const describeMer = (lines: readonly BookLine[], next: string | null = '1.2', open = vi.fn()) =>
  describeListenedChapter({ book: 'mer', chapter: '1.1', lines, next, open });

it('dit s’il a de quoi lire, sans chercher toutes ses phrases', () => {
  const read = vi.fn((place: number) => LINES[place]);
  const watched = new Proxy([...LINES], {
    get: (lines, key, self) => {
      if (typeof key === 'string' && /^\d+$/.test(key)) read(Number(key));
      return Reflect.get(lines, key, self) as unknown;
    },
  });
  const text = describeMer(watched);
  expect(text.hasUnits).toBe(true);
  expect(read.mock.calls.map(([place]) => place)).not.toContain(1);
  expect(text.units).toEqual(listBookUnits(LINES));
  expect(read.mock.calls.map(([place]) => place)).toContain(1);
  // Cherchées une seule fois.
  expect(text.units).toBe(text.units);
});

it('un chapitre sans texte du livre ne se lit pas', () => {
  const text = describeMer([{ missing: 'Ce chapitre manque.' }, '12.'], null);
  expect(text).toMatchObject({ hasUnits: false, units: [], next: null });
});

it('ouvre le chapitre d’après', () => {
  const open = vi.fn();
  const { id, next } = describeMer(LINES, '1.2', open);
  expect([id, next?.id]).toEqual(['livre/mer/1.1', 'livre/mer/1.2']);
  next?.open();
  expect(open).toHaveBeenCalledWith('1.2');
});

it('part de la phrase en haut de l’écran', () => {
  const text = describeMer(LINES);
  for (const top of [null, { line: 0, part: 0.9 }, { line: 1, part: 0 }])
    expect(findListeningStart(text, top)).toBe(findFirstUnit(listBookUnits(LINES), top));
});
