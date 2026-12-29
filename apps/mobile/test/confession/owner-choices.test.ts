// Points ouverts du carnet : la valeur de chacun est l'option écrite dans l'ADR, et l'autre option marche aussi. Une réponse
// du propriétaire change donc deux lignes, une ici et une là-bas, et aucun autre essai.
import { afterEach, describe, expect, test, vi } from 'vitest';
import * as choices from '../../src/confession/owner-choices.ts';
import { CHOSEN_OPTIONS } from './adr.ts';
import { TESTED_CHOICES } from './tested-choices.ts';

// Chaque essai recharge le carnet entier : sur un poste chargé, cinq secondes n'y suffisent pas.
vi.setConfig({ testTimeout: 30_000 });

const CHOICES = '../../src/confession/owner-choices.ts';
const TODAY = '2026-12-25';
const ANDROID = { system: 'android', hasCode: true } as const;
const IPHONE = { system: 'ios', hasCode: true } as const;

/** Le carnet, avec d'autres réponses. */
async function loadWith(answers: Partial<typeof choices>) {
  vi.resetModules();
  vi.doMock(CHOICES, () => ({ ...TESTED_CHOICES, ...answers }));
  return {
    ...(await import('../../src/confession/notebook.ts')),
    ...(await import('../../src/confession/vault-session.ts')),
    ...(await import('../../src/confession/notebook-words.ts')),
  };
}

afterEach(() => {
  vi.doUnmock(CHOICES);
  vi.resetModules();
});

const joinLimits = (limits: readonly { readonly words: string }[]) =>
  limits.map(({ words }) => words).join(' ');

/** Options (a) et (b) de chaque point de l'ADR, section 13, qui a sa valeur dans `owner-choices.ts`. */
const OPTIONS: Readonly<Record<number, readonly [name: keyof typeof choices, a: unknown, b: unknown]>> = {
  3: ['IS_LOCK_ON_AT_START', true, false],
  5: ['CAN_KEEP_CONFESSION_DAY', true, false],
  6: ['OLD_NOTES_AFTER_DAYS', 30, null],
  7: ['CAN_ERASE_WHILE_CLOSED', true, false],
  14: ['IS_IPHONE_KEY_OUT_OF_BACKUPS', false, true],
  15: ['IDLE_LIMIT_MS', 600_000, 120_000],
  17: ['ARE_ADDED_IPHONE_KEYBOARDS_REFUSED', true, false],
};

describe('la valeur de chaque point est l’option que l’ADR recommande', () => {
  const chosen: Readonly<Record<string, unknown>> = { ...choices };

  test.each(Object.entries(OPTIONS))('point %s', (point, [name, a, b]) => {
    const option = CHOSEN_OPTIONS.get(Number(point));
    expect(option).toMatch(/^[ab]$/);
    expect(chosen[name]).toBe(option === 'a' ? a : b);
  });

  test('aucune valeur n’est hors de ce tableau', () => {
    const named = Object.values(OPTIONS).map(([name]) => name);
    expect([...named, 'IDLE_WARNING_MS'].sort()).toEqual(Object.keys(chosen).sort());
  });
});

describe('l’autre option de chaque point', () => {
  test('3, verrou éteint au départ : allumé, ou illisible, il se demande toujours', async () => {
    const { mustAskPhone } = await loadWith({ IS_LOCK_ON_AT_START: false });
    expect((['unset', 'on', 'off', 'unreadable'] as const).map(mustAskPhone)).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });

  test('5, jour de la confession jamais gardé', async () => {
    const { startAfterConfession } = await loadWith({ CAN_KEEP_CONFESSION_DAY: false });
    expect(startAfterConfession(true, TODAY)).toBeNull();
  });

  test('6, rien sur les vieilles notes', async () => {
    const { areNotesOld, describeOldNotes } = await loadWith({ OLD_NOTES_AFTER_DAYS: null });
    const notes = { text: 'Une phrase neutre.', writtenOn: '2020-01-01' };
    expect(areNotesOld({ notes, lastConfession: null }, TODAY)).toBe(false);
    expect(describeOldNotes()).toBeNull();
  });

  test('7, effacer demande d’ouvrir : l’écran ne le propose plus, et l’app ne le promet plus', async () => {
    const { canErase, CLOSED_SESSION, listProtectionLimits } = await loadWith({
      CAN_ERASE_WHILE_CLOSED: false,
    });
    expect(canErase(CLOSED_SESSION)).toBe(false);
    const limits = listProtectionLimits(ANDROID, true, false);
    expect(joinLimits(limits)).not.toMatch(/effacer/);
    expect(limits.find(({ threats }) => threats.includes(23))?.words).toMatch(/peut être lu/);
  });

  test.each([true, false])(
    '7, effacer sans ouvrir : %s. Un carnet qui ne s’ouvrira plus a une sortie',
    async (answer) => {
      const { canErase, CLOSED_SESSION } = await loadWith({ CAN_ERASE_WHILE_CLOSED: answer });
      const lastActivityAt = { awake: 0, clock: 0 };
      const isErasable = (failure: 'keyLost' | 'damaged' | 'unavailable') =>
        canErase({ ...CLOSED_SESSION, step: { kind: 'stuck', failure, lastActivityAt } });
      expect([isErasable('keyLost'), isErasable('damaged'), isErasable('unavailable')]).toEqual([
        true,
        true,
        false,
      ]);
    },
  );

  test('14, clé dans la sauvegarde de l’iPhone : l’app dit que des notes effacées peuvent revenir', async () => {
    const { describeNotebookErasure, listProtectionLimits } = await loadWith({
      IS_IPHONE_KEY_OUT_OF_BACKUPS: false,
    });
    expect(describeNotebookErasure(IPHONE, false)).not.toMatch(/Personne ne pourra/);
    expect(describeNotebookErasure(ANDROID, false)).toMatch(/Personne ne pourra/);
    expect(listProtectionLimits(IPHONE, true, false).some(({ threats }) => threats.includes(12))).toBe(true);
    expect(listProtectionLimits(ANDROID, true, false).some(({ threats }) => threats.includes(12))).toBe(
      false,
    );
  });

  test('15, deux minutes sans activité', async () => {
    const { advanceSession, CLOSED_SESSION } = await loadWith({ IDLE_LIMIT_MS: 120_000 });
    const lastActivityAt = { awake: 0, clock: 0 };
    const step = { kind: 'open', mode: 'reading', lastActivityAt, isClosingSoon: false } as const;
    const tick = (now: number) =>
      advanceSession({ ...CLOSED_SESSION, step }, { kind: 'ticked' }, { awake: now, clock: now }).step;
    expect(tick(59_999)).toBe(step);
    expect(tick(60_000)).toMatchObject({ isClosingSoon: true });
    expect(tick(120_000)).toEqual({ kind: 'closed' });
  });

  test('17, claviers ajoutés permis sur iPhone : la phrase le dit, comme sur Android', async () => {
    const refused = await loadWith({ ARE_ADDED_IPHONE_KEYBOARDS_REFUSED: true });
    expect(joinLimits(refused.listProtectionLimits(IPHONE, true, false))).toMatch(
      /Votre clavier et la dictée/,
    );
    expect(joinLimits(refused.listProtectionLimits(ANDROID, true, false))).toMatch(
      /surtout si vous l’avez ajouté/,
    );
    const allowed = await loadWith({ ARE_ADDED_IPHONE_KEYBOARDS_REFUSED: false });
    for (const phone of [IPHONE, ANDROID]) {
      expect(joinLimits(allowed.listProtectionLimits(phone, true, false))).toMatch(
        /surtout si vous l’avez ajouté/,
      );
    }
  });
});
