// Examen, cahier et date de confession, dans le coffre : vrai AES-GCM et vrai SQLite, ceux de Node. Phrases neutres.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createMissingVault } from '../../src/confession/vault.ts';
import {
  addNote,
  checkFault,
  countFault,
  DIARY_KEY,
  EMPTY_DIARY,
  finishConfession,
  markNote,
  removeFault,
  removeNote,
  type Diary,
} from '../../src/companion/diary.ts';
import { DIARY_CONTENT, readSecrets, type DiarySecrets } from '../../src/companion/diary-secrets.ts';
import { createDiaryStore, ERASURE_KEY, SETTLE_LIMIT_MS } from '../../src/companion/diary-store.ts';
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

  test('l’ancienne copie ne s’ôte pas, et la confession finit : l’app ne dit pas la liste effacée, puis réessaie', async () => {
    keepFormer();
    const write = memory.store.set;
    memory.store.set = () => {
      throw new Error('disque plein');
    };
    const store = await launch();
    store.change((diary) => finishConfession(diary, '2026-12-28'));
    await store.settle();
    // Au lancement suivant, ces fautes reviendraient de l'ancienne copie.
    expect(readKept()).toHaveProperty('faults');
    expect(store.getTrouble()).toBe('notKept');
    expect(onTrouble.mock.calls).toEqual([['notKept']]);
    memory.store.set = write;
    await store.open();
    expect(store.getTrouble()).toBeNull();
    expect(readSecrets((await launch()).getDiary())).toMatchObject({
      faults: {},
      lastConfession: '2026-12-28',
    });
  });

  test('une seule faute gardée, retirée avant l’ouverture : le coffre reste vide, sans alerte, et rien ne revient', async () => {
    keepFormer({ ...EMPTY_DIARY, faults: { 'c1.1': { count: 1 } } });
    const store = start();
    const opening = store.open();
    store.change((diary) => removeFault(diary, { id: 'c1.1' }));
    await opening;
    await store.settle();
    expect([store.getTrouble(), onTrouble.mock.calls]).toEqual([null, []]);
    expect(readKept()).not.toHaveProperty('faults');
    expect((await launch()).getDiary().faults).toEqual({});
  });

  test('la relecture échoue une fois : au nouvel essai, une faute retirée ne revient pas, un compte ne double pas', async () => {
    keepFormer();
    const vault = phone.startWith(DIARY_CONTENT);
    let openings = 0;
    const open: typeof vault.open = () => {
      openings += 1;
      return openings === 2
        ? Promise.resolve({ state: 'unavailable', code: 'KEY_UNREAD' } as const)
        : vault.open();
    };
    const store = createDiaryStore(memory.store, { ...vault, open }, onTrouble);
    const opening = store.open();
    store.change((diary) => removeFault(diary, { id: 'x.1' }));
    store.change((diary) => countFault(diary, { id: 'c1.1' }, 1));
    await opening;
    await store.settle();
    const after = { ...SECRETS, faults: { 'c1.1': { count: 4 } } };
    expect([store.getTrouble(), readSecrets(store.getDiary())]).toEqual(['notOpened', after]);
    // L'ancienne copie n'a pas changé : rien de neuf ne s'écrit en clair.
    expect(readKept()).toMatchObject(SECRETS);
    await store.open();
    expect([store.getTrouble(), readSecrets(store.getDiary())]).toEqual([null, after]);
    expect(await readVault()).toEqual(after);
    expect(readKept()).not.toHaveProperty('faults');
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
    const notebook = Array.from({ length: 501 }, (_, index) => ({
      ...NOTE,
      id: `n${index}`,
      text: 'é✠'.repeat(1000),
    }));
    keepFormer({ ...FORMER, notebook });
    const store = await launch();
    expect(store.getDiary().notebook).toHaveLength(501);
    expect(await readVault()).toEqual({ ...SECRETS, notebook });
    store.change((diary) => addNote(diary, { ...NOTE, id: 'n501' }));
    expect(store.getDiary().notebook).toHaveLength(502);
    expect(store.getDiary().notebook.at(-1)).toEqual(notebook.at(-1));
  });
});

describe('chaque changement', () => {
  test('se voit tout de suite, va au coffre, et n’écrit rien de lisible dans les préférences', async () => {
    const store = await launch();
    expect(phone.list()).toBeNull();
    const seen: number[] = [];
    store.subscribe(() => seen.push(Object.keys(store.getDiary().faults).length));
    expect(store.change((diary) => checkFault(diary, { id: 'c1.1' }))).toBe(true);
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
    store.change((diary) => checkFault(diary, { id: 'c9.9' }));
    await opening;
    await store.settle();
    expect(Object.keys(store.getDiary().faults).sort()).toEqual(['c1.1', 'c9.9', 'x.1']);
    expect(await readVault()).toMatchObject({ lastConfession: '2026-12-20', notebook: [NOTE] });
  });

  test('une faute déjà gardée, cochée avant que l’écran ne la montre : elle reste, avec son nombre', async () => {
    keepFormer();
    await launch();
    const store = start();
    const opening = store.open();
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
    expect(store.getDiary().faults).toEqual({ 'c1.1': { count: 1 } });
    await opening;
    await store.settle();
    expect(store.getDiary().faults).toEqual(SECRETS.faults);
    expect(await readVault()).toEqual(SECRETS);
  });

  test('une autre question tenait sa place dans le coffre : les deux restent, chacune avec son texte', async () => {
    const store = await launch();
    const former = { id: 'c1.0', question: 'Ai-je fait ceci ?' };
    const newer = { id: 'c1.0', question: 'Ai-je fait cela ?' };
    store.change((diary) => checkFault(diary, former));
    await store.settle();
    const next = start();
    const opening = next.open();
    next.change((diary) => checkFault(diary, newer));
    next.change((diary) => countFault(diary, newer, 1));
    await opening;
    await next.settle();
    const texts = () => Object.values(next.getDiary().faults);
    expect(texts()).toEqual([
      { count: 1, question: former.question },
      { count: 2, question: newer.question },
    ]);
    expect(await readVault()).toMatchObject({ faults: next.getDiary().faults });
    next.change((diary) => removeFault(diary, newer));
    expect(texts()).toEqual([{ count: 1, question: former.question }]);
  });

  test('la même question, déplacée par l’examen depuis : cochée avant l’ouverture, elle ne compte pas deux fois', async () => {
    const question = 'Ai-je fait ceci ?';
    const store = await launch();
    store.change((diary) => checkFault(diary, { id: 'c1.0', question }));
    store.change((diary) => countFault(diary, { id: 'c1.0', question }, 1));
    await store.settle();
    const next = start();
    const opening = next.open();
    next.change((diary) => checkFault(diary, { id: 'c1.1', question }));
    await opening;
    await next.settle();
    expect(next.getDiary().faults).toEqual({ 'c1.0': { count: 2, question } });
  });

  test('le coffre le refuse : l’app le dit, le garde à l’écran, et réessaie', async () => {
    const store = await launch();
    phone.failing.sql = 'INSERT';
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
    await store.settle();
    expect(onTrouble.mock.calls).toEqual([['notKept']]);
    expect(store.getTrouble()).toBe('notKept');
    expect(store.getDiary().faults).toHaveProperty(['c1.1']);
    phone.failing.sql = null;
    await store.open();
    expect(store.getTrouble()).toBeNull();
    expect(await readVault()).toMatchObject({ faults: { 'c1.1': { count: 1 } } });
  });
});

describe('le coffre ne s’ouvre pas', () => {
  const LATER = { ...NOTE, id: 'n2', text: 'Écrit pendant la panne.', isDone: false };

  test('panne : rien ne s’efface ; ce qu’on écrit reste à l’écran, se dit, puis rejoint le coffre', async () => {
    keepFormer();
    await launch();
    const before = phone.snapshot();
    phone.state.readFails = true;
    const store = await launch();
    expect(store.getTrouble()).toBe('notOpened');
    expect(onTrouble).not.toHaveBeenCalled();
    store.change((diary) => addNote(diary, LATER));
    await store.settle();
    expect(onTrouble.mock.calls).toEqual([['notOpened']]);
    store.change((diary) => markNote(diary, 'n2', true));
    store.change((diary) => checkFault(diary, { id: 'c9.9' }));
    store.change((diary) => countFault(diary, { id: 'c9.9' }, 1));
    store.change((diary) => checkFault(diary, { id: 'c8.8' }));
    store.change((diary) => removeFault(diary, { id: 'c8.8' }));
    await store.settle();
    expect(store.getDiary().notebook).toEqual([{ ...LATER, isDone: true }]);
    expect(store.getDiary().faults).toEqual({ 'c9.9': { count: 2 } });
    expect(phone.snapshot()).toEqual(before);
    phone.state.readFails = false;
    await store.open();
    expect(store.getTrouble()).toBeNull();
    const all = {
      ...SECRETS,
      faults: { ...SECRETS.faults, 'c9.9': { count: 2 } },
      notebook: [{ ...LATER, isDone: true }, NOTE],
    };
    expect(store.getDiary()).toEqual({ ...FORMER, ...all });
    expect(await readVault()).toEqual(all);
    // Rejoué une seule fois.
    store.reload();
    await store.settle();
    expect(readSecrets(store.getDiary())).toEqual(all);
  });

  test('écrit juste avant que l’ouverture n’échoue : rien ne se perd', async () => {
    keepFormer();
    await launch();
    phone.state.readFails = true;
    const store = start();
    const opening = store.open();
    store.change((diary) => addNote(diary, LATER));
    await opening;
    await store.settle();
    expect(store.getDiary().notebook).toEqual([LATER]);
    expect(onTrouble.mock.calls).toEqual([['notOpened']]);
    phone.state.readFails = false;
    await store.open();
    expect(await readVault()).toMatchObject({ notebook: [LATER, NOTE] });
  });

  test('écrit par une version plus récente de l’app : il le dit, et ne propose pas de réessayer', async () => {
    const vault = {
      ...phone.startWith(DIARY_CONTENT),
      open: () => Promise.resolve({ state: 'unavailable', code: 'NEWER_FORMAT' } as const),
    };
    const store = createDiaryStore(memory.store, vault, onTrouble);
    await store.open();
    expect(store.getTrouble()).toBe('newer');
  });

  test('clé perdue : illisible, rien ne s’efface seul ; repartir de zéro garde les autres réglages', async () => {
    keepFormer();
    await launch();
    phone.kept.clear();
    const store = await launch();
    expect(store.getTrouble()).toBe('unreadable');
    expect(phone.list()).toEqual(['vault.db']);
    store.change((diary) => addNote(diary, LATER));
    await store.settle();
    expect(await store.erase()).toBe('erased');
    expect(store.getTrouble()).toBeNull();
    // Ce qui est écrit depuis n'est pas dans le coffre perdu : il ne s'efface pas avec lui.
    const fresh = { ...readSecrets(EMPTY_DIARY), notebook: [LATER] };
    expect(store.getDiary()).toEqual({ ...FORMER, ...fresh });
    expect(await readVault()).toEqual(fresh);
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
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

  test('ce qui attendait à l’écran part aussi, et ne revient pas', async () => {
    phone.state.readFails = true;
    const store = await launch();
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
    await store.settle();
    phone.state.readFails = false;
    expect(await store.erase(clear)).toBe('erased');
    expect(store.getDiary()).toEqual(EMPTY_DIARY);
    await store.open();
    expect([store.getDiary(), await readVault(), phone.list()]).toEqual([EMPTY_DIARY, 'empty', null]);
  });

  test('téléphone muet pendant qu’il garde la clé : l’effacement répond, et se finira au lancement suivant', async () => {
    const vault = {
      ...phone.startWith(DIARY_CONTENT),
      seal: () => new Promise<never>(() => undefined),
      erase: () => Promise.resolve('unfinished' as const),
    };
    const store = createDiaryStore(memory.store, vault, onTrouble);
    await store.open();
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
    vi.useFakeTimers();
    try {
      const erasing = store.erase(clear);
      await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS);
      expect(await erasing).toBe('unfinished');
    } finally {
      vi.useRealTimers();
    }
    expect(store.getDiary()).toEqual(EMPTY_DIARY);
    expect([...memory.values.keys()]).toEqual([ERASURE_KEY]);
    expect((await launch()).getTrouble()).toBeNull();
    expect(memory.values.size).toBe(0);
  });

  test('pendant l’effacement, un changement est refusé : l’écran garde ce qui est tapé', async () => {
    const vault = phone.startWith(DIARY_CONTENT);
    let isTaken = true;
    const erase = () => {
      isTaken = store.change((diary) => addNote(diary, NOTE));
      return vault.erase();
    };
    const store = createDiaryStore(memory.store, { ...vault, erase }, onTrouble);
    await store.erase(clear);
    expect(isTaken).toBe(false);
    expect(store.getDiary()).toEqual(EMPTY_DIARY);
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
    expect(store.getTrouble()).toBe('notErased');
    expect([...memory.values.keys()]).toEqual([ERASURE_KEY]);
    phone.failing.keepsFile = false;
    const next = await launch();
    expect(next.getTrouble()).toBeNull();
    expect([phone.list(), memory.values.size]).toEqual([null, 0]);
  });

  test('un effacement à finir : ce qu’on écrit attend, puis se garde seul dans le coffre neuf', async () => {
    keepFormer();
    const store = await launch();
    phone.failing.keepsFile = true;
    await store.erase(clear);
    store.change((diary) => checkFault(diary, { id: 'c1.1' }));
    await store.settle();
    expect([store.getTrouble(), onTrouble.mock.calls]).toEqual(['notErased', [['notErased']]]);
    phone.failing.keepsFile = false;
    await store.open();
    const fresh = { ...readSecrets(EMPTY_DIARY), faults: { 'c1.1': { count: 1 } } };
    expect([store.getTrouble(), readSecrets(store.getDiary())]).toEqual([null, fresh]);
    expect(await readVault()).toEqual(fresh);
  });

  test.each([
    ['échoue', () => Promise.resolve({ state: 'unavailable', code: 'SLOW' } as const), false],
    ['s’arrête sur une erreur', () => Promise.reject(new Error('panne')), false],
    ['finissait un effacement', () => Promise.resolve('unfinished' as const), true],
  ])(
    'effacé pendant une ouverture muette, qui ensuite %s : ce qui s’écrit se garde',
    async (_, end, isErasing) => {
      const vault = phone.startWith(DIARY_CONTENT);
      if (isErasing) memory.store.set(ERASURE_KEY, '1');
      let answer: () => void = () => undefined;
      let isFirst = true;
      const beMuteOnce = async <Answer>(work: () => Promise<Answer>): Promise<Answer> => {
        if (!isFirst) return work();
        isFirst = false;
        await new Promise<void>((resolve) => (answer = resolve));
        return end() as Promise<Answer>;
      };
      const open = isErasing ? vault.open : () => beMuteOnce(vault.open);
      const erase = isErasing ? () => beMuteOnce(vault.erase) : vault.erase;
      const store = createDiaryStore(memory.store, { ...vault, open, erase }, onTrouble);
      void store.open();
      vi.useFakeTimers();
      try {
        const erasing = store.erase(clear);
        await vi.advanceTimersByTimeAsync(2 * SETTLE_LIMIT_MS);
        expect(await erasing).toBe('erased');
      } finally {
        vi.useRealTimers();
      }
      store.change((diary) => checkFault(diary, { id: 'c1.1' }));
      answer();
      await store.settle();
      expect(store.getTrouble()).toBeNull();
      expect(await readVault()).toMatchObject({ faults: { 'c1.1': { count: 1 } } });
    },
  );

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
  store.change((diary) => checkFault(diary, { id: 'c9.9' }));
  expect(readKept()).toMatchObject({ faults: { ...SECRETS.faults, 'c9.9': { count: 1 } }, notebook: [NOTE] });
  const write = memory.store.set;
  const fail = () => {
    throw new Error('disque plein');
  };
  memory.store.set = fail;
  store.change((diary) => removeFault(diary, { id: 'c9.9' }));
  expect([store.getTrouble(), onTrouble.mock.calls]).toEqual(['notKept', [['notKept']]]);
  memory.store.set = write;
  await store.open();
  expect(store.getTrouble()).toBeNull();
  expect(readKept()).toMatchObject({ faults: SECRETS.faults });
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
    JSON.stringify({ ...SECRETS, faults: { a: { count: 1, question: 2 } } }),
    JSON.stringify({ ...SECRETS, faults: [] }),
    JSON.stringify({ ...SECRETS, lastConfession: 'hier' }),
  ]) {
    expect(DIARY_CONTENT.parse(wrong), wrong).toBeNull();
  }
});
