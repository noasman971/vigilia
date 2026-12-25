// Carnet de confession : une page, un jour, et rien de plus. Les textes d'essai sont neutres, jamais un exemple.
import { describe, expect, test, vi } from 'vitest';
import {
  areNotesOld,
  EMPTY_NOTEBOOK,
  fitsInVault,
  forgetConfessionDay,
  keepOldNotes,
  MAX_NOTEBOOK_BYTES,
  parseNotebook,
  serializeNotebook,
  startAfterConfession,
  writeNotes,
  type Notebook,
} from '../../src/confession/notebook.ts';

vi.mock(
  '../../src/confession/owner-choices.ts',
  async () => (await import('./tested-choices.ts')).TESTED_CHOICES,
);

const TODAY = '2026-12-25';
const TEXT = 'Une phrase neutre.\nUne seconde ligne, « accentuée ».';
const WRITTEN: Notebook = { notes: { text: TEXT, writtenOn: '2026-12-01' }, lastConfession: null };

/** Ce que pèse le carnet autour du texte. */
const EMPTY_BYTES = Buffer.byteLength(
  serializeNotebook({ notes: { text: '', writtenOn: TODAY }, lastConfession: null }),
);

describe('ce qui est gardé', () => {
  test('la page, son jour, et le jour demandé ; aucun autre champ', () => {
    const notebook = { ...WRITTEN, lastConfession: '2026-11-03' };
    const json = serializeNotebook({ ...notebook, count: 3 } as Notebook);
    expect(JSON.parse(json)).toEqual({
      notes: { text: TEXT, writtenOn: '2026-12-01' },
      lastConfession: '2026-11-03',
    });
    expect(parseNotebook(json)).toEqual(notebook);
    expect(parseNotebook(serializeNotebook(EMPTY_NOTEBOOK))).toEqual(EMPTY_NOTEBOOK);
  });

  test('se relit complété par des espaces, comme le coffre le scelle', () => {
    expect(parseNotebook(serializeNotebook(WRITTEN).padEnd(4096))).toEqual(WRITTEN);
  });

  test('un champ de trop s’oublie', () => {
    const stored = { ...WRITTEN, notes: { ...WRITTEN.notes, place: 'x' }, count: 3 };
    expect(parseNotebook(JSON.stringify(stored))).toEqual(WRITTEN);
  });

  test.each([
    ['un JSON coupé', serializeNotebook(WRITTEN).slice(0, -5)],
    ['une liste', '[]'],
    ['rien', 'null'],
    ['un carnet sans page', JSON.stringify({ lastConfession: null })],
    ['un carnet sans jour de confession', JSON.stringify({ notes: WRITTEN.notes })],
    ['une page qui n’est pas un objet', JSON.stringify({ ...WRITTEN, notes: TEXT })],
    ['un texte qui n’en est pas un', JSON.stringify({ ...WRITTEN, notes: { text: 1, writtenOn: TODAY } })],
    ['une page sans jour', JSON.stringify({ ...WRITTEN, notes: { text: TEXT } })],
    [
      'un jour qui n’existe pas',
      JSON.stringify({ ...WRITTEN, notes: { text: TEXT, writtenOn: '2026-02-30' } }),
    ],
    ['un jour de confession faux', JSON.stringify({ ...WRITTEN, lastConfession: 'hier' })],
  ])('refuse en entier %s : jamais un texte partiel', (_, json) => {
    expect(parseNotebook(json)).toBeNull();
  });
});

describe('writeNotes', () => {
  test('garde le texte tel quel, et le jour', () => {
    expect(writeNotes(EMPTY_NOTEBOOK, `${TEXT}\n`, TODAY)).toEqual({
      notes: { text: `${TEXT}\n`, writtenOn: TODAY },
      lastConfession: null,
    });
  });

  test('le même texte ne change pas le jour', () => {
    expect(writeNotes(WRITTEN, TEXT, TODAY)).toBe(WRITTEN);
  });

  test('une page vidée, ou de blancs seuls, perd aussi son jour ; celui de la confession reste', () => {
    const dated = { ...WRITTEN, lastConfession: '2026-11-03' };
    for (const text of ['', ' \n\t ']) {
      expect(writeNotes(dated, text, TODAY)).toEqual({ notes: null, lastConfession: '2026-11-03' });
    }
  });

  test.each(['a', 'é', '€', '\u{1F54A}', '"'])('s’arrête à 64 Ko, en octets, avec « %s »', (character) => {
    const weight = Buffer.byteLength(JSON.stringify(character)) - 2;
    const most = Math.floor((MAX_NOTEBOOK_BYTES - EMPTY_BYTES) / weight);
    expect(writeNotes(WRITTEN, character.repeat(most), TODAY)?.notes?.text).toHaveLength(
      most * character.length,
    );
    // Refusé : le carnet d'avant n'a pas changé, l'appelant l'a encore.
    expect(writeNotes(WRITTEN, character.repeat(most + 1), TODAY)).toBeNull();
  });

  test('la borne est celle du JSON entier, au dernier octet', () => {
    const full = writeNotes(EMPTY_NOTEBOOK, 'a'.repeat(MAX_NOTEBOOK_BYTES - EMPTY_BYTES), TODAY);
    expect(Buffer.byteLength(serializeNotebook(full ?? EMPTY_NOTEBOOK))).toBe(65_536);
    expect(fitsInVault({ ...(full ?? EMPTY_NOTEBOOK), lastConfession: TODAY })).toBe(false);
  });
});

describe('notes de plus de trente jours', () => {
  test('au trente et unième jour, pas avant', () => {
    expect(areNotesOld(WRITTEN, '2026-12-31')).toBe(false);
    expect(areNotesOld(WRITTEN, '2027-01-01')).toBe(true);
  });

  test('jamais sans note, ni quand l’horloge a reculé', () => {
    expect(areNotesOld({ ...EMPTY_NOTEBOOK, lastConfession: '2020-01-01' }, TODAY)).toBe(false);
    expect(areNotesOld(WRITTEN, '2026-11-01')).toBe(false);
  });

  test('« Garder » repart d’aujourd’hui, sans toucher au texte, blancs compris', () => {
    const text = `  ${TEXT}\n\n`;
    const old = { notes: { text, writtenOn: '2026-12-01' }, lastConfession: '2026-11-03' };
    const kept = keepOldNotes(old, '2027-01-15');
    expect(kept).toEqual({ notes: { text, writtenOn: '2027-01-15' }, lastConfession: '2026-11-03' });
    expect(areNotesOld(kept, '2027-01-15')).toBe(false);
    expect(keepOldNotes(EMPTY_NOTEBOOK, TODAY)).toEqual(EMPTY_NOTEBOOK);
  });
});

describe('après la confession', () => {
  test('rien ne se recrée, sauf le jour si la personne le demande, et jamais une note', () => {
    expect(startAfterConfession(false, TODAY)).toBeNull();
    expect(startAfterConfession(true, TODAY)).toEqual({ notes: null, lastConfession: TODAY });
  });

  test('le jour s’ôte à la main ; les notes restent', () => {
    expect(forgetConfessionDay({ ...WRITTEN, lastConfession: TODAY })).toEqual(WRITTEN);
  });
});
