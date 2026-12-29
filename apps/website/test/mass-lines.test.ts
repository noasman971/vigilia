// Découpe du texte d'une messe : jetons et marques d'édition, sur des textes de remplissage.
import { describe, expect, it } from 'vitest';
import { cleanText, splitMassText } from '../src/content/mass-lines.ts';

const PRAYERS: Readonly<Record<string, string>> = {
  'Dominus vobiscum': 'V. Versus unus.\nR. Responsum unum.',
  Gloria: 'V. Prima pars. \nR. Secunda pars.',
  Oremus: 'v. Oratio incipit.',
  'Per Dominum': 'v. Conclusio.\nR. Finis.',
  'Laus tibi': 'R. Laus.\nS. Vox submissa.',
};
const split = (text: string) => splitMassText(text, (name) => PRAYERS[name] ?? null);

describe('lignes d’une messe', () => {
  it('distinguent référence, titre, verset, répons et texte', () => {
    expect(split('!Ps 0:0\n!!Titulus\n#Titulus\nV. Versus\nR. Responsum\nv. Textus\nTextus')).toEqual([
      ['ref', 'Ps 0:0'],
      ['h', 'Titulus'],
      ['h', 'Titulus'],
      ['v', 'Versus'],
      ['r', 'Responsum'],
      ['t', 'Textus'],
      ['t', 'Textus'],
    ]);
  });

  it('mettent la prière à la place de son jeton', () => {
    expect(split('&Gloria')).toEqual([['t', 'Prima pars. Secunda pars.']]);
    expect(split('$Oremus')).toEqual([['v', 'Oratio incipit.']]);
    expect(split('$Per Dominum.')).toEqual([['t', 'Conclusio.']]);
    expect(split('$Laus tibi')).toEqual([['t', 'Vox submissa.']]);
    expect(split('&DominusVobiscum')).toEqual([
      ['v', 'Versus unus.'],
      ['r', 'Responsum unum.'],
    ]);
    expect(split('$Deo gratias')).toEqual([]);
  });

  it('refusent un jeton dont la base n’a pas la prière', () => {
    expect(() => split('$Ignota')).toThrow(/Ignota/);
  });

  it('gardent une seule marque entre deux oraisons, et aucune au bord', () => {
    expect(split('_\nPrima\n_\n_\nSecunda\n_')).toEqual([
      ['t', 'Prima'],
      ['t', '_'],
      ['t', 'Secunda'],
    ]);
  });

  it('perdent les marques d’édition, sans perdre un mot', () => {
    expect(cleanText('Unus wait10 duo ` tres~ {quattuor} + quinque &Alpha; &#509;')).toBe(
      'Unus duo tres quattuor ✠ quinque Α ǽ',
    );
  });
});
