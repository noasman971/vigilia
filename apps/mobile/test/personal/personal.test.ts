// « Moi » : ce qui se garde, ce qui s'ajoute et s'ôte, et un enregistrement abîmé qui ne fait pas perdre le reste.
import { describe, expect, test, vi } from 'vitest';
import { formatBackup, readBackup } from '../../src/backup/backup-file.ts';
import { readNovenas } from '../../src/devotions/stored-novenas.ts';
import { createPersonalSession } from '../../src/personal/personal-session.ts';
import {
  addIntention,
  ANGELUS_FAVOURITE,
  EMPTY_PERSONAL,
  isFavourite,
  isIntentionListFull,
  markPrayed,
  MAX_FIRST_NAME,
  MAX_INTENTION,
  MAX_INTENTIONS,
  parsePersonal,
  PERSONAL_KEY,
  removeIntention,
  setIntentionGranted,
  toggleFavourite,
  type Personal,
} from '../../src/personal/personal.ts';
import { CONTENT } from '../backup/backup-content.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const KNOWN = 'f-joseph';
const isPortrait = (name: string): name is typeof KNOWN => name === KNOWN;
const parse = (stored: unknown) => parsePersonal(stored, isPortrait);
const COMPLINE = { kind: 'hour', id: 'compline' } as const;
const KEPT: Personal = {
  firstName: 'Anne',
  portrait: KNOWN,
  favourites: [COMPLINE],
  intentions: [{ id: 'i1', text: 'Pour la paix', isGranted: true }],
  prayedDays: ['2026-12-24', '2026-12-26'],
};

describe('parsePersonal', () => {
  test('rend ce qui a été gardé', () => {
    expect(parse(JSON.parse(JSON.stringify(KEPT)))).toEqual(KEPT);
  });

  test.each([[null], ['x'], [3], [[]], [{}]])('rien de lisible (%j) : les valeurs de départ', (stored) => {
    expect(parse(stored)).toEqual(EMPTY_PERSONAL);
  });

  test('un élément abîmé s’ôte seul', () => {
    const stored = {
      ...KEPT,
      portrait: 'image-ancienne',
      favourites: [{ kind: 'autre', id: 'x' }, { kind: 'prayer', id: '../x' }, COMPLINE, null],
      intentions: [{ id: 'i2', text: '' }, ...KEPT.intentions, 'x'],
      prayedDays: ['hier', ...KEPT.prayedDays, 3],
    };
    expect(parse(stored)).toEqual({ ...KEPT, portrait: EMPTY_PERSONAL.portrait });
  });

  test('une prière de la bibliothèque se relit, une barre dans sa clé ; jamais une autre adresse', () => {
    const companions = ['memorare', 'moment/soir', 'chapelet/rosaire'].map(
      (id) => ({ kind: 'companion', id }) as const,
    );
    expect(parse({ ...KEPT, favourites: companions }).favourites).toEqual(companions);
    const broken = ['moment/', '/soir', 'moment/soir/x', '../soir', '', 3].map((id) => ({
      ...{ kind: 'companion', id },
    }));
    const others = [{ kind: 'prayer', id: 'moment/soir' }];
    expect(parse({ ...KEPT, favourites: [...broken, ...others] }).favourites).toEqual([]);
  });

  test.each([
    { kind: 'companion', id: 'angelus' },
    { kind: 'prayer', id: 'regina-caeli' },
  ])('l’ancien favori « $kind $id » devient celui de leur page, une seule fois', (former) => {
    const read = (favourites: readonly unknown[]) => parse({ ...KEPT, favourites }).favourites;
    expect(read([former, COMPLINE])).toEqual([ANGELUS_FAVOURITE, COMPLINE]);
    expect(read([ANGELUS_FAVOURITE, COMPLINE, former])).toEqual([ANGELUS_FAVOURITE, COMPLINE]);
  });
});

describe('changements', () => {
  test('un favori s’ajoute à la fin, et le même geste l’ôte', () => {
    const angelus = { kind: 'angelus', id: 'angelus' } as const;
    const added = toggleFavourite(KEPT, angelus);
    expect(added.favourites).toEqual([COMPLINE, angelus]);
    expect(isFavourite(added, { kind: 'angelus', id: 'angelus' })).toBe(true);
    expect(toggleFavourite(added, angelus)).toEqual(KEPT);
    // Même clé, autre genre : ce n'est pas le même favori.
    expect(isFavourite(KEPT, { kind: 'prayer', id: 'compline' })).toBe(false);
  });

  test('une intention s’ajoute en tête, se dit exaucée, s’ôte ; vide, elle ne change rien', () => {
    const added = addIntention(KEPT, 'i2', '  Pour un ami\n');
    expect(added.intentions[0]).toEqual({ id: 'i2', text: 'Pour un ami', isGranted: false });
    expect(setIntentionGranted(added, 'i2', true).intentions.map(({ isGranted }) => isGranted)).toEqual([
      true,
      true,
    ]);
    expect(removeIntention(added, 'i2')).toEqual(KEPT);
    expect(addIntention(KEPT, 'i3', ' \n ')).toBe(KEPT);
    expect(addIntention(KEPT, 'i3', 'x'.repeat(MAX_INTENTION + 1)).intentions[0]?.text).toHaveLength(
      MAX_INTENTION,
    );
  });

  test('200 intentions, pas une de plus : la plus ancienne ne part jamais sans qu’on le demande', () => {
    const intentions = Array.from({ length: MAX_INTENTIONS }, (_, rank) => ({
      ...{ id: `i${rank}`, text: 'Pour la paix', isGranted: false },
    }));
    const full = { ...KEPT, intentions };
    expect(isIntentionListFull(full)).toBe(true);
    expect(addIntention(full, 'une de plus', 'Pour un ami')).toBe(full);
    const { intentions: next } = addIntention(removeIntention(full, 'i7'), 'une de plus', 'Pour un ami');
    expect([next.length, next[0]?.id, next.at(-1)?.id]).toEqual([MAX_INTENTIONS, 'une de plus', 'i199']);
  });

  test('un jour de prière se note une fois, à sa place ; au-delà de 400, le plus ancien part', () => {
    expect(markPrayed(KEPT, '2026-12-24')).toBe(KEPT);
    expect(markPrayed(KEPT, '2026-12-25').prayedDays).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
    const days = Array.from({ length: 400 }, (_, index) =>
      new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10),
    );
    const { prayedDays } = markPrayed({ ...KEPT, prayedDays: days }, '2026-12-26');
    expect(prayedDays).toHaveLength(400);
    expect([prayedDays[0], prayedDays.at(-1)]).toEqual(['2025-01-02', '2026-12-26']);
  });
});

describe('createPersonalSession', () => {
  const nameLuc = (personal: Personal) => ({ ...personal, firstName: 'Luc'.slice(0, MAX_FIRST_NAME) });

  test('un changement est gardé tout de suite, et se dit aux écrans', () => {
    const { store, values } = createMemoryStore({ [PERSONAL_KEY]: JSON.stringify({ ...KEPT }) });
    const session = createPersonalSession(store);
    const listener = vi.fn();
    const stop = session.subscribe(listener);
    expect(session.change(nameLuc)).toBe(true);
    expect(JSON.parse(values.get(PERSONAL_KEY) ?? 'null')).toEqual({ ...KEPT, firstName: 'Luc' });
    expect(session.get().firstName).toBe('Luc');
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    values.clear();
    session.reload();
    expect(session.get()).toEqual(EMPTY_PERSONAL);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('chaque genre de favori se retrouve à l’ouverture suivante, et dans une sauvegarde', () => {
    const { store } = createMemoryStore();
    const favourites = [
      ...[ANGELUS_FAVOURITE, COMPLINE],
      ...(['memorare', 'moment/soir', 'chapelet/rosaire'] as const).map(
        (id) => ({ kind: 'companion', id }) as const,
      ),
    ];
    const session = createPersonalSession(store);
    for (const favourite of favourites) {
      session.change((personal) => toggleFavourite(personal, favourite));
    }
    expect(createPersonalSession(store).get().favourites).toEqual(favourites);
    const file = formatBackup({ ...CONTENT, personal: session.get() }, '2026-12-28');
    const read = readBackup(file, readNovenas);
    expect(read).toMatchObject({ content: { personal: { favourites } }, leftAside: { favourites: 0 } });
  });

  test('un geste sans effet n’écrit rien', () => {
    const { store } = createMemoryStore();
    const set = vi.spyOn(store, 'set');
    expect(createPersonalSession(store).change((personal) => personal)).toBe(true);
    expect(set).not.toHaveBeenCalled();
  });

  test('un téléphone plein : le changement vaut cette fois, et l’écran le sait', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store } = createMemoryStore();
    store.set = () => {
      throw new Error('database or disk is full');
    };
    const session = createPersonalSession(store);
    expect(session.change(nameLuc)).toBe(false);
    expect(session.get().firstName).toBe('Luc');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
