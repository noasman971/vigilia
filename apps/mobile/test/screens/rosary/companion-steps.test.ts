// Chapelets de la bibliothèque : les grains, la place, et le dessin.
import { describe, expect, it } from 'vitest';
import type { RosaryPlace } from '../../../src/devotions/rosary-place.ts';
import type { Rosaries, RosaryBeadStep } from '../../../src/companion/texts.ts';
import { drawBeads } from '../../../src/screens/rosary/companion-ring.ts';
import {
  listLitBeads,
  openCompanionRosary,
  speakBeadStep,
} from '../../../src/screens/rosary/companion-steps.ts';
import { readRosaryRequest } from '../../../src/screens/rosary/rosary-request.ts';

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
) => openCompanionRosary(rosaries, readRosaryRequest(serie, mystere, forme, chapelet), 'glorious', left);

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

it('le lecteur d’écran dit la prière, son rang et son mystère', () => {
  const spoken = speakBeadStep(step(7, { count: { rank: 3, of: 10 }, place: '1er mystère' }));
  expect(spoken).toBe('Lorem, 3 sur 10, 1er mystère');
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
