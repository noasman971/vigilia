// Chapelets sans les textes de la bibliothèque : les mêmes grains et le même dessin, avec les prières publiques.
import { describe, expect, it } from 'vitest';
import { completeRosaries, readPublicRosaries } from '../../src/companion/public-rosaries.ts';
import type { CompanionRosary, Rosaries } from '../../src/companion/texts.ts';
import { DECADES, MYSTERY_SERIES } from '../../src/devotions/rosary-steps.ts';
import { nameMystery } from '../../src/screens/rosary/rosary-words.ts';
import { SAMPLE_ROSARY, sampleText } from '../devotions/rosary-sample.ts';

const find = ({ rosaries }: Rosaries, id: string): CompanionRosary => {
  const rosary = rosaries.find((known) => known.id === id);
  if (rosary === undefined) throw new Error(`Chapelet ${id} absent.`);
  return rosary;
};
const RING = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;
/** Le grain que chaque pas d'une dizaine allume : celui d'avant à la page du mystère, le gros, puis les petits. */
const DECADE_KINDS = `pg${'p'.repeat(11)}`;

describe('sans aucun texte', () => {
  const rosaries = readPublicRosaries(null, 'simple');

  it('un seul chapelet, ses quatre séries, cinq mystères par série', () => {
    expect(rosaries.rosaries.map(({ id }) => id)).toEqual(['rosaire']);
    for (const series of MYSTERY_SERIES) {
      const chain = find(rosaries, 'rosaire').series[series];
      expect(chain?.beads).toBe(RING);
      const pages = chain?.steps.filter(({ mystery }) => mystery !== null) ?? [];
      expect(pages.map(({ title }) => title)).toEqual(DECADES.map((rank) => nameMystery(series, rank)));
      expect(rosaries.mysteries[series]).toHaveLength(5);
    }
  });

  it('allume un petit grain à chaque Ave, un gros au Pater', () => {
    const { steps } = find(rosaries, 'rosaire').series.joyful;
    expect(steps).toHaveLength(72);
    expect(steps.map(({ bead }) => RING[bead]).join('')).toBe(`xgpppp${DECADE_KINDS.repeat(5)}m`);
    expect(steps[0]?.prayers).toEqual(['croix', 'credo']);
    expect(steps[71]).toMatchObject({ title: 'Pour finir', prayers: ['salve', 'croix'] });
    expect(steps[8]).toMatchObject({ prayers: ['ave'], count: { rank: 1, of: 10 }, mystery: null });
    expect(steps[8]?.place).toBe(`1ᵉʳ mystère : ${nameMystery('joyful', 1)}`);
  });

  it('ne dit rien des passages ni des méditations qui manquent', () => {
    expect(rosaries.mysteries.joyful?.[0]).toEqual({
      ...{ name: nameMystery('joyful', 1), fruit: '', passage: [], reference: '', paragraphs: [] },
    });
  });
});

describe('avec les documents du chapelet', () => {
  it('la forme choisie, la Miséricorde, et chaque méditation', () => {
    const simple = readPublicRosaries(SAMPLE_ROSARY, 'simple');
    const full = readPublicRosaries(SAMPLE_ROSARY, 'full');
    expect(simple.rosaries.map(({ id }) => id)).toEqual(['rosaire', 'misericorde']);
    expect(find(full, 'rosaire').series.joyful.steps.length).toBeGreaterThan(
      find(simple, 'rosaire').series.joyful.steps.length,
    );
    const said = find(simple, 'rosaire').series.joyful.steps.flatMap(({ prayers }) => prayers);
    expect(said).toContain(sampleText('o-my-jesus'));
    expect(said).toContain('ave');
    expect(simple.mysteries.sorrowful?.[1]).toMatchObject({
      passage: SAMPLE_ROSARY.mysteries.sorrowful[1]?.passage,
      reference: 'Référence sorrowful 2',
    });
    expect(find(simple, 'misericorde').series.joyful.steps.some(({ mystery }) => mystery !== null)).toBe(
      false,
    );
  });
});

describe('avec les chapelets de la bibliothèque', () => {
  const chain = find(readPublicRosaries(null, 'simple'), 'rosaire').series.joyful;
  const own: Rosaries = {
    mysteries: { joyful: [], sorrowful: [], glorious: [] },
    rosaries: [
      { id: 'rosaire', title: 'Inventé', detail: '', pendant: 5, series: { joyful: chain } },
      { id: 'michel', title: 'Couronne', detail: '', pendant: 4, series: { joyful: chain } },
    ],
  };

  it('ils restent tels quels, et le Rosaire gagne les mystères lumineux', () => {
    const both = completeRosaries(own, readPublicRosaries(null, 'simple'));
    expect(find(both, 'michel')).toBe(own.rosaries[1]);
    expect(find(both, 'rosaire').series.joyful).toBe(chain);
    const luminous = find(both, 'rosaire').series.luminous?.steps ?? [];
    expect(luminous).toHaveLength(chain.steps.length);
    expect(luminous[8]?.place).toBe(`1ᵉʳ mystère : ${nameMystery('luminous', 1)}`);
    expect(luminous[2]).toBe(chain.steps[2]);
    expect(luminous[6]).toMatchObject({ title: nameMystery('luminous', 1), mystery: 0 });
    expect(both.mysteries.luminous).toHaveLength(5);
  });

  it('sans eux, les chapelets publics', () => {
    const common = readPublicRosaries(null, 'simple');
    expect(completeRosaries(null, common)).toBe(common);
  });
});
