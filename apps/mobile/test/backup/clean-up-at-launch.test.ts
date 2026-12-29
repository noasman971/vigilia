// Ménage de l'ouverture : neuvaines finies, copie d'une sauvegarde et dernière image partagée.
import { afterEach, expect, test, vi } from 'vitest';
import { cleanUpAtLaunch } from '../../src/backup/clean-up-at-launch.ts';
import { removeSharedImages } from '../../src/device/share-image.ts';
import { readNovenas } from '../../src/devotions/stored-novenas.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

// Le vrai demande un téléphone : il a son test (test-ui/share-image.test.ts).
vi.mock('../../src/device/share-image.ts', () => ({ removeSharedImages: vi.fn() }));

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
  expect(removeSharedImages).toHaveBeenCalledOnce();
});

test('un téléphone qui refuse n’arrête ni l’app, ni le reste du ménage', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const refuse = () => {
    throw new Error('refusé');
  };
  vi.mocked(removeSharedImages).mockImplementationOnce(refuse);
  const launch = () => cleanUpAtLaunch(createMemoryStore().store, { removeCopies: refuse }, '2026-12-23');
  expect(launch).not.toThrow();
  expect(warn).toHaveBeenCalledTimes(2);
});
