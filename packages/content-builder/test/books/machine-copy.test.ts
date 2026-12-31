import { describe, expect, it } from 'vitest';
import { dropLineQuotes, repairSpaces } from '../../src/books/machine-copy.ts';

describe('les espaces d’une copie lue à la machine', () => {
  it('écrit les renvois à la Bible d’une seule façon', () => {
    expect(repairSpaces('Il vit.» ( Luc, vI,12.) Il mourut. »(Hébr. x, 3)')).toBe(
      'Il vit.» (Luc, VI, 12.) Il mourut. » (Hébr. X, 3)',
    );
  });

  it('sépare une parenthèse et un signe du mot qui les touche', () => {
    expect(repairSpaces('le vent(7)? la mer;et  le ciel (8)qui dort')).toBe(
      'le vent (7)? la mer; et le ciel (8) qui dort',
    );
  });

  it('rend une espace aux guillemets, et l’ôte devant un point ou après un trait d’union', () => {
    expect(repairSpaces('« Elle se leva, »dit-il, «et sortit » . Croyez- vous? «Oui »,dit-elle.')).toBe(
      '« Elle se leva, » dit-il, « et sortit ». Croyez-vous? « Oui », dit-elle.',
    );
  });

  it('sépare deux phrases, et recolle un mot autour de son trait d’union', () => {
    expect(repairSpaces('Est-ce la mer ?Vous,mes amis, avez -vous vu ?.. Ils sont eux - mêmes partis.')).toBe(
      'Est-ce la mer ? Vous, mes amis, avez-vous vu ?.. Ils sont eux-mêmes partis.',
    );
  });

  it('ne touche ni à une phrase ni à un verset bien écrits', () => {
    const written = 'Il vit (6), dit-il: « Oui, et non. » (Gen. X, 3.)';
    expect(repairSpaces(written)).toBe(written);
  });
});

describe('les guillemets de ligne', () => {
  it('garde une citation qui suit une citation dans une citation', () => {
    const written = '« Pierre dit : « Vous vivez. » Il est ainsi « heureux » et « sage », dit-il.';
    expect(dropLineQuotes(`${written} « Oui.`)).toBe(`${written} « Oui.`);
  });

  it('garde un guillemet nommé, quand le livre n’a pas fermé le précédent', () => {
    const text = 'Il dit : « Venez. Puis : la « mer » est là, « et le vent.';
    expect(dropLineQuotes(text)).toBe('Il dit : « Venez. Puis : la mer » est là, « et le vent.');
    expect(dropLineQuotes(text, ['mer » est'])).toBe(text);
  });
});
