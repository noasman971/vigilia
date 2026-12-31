import { describe, expect, it } from 'vitest';
import { readBlocks } from '../../src/books/wikisource-html.ts';

// Phrases inventées : le dépôt est public, et aucun texte de livre n'y entre.
describe('lecture d’une page de Wikisource', () => {
  it('rend les alinéas et les titres, dans l’ordre', () => {
    const html = `<div class="prp-pages-output"><h2 id="a" class="tmp"> LIVRE UN.</h2>
      <div style="text-align:center;clear:both;">UN TITRE.</div> <p>1. Une phrase\ninventée. </p><p>Une autre.\n</p></div>`;
    expect(readBlocks(html)).toEqual([
      { kind: 'heading', text: 'LIVRE UN.' },
      { kind: 'centered', text: 'UN TITRE.' },
      { kind: 'paragraph', text: '1. Une phrase inventée.' },
      { kind: 'paragraph', text: 'Une autre.' },
    ]);
  });

  it('garde les italiques, sans espace à leurs bords', () => {
    expect(readBlocks('<p>Il dit&#160;: <i>Venez à </i>moi<i> tous</i>.</p>')).toEqual([
      { kind: 'paragraph', text: `Il dit${String.fromCharCode(0xa0)}: ⟦Venez à⟧ moi ⟦tous⟧.` },
    ]);
  });

  it('réunit une italique que l’appel d’une note coupait, et ôte une italique vide', () => {
    const call =
      '<sup id="r" class="reference"><a href="#n"><span class="cite-bracket">&#91;</span>1</a></sup>';
    expect(readBlocks(`<p><i>Un</i>${call}<i> mot</i><i></i>${call}.</p>`)).toEqual([
      { kind: 'paragraph', text: '⟦Un mot⟧.' },
    ]);
  });

  it('marque un mot que la page imprimée coupe en deux, et lui seul', () => {
    const page = '<span><span class="pagenum" id="4"></span></span>';
    expect(readBlocks(`<p>le ba-&#32;${page}teau, et ${page}la mer - bleue</p>`)).toEqual([
      { kind: 'paragraph', text: 'le ba¬teau, et la mer - bleue' },
    ]);
  });

  it('un mot coupé par un changement de page reste entier', () => {
    const page = '<span><span class="pagenum ws-pagenum" id="34" title="Page:x"></span></span>';
    expect(readBlocks(`<p>une phra${page}se</p>`)).toEqual([{ kind: 'paragraph', text: 'une phrase' }]);
  });

  it('laisse l’en-tête du site, ses styles, ses commentaires et la liste des notes', () => {
    const html = `<div><div class="ws-noexport"><div>Menu</div></div><style>.a{}</style><!-- rapport <p> -->
      <p>Texte.</p></div><ol class="references"><li><span>Joan.</span></li></ol>`;
    expect(readBlocks(html)).toEqual([{ kind: 'paragraph', text: 'Texte.' }]);
  });

  it('un retour à la ligne vaut une espace', () => {
    expect(readBlocks('<div style="text-align:center;">DU BIEN,<br />ET DU MAL.</div>')).toEqual([
      { kind: 'centered', text: 'DU BIEN, ET DU MAL.' },
    ]);
  });

  it('commence au titre demandé : ce qui précède n’est pas lu, ses images non plus', () => {
    const html =
      '<div><h2 id="PREFACE">PRÉFACE</h2><figure><img src="a" /></figure><p>Avant.</p><h2 id="UN">UN</h2><p>Texte.</p></div>';
    expect(readBlocks(html, 'UN')).toEqual([
      { kind: 'heading', text: 'UN' },
      { kind: 'paragraph', text: 'Texte.' },
    ]);
    expect(() => readBlocks(html, 'DEUX')).toThrow('Titre absent : DEUX');
  });

  it('garde le mot que montre Wikisource, et note celui du livre imprimé', () => {
    const html = '<p>Il est <span class="coquille" title="grant&#160;">grand&#160;!</span></p><p>Oui.</p>';
    const space = String.fromCharCode(0xa0);
    expect(readBlocks(html)).toEqual([
      {
        kind: 'paragraph',
        text: `Il est grand${space}!`,
        misprints: [{ printed: 'grant', shown: `grand${space}!` }],
      },
      { kind: 'paragraph', text: 'Oui.' },
    ]);
  });

  it('lit un mot en gras comme les autres', () => {
    expect(readBlocks('<p><strong>CHAPITRE XII.</strong></p>')).toEqual([
      { kind: 'paragraph', text: 'CHAPITRE XII.' },
    ]);
  });

  it('refuse une balise ou un signe qu’il ne connaît pas : rien ne se perd sans qu’on le sache', () => {
    expect(() => readBlocks('<p>Un <table><tr></tr></table></p>')).toThrow('Balise inconnue : table');
    expect(readBlocks('<p>Il&#xa0;va &#x2014; l&#8217;île</p>')[0]?.text).toBe('Il\u00a0va — l’île');
    expect(readBlocks('<div>Fin<hr />Début</div>').map(({ text }) => text)).toEqual(['Fin', 'Début']);
    expect(() => readBlocks('<p>Un &nimporte; mot</p>')).toThrow('Signe inconnu : &nimporte;');
  });
});
