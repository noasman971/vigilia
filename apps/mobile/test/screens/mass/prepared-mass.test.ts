// Messe préparée d'avance : la même demande la rend telle quelle ; une autre la refait ; une panne ne se garde pas.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppEngine } from '../../../src/liturgy/engine.ts';
import * as massContent from '../../../src/screens/mass/mass-content.ts';
import type { FollowedMass } from '../../../src/screens/mass/mass-request.ts';
import { getMassContent, prepareMass } from '../../../src/screens/mass/prepared-mass.ts';
import { SETTINGS } from './mass-fixtures.ts';

vi.mock('../../../src/screens/mass/mass-content.ts', () => ({ readMassContent: vi.fn() }));
vi.mock('../../../src/liturgy/day-view.ts', () => ({
  describeDay: () => ({ masses: [{ massNumber: 1 }, { massNumber: 2 }], shownMassNumber: 1 }),
}));
vi.mock('../../../src/liturgy/shown-mass.ts', () => ({
  findShownMass: ({ masses }: { readonly masses: readonly unknown[] }) => masses[0],
}));

const read = vi.mocked(massContent.readMassContent);
const makeEngine = () => ({ mass: vi.fn(), ordinary: vi.fn() });
const makeSources = (engine = makeEngine()) =>
  ({ engine: engine as unknown as AppEngine }) as massContent.MassSources;
const TODAY: FollowedMass = { requestedDate: null, isToday: true, date: '2026-12-23', massNumber: null };

beforeEach(() => {
  read.mockReset().mockImplementation(() => ({ status: 'ready' }) as massContent.MassContent);
});

describe('la messe préparée', () => {
  it('se rend telle quelle à la même demande, d’où qu’elle vienne', () => {
    const sources = makeSources();
    const mass = getMassContent(sources, TODAY, SETTINGS);
    // L'accueil ne donne pas de date à l'onglet, « Messe du jour » la donne : c'est la même messe.
    const asked = { ...TODAY, requestedDate: '2026-12-23' };
    expect(getMassContent(sources, asked, { ...SETTINGS })).toBe(mass);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('se refait pour un autre jour, une autre messe, un autre réglage, un autre moteur', () => {
    const sources = makeSources();
    getMassContent(sources, TODAY, SETTINGS);
    const others: readonly [massContent.MassSources, FollowedMass, typeof SETTINGS][] = [
      [sources, { ...TODAY, date: '2026-12-24' }, SETTINGS],
      [sources, { ...TODAY, massNumber: 2 }, SETTINGS],
      [sources, { ...TODAY, isToday: false }, SETTINGS],
      [sources, TODAY, { ...SETTINGS, showRubrics: !SETTINGS.showRubrics }],
      [makeSources(), TODAY, SETTINGS],
    ];
    for (const [rank, [from, followed, settings]] of others.entries()) {
      getMassContent(from, followed, settings);
      expect(read).toHaveBeenCalledTimes(rank + 2);
    }
  });

  it('ne garde pas une panne : la demande suivante réessaie', () => {
    const sources = makeSources();
    read.mockReturnValueOnce({ status: 'failed', heading: null, detail: 'panne' });
    expect(getMassContent(sources, TODAY, SETTINGS).status).toBe('failed');
    expect(getMassContent(sources, TODAY, SETTINGS).status).toBe('ready');
  });
});

it('se prépare un calcul à la fois : les propres, la messe entière, puis la page', () => {
  const engine = makeEngine();
  const sources = makeSources(engine);
  const followed = { ...TODAY, date: '2026-12-25', massNumber: 2 };
  const steps = prepareMass(sources, followed, SETTINGS);
  const count = () => [engine.mass, engine.ordinary, read].map(({ mock }) => mock.calls.length);
  const seen: number[][] = [];
  for (let step = steps.next(); step.done !== true; step = steps.next()) seen.push(count());
  expect([...seen, count()]).toEqual([
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [1, 1, 1],
  ]);
  expect(engine.ordinary).toHaveBeenCalledWith('2026-12-25', 2);
  getMassContent(sources, followed, SETTINGS);
  expect(read).toHaveBeenCalledTimes(1);
});
