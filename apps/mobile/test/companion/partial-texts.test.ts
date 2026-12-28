// Une source retirée n'emporte pas les autres : chaque document se lit avec ce qui lui reste.
import { describe, expect, it } from 'vitest';
import { completeDevotions, NO_DEVOTIONS } from '../../src/companion/public-devotions.ts';
import { completeRosaries, readPublicRosaries } from '../../src/companion/public-rosaries.ts';
import { readDevotions, readRosaries } from '../../src/companion/texts.ts';
import type { Library } from '../../src/library/library-types.ts';

const openWith = (name: string, content: unknown) =>
  ({ readDocument: (asked: string) => (asked === name ? content : null) }) as unknown as Library;
const PRAYER = { id: 'pater', title: 'Notre Père', latin: 'Pater', french: '', note: '' };
const COMMON = { ...NO_DEVOTIONS, prayers: [PRAYER], morning: [['pater'], []] as const };

describe('prières et saints', () => {
  it('sans les prières en français : celles de la base de contenu, et les saints restent', () => {
    const saints = [{ day: '12-26', name: 'Saint', detail: '', life: '' }];
    const devotions = completeDevotions(readDevotions(openWith('devotions', { saints })), COMMON);
    expect(devotions).toEqual({ ...COMMON, saints });
  });

  it('sans les saints : les prières restent', () => {
    const own = {
      prayers: [{ ...PRAYER, french: 'Notre Père' }],
      morning: [['pater'], []],
      evening: [[], []],
      groups: [],
    };
    const devotions = completeDevotions(readDevotions(openWith('devotions', own)), COMMON);
    expect(devotions).toEqual({ ...own, saints: [], shelf: [] });
  });
});

describe('latin sans source', () => {
  const DOUBTFUL = ['fatima', 'ange', 'memorare', 'suscipe', 'etude', 'adoro', 'angelus'];
  const complete = (prayers: readonly object[]) =>
    completeDevotions(
      readDevotions(openWith('devotions', { prayers, morning: [[], []], evening: [[], []], groups: [] })),
      COMMON,
    ).prayers;
  const write = (id: string, french: string) => ({ id, title: id, latin: 'Verba', french, note: '' });

  it('ne se montre pas : la prière reste, en français', () => {
    const prayers = complete([...DOUBTFUL, 'anima'].map((id) => write(id, 'Des mots')));
    for (const id of DOUBTFUL) {
      expect(
        prayers.find((prayer) => prayer.id === id),
        id,
      ).toEqual({ ...write(id, 'Des mots'), latin: '' });
    }
    expect(prayers.find(({ id }) => id === 'anima')?.latin).toBe('Verba');
  });

  it('sans son français, elle n’a plus rien de sûr à montrer : elle n’est pas dans la liste', () => {
    expect(complete([write('memorare', ''), write('anima', '')]).map(({ id }) => id)).toEqual([
      'anima',
      'pater',
    ]);
  });
});

describe('chapelets', () => {
  const common = readPublicRosaries(null, 'simple');
  const chain = { beads: 'xg', steps: [] };
  const rosaries = [
    { id: 'rosaire', title: 'Le chapelet', detail: '', pendant: 5, series: { joyful: chain } },
  ];

  it('sans les méditations : les chapelets restent, avec le nom des mystères', () => {
    const found = completeRosaries(readRosaries(openWith('rosaries', { rosaries })), common);
    expect(found.rosaries.map(({ id }) => id)).toEqual(['rosaire']);
    expect(found.mysteries).toEqual(common.mysteries);
  });

  it('sans les chapelets : ceux de l’app, et les méditations restent', () => {
    const mysteries = {
      joyful: [{ name: 'Un', fruit: '', passage: ['Texte'], reference: '', paragraphs: [] }],
    };
    const found = completeRosaries(readRosaries(openWith('rosaries', { mysteries })), common);
    expect(found.rosaries.map(({ id }) => id)).toEqual(['rosaire']);
    expect(found.rosaries[0]?.series.glorious).toEqual(common.rosaries[0]?.series.glorious);
    // Mystère par mystère : ceux que le document n'a pas gardent leur nom.
    expect(found.mysteries.joyful).toEqual([mysteries.joyful[0], ...common.mysteries.joyful!.slice(1)]);
    expect(found.mysteries.glorious).toEqual(common.mysteries.glorious);
  });
});
