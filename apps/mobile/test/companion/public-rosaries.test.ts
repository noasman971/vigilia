// Chapelets de l'app dans les quatre cas : sans document, avec « rosary » seul, avec « rosaries » seul, avec les deux.
import { describe, expect, it } from 'vitest';
import { completeRosaries, readPublicRosaries } from '../../src/companion/public-rosaries.ts';
import type { BeadChain, CompanionRosary, Rosaries } from '../../src/companion/texts.ts';
import { DECADES, MYSTERY_SERIES } from '../../src/devotions/rosary-steps.ts';
import { nameMystery } from '../../src/screens/rosary/rosary-words.ts';
import { SAMPLE_ROSARY, sampleText } from '../devotions/rosary-sample.ts';

const find = ({ rosaries }: Rosaries, id: string): CompanionRosary => {
  const rosary = rosaries.find((known) => known.id === id);
  if (rosary === undefined) throw new Error(`Chapelet ${id} absent.`);
  return rosary;
};
const listIds = ({ rosaries }: Rosaries) => rosaries.map(({ id }) => id);
const listSaid = (rosary: CompanionRosary) => rosary.series.joyful.steps.flatMap(({ prayers }) => prayers);
const RING = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;
/** Le grain que chaque pas d'une dizaine allume : celui d'avant à la page du mystère, le gros, puis les petits. */
const DECADE_KINDS = `pg${'p'.repeat(11)}`;

describe('sans aucun document', () => {
  const rosaries = readPublicRosaries(null, 'simple');

  it('un seul chapelet, ses quatre séries, cinq mystères par série', () => {
    expect(listIds(rosaries)).toEqual(['rosaire']);
    for (const series of MYSTERY_SERIES) {
      const chain = find(rosaries, 'rosaire').series[series];
      expect(chain?.beads).toBe(RING);
      const pages = chain?.steps.filter(({ mystery }) => mystery !== null) ?? [];
      expect(pages.map(({ title }) => title)).toEqual(DECADES.map((rank) => nameMystery(series, rank)));
      expect(rosaries.mysteries[series]).toHaveLength(5);
    }
  });

  it('allume un petit grain à chaque Ave, un gros au Pater ; une seule prière par pas', () => {
    const { steps } = find(rosaries, 'rosaire').series.joyful;
    expect(steps).toHaveLength(72);
    expect(steps.map(({ bead }) => RING[bead]).join('')).toBe(`xxgpppp${DECADE_KINDS.repeat(5)}`);
    expect(steps.slice(0, 2).map(({ prayers }) => prayers)).toEqual([['croix'], ['credo']]);
    // Rien après le Gloria de la cinquième dizaine : la fin attend le propriétaire.
    expect(steps.at(-1)).toMatchObject({
      ...{ title: 'Gloire au Père', place: `5ᵉ mystère : ${nameMystery('joyful', 5)}`, prayers: ['gloria'] },
    });
    expect(steps[9]).toMatchObject({ prayers: ['ave'], count: { rank: 1, of: 10 }, mystery: null });
    expect(steps[9]?.place).toBe(`1ᵉʳ mystère : ${nameMystery('joyful', 1)}`);
  });

  it('ne dit rien des passages ni des méditations qui manquent', () => {
    expect(rosaries.mysteries.joyful?.[0]).toEqual({
      ...{ name: nameMystery('joyful', 1), fruit: '', passage: [], reference: '', paragraphs: [] },
    });
  });

  it('un document absent ne change rien', () => {
    expect(completeRosaries(null, rosaries)).toBe(rosaries);
  });
});

describe('avec « rosary » seul', () => {
  const simple = readPublicRosaries(SAMPLE_ROSARY, 'simple');
  const full = readPublicRosaries(SAMPLE_ROSARY, 'full');

  it('la forme choisie, la Miséricorde, et chaque méditation', () => {
    expect(listIds(simple)).toEqual(['rosaire', 'misericorde']);
    expect([simple, full].map((all) => find(all, 'rosaire').series.joyful.steps.length)).toEqual([82, 102]);
    expect(listSaid(find(simple, 'rosaire'))).toEqual(
      expect.arrayContaining([sampleText('o-my-jesus'), 'ave']),
    );
    expect(simple.mysteries.sorrowful?.[1]).toMatchObject({
      passage: SAMPLE_ROSARY.mysteries.sorrowful[1]?.passage,
      reference: 'Référence sorrowful 2',
      paragraphs: [
        ...[
          'Offrande sorrowful 2.',
          'Méditation sorrowful 2, alinéa 1.',
          'Méditation sorrowful 2, alinéa 2.',
        ],
      ],
    });
  });

  it('jamais deux prières sur une même page, et aucune page sans prière', () => {
    for (const { series } of [...simple.rosaries, ...full.rosaries]) {
      for (const { steps } of Object.values(series)) {
        expect(steps.filter(({ mystery, prayers }) => prayers.length !== (mystery === null ? 1 : 0))).toEqual(
          [],
        );
      }
    }
  });

  it('la grâce du mystère se dit après sa dizaine, dans la forme complète', () => {
    const { steps } = find(full, 'rosaire').series.glorious!;
    const graces = steps.filter(({ title }) => title === 'Grâces du mystère');
    expect(graces.map(({ prayers }) => prayers)).toEqual(DECADES.map((rank) => [`Grâce glorious ${rank}.`]));
  });

  it('la Miséricorde n’a pas de mystère, mais dit sa dizaine', () => {
    const { steps } = find(simple, 'misericorde').series.joyful;
    expect(steps.some(({ mystery }) => mystery !== null)).toBe(false);
    expect(steps.at(-1)).toMatchObject({ place: 'Cinquième dizaine', count: { rank: 10, of: 10 } });
  });
});

/** Rosaire inventé du document « rosaries » : le fruit de chaque mystère est écrit à côté de son rang, comme dans le vrai. */
function writeOwnChain(series: string): BeadChain {
  const writeRank = (rank: number) => (rank === 1 ? '1ᵉʳ' : `${rank}ᵉ`);
  const step = (title: string, more: object) => ({
    ...{ title, place: '', prayers: ['ave'], count: null, bead: 1, mystery: null, ...more },
  });
  return {
    beads: 'xgp',
    steps: [
      step('Inventé', { bead: 0 }),
      ...DECADES.flatMap((rank) => [
        step(`Nom ${series} ${rank}`, {
          ...{
            place: `${writeRank(rank)} mystère. Fruit : fruit ${series} ${rank}`,
            prayers: [],
            mystery: rank - 1,
          },
        }),
        step('Prière inventée', { place: `${writeRank(rank)} mystère : Nom ${series} ${rank}` }),
      ]),
    ],
  };
}
const crown = {
  ...{ id: 'michel', title: 'Couronne', detail: '', pendant: 4, series: { joyful: writeOwnChain('x') } },
};
const own: Partial<Rosaries> = {
  rosaries: [
    {
      ...{ id: 'rosaire', title: 'Rosaire inventé', detail: '', pendant: 5 },
      series: {
        ...{ joyful: writeOwnChain('joyful'), sorrowful: writeOwnChain('sorrowful') },
        glorious: writeOwnChain('glorious'),
      },
    },
    { id: 'misericorde', title: 'Autre Miséricorde', detail: '', pendant: 5, series: crown.series },
    crown,
  ],
};

describe('avec « rosaries » seul', () => {
  const both = completeRosaries(own, readPublicRosaries(null, 'simple'));

  it('ses chapelets font foi, et le Rosaire gagne les mystères lumineux', () => {
    expect(listIds(both)).toEqual(['rosaire', 'misericorde', 'michel']);
    expect(find(both, 'michel')).toBe(crown);
    const { joyful, luminous } = find(both, 'rosaire').series;
    expect(joyful.steps).toHaveLength(11);
    expect(joyful.steps[2]).toEqual(own.rosaries![0]!.series.joyful.steps[2]);
    expect(luminous?.steps[1]).toMatchObject({
      ...{ title: nameMystery('luminous', 1), place: '1ᵉʳ mystère', mystery: 0 },
    });
    expect(luminous?.steps[2]?.place).toBe(`1ᵉʳ mystère : ${nameMystery('luminous', 1)}`);
  });

  it('chaque mystère a son nom et son fruit, lus à sa page ; le fruit ne s’écrit pas deux fois', () => {
    expect(both.mysteries.glorious?.[3]).toEqual({
      ...{ name: 'Nom glorious 4', fruit: 'fruit glorious 4', passage: [], reference: '', paragraphs: [] },
    });
    expect(find(both, 'rosaire').series.glorious?.steps[7]).toMatchObject({
      ...{ title: 'Nom glorious 4', place: '4ᵉ mystère' },
    });
  });

  it('un mystère lumineux sans fruit connu n’en a pas', () => {
    expect(both.mysteries.luminous?.map(({ fruit }) => fruit)).toEqual(['', '', '', '', '']);
  });

  it('une méditation qu’il donne se garde entière', () => {
    const told = {
      name: 'Dit',
      fruit: 'autre',
      passage: ['Verset'],
      reference: 'Réf.',
      paragraphs: ['Texte'],
    };
    const found = completeRosaries({ mysteries: { luminous: [told] } }, readPublicRosaries(null, 'simple'));
    expect(found.mysteries.luminous?.[0]).toEqual(told);
  });

  it('sans le Rosaire dans le document, celui de l’app reste', () => {
    const found = completeRosaries({ rosaries: [crown] }, readPublicRosaries(null, 'simple'));
    expect(listIds(found)).toEqual(['michel', 'rosaire']);
  });
});

describe('avec les deux documents', () => {
  const both = completeRosaries(own, readPublicRosaries(SAMPLE_ROSARY, 'full'));

  it('les formes et les prières de « rosary » font foi ; les autres chapelets restent', () => {
    expect(listIds(both)).toEqual(['rosaire', 'misericorde', 'michel']);
    expect(find(both, 'rosaire').series.joyful.steps).toHaveLength(102);
    expect(listSaid(find(both, 'misericorde'))).toContain(sampleText('eternal-father'));
    expect(find(both, 'michel')).toBe(crown);
    // Le réglage change toujours la forme.
    const simple = completeRosaries(own, readPublicRosaries(SAMPLE_ROSARY, 'simple'));
    expect(find(simple, 'rosaire').series.joyful.steps).toHaveLength(82);
  });

  it('chaque mystère réunit le nom et le fruit de l’un, le passage et la méditation de l’autre', () => {
    for (const series of ['joyful', 'sorrowful', 'glorious'] as const) {
      for (const [index, mystery] of (both.mysteries[series] ?? []).entries()) {
        const { passage, reference, offering, meditation } = SAMPLE_ROSARY.mysteries[series][index]!;
        expect(mystery).toEqual({
          ...{ name: `Nom ${series} ${index + 1}`, fruit: `fruit ${series} ${index + 1}` },
          ...{ passage, reference, paragraphs: [offering, ...meditation] },
        });
      }
    }
    expect(both.mysteries.luminous?.[0]).toMatchObject({
      ...{ name: nameMystery('luminous', 1), fruit: '', reference: 'Référence luminous 1' },
    });
  });

  it('le nom du mystère est le même à sa page et à côté de chaque Ave', () => {
    const { steps } = find(both, 'rosaire').series.sorrowful!;
    const page = steps.findIndex(({ mystery }) => mystery === 1);
    expect(steps[page]).toMatchObject({ title: 'Nom sorrowful 2', place: '2ᵉ mystère' });
    expect(steps[page + 3]).toMatchObject({ prayers: ['ave'], place: '2ᵉ mystère : Nom sorrowful 2' });
  });

  it('une méditation que « rosary » n’a pas vient de « rosaries »', () => {
    const told = {
      name: 'Dit',
      fruit: 'autre',
      passage: ['Verset'],
      reference: 'Réf.',
      paragraphs: ['Texte'],
    };
    const [first, ...rest] = SAMPLE_ROSARY.mysteries.joyful;
    const partial = {
      ...SAMPLE_ROSARY,
      mysteries: { ...SAMPLE_ROSARY.mysteries, joyful: [{ ...first!, passage: [], reference: '' }, ...rest] },
    };
    const library = { ...own, mysteries: { joyful: [told, told] } };
    const { joyful } = completeRosaries(library, readPublicRosaries(partial, 'simple')).mysteries;
    expect(joyful?.[0]).toMatchObject({ fruit: 'autre', passage: ['Verset'], reference: 'Réf.' });
    expect(joyful?.[0]?.paragraphs[0]).toBe('Offrande joyful 1.');
    expect(joyful?.[1]?.reference).toBe('Référence joyful 2');
  });
});
