// Points ouverts du carnet : l'autre option de chacun, pour qu'une réponse du propriétaire ne change qu'une ligne.
import { afterEach, describe, expect, test, vi } from 'vitest';

const CHOICES = '../../src/confession/owner-choices.ts';
const TODAY = '2026-12-25';

/** Le carnet, avec d'autres réponses. */
async function loadWith(answers: Readonly<Record<string, unknown>>) {
  vi.resetModules();
  vi.doMock(CHOICES, async (importOriginal) => {
    const recommended = await importOriginal<Record<string, unknown>>();
    // Un nom changé dans owner-choices.ts ne doit pas rendre ces essais muets.
    for (const name of Object.keys(answers))
      if (!(name in recommended)) throw new Error(`« ${name} » inconnu`);
    return { ...recommended, ...answers };
  });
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
    const limits = listProtectionLimits('android', true);
    expect(joinLimits(limits)).not.toMatch(/effacer/);
    expect(limits.find(({ threats }) => threats.includes(23))?.words).toMatch(/peut être lu/);
  });

  test('14, clé dans la sauvegarde de l’iPhone : l’app dit que des notes effacées peuvent revenir', async () => {
    const { describeNotebookErasure, listProtectionLimits } = await loadWith({
      IS_IPHONE_KEY_OUT_OF_BACKUPS: false,
    });
    expect(describeNotebookErasure('ios')).not.toMatch(/Personne ne pourra/);
    expect(describeNotebookErasure('android')).toMatch(/Personne ne pourra/);
    expect(listProtectionLimits('ios', true).some(({ threats }) => threats.includes(12))).toBe(true);
    expect(listProtectionLimits('android', true).some(({ threats }) => threats.includes(12))).toBe(false);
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
    const recommended = await loadWith({});
    expect(joinLimits(recommended.listProtectionLimits('ios', true))).toMatch(/Votre clavier et la dictée/);
    expect(joinLimits(recommended.listProtectionLimits('android', true))).toMatch(
      /surtout si vous l’avez ajouté/,
    );
    const allowed = await loadWith({ ARE_ADDED_IPHONE_KEYBOARDS_REFUSED: false });
    for (const system of ['ios', 'android'] as const) {
      expect(joinLimits(allowed.listProtectionLimits(system, true))).toMatch(/surtout si vous l’avez ajouté/);
    }
  });
});
