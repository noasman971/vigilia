import { describe, expect, it } from 'vitest';
import { describeRequest, listDivisions, readPage } from '../../src/books/book-page.ts';
import { answerPage, heading } from './fake-book.ts';

const WORK = 'cpg-1/versions/le-bateau';

/** Page de Fribourg pour une division inventée. */
const answerDivision = (text: string): string =>
  `<html><script>if (1 < 2) {}</script><div class="detail-view-header">Un marin<br/></div>
    <div class="">
      ${text}
    </div>
    <div class="ornament"><img src="/img/pattern.png" /></div><footer>© 2026 &copy;</footer></html>`;

describe('page de Wikisource', () => {
  const page = { page: 'Le Bateau/Texte (é)', start: 'DEBUT' };

  it('se demande à son API, et se lit à partir de son titre', () => {
    expect(describeRequest(page)).toEqual({
      site: 'wikisource',
      url: 'https://fr.wikisource.org/w/api.php?action=parse&format=json&formatversion=2&prop=text&page=Le+Bateau%2FTexte+%28%C3%A9%29',
    });
    expect(readPage(answerPage(), page)[0]).toEqual(heading('PARTIE UNE.'));
  });
});

describe('pages d’un volume de Wikisource', () => {
  const pages = { volume: 'Un marin, vol. 3.djvu', from: 57, to: 58, start: 'LIVRE_PREMIER.' };
  const mark = (page: number) =>
    `<span class="pagenum ws-pagenum" title="Page:Un marin, vol. 3.djvu/${page}"></span>`;
  const answer = (text: string) => ({ parse: { text: `<div>${text}</div>` } });
  const book = `<p>Notice.</p><h2 id="LIVRE_PREMIER.">LIVRE PREMIER.</h2><p>${mark(57)}La mer ${mark(58)}monte.</p>`;

  it('se demandent ensemble, et se lisent à partir de leur titre', () => {
    const { site, url } = describeRequest(pages);
    expect(site).toBe('wikisource');
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      ...{ action: 'parse', format: 'json', formatversion: '2', prop: 'text', contentmodel: 'wikitext' },
      text: '<pages index="Un marin, vol. 3.djvu" from=57 to=58 />',
    });
    expect(readPage(answer(book), pages)).toEqual([
      heading('LIVRE PREMIER.'),
      { kind: 'paragraph', text: 'La mer monte.' },
    ]);
  });

  it('refuse une réponse à qui une page manque', () => {
    expect(() => readPage(answer(book.replace(mark(58), '')), pages)).toThrow(
      'Un marin, vol. 3.djvu : page 58 absente de la réponse.',
    );
    expect(() => readPage({ error: {} }, pages)).toThrow(
      'Un marin, vol. 3.djvu : réponse de Wikisource illisible.',
    );
  });
});

describe('page de la Bibliothek der Kirchenväter', () => {
  const [page] = listDivisions(WORK, 2, 4);
  if (page === undefined) throw new Error('Aucune page.');

  it('chaque division a la sienne, à la suite', () => {
    expect(listDivisions(WORK, 2, 4).map((one) => describeRequest(one))).toEqual(
      [2, 3, 4].map((number) => ({
        site: 'kirchenvaeter',
        url: `https://bkv.unifr.ch/fr/works/${WORK}/divisions/${number}`,
      })),
    );
  });

  it('ne garde que le texte du livre, sans ce que le site met autour', () => {
    expect(
      readPage(answerDivision('<h2>Chapitre I</h2>\n<p>Il <i>souffle</i>.</p><p>Il pleut.</p>'), page),
    ).toEqual([
      { kind: 'heading', text: 'Chapitre I' },
      { kind: 'paragraph', text: 'Il ⟦souffle⟧.' },
      { kind: 'paragraph', text: 'Il pleut.' },
    ]);
  });

  it('laisse les notes que le site range sous le texte, et leurs appels', () => {
    const call = '<sup id="fnref1:2"><a href="#fn:2" class="footnote-ref">1</a></sup>';
    const notes =
      '<div class="footnotes"><hr /><ol><li id="fn:2"><p>Un navire.&#160;<a href="#fnref1:2" rev="footnote" class="footnote-backref">&#8617;</a></p></li></ol></div>';
    expect(readPage(answerDivision(`<p>Le bateau${call}. Il part.</p>${notes}`), page)).toEqual([
      { kind: 'paragraph', text: 'Le bateau. Il part.' },
    ]);
  });

  it('ôte l’espace que l’imprimeur laissait avant une virgule ou dans une parenthèse', () => {
    const text = '<p>La mer , grande ( Act. 7. 20. ) , est calme ; elle dort .</p>';
    expect(readPage(answerDivision(text), page)).toEqual([
      { kind: 'paragraph', text: 'La mer, grande (Act. 7. 20.), est calme ; elle dort.' },
    ]);
  });

  it('rend l’apostrophe et le « œ » du livre imprimé, que la source tape autrement', () => {
    const text = "<p>L'oeil et le Coeur de l’OEUVRE coexistent, comme la moelle : 'oeufs' ou œufs.</p>";
    expect(readPage(answerDivision(text), page)).toEqual([
      {
        kind: 'paragraph',
        text: 'L’œil et le Cœur de l’ŒUVRE coexistent, comme la moelle : ’œufs’ ou œufs.',
      },
    ]);
  });

  it('refuse une page sans texte, ou d’une autre forme', () => {
    expect(() => readPage('<html>Erreur</html>', page)).toThrow(
      `${WORK}/divisions/2 : page sans texte, ou d’une autre forme.`,
    );
    expect(() => readPage(answerDivision(''), page)).toThrow('page sans texte');
    expect(() => readPage(answerDivision('<p><blink>Il pleut.</blink></p>'), page)).toThrow(
      'Balise inconnue',
    );
  });
});

describe('page de Project Gutenberg', () => {
  const page = { ebook: 12, first: 'LIVRE PREMIER', after: 'TABLE' };
  const answer = (text: string): string =>
    `<html><style>p { margin: 0 }</style><body><section class="pg-header"><h2>Licence</h2></section><h2>PRÉFACE</h2>
      <p>Avis.</p><h2 class="nobreak">LIVRE PREMIER</h2>${text}<div class="chapter"></div>
      <h2 class="nobreak">TABLE</h2><table><tr><td>Livre premier</td></tr></table></body></html>`;

  it('un livre tient dans une seule page', () => {
    expect(describeRequest(page)).toEqual({
      site: 'gutenberg',
      url: 'https://www.gutenberg.org/cache/epub/12/pg12-images.html',
    });
  });

  it('garde ce qui va du premier titre à la table, sans les notes ni leurs appels', () => {
    const call = '<a class="fnanchor pginternal" href="#Footnote_1" id="FNanchor_1">[1]</a>';
    const note =
      '<div class="footnote"><p><a href="#FNanchor_1" class="pginternal"><span class="label">[1]</span></a> Ps. <small>XC</small>.</p></div>';
    expect(
      readPage(answer(`<h3 id="c1">I<br>\nLa mer.</h3><p>Elle est\ngrande${call}.</p>${note}`), page),
    ).toEqual([
      heading('LIVRE PREMIER'),
      heading('I La mer.'),
      { kind: 'paragraph', text: 'Elle est grande.' },
    ]);
  });

  it('refuse une page sans ses deux titres, ou qui les a deux fois', () => {
    expect(() => readPage('<html>Erreur</html>', page)).toThrow(
      'Livre 12 : « LIVRE PREMIER » 0 fois en titre, 1 attendue.',
    );
    expect(() => readPage(answer('<h2>TABLE</h2>'), page)).toThrow(
      'Livre 12 : « TABLE » 2 fois en titre, 1 attendue.',
    );
    expect(() => readPage(undefined, page)).toThrow('Livre 12 : réponse illisible.');
  });
});
