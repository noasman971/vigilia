// Empreinte du contenu : indépendante de l'ordre d'insertion et de metadata. Bases en mémoire.
import { afterEach, describe, expect, test } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { computeContentFingerprint } from '../src/content-fingerprint.ts';
import { writeContentDatabase, type TestText } from './content-fixtures.ts';

const TEXTS: TestText[] = [
  { section: 'Introitus', content: 'Verba introitus.' },
  { section: 'Oratio', content: 'Verba orationis.', position: 1 },
  { domain: 'horas', file: 'Psalterium/Psalmi/Psalm1', section: '__preamble', content: 'Versus.' },
];

const CALENDAR = [{ monthDay: '10-07', position: 0, file: 'Sancti/10-07', title: 'Festum', rank: '5' }];

const openDatabases: DatabaseSync[] = [];

function openDatabase(texts: TestText[]): DatabaseSync {
  const database = writeContentDatabase(':memory:', { texts, calendarEntries: CALENDAR });
  openDatabases.push(database);
  return database;
}

afterEach(() => {
  for (const database of openDatabases.splice(0)) database.close();
});

describe('computeContentFingerprint', () => {
  test('format « sha256: » et 64 caractères hexadécimaux', () => {
    expect(computeContentFingerprint(openDatabase(TEXTS))).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  test('ordre d’insertion indifférent (les id changent, pas l’empreinte)', () => {
    expect(computeContentFingerprint(openDatabase([...TEXTS].reverse()))).toBe(
      computeContentFingerprint(openDatabase(TEXTS)),
    );
  });

  test('un caractère changé change l’empreinte', () => {
    const changed = TEXTS.map((text, index) =>
      index === 0 ? { ...text, content: 'Verba introitus!' } : text,
    );
    expect(computeContentFingerprint(openDatabase(changed))).not.toBe(
      computeContentFingerprint(openDatabase(TEXTS)),
    );
  });

  test('un remplacement du temporal change l’empreinte', () => {
    const database = writeContentDatabase(':memory:', {
      texts: TEXTS,
      calendarEntries: CALENDAR,
      temporalSubstitutions: [{ fromFile: 'Tempora/Fict1-0', toFile: 'Tempora/Fict1-0r' }],
    });
    openDatabases.push(database);
    const withSubstitution = computeContentFingerprint(database);
    expect(withSubstitution).not.toBe(computeContentFingerprint(openDatabase(TEXTS)));
    database.prepare("UPDATE temporal_substitutions SET to_file = 'Tempora/Fict1-0s'").run();
    expect(computeContentFingerprint(database)).not.toBe(withSubstitution);
  });

  test('metadata n’entre pas dans l’empreinte', () => {
    const database = openDatabase(TEXTS);
    const before = computeContentFingerprint(database);
    database.prepare("UPDATE metadata SET value = '2026-12-03T21:47:00Z' WHERE name = 'built_at'").run();
    expect(computeContentFingerprint(database)).toBe(before);
  });
});
