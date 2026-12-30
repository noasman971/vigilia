// Passage des anciennes notes, en clair dans les préférences, vers le coffre d'une app Android compilée (ADR 0013, lot C6).
// `diary-store.test.ts` essaie la même chose avec le trousseau d'un iPhone. Phrases neutres.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DIARY_CONTENT, type DiarySecrets } from '../../src/companion/diary-secrets.ts';
import { createDiaryStore } from '../../src/companion/diary-store.ts';
import { addNote, DIARY_KEY, EMPTY_DIARY, type Diary } from '../../src/companion/diary.ts';
import { createFakeAndroidPhone, type FakeAndroidPhone } from '../confession/fake-device-guard.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const NOTE = {
  id: 'n1',
  kind: 'Note',
  date: '26 décembre',
  text: 'Une phrase neutre.',
  isDone: true,
} as const;
const SECRETS: DiarySecrets = {
  faults: { 'x.1': { count: 2, text: 'Un point neutre' } },
  lastConfession: '2026-12-20',
  notebook: [NOTE],
};
const FORMER: Diary = { ...EMPTY_DIARY, ...SECRETS, isCardDark: true };

let phone: FakeAndroidPhone;
let memory: ReturnType<typeof createMemoryStore>;
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  phone = createFakeAndroidPhone();
  memory = createMemoryStore();
  memory.values.set(DIARY_KEY, JSON.stringify(FORMER));
});
afterEach(() => {
  vi.restoreAllMocks();
  phone.remove();
});

/** L'app relancée, sur ce que le téléphone garde. */
async function launch() {
  const store = createDiaryStore(memory.store, phone.startWith(DIARY_CONTENT), () => undefined);
  await store.open();
  return store;
}
const readPreferences = () => memory.values.get(DIARY_KEY) ?? '';
const CLEAR = /neutre|2026-12-20|x\.1/u;

describe('mise à jour d’une app Android qui gardait tout en clair', () => {
  test('les notes passent au coffre, se relisent, et ne sont plus en clair nulle part', async () => {
    expect((await launch()).getDiary()).toEqual(FORMER);
    expect(readPreferences()).not.toMatch(CLEAR);
    expect(phone.bytes()?.toString('latin1')).not.toMatch(CLEAR);
    expect((await launch()).getDiary()).toEqual(FORMER);
  });

  test.each(['isDown', 'saysAbsent'] as const)(
    'Keystore qui ne répond pas (%s) : l’ancienne copie reste, et passe au lancement suivant',
    async (failure) => {
      // Une clé existe déjà, sans notes : un premier passage a été coupé.
      await phone.guard.wrapAsync(new Uint8Array(1), true);
      phone.state[failure] = true;
      const store = await launch();
      expect(store.getDiary()).toEqual(FORMER);
      if (failure === 'isDown') expect(readPreferences()).toMatch(CLEAR);
      phone.state[failure] = false;
      expect((await launch()).getDiary()).toEqual(FORMER);
      expect(readPreferences()).not.toMatch(CLEAR);
    },
  );

  test.each(['CREATE TABLE', 'INSERT', 'COMMIT'])(
    'première écriture coupée à « %s » : rien ne se perd, et l’app relancée finit',
    async (sql) => {
      phone.failing.sql = sql;
      const store = await launch();
      expect(store.getTrouble()).toBe('notKept');
      expect(readPreferences()).toMatch(CLEAR);
      phone.failing.sql = null;
      expect((await launch()).getDiary()).toEqual(FORMER);
      expect(readPreferences()).not.toMatch(CLEAR);
    },
  );
});

test('panne dite « clé absente » (Android 11 et avant) : rien ne s’efface, et réessayer rend tout, note ajoutée comprise', async () => {
  await launch();
  phone.state.saysAbsent = true;
  const store = await launch();
  expect(store.getTrouble()).toBe('unreadable');
  store.change((diary) => addNote(diary, { ...NOTE, id: 'n2', text: 'Une autre phrase neutre.' }));
  await store.settle();
  phone.state.saysAbsent = false;
  await store.open();
  expect(store.getTrouble()).toBeNull();
  expect(
    store
      .getDiary()
      .notebook.map(({ id }) => id)
      .sort(),
  ).toEqual(['n1', 'n2']);
  expect((await launch()).getDiary()).toEqual(store.getDiary());
});
