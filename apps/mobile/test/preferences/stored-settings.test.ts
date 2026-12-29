// Réglages gardés : lecture d'un enregistrement abîmé, écriture immédiate, effacement.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { createSettingsSession, loadSettings, SETTINGS_KEY } from '../../src/preferences/stored-settings.ts';
import { readStoredJson, writeStoredJson } from '../../src/preferences/stored-json.ts';
import { createMemoryStore } from './memory-store.ts';

const warn = vi.spyOn(console, 'warn');
beforeEach(() => void warn.mockReset().mockImplementation(() => undefined));
afterEach(() => vi.clearAllMocks());

describe('loadSettings', () => {
  test('rien de gardé : réglages de départ, sans avertissement', () => {
    expect(loadSettings(createMemoryStore().store)).toEqual(DEFAULT_SETTINGS);
    expect(warn).not.toHaveBeenCalled();
  });

  test('un champ faux reprend sa valeur de départ, les autres sont gardés', () => {
    const { store } = createMemoryStore({ 'settings.v1': '{"theme":"dark","prayerSize":21,"autre":1}' });
    expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  test('un réglage que l’app n’a plus, comme la lettre, s’ignore sans rien perdre des autres', () => {
    const stored = { ...DEFAULT_SETTINGS, letter: 'cormorant', leading: 'wide', language: 'latin' };
    const { store } = createMemoryStore({ 'settings.v1': JSON.stringify(stored) });
    expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, leading: 'wide', language: 'latin' });
    expect(warn).not.toHaveBeenCalled();
  });

  describe('enregistrement d’une version sans le français de la messe', () => {
    // L'app gardait alors tout l'enregistrement, valeurs de départ comprises, et n'avait pas `massForm`.
    const { massForm: _massForm, ...former } = DEFAULT_SETTINGS;
    const load = (patch: object) =>
      loadSettings(createMemoryStore({ 'settings.v1': JSON.stringify({ ...former, ...patch }) }).store);

    test('le latin seul et les notes masquées, que personne n’avait choisis, reprennent les valeurs d’aujourd’hui', () => {
      expect(load({ language: 'latin', showExplanations: false, theme: 'dark' })).toEqual({
        ...DEFAULT_SETTINGS,
        theme: 'dark',
      });
    });

    test('un choix, lui, reste', () => {
      expect(load({ language: 'french' }).language).toBe('french');
    });

    test('une fois un réglage changé, le latin seul se garde comme les autres', () => {
      const { store } = createMemoryStore({
        'settings.v1': JSON.stringify({ ...former, language: 'latin' }),
      });
      createSettingsSession(store).update({ language: 'latin' });
      expect(loadSettings(store).language).toBe('latin');
    });
  });

  test('un JSON coupé ou un stockage en panne n’arrête pas l’app', () => {
    expect(loadSettings(createMemoryStore({ 'settings.v1': '{"theme":' }).store)).toEqual(DEFAULT_SETTINGS);
    const { store } = createMemoryStore();
    store.get = () => {
      throw new Error('disk I/O error');
    };
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe('createSettingsSession', () => {
  test('écrit tout de suite ; deux changements de suite s’ajoutent', () => {
    const { store } = createMemoryStore();
    const session = createSettingsSession(store);
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);
    session.update({ theme: 'church' });
    session.update({ hand: 'left' });
    const expected = { ...DEFAULT_SETTINGS, theme: 'church', hand: 'left' };
    expect(session.getSettings()).toEqual(expected);
    expect(loadSettings(store)).toEqual(expected);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    session.update({ hand: 'right' });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  test('téléphone plein : le réglage vaut quand même, et l’échec est noté', () => {
    const { store } = createMemoryStore();
    store.set = () => {
      throw new Error('database or disk is full');
    };
    const session = createSettingsSession(store);
    session.update({ prayerSize: 40 });
    expect(session.getSettings().prayerSize).toBe(40);
    expect(warn).toHaveBeenCalledOnce();
  });

  test('clearAll efface tout, position comprise, et revient aux réglages de départ', () => {
    const { store, values } = createMemoryStore({ 'reading-position.v1': '{}' });
    const session = createSettingsSession(store);
    session.update({ theme: 'dark' });
    session.clearAll();
    expect(values.size).toBe(0);
    expect(session.getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  test('couper « Reprendre » oublie la place dans la messe, l’office, le chapelet et les livres', () => {
    const places = {
      ...{ 'reading-position.v1': '{}', 'hour-place.v1': '{}' },
      ...{ 'rosary-place.v1': '{}', 'book-places.v1': '{}' },
    };
    const { store, values } = createMemoryStore(places);
    const session = createSettingsSession(store);
    session.update({ theme: 'dark' });
    expect(values.size).toBe(5);
    session.update({ resumeReading: false });
    expect([...values.keys()]).toEqual(['settings.v1']);
  });

  test('changer la forme du chapelet oublie sa place, elle seule : les deux formes n’ont pas les mêmes pas', () => {
    const places = { 'reading-position.v1': '{}', 'hour-place.v1': '{}', 'rosary-place.v1': '{}' };
    const { store, values } = createMemoryStore(places);
    const session = createSettingsSession(store);
    session.update({ rosaryForm: 'simple', showRosaryText: false });
    expect(values.has('rosary-place.v1')).toBe(true);
    session.update({ rosaryForm: 'full' });
    expect([...values.keys()].sort()).toEqual(['hour-place.v1', 'reading-position.v1', 'settings.v1']);
    // Une restauration qui change la forme fait de même.
    store.set('rosary-place.v1', '{}');
    store.set(SETTINGS_KEY, JSON.stringify({ rosaryForm: 'simple' }));
    session.reload();
    expect(values.has('rosary-place.v1')).toBe(false);
  });

  test('éteindre les mystères lumineux oublie une place chez eux, et aucune autre', () => {
    const { store, values } = createMemoryStore();
    const keep = (series: string) =>
      store.set(
        'rosary-place.v1',
        JSON.stringify({ rosary: 'rosaire', series, step: 9, savedAt: Date.now() }),
      );
    const session = createSettingsSession(store);
    session.update({ showLuminousMysteries: true });
    keep('joyful');
    session.update({ showLuminousMysteries: false });
    expect(values.has('rosary-place.v1')).toBe(true);
    session.update({ showLuminousMysteries: true });
    keep('luminous');
    session.update({ hand: 'left' });
    expect(values.has('rosary-place.v1')).toBe(true);
    session.update({ showLuminousMysteries: false });
    expect(values.has('rosary-place.v1')).toBe(false);
    // Une restauration peut l'éteindre aussi.
    keep('luminous');
    session.reload();
    expect(values.has('rosary-place.v1')).toBe(false);
  });

  test('après une restauration, les réglages relus remplacent ceux d’avant, et se disent', () => {
    const { store, values } = createMemoryStore({ 'reading-position.v1': '{}', 'rosary-place.v1': '{}' });
    const session = createSettingsSession(store);
    session.update({ theme: 'dark', hand: 'left' });
    const listener = vi.fn();
    session.subscribe(listener);
    store.set(SETTINGS_KEY, JSON.stringify({ theme: 'church' }));
    session.reload();
    expect(session.getSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'church' });
    expect(listener).toHaveBeenCalledOnce();
    expect(values.size).toBe(3);
    // Le changement suivant part des réglages restaurés, pas de ceux d'avant.
    session.update({ prayerSize: 28 });
    expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, theme: 'church', prayerSize: 28 });
  });

  test('une restauration où « Reprendre » vaut « Non » oublie les deux places', () => {
    const { store, values } = createMemoryStore({ 'reading-position.v1': '{}', 'rosary-place.v1': '{}' });
    const session = createSettingsSession(store);
    store.set(SETTINGS_KEY, JSON.stringify({ resumeReading: false }));
    session.reload();
    expect([...values.keys()]).toEqual([SETTINGS_KEY]);
  });

  test('le journal ne nomme jamais ce qui était gardé', () => {
    const { store } = createMemoryStore({ 'rosary-place.v1': '{' });
    readStoredJson(store, 'rosary-place.v1');
    store.set = () => {
      throw new Error('database or disk is full');
    };
    writeStoredJson(store, 'rosary-place.v1', {});
    expect(warn).toHaveBeenCalledTimes(2);
    for (const [message] of warn.mock.calls) expect(message).not.toMatch(/rosary/);
  });

  test('un effacement manqué se dit, et ne change rien à l’écran', () => {
    const { store } = createMemoryStore();
    const session = createSettingsSession(store);
    session.update({ theme: 'dark' });
    store.clear = () => {
      throw new Error('disk I/O error');
    };
    expect(() => session.clearAll()).toThrow('disk I/O error');
    expect(session.getSettings().theme).toBe('dark');
  });
});
