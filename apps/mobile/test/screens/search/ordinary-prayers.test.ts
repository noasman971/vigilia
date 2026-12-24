// De l'ordinaire composé aux prières à chercher. Textes factices : ils ne sont d'aucun livre.
import type { ComposedOrdinary, MassPlan, MassTextPiece } from '@vigilia/liturgy-engine';
import { describe, expect, test, vi } from 'vitest';
import { listOrdinaryPrayers } from '../../../src/screens/search/ordinary-prayers.ts';
import {
  findTodayMass,
  listWitnessMasses,
  prepareOrdinary,
} from '../../../src/screens/search/prepare-ordinary.ts';
import { mass, NO_TEXTS, omittedPart, paragraph, part, piece, proper } from '../mass/mass-fixtures.ts';

const OCCURRENCE = { date: '2026-12-23', massNumber: 1, role: 'ordinary' } as const;
const names = { pope: 'Tertio', bishop: '' };
/** « rang texte » de chaque ligne, une liste par prière. */
const outline = (...items: readonly (readonly MassTextPiece[])[]) =>
  listOrdinaryPrayers(
    mass([
      part(
        'canon',
        items.map((pieces) => paragraph(...pieces)),
      ),
    ]),
    {
      ...{ occurrence: OCCURRENCE, texts: NO_TEXTS, names },
    },
  ).map(({ lines }) => lines.map(({ text, rank }) => `${rank} ${text}`));

describe('listOrdinaryPrayers', () => {
  test('un paragraphe est une prière, même en plusieurs morceaux', () => {
    expect(outline([piece('v. Lorem.'), piece('R. Ipsum.')], [piece('v. Dolor.')])).toEqual([
      ['0 Lorem.', '1 Ipsum.'],
      ['3 Dolor.'],
    ]);
  });

  test('une phrase coupée se lit d’un trait', () => {
    expect(outline([piece('v. Lorem,'), piece('ipsum.', { isJoined: true })])).toEqual([['0 Lorem, ipsum.']]);
  });

  test('ni les rubriques, ni les titres : les mots qu’elles séparent se suivent', () => {
    expect(outline([piece('!!Titulus\n!Rubrica\nv. Lorem (Rubrica media) ipsum.')])).toEqual([
      ['2 Lorem ipsum.'],
    ]);
  });

  test('une croix au milieu d’un mot ne le coupe pas ; entre deux mots, elle reste', () => {
    expect(outline([piece('v. Bene + dicat lorem + ipsum.')])[0]?.[0]).toMatch(/lorem ✠ ipsum\.$/);
    expect(outline([piece('v. Lorem bene + díctam.')])).toEqual([['0 Lorem benedíctam.']]);
  });

  test('ni un propre, ni la préface commune : l’index les a, avec leur jour', () => {
    const preface = proper('!Titulus\nv. Lorem.', {
      token: '&prefatio',
      sources: [
        { domain: 'missa', file: 'Ordo/Prefationes', section: 'Communis', variantCondition: '', lines: null },
      ],
    });
    expect(
      outline([piece('v. Ante.'), proper('Lorem.'), piece('v. Inter.')], [preface, piece('v. Post.')]),
    ).toEqual([['0 Ante.'], ['2 Inter.'], ['6 Post.']]);
  });

  test('ce qu’un propre appelle se cherche, à part de la prière d’avant', () => {
    const called = piece('R. Ipsum.\nS. Per dolor.', { token: '$Laus tibi' });
    expect(outline([piece('v. Ante.'), proper('Lorem.'), called])).toEqual([
      ['0 Ante.'],
      ['2 Ipsum.', '3 Per dolor.'],
    ]);
  });

  test('le nom du pape est celui de la page', () => {
    expect(outline([piece('v. Lorem N.p ipsum.')])).toEqual([['0 Lorem Tertio ipsum.']]);
  });

  test('une partie omise n’a rien', () => {
    const parts = [omittedPart('gloria')];
    expect(listOrdinaryPrayers(mass(parts), { occurrence: OCCURRENCE, texts: NO_TEXTS, names })).toEqual([]);
  });
});

const TODAY = '2026-12-23';
/** Chaque jour a les messes 1 et 3, et montre la 3 d'abord. `gloriaDates` : les jours où elle a le Gloria. */
const createPlanner = (gloriaDates: readonly string[] = ['2026-12-27']) => ({
  plan: (date: string) =>
    ({
      masses: [
        { massNumber: 1, gloria: true },
        { massNumber: 3, gloria: gloriaDates.includes(date) },
      ],
      shownMassNumber: 3,
    }) as unknown as MassPlan,
});
const REFUSING = {
  plan: (): MassPlan => {
    throw new RangeError('jour refusé');
  },
};

describe('findTodayMass', () => {
  test('la messe suivie si ce jour l’a, sinon celle qu’il montre d’abord', () => {
    const find = (followed: number | null) => findTodayMass(createPlanner(), TODAY, followed);
    expect(find(1)).toEqual({ today: TODAY, massNumber: 1 });
    expect(find(null)).toEqual({ today: TODAY, massNumber: 3 });
    expect(find(2)).toEqual({ today: TODAY, massNumber: 3 });
  });

  test('un jour refusé n’a pas de messe', () => {
    expect(findTodayMass(REFUSING, TODAY, 1)).toEqual({ today: TODAY, massNumber: null });
  });
});

describe('listWitnessMasses', () => {
  const list = async (engine: ReturnType<typeof createPlanner>, massNumber: number | null = 1) =>
    (await listWitnessMasses(engine, { today: TODAY, massNumber }, { aborted: false }))?.map(
      (address) => `${address.date} ${address.massNumber}`,
    );

  test('la messe d’aujourd’hui, le dimanche, les Défunts, Pâques, et les deux messes du Jeudi saint', async () => {
    expect(await list(createPlanner())).toEqual([
      ...['2026-12-23 1', '2026-12-27 3', '2027-11-02 3', '2027-03-28 3'],
      ...['2027-03-25 1', '2027-03-25 3'],
    ]);
  });

  test('si le dimanche n’a pas de Gloria, le premier jour qui l’a s’ajoute', async () => {
    const masses = await list(createPlanner(['2027-01-04', '2026-12-30']));
    expect(masses?.slice(0, 4)).toEqual(['2026-12-23 1', '2026-12-27 3', '2026-12-30 3', '2027-11-02 3']);
  });

  test('un moteur qui refuse chaque jour ne rend rien', async () => {
    expect(await list(REFUSING, null)).toEqual([]);
  });

  test('s’arrête quand on le demande', async () => {
    const today = { today: TODAY, massNumber: 1 };
    expect(await listWitnessMasses(createPlanner(), today, { aborted: true })).toBeNull();
  });
});

describe('prepareOrdinary', () => {
  const createEngine = (compose: (date: string) => ComposedOrdinary) => ({
    ...createPlanner(),
    ordinary: vi.fn((date: string, _massNumber: number) => compose(date)),
  });
  const sayDate = (date: string) => mass([part('canon', [paragraph(piece(`v. Lorem ${date}.`))])]);
  const prepare = (engine: ReturnType<typeof createEngine>, signal = { aborted: false }) =>
    prepareOrdinary({ engine, texts: NO_TEXTS, names }, { today: TODAY, massNumber: 1 }, signal);

  test('compose chaque messe témoin, et garde le numéro de la messe à ouvrir', async () => {
    const engine = createEngine(sayDate);
    const index = await prepare(engine);
    expect(engine.ordinary).toHaveBeenCalledTimes(6);
    expect(index?.map(({ occurrence }) => `${occurrence.date} ${occurrence.massNumber}`)).toEqual([
      ...['2026-12-23 1', '2026-12-27 3', '2027-11-02 3', '2027-03-28 3', '2027-03-25 1'],
    ]);
  });

  test('un texte continu (Vendredi et Samedi saints) est un propre, même ce qu’il appelle', async () => {
    const engine = createEngine((date) => ({ ...sayDate(date), isFullText: date === TODAY }));
    expect((await prepare(engine))?.[0]?.occurrence.date).toBe('2026-12-27');
  });

  test('un jour que le moteur refuse laisse répondre les autres, sans rien noter', async () => {
    const warn = vi.spyOn(console, 'warn');
    const engine = createEngine((date) => {
      if (date === TODAY) throw new RangeError('jour refusé');
      return sayDate(date);
    });
    expect((await prepare(engine))?.map(({ occurrence }) => occurrence.date)).toEqual([
      ...['2026-12-27', '2027-11-02', '2027-03-28', '2027-03-25'],
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  test('s’arrête quand on le demande', async () => {
    const signal = { aborted: false };
    const engine = createEngine((date) => {
      signal.aborted = true;
      return sayDate(date);
    });
    expect(await prepare(engine, signal)).toBeNull();
    expect(engine.ordinary).toHaveBeenCalledTimes(1);
  });
});
