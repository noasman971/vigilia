// Chapelets de la bibliothèque : les grains, la place, ce qui se dit et ce qui se sent, et le dessin.
import { describe, expect, it } from 'vitest';
import type { RosaryPlace } from '../../../src/devotions/rosary-place.ts';
import { readPublicRosaries } from '../../../src/companion/public-rosaries.ts';
import type { Rosaries, RosaryBeadStep } from '../../../src/companion/texts.ts';
import { drawBeads } from '../../../src/screens/rosary/companion-ring.ts';
import {
  findDecadeMystery,
  listLitBeads,
  openCompanionRosary,
  readChain,
  selectBeadVibration,
  speakBeadStep,
  type RosaryOpening,
} from '../../../src/screens/rosary/companion-steps.ts';
import { readRosaryRequest } from '../../../src/screens/rosary/rosary-request.ts';
import { SAMPLE_ROSARY } from '../../devotions/rosary-sample.ts';

const step = (bead: number, more: Partial<RosaryBeadStep> = {}): RosaryBeadStep => ({
  ...{ title: 'Lorem', place: '', prayers: [], count: null, bead, mystery: null },
  ...more,
});
const chain = { beads: 'xgpppgmpp', steps: [step(0), step(1), step(5, { mystery: 0 }), step(7), step(8)] };
const rosaries: Rosaries = {
  mysteries: { joyful: [], sorrowful: [], glorious: [] },
  rosaries: [
    {
      id: 'rosaire',
      title: 'Le chapelet',
      detail: '',
      pendant: 5,
      series: { joyful: chain, glorious: chain },
    },
    { id: 'michel', title: 'Couronne', detail: '', pendant: 4, series: { joyful: chain } },
  ],
};
const open = (
  serie?: string,
  mystere?: string,
  forme?: string,
  chapelet?: string,
  left: RosaryPlace | null = null,
) =>
  openCompanionRosary(rosaries, readRosaryRequest(serie, mystere, forme, chapelet), {
    ...{ seriesOfDay: 'glorious', showsLuminous: false, left },
  });

describe('ouvrir un chapelet', () => {
  it('celui du jour, un mystère, un autre, ou aucun', () => {
    expect(open()).toMatchObject({ series: 'glorious', step: 0 });
    expect(open('joyful', '1')).toMatchObject({ series: 'joyful', step: 2 });
    expect(open(undefined, undefined, undefined, 'michel')).toMatchObject({ rosary: { id: 'michel' } });
    expect(open(undefined, undefined, 'mercy')).toBeNull();
  });

  it('retrouve la place quittée, dans le même chapelet et la même série', () => {
    const left: RosaryPlace = { rosary: 'rosaire', series: 'joyful', step: 3, savedAt: 0 };
    const reopen = (serie?: string, chapelet?: string, place = left) =>
      open(serie, undefined, undefined, chapelet, place);
    expect(reopen()).toMatchObject({ series: 'joyful', step: 3 });
    expect(reopen('joyful')?.step).toBe(3);
    expect(reopen('glorious')).toMatchObject({ series: 'glorious', step: 0 });
    expect(reopen(undefined, 'michel')?.step).toBe(0);
    // Un pas que ce chapelet n'a pas : on repart de la croix.
    expect(reopen(undefined, undefined, { ...left, step: 99 })?.step).toBe(0);
  });
});

describe('mystères lumineux', () => {
  const common = readPublicRosaries(null, 'simple');
  const openLuminous = (address: readonly string[], opening: Partial<RosaryOpening>) =>
    openCompanionRosary(common, readRosaryRequest(address[0], address[1], undefined), {
      ...{ seriesOfDay: 'joyful', showsLuminous: false, left: null, ...opening },
    });
  const left: RosaryPlace = { rosary: 'rosaire', series: 'luminous', step: 9, savedAt: 0 };

  it('réglage éteint : ni une adresse, ni une place gardée ne les ouvre ; celui du jour, à la croix', () => {
    expect(openLuminous(['luminous'], {})).toMatchObject({ series: 'joyful', step: 0 });
    expect(openLuminous(['luminous', '2'], {})).toMatchObject({ series: 'joyful', step: 0 });
    expect(openLuminous([], { left })).toMatchObject({ series: 'joyful', step: 0 });
  });

  it('réglage allumé : les deux les ouvrent', () => {
    const shown = { showsLuminous: true };
    const second = openLuminous(['luminous', '2'], shown)!;
    expect(second.series).toBe('luminous');
    expect(readChain(second).steps[second.step]).toMatchObject({ title: 'Les Noces de Cana', mystery: 1 });
    expect(openLuminous([], { ...shown, left })).toMatchObject({ series: 'luminous', step: 9 });
  });
});

describe('une place gardée dans une autre forme', () => {
  const chains = {
    latin: readPublicRosaries(null, 'simple'),
    simple: readPublicRosaries(SAMPLE_ROSARY, 'simple'),
    full: readPublicRosaries(SAMPLE_ROSARY, 'full'),
  };
  type Form = keyof typeof chains;
  const FORMS = Object.keys(chains) as Form[];
  const listSteps = (form: Form) => chains[form].rosaries[0]!.series.joyful.steps;
  const reopen = (from: Form, to: Form, rank: number) => {
    const steps = listSteps(from);
    const left: RosaryPlace = {
      ...{ rosary: 'rosaire', series: 'joyful', step: rank, savedAt: 0 },
      ...{ bead: steps[rank]!.bead, stepCount: steps.length },
    };
    const opening = { seriesOfDay: 'joyful', showsLuminous: false, left } as const;
    const place = openCompanionRosary(
      chains[to],
      readRosaryRequest(undefined, undefined, undefined),
      opening,
    )!;
    return { rank: place.step, step: readChain(place).steps[place.step]! };
  };

  it('reprend au même grain, jamais à un autre ; dans la même forme, au même pas', () => {
    for (const from of FORMS) {
      for (const to of FORMS) {
        for (const [rank, { bead, count }] of listSteps(from).entries()) {
          const found = reopen(from, to, rank);
          if (from === to) expect(found.rank).toBe(rank);
          // La médaille : seule la forme complète va jusqu'à elle.
          else if (to !== 'full' && bead === 6) expect(found.rank).toBe(0);
          else {
            expect(found.step.bead, `${from}, ${to}, ${rank}`).toBe(bead);
            if (count?.of === 10) expect(found.step.count).toEqual(count);
          }
        }
      }
    }
  });
});

it('le lecteur d’écran dit la prière, son rang et son mystère ; à la page du mystère, son fruit', () => {
  const spoken = speakBeadStep(step(7, { count: { rank: 3, of: 10 }, place: '1er mystère' }));
  expect(spoken).toBe('Lorem, 3 sur 10, 1er mystère');
  expect(speakBeadStep(step(7, { place: '1er mystère' }), 'dolor')).toBe('Lorem, 1er mystère, Fruit : dolor');
});

describe('le mystère de la dizaine', () => {
  it('à sa page et à chacun de ses grains ; ni avant la première, ni après la dernière', () => {
    const { rosaries: known } = readPublicRosaries(SAMPLE_ROSARY, 'full');
    const { steps } = readChain({ rosary: known[0]!, series: 'joyful' });
    const found = steps.map((_, rank) => findDecadeMystery(steps, rank));
    const [first, last] = [found.indexOf(0), found.lastIndexOf(4)];
    expect(found.slice(0, first)).toEqual(found.slice(0, first).map(() => null));
    expect(steps[first]?.mystery).toBe(0);
    expect(last).toBeLessThan(steps.length - 1);
    expect(found.slice(last + 1)).toEqual(found.slice(last + 1).map(() => null));
    // Cinq dizaines, à la suite, d'autant de pas.
    const counts = [0, 1, 2, 3, 4].map((mystery) => found.filter((rank) => rank === mystery).length);
    expect(new Set(counts).size).toBe(1);
    expect(counts[0]).toBeGreaterThan(12);
    expect(found.slice(first, last + 1)).toEqual([...found.slice(first, last + 1)].sort());
  });
});

describe('ce que la main sent', () => {
  const feel = ({ rosaries: known }: Rosaries, id: string) => {
    const chain = known.find((rosary) => rosary.id === id)!.series.joyful;
    const signs = { pater: '2', 'gloria-patri': 'L', ave: '.' } as const;
    return chain.steps
      .map((_, rank) => signs[selectBeadVibration(chain, rank) as keyof typeof signs])
      .join('')
      .slice(1);
  };
  const TEN = '.'.repeat(10);

  it('deux coups au mystère et au Pater, un bref à l’Ave, un long quand la dizaine est dite', () => {
    // Le Credo, le Pater, trois Ave, le Gloria ; puis les dizaines, et rien après.
    expect(feel(readPublicRosaries(null, 'simple'), 'rosaire')).toBe(`.2...L${`22${TEN}L`.repeat(5)}`);
    // Les deux invocations d'après le Gloria sont brèves.
    expect(feel(readPublicRosaries(SAMPLE_ROSARY, 'simple'), 'rosaire')).toBe(
      `.2...L${`22${TEN}L..`.repeat(5)}`,
    );
  });

  it('la grâce, juste après le dixième Ave, ne se prend pas pour un onzième', () => {
    expect(feel(readPublicRosaries(SAMPLE_ROSARY, 'full'), 'rosaire')).toBe(
      `....2......L${`22${TEN}LL...`.repeat(5)}....`,
    );
  });

  it('la Miséricorde : deux coups à chaque gros grain, une seule fois par grain', () => {
    // Prière d'ouverture sur le gros grain, puis une autre sur le même ; Pater ; Ave ; Credo.
    expect(feel(readPublicRosaries(SAMPLE_ROSARY, 'full'), 'misericorde')).toBe(
      `2.2..${`2${TEN}`.repeat(5)}`,
    );
  });
});

describe('le dessin', () => {
  const FULL = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;

  it('allume le grain qu’on prie, en dernier, et garde ceux qu’on a dits', () => {
    const { beads, cross } = drawBeads(FULL, 5, listLitBeads(chain.steps, 1));
    expect(cross).toBe('said');
    expect(beads.at(-1)).toMatchObject({ key: '1', state: 'now' });
    expect(beads.filter(({ state }) => state === 'now')).toHaveLength(1);
  });
});
