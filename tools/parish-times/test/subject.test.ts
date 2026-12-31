import { describe, expect, it } from 'vitest';
import { findMentions } from '../src/mention-finder.ts';
import { readLines } from '../src/page-text.ts';
import { splitMention } from '../src/split-mention.ts';
import { findNamedPlaces, findSubject } from '../src/subject.ts';
import type { SitePlace } from '../src/types.ts';

const place = (id: string, name: string, more: Partial<SitePlace> = {}): SitePlace => ({
  ...{ id, name, address: '', town: 'Laval', lat: 46, lon: -73, page: '', isWanted: true, isGuessed: false },
  ...more,
});
const HOME = 'https://p.example/horaires';
const ask = (places: readonly SitePlace[], heading = '', text = '', url = HOME, isDiocese = false) =>
  findSubject({ places, isDiocese }, { url, heading, text }).map(({ id }) => id);

const joseph = place('joseph', 'Église Saint-Joseph');
const anne = place('anne', 'Sainte-Anne', { lat: 46.1 });

describe('de quelle église parle la page', () => {
  it('la seule du site', () => expect(ask([joseph])).toEqual(['joseph']));

  it('deux fiches au même endroit sont la même église', () => {
    expect(ask([joseph, place('double', 'St-Joseph', { lat: 46.0005 })])).toEqual(['joseph', 'double']);
  });

  it('plusieurs églises : celle que le titre ou le texte nomme, sinon aucune', () => {
    expect(ask([joseph, anne])).toEqual([]);
    expect(ask([joseph, anne], 'Église Sainte-Anne')).toEqual(['anne']);
    expect(ask([joseph, anne], '', 'Confessions à Saint-Joseph : samedi 16h')).toEqual(['joseph']);
    expect(ask([joseph, anne], 'Saint-Joseph et Sainte-Anne')).toEqual([]);
    expect(ask([joseph, anne], 'Paroisse Sainte-Anne'), 'le groupement, pas l’église').toEqual([]);
  });

  it('la page de chaque église passe avant le reste', () => {
    const own = { ...joseph, page: 'https://p.example/st-joseph' };
    expect(ask([own, anne], '', '', 'https://p.example/st-joseph/horaires')).toEqual(['joseph']);
    expect(ask([own], '', '', HOME), 'le reste du site n’est pas à elle').toEqual([]);
  });

  it('sur le site d’un diocèse, seulement la page de l’église', () => {
    expect(ask([joseph], '', '', HOME, true)).toEqual([]);
  });
});

describe('un passage qui parle de plusieurs églises', () => {
  const split = (html: string, places = [joseph, anne]) =>
    findMentions(readLines(html), (line) => findNamedPlaces(places, line).length > 0)
      .flatMap((mention) => splitMention(mention, places))
      .map(({ rules, ...mention }) => [ask(places, mention.heading, mention.text), rules]);
  const JOSEPH = [[64, 960, 1020, 0]];
  const ANNE = [[32, 1080, 1140, 0]];

  it('chaque ligne va à l’église qu’elle nomme', () => {
    const lines = '<p>Samedi 16h à 17h, Saint-Joseph</p><p>Vendredi 18h à 19h, Sainte-Anne</p>';
    expect(split(`<h2>Confessions</h2>${lines}`)).toEqual([
      [['joseph'], JOSEPH],
      [['anne'], ANNE],
    ]);
  });

  it('un nom seul vaut pour les heures d’après, un jour seul aussi', () => {
    const lines =
      '<p>Saint-Joseph</p><p>Samedi</p><p>16h à 17h</p><p>Sainte-Anne</p><p>Vendredi 18h à 19h</p>';
    expect(split(`<h2>Confessions</h2>${lines}`)).toEqual([
      [['joseph'], JOSEPH],
      [['anne'], ANNE],
    ]);
  });

  it('un nom entre deux heures : on ne sait pas laquelle est la sienne', () => {
    const lines = '<p>Samedi 16h à 17h</p><p>Saint-Joseph</p><p>Dimanche 9h à 10h</p>';
    const mentions = findMentions(readLines(`<h2>Confessions</h2>${lines}`), (line) =>
      line.includes('Joseph'),
    ).flatMap((mention) => splitMention(mention, [joseph, anne]));
    expect(mentions.map(({ doubts }) => doubts)).toEqual([['plusieurs églises mêlées']]);
  });

  it('une ligne sans nom : rien n’est partagé', () => {
    const lines = '<p>Samedi 16h à 17h, Saint-Joseph</p><p>Vendredi 18h à 19h</p>';
    expect(split(`<h2>Confessions</h2>${lines}`)).toHaveLength(1);
  });
});
