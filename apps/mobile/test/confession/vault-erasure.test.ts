// Effacer le coffre (ADR 0013, section 9) : la clé d'abord, puis les fichiers ; et ne dire effacé que ce qui l'est.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Notebook } from '../../src/confession/notebook.ts';
import { hasPhoneCode } from '../../src/confession/secure-store-keeper.ts';
import { createMissingVault, READ_LIMIT_MS } from '../../src/confession/vault.ts';
import { createFakePhone, createFakeSecureStore, type FakePhone } from './fake-phone.ts';

const NOTES: Notebook = {
  notes: { text: 'Une phrase neutre.', writtenOn: '2026-12-25' },
  lastConfession: null,
};

let phone: FakePhone;
beforeEach(() => void (phone = createFakePhone()));
afterEach(() => {
  vi.useRealTimers();
  phone.remove();
});

async function openWithNotes() {
  const vault = phone.start();
  await vault.open();
  expect(await vault.seal(NOTES)).toEqual({ isKept: true });
  return vault;
}

test('ni clé, ni fichier, ni dossier ne restent, et le coffre se rouvre vide', async () => {
  const vault = await openWithNotes();
  expect(await vault.erase()).toBe('erased');
  expect([phone.kept.size, phone.list()]).toEqual([0, null]);
  expect(await vault.seal(NOTES)).toEqual({ isKept: false, code: 'NOT_OPEN' });
  expect(await vault.open()).toEqual({ state: 'empty' });
  expect(await vault.seal(NOTES)).toEqual({ isKept: true });
});

test('fermé, ou sans rien de gardé : il s’efface aussi', async () => {
  const vault = phone.start();
  expect(await vault.erase()).toBe('erased');
  await openWithNotes();
  expect(await phone.start().erase()).toBe('erased');
  expect(phone.list()).toBeNull();
});

test('une écriture demandée juste avant finit avant : elle ne recrée rien', async () => {
  const vault = await openWithNotes();
  const [, answer] = await Promise.all([vault.seal(NOTES), vault.erase()]);
  expect(answer).toBe('erased');
  expect([phone.kept.size, phone.list()]).toEqual([0, null]);
});

test.each(['deleteFails', 'ignoresDeletes'] as const)(
  'la clé résiste (%s) : rien n’a changé, et le carnet ouvert s’écrit encore',
  async (failure) => {
    const vault = await openWithNotes();
    const before = phone.snapshot();
    phone.state[failure] = true;
    expect(await vault.erase()).toBe('unchanged');
    expect(phone.snapshot()).toEqual(before);
    expect(await vault.seal(NOTES)).toEqual({ isKept: true });
  },
);

test('clé détruite, fichier resté : pas fini, et recommencer le finit', async () => {
  const vault = await openWithNotes();
  phone.failing.keepsFile = true;
  expect(await vault.erase()).toBe('unfinished');
  expect(phone.kept.size).toBe(0);
  phone.failing.keepsFile = false;
  expect(await vault.erase()).toBe('erased');
  expect(phone.list()).toBeNull();
});

test('téléphone muet : pas fini, sans attendre sans fin', async () => {
  const vault = await openWithNotes();
  vi.useFakeTimers();
  phone.state.gate = new Promise(() => {});
  const answer = vault.erase();
  await vi.advanceTimersByTimeAsync(3 * READ_LIMIT_MS);
  expect(await answer).toBe('unfinished');
});

test('sans gardien de clé, il n’y a rien à effacer', async () => {
  expect(await createMissingVault().erase()).toBe('erased');
});

test('le téléphone a-t-il un code ? Un essai d’écriture le dit, et ne laisse rien', async () => {
  const { store, kept, state } = createFakeSecureStore();
  expect(await hasPhoneCode(store)).toBe(true);
  state.hasPhoneCode = false;
  expect(await hasPhoneCode(store)).toBe(false);
  expect(kept.size).toBe(0);
  Object.assign(state, { hasPhoneCode: true, deleteFails: true });
  expect(await hasPhoneCode(store)).toBe(true);
});
