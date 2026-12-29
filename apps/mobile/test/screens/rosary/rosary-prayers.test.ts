// Prières d'un chapelet : une seule par pas, et le français des documents du chapelet d'abord.
import { describe, expect, it } from 'vitest';
import { NO_DEVOTIONS } from '../../../src/companion/public-devotions.ts';
import type { BeadChain, Devotions, RosaryBeadStep } from '../../../src/companion/texts.ts';
import {
  readRosaryPrayer,
  speakRosaryPrayer,
  splitPrayers,
} from '../../../src/screens/rosary/rosary-prayers.ts';
import { SAMPLE_ROSARY, sampleText } from '../../devotions/rosary-sample.ts';

const prayer = (id: string, title: string) => ({
  ...{ id, title, latin: `Lorem ${id}.`, french: `Texte inventé ${id}.`, note: '' },
});
const devotions: Devotions = {
  ...NO_DEVOTIONS,
  prayers: [
    ...[prayer('croix', 'Signe de la croix'), prayer('gloria', 'Gloire au Père')],
    ...[
      prayer('pater', 'Notre Père'),
      prayer('ave', 'Je vous salue, Marie'),
      prayer('salve', 'Salve Regina'),
    ],
    prayer('fatima', 'Prière inventée'),
  ],
};
const step = (title: string, prayers: readonly string[], more: Partial<RosaryBeadStep> = {}) => ({
  ...{ title, place: '', prayers, count: null, bead: 3, mystery: null },
  ...more,
});
const split = (steps: readonly RosaryBeadStep[]) => splitPrayers({ beads: 'xg', steps }, devotions).steps;
const outline = (chain: BeadChain['steps']) =>
  chain.map(({ title, place, prayers }) => [title, place, ...prayers]);

describe('une prière à la fois', () => {
  it('un pas d’une seule prière ne change pas', () => {
    const steps = [step('Ave', ['ave']), step('Mystère', [], { mystery: 0 })];
    expect(split(steps)).toEqual(steps);
  });

  it('chaque prière prend son nom ; le grain, le compte et le mystère restent', () => {
    const place = '2ᵉ mystère : Inventé';
    const count = { rank: 1, of: 3 };
    const found = split([
      step('Au nom du Père', ['croix']),
      step('Gloire au Père', ['gloria', 'fatima'], { place, count, bead: 7 }),
      step('Fin', ['ave']),
    ]).slice(1, 3);
    expect(found).toEqual([
      step('Gloire au Père', ['gloria'], { place, count, bead: 7 }),
      step('Prière inventée', ['fatima'], { place, count, bead: 7 }),
    ]);
  });

  it('le nom d’un moment passe à côté du nom de la prière', () => {
    expect(outline(split([step('Début', ['ave']), step('Pour finir', ['salve', 'croix'])]))).toEqual([
      ['Début', '', 'ave'],
      ['Salve Regina', 'Pour finir', 'salve'],
      ['Au nom du Père', 'Pour finir', 'croix'],
    ]);
  });

  it('un texte sans nom prend celui du pas, ou celui du moment ; deux de suite ne se disent pas pareil', () => {
    const steps = [
      step('Au nom du Père', ['croix', 'Phrase une.', 'Phrase deux.']),
      step('Salutation', ['Phrase trois.', 'pater'], { place: '1ʳᵉ salutation' }),
      step('Fin', ['Phrase quatre.', 'croix']),
    ];
    expect(outline(split(steps))).toEqual([
      ['Au nom du Père', '', 'croix'],
      ['Pour commencer', '', 'Phrase une.'],
      ['Pour commencer (suite)', '', 'Phrase deux.'],
      ['Salutation', '1ʳᵉ salutation', 'Phrase trois.'],
      ['Notre Père', '1ʳᵉ salutation', 'pater'],
      ['Fin', '', 'Phrase quatre.'],
      ['Au nom du Père', 'Fin', 'croix'],
    ]);
  });

  it('une prière que l’app n’a plus ne laisse ni pas vide, ni sa clé à l’écran', () => {
    expect(outline(split([step('Au nom du Père', ['croix', 'contr']), step('Seule', ['contr'])]))).toEqual([
      ['Au nom du Père', '', 'croix'],
      ['Seule', ''],
    ]);
    expect(readRosaryPrayer('contr', devotions, null)).toEqual({ latin: '', french: '' });
  });
});

describe('texte d’une prière', () => {
  it('le latin de l’app, et le français des documents du chapelet s’ils sont là', () => {
    expect(readRosaryPrayer('pater', devotions, null).french).toBe('Texte inventé pater.');
    expect(readRosaryPrayer('pater', devotions, SAMPLE_ROSARY)).toEqual({
      ...{ latin: 'Lorem pater.', french: sampleText('pater') },
    });
    // Ces documents n'ont pas cette prière : le texte de l'app reste.
    expect(readRosaryPrayer('salve', devotions, SAMPLE_ROSARY).french).toBe('Texte inventé salve.');
  });

  it('un texte écrit dans le pas est en français', () => {
    expect(readRosaryPrayer('Phrase une.', devotions, SAMPLE_ROSARY)).toEqual({
      ...{ latin: '', french: 'Phrase une.' },
    });
  });

  it('se lit comme il se montre : les langues du réglage, ou celle qu’il a', () => {
    const both = { latin: 'Lorem.', french: 'Texte.' };
    expect(
      (['latin', 'french', 'both'] as const).map((language) => speakRosaryPrayer(both, language)),
    ).toEqual(['Lorem.', 'Texte.', 'Lorem. Texte.']);
    expect(speakRosaryPrayer({ latin: '', french: 'Texte.' }, 'latin')).toBe('Texte.');
    expect(speakRosaryPrayer({ latin: 'Lorem.', french: '' }, 'french')).toBe('Lorem.');
  });
});
