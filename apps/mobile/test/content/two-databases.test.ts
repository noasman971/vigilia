// Base de contenu et bibliothèque dans le même dossier du téléphone : chacune s'installe, se remplace et fait son ménage
// sans toucher à l'autre. Perdre l'une ne doit jamais coûter l'autre.
import { describe, expect, test } from 'vitest';
import { CONTENT_IDENTITY, installContent, makeDatabaseFileName } from '../../src/content/install-content.ts';
import { createInstallSession } from '../../src/content/install-session.ts';
import { LIBRARY_IDENTITY } from '../../src/library/open-library.ts';
import { computeMd5, FakePhone, makeDatabaseFile, MEGABYTE, PowerCut } from './fake-phone.ts';

const NEW = makeDatabaseFile(1);
const OLD = makeDatabaseFile(2);
const PARTIAL = makeDatabaseFile(3).slice(0, 700);
const SEARCH_INDEX = 'recherche-0123456789ab-v1.db';

test('leurs noms ne peuvent pas se confondre', () => {
  const [content, library] = [CONTENT_IDENTITY.prefix, LIBRARY_IDENTITY.prefix];
  expect(content).toMatch(/^[a-z]+$/);
  expect(library).toMatch(/^[a-z]+$/);
  expect(content.startsWith(library) || library.startsWith(content)).toBe(false);
});

describe.each([
  ['la bibliothèque', LIBRARY_IDENTITY, CONTENT_IDENTITY],
  ['la base de contenu', CONTENT_IDENTITY, LIBRARY_IDENTITY],
])('installer %s', (_label, identity, other) => {
  /** Ce que l'autre base a dans le dossier, essai interrompu compris, et l'index de recherche. */
  const otherFiles = {
    [makeDatabaseFileName(other, computeMd5(NEW))]: NEW,
    [makeDatabaseFileName(other, computeMd5(OLD))]: OLD,
    [`${makeDatabaseFileName(other, computeMd5(PARTIAL))}.partiel`]: PARTIAL,
    [SEARCH_INDEX]: OLD,
  };
  const oldName = makeDatabaseFileName(identity, computeMd5(OLD));
  const ownPartial = `${makeDatabaseFileName(identity, computeMd5(PARTIAL))}.partiel`;

  const createPhone = (options: { freeBytes?: number } = {}) =>
    new FakePhone({
      embedded: NEW,
      identity,
      files: { ...otherFiles, [oldName]: OLD, [ownPartial]: PARTIAL },
      ...options,
    });

  function expectOthersIntact(phone: FakePhone, when: string): void {
    for (const [name, bytes] of Object.entries(otherFiles)) {
      expect(phone.files.get(name), `${name}, ${when}`).toBe(bytes);
    }
  }

  test('remplace sa version précédente et finit son ménage ; l’autre garde tous ses fichiers', async () => {
    const phone = createPhone();
    const session = createInstallSession(phone.ports);
    await session.start();
    expect(session.getState()).toMatchObject({ status: 'ready', keptPreviousVersion: false });
    expectOthersIntact(phone, 'après une réussite');
    expect([...phone.files.keys()].sort()).toEqual([...Object.keys(otherFiles), phone.currentName].sort());
  });

  test('coupée à chaque étape, elle ne touche pas à l’autre, et reprend', async () => {
    const reference = createPhone();
    await installContent(reference.ports, () => undefined);
    const stepCount = reference.actions.length;
    expect(stepCount).toBeGreaterThan(6);
    for (let step = 1; step <= stepCount; step += 1) {
      const phone = createPhone();
      phone.cutBefore = step;
      await expect(installContent(phone.ports, () => undefined)).rejects.toThrow(PowerCut);
      expectOthersIntact(phone, `coupure ${step}`);
      expect(phone.files.get(oldName)).toBe(OLD);
      phone.restart();
      expect((await installContent(phone.ports, () => undefined)).failure, `reprise ${step}`).toBeNull();
      expectOthersIntact(phone, `reprise ${step}`);
    }
  });

  test('empreinte fausse : sa version précédente reste en service, l’autre base aussi', async () => {
    const phone = createPhone();
    phone.delivered = makeDatabaseFile(9);
    const session = createInstallSession(phone.ports);
    await session.start();
    expect(session.getState()).toMatchObject({ status: 'ready', keptPreviousVersion: true });
    expect(phone.opened).toEqual([oldName]);
    expectOthersIntact(phone, 'après un refus');
  });

  test('sans ancienne version à elle, elle ne prend pas l’autre base à la place', async () => {
    const phone = createPhone();
    phone.files.delete(oldName);
    phone.delivered = makeDatabaseFile(9);
    const session = createInstallSession(phone.ports);
    await session.start();
    expect(session.getState()).toMatchObject({ status: 'failed', reason: 'damaged' });
    expect(phone.opened).toEqual([]);
  });

  test('la place demandée est la sienne', async () => {
    const megabytes = identity.requiredBytes / MEGABYTE;
    const { failure } = await installContent(
      createPhone({ freeBytes: 10 * MEGABYTE }).ports,
      () => undefined,
    );
    expect(failure).toMatchObject({ reason: 'no-space', missingMegabytes: megabytes - 10 });
    const enough = await installContent(
      createPhone({ freeBytes: identity.requiredBytes }).ports,
      () => undefined,
    );
    expect(enough.failure).toBeNull();
  });
});
