import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeRequest, readPage } from '../../src/books/book-page.ts';
import { openReviewedText } from '../../src/books/open-reviewed-text.ts';
import type { ReviewedText } from '../../src/books/reviewed-text.ts';
import { resolveContentPaths } from '../../src/paths.ts';

const VOLUME: ReviewedText = { reviewed: 'bateau.txt', pages: [[7, 9]], heading: /^CHAPITRE [IVX]+$/u };
const TEXT = `# [7]CHAPITRE I

# Du vent.

Le bateau avance.

Il est pe[8]tit, et la mer est grande.
\u0020
[9]Le marin dort (Ps. 12).
`;
const read = (text: unknown) => readPage(text, VOLUME);

describe('texte relu d’un livre que personne n’a transcrit', () => {
  it('ne se demande à aucun site', () => {
    expect(describeRequest(VOLUME)).toEqual({ site: 'reviewed', url: 'bateau.txt' });
  });

  it('rend titres, lignes au milieu et alinéas, sans la marque des pages, même au milieu d’un mot', () => {
    const blocks = [
      { kind: 'heading', text: 'CHAPITRE I' },
      { kind: 'centered', text: 'Du vent.' },
      { kind: 'paragraph', text: 'Le bateau avance.' },
      { kind: 'paragraph', text: 'Il est petit, et la mer est grande.' },
      { kind: 'paragraph', text: 'Le marin dort (Ps. 12).' },
    ];
    expect(read(TEXT)).toEqual(blocks);
    expect(read(TEXT.replaceAll('\n', '\r\n'))).toEqual(blocks);
  });

  it('refuse un fichier où une page manque, change de place ou est en trop', () => {
    expect(() => read(undefined)).toThrow('bateau.txt : fichier illisible.');
    expect(() => read(TEXT.replace('[8]', ''))).toThrow('bateau.txt : page 8 absente, ou pas à son rang.');
    expect(() => read(TEXT.replace('[9]', ''))).toThrow('bateau.txt : page 9 absente, ou pas à son rang.');
    expect(() => read(`${TEXT}\n[10]La table.`)).toThrow('bateau.txt : page 10 après la dernière.');
  });

  it('saute les pages de notes que la recette laisse, et elles seules', () => {
    const text = TEXT.replace('[9]', '[12]');
    expect(
      readPage(text, {
        ...VOLUME,
        pages: [
          [7, 8],
          [12, 12],
        ],
      }),
    ).toHaveLength(5);
    expect(() => read(text)).toThrow('bateau.txt : page 9 absente, ou pas à son rang.');
  });

  it('montre le mot juste à la place d’une faute de l’imprimeur, et garde les deux', () => {
    const [, , block] = read(TEXT.replace('avance', '{avauce|avance}'));
    expect(block).toEqual({
      ...{ kind: 'paragraph', text: 'Le bateau avance.' },
      misprints: [{ printed: 'avauce', shown: 'avance' }],
    });
  });

  it('se lit sur le poste ; absent, la commande dit où le mettre', () => {
    const paths = resolveContentPaths(mkdtempSync(join(tmpdir(), 'vigilia-relus-')));
    expect(() => openReviewedText(paths, 'bateau.txt')).toThrow(
      'Texte relu absent : content/private/livres-relus/bateau.txt.',
    );
    mkdirSync(paths.reviewedBooks, { recursive: true });
    writeFileSync(join(paths.reviewedBooks, 'bateau.txt'), TEXT);
    expect(openReviewedText(paths, 'bateau.txt')).toBe(TEXT);
  });
});
