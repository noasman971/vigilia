// Chapelets de la bibliothèque : les grains, la place, et le dessin.
import { beforeEach, describe, expect, it } from 'vitest';
import type { Rosaries, RosaryBeadStep } from '../../../src/companion/texts.ts';
import { drawBeads } from '../../../src/screens/rosary/companion-ring.ts';
import {
  keepCompanionPlace,
  listLitBeads,
  openCompanionRosary,
  speakBeadStep,
} from '../../../src/screens/rosary/companion-steps.ts';
import { readRosaryRequest } from '../../../src/screens/rosary/rosary-request.ts';
import { describeRing } from '../../../src/screens/rosary/rosary-ring.ts';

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
const open = (serie?: string, mystere?: string, forme?: string, chapelet?: string, resumes = true) =>
  openCompanionRosary(rosaries, readRosaryRequest(serie, mystere, forme, chapelet), 'glorious', resumes);

beforeEach(() => keepCompanionPlace(null));

describe('ouvrir un chapelet', () => {
  it('celui du jour, un mystère, un autre, ou aucun', () => {
    expect(open()).toMatchObject({ series: 'glorious', step: 0 });
    expect(open('joyful', '1')).toMatchObject({ series: 'joyful', step: 2 });
    expect(open(undefined, undefined, undefined, 'michel')).toMatchObject({ rosary: { id: 'michel' } });
    expect(open(undefined, undefined, 'mercy')).toBeNull();
  });

  it('retrouve la place quittée, si le réglage le veut', () => {
    keepCompanionPlace({ ...open()!, step: 3 });
    expect(open()?.step).toBe(3);
    expect(open(undefined, undefined, undefined, 'michel')?.step).toBe(0);
    expect(open(undefined, undefined, undefined, undefined, false)?.step).toBe(0);
  });
});

it('le lecteur d’écran dit la prière, son rang et son mystère', () => {
  const spoken = speakBeadStep(step(7, { count: { rank: 3, of: 10 }, place: '1er mystère' }));
  expect(spoken).toBe('Lorem, 3 sur 10, 1er mystère');
});

describe('le dessin', () => {
  const FULL = `xgpppgm${'p'.repeat(10)}${`g${'p'.repeat(10)}`.repeat(4)}`;

  it('pose les cinq dizaines comme le chapelet du propriétaire', () => {
    const mine = drawBeads(FULL, 5, [0]);
    const his = describeRing(0);
    expect(mine.beads).toHaveLength(his.beads.length);
    his.beads.forEach(({ x, y }, index) => {
      expect(mine.beads[index]?.x).toBeCloseTo(x);
      expect(mine.beads[index]?.y).toBeCloseTo(y);
    });
    expect([mine.crossPath, mine.cordPath, mine.height]).toEqual([his.crossPath, his.cordPath, his.height]);
  });

  it('allume le grain qu’on prie, en dernier, et garde ceux qu’on a dits', () => {
    const { beads, cross } = drawBeads(FULL, 5, listLitBeads(chain.steps, 1));
    expect(cross).toBe('said');
    expect(beads.at(-1)).toMatchObject({ key: '1', state: 'now' });
    expect(beads.filter(({ state }) => state === 'now')).toHaveLength(1);
  });
});
