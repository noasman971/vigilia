// Ménage de l'ouverture : neuvaines finies et copie d'une sauvegarde.
import { afterEach, expect, test, vi } from 'vitest';
import { cleanUpAtLaunch } from '../../src/backup/clean-up-at-launch.ts';
import { readNovenas } from '../../src/devotions/stored-novenas.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const novena = (id: string, firstDay: string) => ({ id, feast: null, firstDay, prayers: [], reminder: null });
const FINISHED = novena('finished', '2026-12-01');
const LAST_DAY = novena('last-day', '2026-12-15');

afterEach(() => vi.restoreAllMocks());

test('ôte ce qui est fini, garde le neuvième jour', () => {
  const { store } = createMemoryStore({ 'novenas.v1': JSON.stringify([FINISHED, LAST_DAY]) });
  const removeCopies = vi.fn();
  cleanUpAtLaunch(store, { removeCopies }, '2026-12-23');
  expect(readNovenas(JSON.parse(store.get('novenas.v1') ?? '[]')).kept).toEqual([LAST_DAY]);
  expect(removeCopies).toHaveBeenCalledOnce();
});

test('un téléphone qui refuse n’arrête pas l’app', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const removeCopies = () => {
    throw new Error('refusé');
  };
  expect(() => cleanUpAtLaunch(createMemoryStore().store, { removeCopies }, '2026-12-23')).not.toThrow();
  expect(warn).toHaveBeenCalledOnce();
});
