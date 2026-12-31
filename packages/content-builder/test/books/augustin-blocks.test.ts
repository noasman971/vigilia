import { describe, expect, it } from 'vitest';
import { arrangeAugustine } from '../../src/books/augustin-blocks.ts';
import type { SourceBlock } from '../../src/books/wikisource-html.ts';

const WORDS = { names: ['Rome'], fixes: [] };
const heading = (text: string): SourceBlock => ({ kind: 'heading', text });
const centered = (text: string): SourceBlock => ({ kind: 'centered', text });
const paragraph = (text: string): SourceBlock => ({ kind: 'paragraph', text });

const arrange = (...blocks: SourceBlock[]) => arrangeAugustine(blocks, WORDS);

describe('arrangeAugustine', () => {
  it('laisse l’argument du traducteur, sous le titre de chaque livre', () => {
    expect(arrange(heading('LIVRE DEUXIÈME.'), paragraph('Argument.'), heading('CHAPITRE PREMIER.'))).toEqual(
      [heading('LIVRE DEUXIÈME.'), heading('CHAPITRE PREMIER.')],
    );
  });

  it('s’arrête si un livre n’a pas d’argument : un alinéa de l’œuvre se perdrait', () => {
    expect(() => arrange(heading('LIVRE DEUXIÈME.'), heading('CHAPITRE PREMIER.'))).toThrow(/argument/u);
  });

  it('reconnaît un titre de livre ou de préface que la page met au milieu', () => {
    expect(
      arrange(
        centered('LIVRE SEPTIÈME.'),
        paragraph('Argument.'),
        centered('PRÉFACE.'),
        paragraph('Un début.'),
      ),
    ).toEqual([heading('LIVRE SEPTIÈME.'), heading('PRÉFACE.'), paragraph('Un début.')]);
  });

  it('donne un titre à une préface qui n’en a pas', () => {
    expect(arrange(heading('LIVRE PREMIER.'), paragraph('Argument.'), paragraph('Un début.'))).toEqual([
      heading('LIVRE PREMIER.'),
      heading('PRÉFACE.'),
      paragraph('Un début.'),
    ]);
  });

  it('écrit en minuscules le titre d’un chapitre, au milieu de la page ou non', () => {
    const chapter = heading('CHAPITRE II.');
    const expected = [chapter, centered('Le feu à Rome.'), paragraph('Le texte.')];
    expect(arrange(chapter, centered('LE FEU À ROME.'), paragraph('Le texte.'))).toEqual(expected);
    expect(arrange(chapter, paragraph('LE FEU À ROME.'), paragraph('Le texte.'))).toEqual(expected);
  });

  it('écrit de même le titre que le livre donne à un prologue', () => {
    expect(arrange(heading('PROLOGUE.'), paragraph('LE FEU À ROME.'), paragraph('Le texte.'))).toEqual([
      heading('PROLOGUE.'),
      centered('Le feu à Rome.'),
      paragraph('Le texte.'),
    ]);
  });

  it('laisse un chapitre sans titre tel qu’il est, et les capitales du texte', () => {
    const blocks = [heading('CHAPITRE II.'), paragraph('Le texte.'), centered('S. P. Q. R.')];
    expect(arrange(...blocks)).toEqual(blocks);
  });

  it('remet l’espace avant ou après un guillemet, ôte celle d’avant une virgule, et n’écrit qu’une apostrophe', () => {
    const space = String.fromCharCode(0xa0);
    const prime = String.fromCharCode(0x2032);
    const shown = 'Il dit~: «~Oui~!~» Et la fin, qu’il n’a pas'.replaceAll('~', space);
    expect(arrange(paragraph(`Il dit :« Oui ! »Et la fin , qu'il n${prime}a pas`))).toEqual([
      paragraph(shown),
    ]);
  });

  it('met l’espace insécable que la source oublie devant un signe double, et dans les guillemets', () => {
    const space = String.fromCharCode(0xa0);
    const shown = 'Pourquoi~? «~Oui~; il est là~!~» Dit-il~: «~Non.~» (Ps. 4:2)'.replaceAll('~', space);
    expect(arrange(paragraph('Pourquoi? « Oui; il est là! » Dit-il: «Non.» (Ps. 4:2)'))).toEqual([
      paragraph(shown),
    ]);
    expect(arrange(paragraph(shown))).toEqual([paragraph(shown)]);
  });
});
