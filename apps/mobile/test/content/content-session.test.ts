// Vie de la base dans l'app : états publiés, version précédente en secours, nouvel essai, ménage.
import { describe, expect, test, vi } from 'vitest';
import { createContentSession } from '../../src/content/content-session.ts';
import { computeMd5, FakePhone, makeDatabaseFile, MEGABYTE } from './fake-phone.ts';

const NEW = makeDatabaseFile(1);
const OLD = makeDatabaseFile(2);
const NEW_NAME = `contenu-${computeMd5(NEW)}.db`;
const OLD_NAME = `contenu-${computeMd5(OLD)}.db`;

/** Ouvre une session, et note chaque état publié en une ligne. */
function openSession(phone: FakePhone) {
  const session = createContentSession(phone.ports);
  const describeState = () => {
    const state = session.getState();
    if (state.status === 'ready') {
      return `ready ${state.content.fingerprint}${state.keptPreviousVersion ? ' (ancienne)' : ''}`;
    }
    return state.status === 'failed' ? `failed ${state.reason}` : `installing ${state.receivedBytes}`;
  };
  const states = [describeState()];
  const unsubscribe = session.subscribe(() => states.push(describeState()));
  return { session, states, unsubscribe };
}

describe('premier lancement', () => {
  test('installe, suit la progression, puis rend la base prête', async () => {
    const phone = new FakePhone({ embedded: NEW });
    const { session, states } = openSession(phone);
    await session.start();
    expect(states).toEqual(['installing 0', 'installing 0', 'installing 2048', `ready ${NEW_NAME}`]);
    expect(phone.opened).toEqual([NEW_NAME]);
  });

  test('deux appels à la fois ne lancent qu’une installation', async () => {
    const phone = new FakePhone({ embedded: NEW });
    const { session } = openSession(phone);
    await Promise.all([session.start(), session.retry()]);
    expect(phone.actions.filter((action) => action === 'fetch')).toHaveLength(1);
  });

  test('un abonné parti n’est plus prévenu', async () => {
    const { session, states, unsubscribe } = openSession(new FakePhone({ embedded: NEW }));
    unsubscribe();
    await session.start();
    expect(states).toEqual(['installing 0']);
  });

  test('place insuffisante : l’échec se voit, puis « Réessayer » aboutit', async () => {
    const phone = new FakePhone({ embedded: NEW, freeBytes: MEGABYTE });
    const { session, states } = openSession(phone);
    await session.start();
    expect(session.getState()).toMatchObject({ status: 'failed', reason: 'no-space', missingMegabytes: 29 });
    phone.freeBytes = 50 * MEGABYTE;
    await session.retry();
    expect(states.at(-1)).toBe(`ready ${NEW_NAME}`);
  });
});

describe('base déjà installée', () => {
  test('prête dès le départ ; les versions précédentes s’effacent après', async () => {
    const phone = new FakePhone({ embedded: NEW, files: { [NEW_NAME]: NEW, [OLD_NAME]: OLD } });
    const { session, states } = openSession(phone);
    expect(states).toEqual([`ready ${NEW_NAME}`]);
    expect(phone.files.has(OLD_NAME)).toBe(true);
    await session.start();
    expect([...phone.files.keys()]).toEqual([NEW_NAME]);
    expect(states).toHaveLength(1);
  });

  test('un ménage manqué n’empêche pas de prier', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const phone = new FakePhone({ embedded: NEW, files: { [NEW_NAME]: NEW, [OLD_NAME]: OLD } });
    const { session, states } = openSession(phone);
    phone.ports.folder.remove = () => {
      throw new Error('EPERM');
    };
    await session.start();
    expect(states).toEqual([`ready ${NEW_NAME}`]);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  test('« Réessayer » rouvre une base saine, et ferme la première', async () => {
    const phone = new FakePhone({ embedded: NEW, files: { [NEW_NAME]: NEW } });
    const { session, states } = openSession(phone);
    const before = session.getState();
    await session.retry();
    expect(states).toEqual([`ready ${NEW_NAME}`, `ready ${NEW_NAME}`]);
    expect(session.getState()).not.toBe(before);
    expect(phone.actions).not.toContain('fetch');
    expect(phone.opened).toEqual([NEW_NAME]);
  });

  test('« Réessayer » remplace une base abîmée après coup', async () => {
    const phone = new FakePhone({ embedded: NEW, files: { [NEW_NAME]: makeDatabaseFile(3) } });
    const { session } = openSession(phone);
    await session.retry();
    expect(phone.files.get(NEW_NAME)).toBe(NEW);
    expect(session.getState()).toMatchObject({ status: 'ready', keptPreviousVersion: false });
  });
});

describe('nouvelle version impossible à installer', () => {
  test('la précédente reste en service, avec le détail ; elle ne part qu’après une réussite', async () => {
    const phone = new FakePhone({ embedded: NEW, files: { [OLD_NAME]: OLD } });
    phone.delivered = NEW.slice(0, 1024);
    const { session, states } = openSession(phone);
    await session.start();
    expect(states.at(-1)).toBe(`ready ${OLD_NAME} (ancienne)`);
    expect(session.getState()).toHaveProperty('detail', expect.stringContaining('damaged'));
    expect(phone.files.has(OLD_NAME)).toBe(true);

    // Second échec : l'ancienne sert toujours, sans repasser par l'écran d'installation.
    states.length = 0;
    await session.retry();
    expect(states).toEqual([`ready ${OLD_NAME} (ancienne)`]);
    expect(phone.opened).toEqual([OLD_NAME]);

    phone.delivered = NEW;
    states.length = 0;
    await session.retry();
    expect(states).toEqual([`ready ${NEW_NAME}`]);
    expect(phone.opened).toEqual([NEW_NAME]);
    expect([...phone.files.keys()]).toEqual([NEW_NAME]);
  });
});
