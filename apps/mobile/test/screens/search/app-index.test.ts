// « Chercher » : chaque chose de l'app se trouve par son nom, sans accent ni capitale.
import { describe, expect, it } from 'vitest';
import type { Devotions } from '../../../src/companion/texts.ts';
import { listAppEntries, listFirstEntries, searchEntries } from '../../../src/screens/search/app-index.ts';

const prayer = (id: string, title: string, french = '') => ({ id, title, latin: '', french, note: '' });
const devotions: Devotions = {
  prayers: [
    prayer('matin', 'Prière du matin'),
    prayer('memorare', 'Souvenez-vous', 'Lorem ipsum'),
    prayer('contr', 'Acte de contrition'),
  ],
  ...{ morning: [[], []], evening: [[], []], groups: [], shelf: [] },
  saints: [{ day: '12-27', name: 'Saint Jean', detail: 'Apôtre', life: '' }],
};
const entries = listAppEntries({
  ...{ devotions, rosaries: { rosaries: [], mysteries: {} }, bible: 'fillion' },
  books: [{ id: 'jn', name: 'Saint Jean', latinName: 'Joannes', section: 'gospels', chapterCount: 21 }],
});
const find = (typed: string) => searchEntries(entries, typed)?.map(({ title, kind }) => `${kind} ${title}`);

describe('chercher', () => {
  it('rien n’est tapé : aucun résultat, et ce qu’on ouvre le plus', () => {
    expect(find('  ')).toBeUndefined();
    expect(listFirstEntries(entries).map(({ title }) => title)).toEqual([
      ...['Examen de conscience', 'Complies', 'Souvenez-vous', 'Acte de contrition', 'L’évangile du jour'],
    ]);
  });

  it('sans accent ni capitale, par le début des mots', () => {
    expect(find('vepres')).toEqual(['Office Vêpres']);
    expect(find('JEAN')).toEqual(['Saint Saint Jean', 'Bible Saint Jean']);
    expect(find('ean')).toEqual([]);
  });

  it('un écran que cette app n’a pas ne se propose pas', () => {
    const sources = { devotions, rosaries: { rosaries: [], mysteries: {} }, books: [], bible: null };
    const some = listAppEntries({ ...sources, absent: new Set(['/examen' as const]) });
    expect(searchEntries(some, 'examen')).toEqual([]);
    expect(searchEntries(listAppEntries(sources), 'examen')).toHaveLength(1);
  });

  it('dans le texte aussi, après les titres ; tous les mots comptent', () => {
    expect(find('ipsum')).toEqual(['Prière Souvenez-vous']);
    expect(find('acte zzz')).toEqual([]);
  });
});
