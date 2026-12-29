import { describe, expect, it } from 'vitest';
import type { ItemView, ReviewStatus } from '../src/contract.ts';
import {
  countByStatus,
  findNextToReview,
  findStart,
  listFiltered,
  readShortcut,
  type Filter,
} from '../src/page/page-logic.ts';

const item = (key: string, status: ReviewStatus): ItemView => ({
  key,
  title: key,
  place: key,
  page: null,
  latin: null,
  french: null,
  status,
  review: null,
  outdated: null,
});
const items = [
  item('a', 'accepted'),
  item('b', 'toReview'),
  item('c', 'missingFrench'),
  item('d', 'toReview'),
];
const keysOf = (filter: Filter) => listFiltered(items, filter).map(({ key }) => key);

describe('listFiltered', () => {
  it('sépare ce qui reste, ce qui est relu et ce qui manque', () => {
    expect(keysOf('toReview')).toEqual(['b', 'd']);
    expect(keysOf('reviewed')).toEqual(['a']);
    expect(keysOf('missing')).toEqual(['c']);
    expect(keysOf('all')).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('countByStatus', () => {
  it('compte chaque liste', () => {
    expect(countByStatus(items)).toEqual({ toReview: 2, reviewed: 1, missing: 1, all: 4 });
  });
});

describe('findNextToReview', () => {
  it('va au prochain texte à relire, puis reprend au début', () => {
    expect(findNextToReview(items, 'b')).toBe('d');
    expect(findNextToReview(items, 'd')).toBe('b');
  });

  it('rend `null` quand il ne reste que celui-ci, ou plus rien', () => {
    expect(findNextToReview([item('a', 'accepted'), item('b', 'toReview')], 'b')).toBeNull();
    expect(findNextToReview([item('a', 'accepted')], 'a')).toBeNull();
  });
});

describe('findStart', () => {
  it('reprend au dernier texte ouvert', () => {
    expect(findStart(items, 'd')).toBe('d');
  });

  it('si ce texte est déjà relu, prend le suivant à relire', () => {
    expect(findStart(items, 'a')).toBe('b');
  });

  it('sans texte ouvert, prend le premier à relire ; tout relu, le premier', () => {
    expect(findStart(items, null)).toBe('b');
    expect(findStart([item('a', 'accepted'), item('b', 'corrected')], null)).toBe('a');
  });
});

describe('readShortcut', () => {
  const press = (key: string, changes: Partial<Parameters<typeof readShortcut>[0]> = {}) =>
    readShortcut({ key, ctrlKey: false, metaKey: false, altKey: false, isTyping: false, ...changes });

  it('A accepte, C corrige, les flèches changent de texte', () => {
    expect(['a', 'A', 'c', 'ArrowRight', 'ArrowLeft'].map((key) => press(key))).toEqual([
      'accept',
      'accept',
      'correct',
      'next',
      'previous',
    ]);
  });

  it('une lettre écrite dans un champ n’est jamais un raccourci', () => {
    expect(['a', 'c', 'ArrowRight', 'Enter'].map((key) => press(key, { isTyping: true }))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('dans la correction, Ctrl ou Cmd et Entrée enregistre, Échap abandonne', () => {
    expect(press('Enter', { isTyping: true, ctrlKey: true })).toBe('save');
    expect(press('Enter', { isTyping: true, metaKey: true })).toBe('save');
    expect(press('Escape', { isTyping: true })).toBe('cancel');
  });

  it('laisse au navigateur ses propres raccourcis', () => {
    expect(press('a', { ctrlKey: true })).toBeNull();
    expect(press('c', { metaKey: true })).toBeNull();
    expect(press('ArrowLeft', { altKey: true })).toBeNull();
  });
});
