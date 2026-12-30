import { describe, expect, it } from 'vitest';
import type { ArchiveVolume } from '../../src/books/archive-page.ts';
import { describeRequest, readPage } from '../../src/books/book-page.ts';

/** Une ligne inventée : ses mots, son bord gauche et sa hauteur. Une lettre fait 10 points de large ; une page, 1000. */
type Row = readonly [text: string, left: number, top: number];

const writeRow = ([text, left, top]: Row): string => {
  let at = left;
  const words = text.split(' ').map((word) => {
    const start = at;
    at += word.length * 10 + 10;
    const signs = word.replaceAll('&', '&amp;').replaceAll("'", '&apos;');
    return `<WORD coords="${start},${top + 30},${at - 10},${top},${top + 28}">${signs}</WORD>`;
  });
  return `<LINE>\n${words.join('\n')}\n</LINE>`;
};
const writePage = (leaf: number, rows: readonly Row[]): string =>
  `<OBJECT data="x" usemap="bateau_${String(leaf).padStart(4, '0')}.djvu" width="1200">
    <PARAGRAPH>${rows.map(writeRow).join('\n')}</PARAGRAPH></OBJECT>\n<MAP name="x"/>`;
const answer = (...pages: readonly string[]): string => `<DjVuXML><BODY>${pages.join('\n')}</BODY></DjVuXML>`;

/** Soixante lettres : une ligne pleine, de 100 à 700. */
const FULL = 'La mer est grande et le bateau est petit, mais le marin rame.';
const VOLUME: ArchiveVolume = {
  item: 'le-bateau',
  leaves: [[7, 60, 900]],
  heading: /^CHAPITRE /u,
  hyphenated: ['garde-toi'],
};
const read = (rows: readonly Row[], volume: Partial<ArchiveVolume> = {}) =>
  readPage(answer(writePage(7, rows)), { ...VOLUME, ...volume });

describe('volume d’Internet Archive', () => {
  it('un volume se demande en une fois', () => {
    expect(describeRequest(VOLUME)).toEqual({
      site: 'archive',
      url: 'https://archive.org/download/le-bateau/le-bateau_djvu.xml',
    });
    expect(describeRequest({ ...VOLUME, file: 'bateau1' }).url).toBe(
      'https://archive.org/download/le-bateau/bateau1_djvu.xml',
    );
  });

  it('la place d’une ligne dit ce qu’elle est : titre, ligne au milieu, début ou suite d’un alinéa', () => {
    expect(
      read([
        ['CHAPITRE II.', 340, 100],
        ['DU VENT.', 360, 160],
        [FULL, 130, 220],
        [FULL, 100, 280],
        [FULL, 100, 340],
        ['Il dort.', 100, 400],
        [FULL, 130, 460],
      ]),
    ).toEqual([
      { kind: 'heading', text: 'CHAPITRE II.' },
      { kind: 'centered', text: 'DU VENT.' },
      { kind: 'paragraph', text: `${FULL} ${FULL} ${FULL} Il dort.` },
      { kind: 'paragraph', text: FULL },
    ]);
  });

  it('laisse le titre courant et les notes, hors de la bande de la recette', () => {
    const rows: readonly Row[] = [
      ['— 24 —', 380, 10],
      [FULL, 100, 100],
      ['(1) Un avis du traducteur.', 100, 950],
    ];
    expect(read(rows)).toEqual([{ kind: 'paragraph', text: FULL }]);
  });

  it('un alinéa et un mot continuent d’une page à l’autre', () => {
    const pages = answer(
      writePage(7, [
        [FULL, 100, 100],
        [`${FULL.slice(0, 55)} voya-`, 100, 160],
      ]),
      writePage(8, [
        ['geur, garde -', 100, 100],
        ['toi du vent et du sel, car la mer est à qui la connaît bien.', 100, 160],
      ]),
    );
    const [block, ...others] = readPage(pages, {
      ...VOLUME,
      leaves: [
        [7, 60, 900],
        [8, 60, 900],
      ],
    });
    expect(others).toEqual([]);
    expect(block?.text).toContain('voyageur, garde-toi du vent');
  });

  it('recoud une ligne que le site a coupée en deux, et remet ses mots dans l’ordre', () => {
    const halves: readonly Row[] = [
      ['le bateau est petit, mais le marin rame.', 320, 103],
      ['La mer est grande et', 100, 100],
    ];
    expect(read([...halves, [FULL, 100, 160]])[0]?.text).toBe(`${FULL} ${FULL}`);
  });

  it('rend les signes du livre, et ôte les appels de notes', () => {
    const line = "Il dit (1) : « L'eau , (l) c'est la vie (Ps. 12); garde- la (12). »";
    expect(
      read([
        [line, 100, 100],
        [FULL, 100, 160],
      ])[0]?.text,
    ).toBe(`Il dit\u00a0: «\u00a0L’eau, c’est la vie (Ps. 12)\u00a0; garde-la.\u00a0» ${FULL}`);
  });

  it('refuse une autre réponse, une page absente ou vide', () => {
    expect(() => readPage(undefined, VOLUME)).toThrow('le-bateau : réponse illisible.');
    expect(() => readPage(answer(writePage(6, [[FULL, 100, 100]])), VOLUME)).toThrow(
      'le-bateau : page 7 absente de la réponse.',
    );
    expect(() => read([['— 24 —', 380, 10]])).toThrow('le-bateau : page 7 sans texte dans sa bande.');
  });
});
