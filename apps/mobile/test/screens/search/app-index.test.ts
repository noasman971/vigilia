// « Chercher » : chaque chose de l'app se trouve par son nom, sans accent ni capitale.
import { describe, expect, it } from 'vitest';
import { NO_DEVOTIONS } from '../../../src/companion/public-devotions.ts';
import type { Devotions } from '../../../src/companion/texts.ts';
import { PRAYERS } from '../../../src/devotions/prayer-catalogue.ts';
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

  const listWith = (prayers: Devotions['prayers']) =>
    listAppEntries({
      ...{ devotions: { ...NO_DEVOTIONS, prayers }, rosaries: { rosaries: [], mysteries: {} } },
      ...{ books: [], bible: null },
    });
  const findHref = (list: ReturnType<typeof listWith>, typed: string) =>
    searchEntries(list, typed)?.[0]?.href;

  it('chaque prière du catalogue se trouve par son nom, et ouvre sa page', () => {
    const list = listWith([]);
    for (const { id, title } of PRAYERS) {
      const found = searchEntries(list, title)?.map(({ href }) => href);
      expect(found, title).toContainEqual({ pathname: '/priere/[id]', params: { id } });
    }
  });

  it('une prière que la bibliothèque a aussi ne se propose qu’une fois, sous ses deux noms', () => {
    const list = listWith([prayer('gloria', 'Gloire au Père'), prayer('salve', 'Salve Regina')]);
    const gloria = { pathname: '/oraison/[id]', params: { id: 'gloria' } };
    expect(searchEntries(list, 'gloria patri')?.map(({ href }) => href)).toEqual([gloria]);
    expect(findHref(list, 'gloire')).toEqual(gloria);
    expect(searchEntries(list, 'salve regina')).toHaveLength(1);
  });

  it('l’Angélus, la neuvaine et le calendrier ont leur entrée ; une seule page pour l’Angélus', () => {
    for (const list of [listWith([]), listWith([prayer('angelus', 'Angélus', 'Dolor sit')])]) {
      expect(searchEntries(list, 'angelus')?.map(({ href }) => href)).toEqual(['/angelus']);
      expect(findHref(list, 'neuvaine')).toBe('/neuvaine/nouvelle');
      expect(findHref(list, 'calendrier')).toBe('/calendrier');
    }
    expect(findHref(listWith([prayer('angelus', 'Angélus', 'Dolor sit')]), 'dolor')).toBe('/angelus');
  });

  it('deux entrées ne portent jamais le même nom et le même genre', () => {
    const names = listWith([]).map(({ kind, title }) => `${kind} ${title}`);
    expect(new Set(names).size).toBe(names.length);
  });

  it('dans le texte aussi, après les titres ; tous les mots comptent', () => {
    expect(find('ipsum')).toEqual(['Prière Souvenez-vous']);
    expect(find('acte zzz')).toEqual([]);
  });
});
