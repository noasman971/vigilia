// « Sources et licences » : chaque source de la bibliothèque y est, avec ce que sa licence demande.
import { describe, expect, it } from 'vitest';
import type { Library } from '../../src/library/library-types.ts';
import { readLibraryCredits } from '../../src/screens/settings/library-credits.ts';

const SOURCE = {
  id: 'bible-une',
  name: 'Bible Une',
  authors: ['Auteur A', 'Auteur B'],
  edition: 'Édition de 1900. Scriptura.',
  url: 'https://example.org/',
  license: 'Domaine public',
  rightsStatus: 'libre',
  documents: [],
};
const open = (content: unknown) =>
  ({ readDocument: (name: string) => (name === 'sources' ? content : null) }) as unknown as Library;

describe('mentions de la bibliothèque', () => {
  it('le nom, les auteurs, l’édition et la licence', () => {
    expect(readLibraryCredits(open([SOURCE]))).toEqual([
      {
        id: 'bible-une',
        name: 'Bible Une',
        lines: ['Auteur A, Auteur B.', 'Édition de 1900. Scriptura.', 'Domaine public.'],
        url: 'https://example.org/',
      },
    ]);
  });

  it('une base sous ODbL dit où la demander, jamais qu’elle est dans le dépôt', () => {
    const [credit] = readLibraryCredits(open([{ ...SOURCE, id: 'eglises-une', license: 'ODbL 1.0' }]));
    expect(credit?.lines.at(-1)).toBe(
      'Cette base dérivée, sous la même licence, se demande ici : https://github.com/noasman971/vigilia/issues',
    );
    expect(credit?.lines.join(' ')).not.toContain('content/');
  });

  it('un texte pas encore relu le dit ; les autres n’ont pas de ligne de plus', () => {
    const [closed, plain] = readLibraryCredits(
      open([{ ...SOURCE, toProve: 'Relecture par un prêtre' }, SOURCE]),
    );
    expect(closed?.lines.at(-1)).toBe('Reste à faire : Relecture par un prêtre.');
    expect(plain?.lines).toHaveLength(3);
  });

  it('une adresse qui ne mène nulle part ne s’affiche pas', () => {
    const [credit] = readLibraryCredits(open([{ ...SOURCE, url: 'https://aucune-adresse.invalid/' }]));
    expect(credit?.url).toBe('');
  });

  it('sans bibliothèque, ou avec un document abîmé : rien', () => {
    expect(readLibraryCredits(null)).toEqual([]);
    expect(readLibraryCredits(open({ autre: 1 }))).toEqual([]);
    expect(readLibraryCredits(open([{ id: 3 }]))).toEqual([]);
  });
});
