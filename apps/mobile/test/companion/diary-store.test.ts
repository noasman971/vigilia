// Examen, cahier et date de confession, dans le coffre : vrai AES-GCM et vrai SQLite, ceux de Node. Phrases neutres.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createMissingVault } from '../../src/confession/vault.ts';
import {
  addNote,
  DIARY_KEY,
  EMPTY_DIARY,
  finishConfession,
  removeNote,
  toggleFault,
  type Diary,
} from '../../src/companion/diary.ts';
import { DIARY_CONTENT, readSecrets, type DiarySecrets } from '../../src/companion/diary-secrets.ts';
import { createDiaryStore, ERASURE_KEY } from '../../src/companion/diary-store.ts';
import { createFakePhone, type FakePhone } from '../confession/fake-phone.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const NOTE = {
  id: 'n1',
  kind: 'Note',
  date: '26 décembre',
  text: 'Une phrase neutre.',
  isDone: true,
} as const;
const SECRETS: DiarySecrets = {
  faults: { 'c1.1': { count: 3 }, 'x.1': { count: 1, text: 'Un point neutre' } },
  lastConfession: '2026-12-20',
  notebook: [NOTE],
};
const FORMER: Diary = { ...EMPTY_DIARY, ...SECRETS, isCardDark: true, onlyTraditional: true };

let phone: FakePhone;
let memory: ReturnType<typeof createMemoryStore>;
const onTrouble = vi.fn();
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  onTrouble.mockReset();
  phone = createFakePhone();
  memory = createMemoryStore();
});
afterEach(() => {
  vi.restoreAllMocks();
  phone.remove();
});

/** L'app lancée, sur ce que le téléphone garde. */
const start = () => createDiaryStore(memory.store, phone.startWith(DIARY_CONTENT), onTrouble);
async function launch() {
  const store = start();
  await store.open();
  return store;
}
const keepFormer = (diary: object = FORMER) => memory.values.set(DIARY_KEY, JSON.stringify(diary));
const readKept = () => JSON.parse(memory.values.get(DIARY_KEY) ?? 'null') as Record<string, unknown> | null;
const readVault = async () => {
  const reading = await phone.startWith(DIARY_CONTENT).open();
  return reading.state === 'readable' ? reading.notebook : reading.state;
};

describe('ce qui était déjà gardé', () => {
  test('passe au coffre sans rien perdre, puis l’ancienne copie s’efface, elle seule', async () => {
    keepFormer();
    const store = await launch();
    expect(store.getDiary()).toEqual(FORMER);
    expect(await readVault()).toEqual(SECRETS);
    expect(readKept()).not.toHaveProperty('faults');
    expect(memory.values.get(DIARY_KEY)).not.toMatch(/neutre|2026-12-20|c1\.1/u);
    expect(readKept()).toMatchObject({ isCardDark: true, onlyTraditional: true });
    expect((await launch()).getDiary()).toEqual(FORMER);
  });

  test('se voit dès le premier instant, avant que le coffre ne réponde', () => {
    keepFormer();
    expect(start().getDiary()).toEqual(FORMER);
  });

  test.each<[string, (phone: FakePhone) => void]>([
    ['la clé ne se garde pas', ({ state }) => void (state.writeFails = true)],
    ['le trousseau ne se lit pas', ({ state }) => void (state.readFails = true)],
    ['la base ne s’écrit pas', ({ failing }) => void (failing.sql = 'INSERT')],
  ])('%s : l’ancienne copie reste, se voit, et passe la fois suivante', async (_, fail) => {
    keepFormer();
    const before = memory.values.get(DIARY_KEY);
    fail(phone);
    const store = await launch();
    expect(store.getDiary()).toEqual(FORMER);
    expect(memory.values.get(DIARY_KEY)).toBe(before);
    // Un autre réglage du même enregistrement ne l'emporte pas.
    store.change((diary) => ({ ...diary, isCardDark: false }));
    expect(readKept()).toMatchObject({ isCardDark: false, ...SECRETS });

    Object.assign(phone.state, { writeFails: false, readFails: false });
    phone.failing.sql = null;
    expect((await launch()).getDiary()).toEqual({ ...FORMER, isCardDark: false });
    expect(await readVault()).toEqual(SECRETS);
    expect(readKept()).not.toHaveProperty('notebook');
  });

  test('le téléphone dit « gardé », et ne rend pas la même chose : l’ancienne copie reste', async () => {
    keepFormer();
    const vault = phone.startWith(DIARY_CONTENT);
    let openings = 0;
    const store = createDiaryStore(
      memory.store,
      {
        ...vault,
        async open() {
          const reading = await vault.open();
          openings += 1;
          return openings > 1 && reading.state === 'readable'
            ? { ...reading, notebook: { ...reading.notebook, notebook: [] } }
            : reading;
        },
      },
      onTrouble,
    );
    await store.open();
    expect(openings).toBe(2);
    expect(readKept()).toMatchObject(SECRETS);
  });

  test('l’ancienne copie ne s’ôte pas : l’app réessaie à l’écriture suivante', async () => {
    keepFormer();
    const write = memory.store.set;
    memory.store.set = () => {
      throw new Error('disque plein');
    };
    const store = await launch();
    expect(readKept()).toMatchObject(SECRETS);
    memory.store.set = write;
    store.change((diary) => removeNote(diary, 'n1'));
    await store.settle();
    expect(readKept()).not.toHaveProperty('notebook');
    expect(await readVault()).toEqual({ ...SECRETS, notebook: [] });
  });

  test('une ancienne version de l’app a écrit entre-temps : les deux se réunissent', async () => {
    keepFormer();
    await launch();
    const later = { ...NOTE, id: 'n2', text: 'Une autre phrase neutre.' };
    keepFormer({
      ...EMPTY_DIARY,
      faults: { 'c2.1': { count: 1 } },
      lastConfession: '2026-12-24',
      notebook: [later],
    });
    expect(readSecrets((await launch()).getDiary())).toEqual({
      faults: { ...SECRETS.faults, 'c2.1': { count: 1 } },
      lastConfession: '2026-12-24',
      notebook: [NOTE, later],
    });
    expect(readKept()).not.toHaveProperty('faults');
  });

  test('plus de 500 notes : aucune ne se perd en route', async () => {
    const notebook = Array.from({ length: 500 }, (_, index) => ({
      ...NOTE,
      id: `n${index}`,
      text: 'é✠'.repeat(1000),
    }));
    keepFormer({ ...FORMER, notebook });
    expect((await launch()).getDiary().notebook).toHaveLength(500);
    expect(await readVault()).toEqual({ ...SECRETS, notebook });
  });
});

describe('chaque changement', () => {
  test('se voit tout de suite, va au coffre, et n’écrit rien de lisible dans les préférences', async () => {
    const store = await launch();
    expect(phone.list()).toBeNull();
    const seen: number[] = [];
    store.subscribe(() => seen.push(Object.keys(store.getDiary().faults).length));
    expect(store.change((diary) => toggleFault(diary, 'c1.1'))).toBe(true);
    expect(seen).toEqual([1]);
    store.change((diary) => addNote(diary, NOTE));
    await store.settle();
    expect(await readVault()).toMatchObject({ faults: { 'c1.1': { count: 1 } }, notebook: [{ id: 'n1' }] });
    expect(memory.values.size).toBe(0);
    store.change((diary) => finishConfession(diary, '2026-12-27'));
    await store.settle();
    expect(await readVault()).toMatchObject({ faults: {}, lastConfession: '2026-12-27' });
  });

  test('fait avant que le coffre ne soit ouvert : il s’ajoute à ce que le coffre garde', async () => {
    keepFormer();
    await launch();
    const store = start();
    const opening = store.open();
    store.change((diary) => toggleFault(diary, 'c9.9'));
    await opening;
    await store.settle();
    expect(Object.keys(store.getDiary().faults).sort()).toEqual(['c1.1', 'c9.9', 'x.1']);
    expect(await readVault()).toMatchObject({ lastConfession: '2026-12-20', notebook: [NOTE] });
  });

  test('le coffre le refuse : l’app le dit, le garde à l’écran, et réessaie', async () => {
    const store = await launch();
    phone.failing.sql = 'INSERT';
    store.change((diary) => toggleFault(diary, 'c1.1'));
    await store.settle();
    expect(onTrouble.mock.calls).toEqual([['notKept']]);
    expect(store.getDiary().faults).toHaveProperty(['c1.1']);
    phone.failing.sql = null;
    await store.open();
    expect(await readVault()).toMatchObject({ faults: { 'c1.1': { count: 1 } } });
  });
});

describe('le coffre ne s’ouvre pas', () => {
  test('panne : rien ne s’efface, un changement est refusé et dit, et tout revient ensuite', async () => {
    keepFormer();
    await launch();
    const before = phone.snapshot();
    phone.state.readFails = true;
    const store = await launch();
    expect(store.getTrouble()).toBe('notOpened');
    expect(onTrouble).not.toHaveBeenCalled();
    store.change((diary) => toggleFault(diary, 'c9.9'));
    await store.settle();
    expect(onTrouble.mock.calls).toEqual([['notOpened']]);
    expect(readSecrets(store.getDiary())).toEqual(readSecrets(EMPTY_DIARY));
    expect(phone.snapshot()).toEqual(before);
    phone.state.readFails = false;
    await store.open();
    expect(store.getTrouble()).toBeNull();
    expect(store.getDiary()).toEqual(FORMER);
  });

  test('clé perdue : illisible, rien ne s’efface seul ; repartir de zéro garde les autres réglages', async () => {
    keepFormer();
    await launch();
    phone.kept.clear();
    const store = await launch();
    expect(store.getTrouble()).toBe('unreadable');
    expect(phone.list()).toEqual(['vault.db']);
    expect(await store.erase()).toBe('erased');
    expect(store.getTrouble()).toBeNull();
    expect(store.getDiary()).toEqual({ ...FORMER, ...readSecrets(EMPTY_DIARY) });
    store.change((diary) => toggleFault(diary, 'c1.1'));
    await store.settle();
    expect(await readVault()).toMatchObject({ faults: { 'c1.1': { count: 1 } } });
  });
});

describe('effacer', () => {
  const clear = () => memory.store.clear();

  test('le coffre, puis le reste', async () => {
    keepFormer();
    const store = await launch();
    expect(await store.erase(clear)).toBe('erased');
    expect(store.getDiary()).toEqual(EMPTY_DIARY);
    expect([phone.kept.size, phone.list(), memory.values.size]).toEqual([0, null, 0]);
  });

  test('la clé résiste : rien n’a changé, préférences comprises', async () => {
    keepFormer();
    const store = await launch();
    phone.state.deleteFails = true;
    expect(await store.erase(clear)).toBe('unchanged');
    expect(store.getDiary()).toEqual(FORMER);
    expect(memory.values.has(ERASURE_KEY)).toBe(false);
    expect(memory.values.has(DIARY_KEY)).toBe(true);
  });

  test('le fichier reste : l’app le finit à l’ouverture suivante, et n’écrit rien d’ici là', async () => {
    keepFormer();
    const store = await launch();
    phone.failing.keepsFile = true;
    expect(await store.erase(clear)).toBe('unfinished');
    expect(store.getDiary()).toEqual(EMPTY_DIARY);
    expect([...memory.values.keys()]).toEqual([ERASURE_KEY]);
    phone.failing.keepsFile = false;
    const next = await launch();
    expect(next.getTrouble()).toBeNull();
    expect([phone.list(), memory.values.size]).toEqual([null, 0]);
  });

  test('le reste ne s’efface pas : l’app ne le dit pas effacé', async () => {
    keepFormer();
    const store = await launch();
    const fail = () => {
      throw new Error('disque plein');
    };
    expect(await store.erase(fail)).toBe('restLeft');
    expect(readSecrets(store.getDiary())).toEqual(readSecrets(EMPTY_DIARY));
  });
});

test('sans gardien de clé (build Android) : tout reste dans les préférences, comme avant', async () => {
  keepFormer();
  const store = createDiaryStore(memory.store, createMissingVault<DiarySecrets>(), onTrouble);
  await store.open();
  expect(store.getTrouble()).toBeNull();
  store.change((diary) => toggleFault(diary, 'c9.9'));
  expect(readKept()).toMatchObject({ faults: { ...SECRETS.faults, 'c9.9': { count: 1 } }, notebook: [NOTE] });
  const fail = () => {
    throw new Error('disque plein');
  };
  expect(await store.erase(fail)).toBe('unchanged');
  expect(store.getDiary().notebook).toEqual([NOTE]);
  expect(await store.erase(() => memory.store.clear())).toBe('erased');
  expect(store.getDiary()).toEqual(EMPTY_DIARY);
});

test('un contenu qui n’a pas la forme attendue ne se lit pas en partie', () => {
  const text = DIARY_CONTENT.serialize(SECRETS);
  expect(DIARY_CONTENT.parse(`${text}   `)).toEqual(SECRETS);
  for (const wrong of [
    '{',
    'null',
    JSON.stringify({ ...SECRETS, notebook: [NOTE, {}] }),
    JSON.stringify({ ...SECRETS, notebook: undefined }),
    JSON.stringify({ ...SECRETS, faults: { a: { count: 0 } } }),
    JSON.stringify({ ...SECRETS, faults: [] }),
    JSON.stringify({ ...SECRETS, lastConfession: 'hier' }),
  ]) {
    expect(DIARY_CONTENT.parse(wrong), wrong).toBeNull();
  }
});
