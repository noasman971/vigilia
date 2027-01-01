// Ôter les accents : les courants un à un, les autres ensuite, et rien d'autre.
import { expect, it } from 'vitest';
import { foldName } from '../../src/churches/church-geometry.ts';
import { dropCommonAccents, dropOtherAccents } from '../../src/search/accents.ts';

const drop = (text: string) => dropOtherAccents(dropCommonAccents(text.normalize('NFD')));

it('ôte tous les accents des lettres latines et grecques, et laisse le reste', () => {
  expect(drop('Élève, où, ça, naïf, señor, Kraków, Zürich, šťastný, Ἀββᾶ')).toBe(
    'Eleve, ou, ca, naif, senor, Krakow, Zurich, stastny, Αββα',
  );
  expect(drop('« œuvre » — l’æther, 1 °C…')).toBe('« œuvre » — l’æther, 1 °C…');
});

it('chaque accent combinant s’ôte, courant ou non', () => {
  for (let code = 0x300; code <= 0x36f; code++) expect(drop(`a${String.fromCharCode(code)}b`)).toBe('ab');
});

it('un nom d’église se replie sans capitales, ligatures en deux lettres', () => {
  expect(foldName('Sacré-Cœur de ŁÓDŹ, Æbelø')).toBe('sacre-coeur de łodz, aebelø');
});
