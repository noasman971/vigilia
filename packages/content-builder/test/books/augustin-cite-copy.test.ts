import { describe, expect, it } from 'vitest';
import { joinParagraphs, repairCopy } from '../../src/books/augustin-cite-copy.ts';
import type { SourceBlock } from '../../src/books/wikisource-html.ts';

const heading = (text: string): SourceBlock => ({ kind: 'heading', text });
const paragraph = (text: string): SourceBlock => ({ kind: 'paragraph', text });

const repair = (...blocks: SourceBlock[]) => repairCopy(blocks, []);

describe('repairCopy', () => {
  it('ôte le numéro de la page imprimée et l’appel d’une note, que la copie laisse au milieu du texte', () => {
    expect(repair(paragraph('Il est (247) dit[^3] deux (2) fois.'))).toEqual([
      paragraph('Il est dit deux (2) fois.'),
    ]);
  });

  it('remet l’espace oubliée entre deux phrases, et les lettres que la machine prend pour des chiffres romains', () => {
    const copied = 'La fin.Un mot,dit ».Et II dit : I’Ecriture, pourquoi?II le dit. Livre II, S.P.';
    const shown = 'La fin. Un mot, dit ». Et Il dit : l’Ecriture, pourquoi? Il le dit. Livre II, S.P.';
    expect(repair(paragraph(copied))).toEqual([paragraph(shown)]);
  });

  it('ôte une note que la copie a versée dans le texte, et recoud l’alinéa qu’elle coupait', () => {
    const blocks = [
      paragraph('Avant le bas de la page, Une note. Sa fin.'),
      paragraph('la phrase continue.'),
    ];
    const note = { from: ' Une note', to: 'Sa fin.' };
    expect(repairCopy(blocks, [note])).toEqual([paragraph('Avant le bas de la page, la phrase continue.')]);
    expect(() => repairCopy([paragraph('Autre chose.')], [note])).toThrow(/Une note/u);
  });

  it('recoud un alinéa coupé au milieu d’une phrase, mais laisse une citation à sa place', () => {
    expect(repair(paragraph('Trois cent'), paragraph('ans.'))).toEqual([paragraph('Trois cent ans.')]);
    expect(repair(paragraph('Quatre-vingt-'), paragraph('dix ans.'))).toEqual([
      paragraph('Quatre-vingt-dix ans.'),
    ]);
    const verses = [paragraph('« Des vers » ;'), paragraph('comme parle le poëte.')];
    expect(repair(...verses)).toEqual(verses);
  });

  it('recoud un alinéa coupé avant une citation, et rend le deux-points que la machine y a perdu', () => {
    const blocks = [paragraph('UN TITRE SANS POINT'), paragraph('Le psaume'), paragraph('« Chantez. »')];
    expect(repair(...blocks)).toEqual([
      paragraph('UN TITRE SANS POINT'),
      paragraph('Le psaume : « Chantez. »'),
    ]);
  });

  it('ôte le guillemet que l’imprimeur redit en tête de ligne, mais laisse une citation dans une autre', () => {
    const copied = 'Il dit : « Le juste, vit « de la foi ». Et : « Tu es terre, et « tu y retourneras ».';
    const shown = 'Il dit : « Le juste, vit de la foi ». Et : « Tu es terre, et tu y retourneras ».';
    expect(repair(paragraph(copied))).toEqual([paragraph(shown)]);
    const nested = [
      paragraph('« Il a répondu « oui », puis il est parti ».'),
      paragraph('« Alors Dieu dit : « Mon esprit restera ».'),
    ];
    expect(repair(...nested)).toEqual(nested);
  });

  it('recoud les alinéas que le livre ne coupe pas, sans redire le guillemet, et refuse un début absent', () => {
    const blocks = [paragraph('Ils se dirent :'), paragraph('« Venez, bâtissons »'), paragraph('Fin.')];
    expect(joinParagraphs(blocks, ['Venez'])).toEqual([
      paragraph('Ils se dirent : Venez, bâtissons »'),
      paragraph('Fin.'),
    ]);
    expect(() => joinParagraphs(blocks, ['Absent'])).toThrow(/Absent/u);
    expect(() => joinParagraphs(blocks, ['Ils se'])).toThrow(/Ils se/u);
  });

  it('ôte un alinéa qui n’a pas un mot : un signe de la page que la machine a pris pour du texte', () => {
    expect(repair(paragraph('Le texte.'), paragraph('?'))).toEqual([paragraph('Le texte.')]);
  });

  it('réunit le chapitre que le site a coupé en deux, sans titre, et rend leur rang aux suivants', () => {
    expect(
      repair(
        ...[heading('CHAPITRE PREMIER.'), paragraph('UN TITRE.'), paragraph('Le début.')],
        ...[heading('CHAPITRE II.'), paragraph('La suite.')],
        ...[heading('CHAPITRE III.'), paragraph('UN AUTRE TITRE.'), paragraph('Le texte.')],
      ),
    ).toEqual([
      ...[heading('CHAPITRE PREMIER.'), paragraph('UN TITRE.'), paragraph('Le début. La suite.')],
      ...[heading('CHAPITRE II.'), paragraph('UN AUTRE TITRE.'), paragraph('Le texte.')],
    ]);
  });

  it('corrige le numéro d’un chapitre, si la copie se trompe d’un rang', () => {
    const chapters = [heading('CHAPITRE PREMIER.'), paragraph('UN TITRE.')];
    expect(repair(...chapters, heading('CHAPITRE III'), paragraph('UN TITRE.'))).toEqual([
      ...chapters,
      ...[heading('CHAPITRE II.'), paragraph('UN TITRE.')],
    ]);
  });

  it('s’arrête si un numéro est loin de son rang : il manque des chapitres', () => {
    expect(() =>
      repair(
        ...[heading('CHAPITRE PREMIER.'), paragraph('UN TITRE.')],
        ...[heading('CHAPITRE V.'), paragraph('UN TITRE.')],
      ),
    ).toThrow(/CHAPITRE V/u);
  });
});
