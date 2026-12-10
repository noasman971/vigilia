// readCalendarData sur des lignes simulées, sans Node ni base : une base incohérente lève « corrupt ».
// En-têtes synthétiques seulement : aucun texte liturgique.
import { describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import {
  ContentDatabaseError,
  makeHeadersKey,
  readCalendarData,
  type SqlRow,
  type SqlRows,
} from '../src/index.ts';

/** Réponse simulée : lignes rendues pour toute requête qui contient ce fragment. */
type SimulatedAnswer = readonly [fragment: string, rows: readonly SqlRow[]];

/** Rend les lignes de la première réponse dont le fragment est dans la requête ; aucune sinon. */
function simulateRows(answers: readonly SimulatedAnswer[]): SqlRows {
  return { all: (sql) => answers.find(([fragment]) => sql.includes(fragment))?.[1] ?? [] };
}

function errorOf(action: () => unknown): ContentDatabaseError | undefined {
  try {
    action();
  } catch (error) {
    if (error instanceof ContentDatabaseError) return error;
    throw error;
  }
  return undefined;
}

const FINGERPRINT = `sha256:${'b'.repeat(64)}`;
const VERSION_ANSWER: SimulatedAnswer = ['user_version', [{ user_version: CONTENT_DATABASE_SCHEMA_VERSION }]];
const FINGERPRINT_ANSWER: SimulatedAnswer = ['content_fingerprint', [{ value: FINGERPRINT }]];
/** Table `temporal_substitutions` présente (schéma 2), sans ligne. */
const SUBSTITUTIONS_TABLE_ANSWER: SimulatedAnswer = ['sqlite_master', [{ name: 'temporal_substitutions' }]];

/** Requête des noms de sections (une ligne par fichier). */
const SECTION_LISTS_FRAGMENT = 'group_concat';
/** Requête du texte des sections du motif. */
const HEADER_TEXTS_FRAGMENT = "GLOB 'Commemoratio*'";

describe('readCalendarData sur des lignes simulées', () => {
  test('lignes cohérentes : instantané lu', () => {
    const data = readCalendarData(
      simulateRows([
        VERSION_ANSWER,
        FINGERPRINT_ANSWER,
        SUBSTITUTIONS_TABLE_ANSWER,
        [SECTION_LISTS_FRAGMENT, [{ domain: 'horas', file: 'Sancti/10-07', sections: 'Rank\nLectio4' }]],
      ]),
    );
    expect(data.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    expect(data.contentFingerprint).toBe(FINGERPRINT);
    expect(data.headers.get(makeHeadersKey('horas', 'Sancti/10-07'))?.sectionNames).toEqual([
      'Lectio4',
      'Rank',
    ]);
  });

  test('empreinte absente : « corrupt »', () => {
    const error = errorOf(() => readCalendarData(simulateRows([VERSION_ANSWER])));
    expect(error?.code).toBe('corrupt');
    expect(error?.message).toMatch(/sans empreinte \(metadata\.content_fingerprint\)/);
  });

  test('domaine inconnu dans les noms de sections : « corrupt »', () => {
    const rows = simulateRows([
      VERSION_ANSWER,
      FINGERPRINT_ANSWER,
      SUBSTITUTIONS_TABLE_ANSWER,
      [SECTION_LISTS_FRAGMENT, [{ domain: 'officium', file: 'Sancti/10-07', sections: 'Rank' }]],
    ]);
    const error = errorOf(() => readCalendarData(rows));
    expect(error?.code).toBe('corrupt');
    expect(error?.message).toBe('Domaine de texte inconnu : « officium ».');
  });

  test('domaine inconnu dans le texte des en-têtes : « corrupt »', () => {
    const header = {
      domain: 'officium',
      file: 'Sancti/10-07',
      section: 'Rank',
      variant_condition: '',
      content: 'Festum exempli;;Duplex;;5',
      is_day_dependent: 0,
    };
    const rows = simulateRows([
      VERSION_ANSWER,
      FINGERPRINT_ANSWER,
      SUBSTITUTIONS_TABLE_ANSWER,
      [HEADER_TEXTS_FRAGMENT, [header]],
    ]);
    expect(errorOf(() => readCalendarData(rows))?.code).toBe('corrupt');
  });
});

describe('remplacements du temporal selon le schéma', () => {
  const SUBSTITUTION_ROWS: SimulatedAnswer = [
    'from_file',
    [{ from_file: 'Tempora/Fict1-0', to_file: 'Tempora/Fict1-0r' }],
  ];

  test('schéma 2 avec la table : remplacements lus', () => {
    const rows = simulateRows([
      VERSION_ANSWER,
      FINGERPRINT_ANSWER,
      SUBSTITUTIONS_TABLE_ANSWER,
      SUBSTITUTION_ROWS,
    ]);
    expect([...readCalendarData(rows).temporalSubstitutions]).toEqual([
      ['Tempora/Fict1-0', 'Tempora/Fict1-0r'],
    ]);
  });

  test('schéma 2 sans la table : « corrupt » (une carte vide passerait sans bruit)', () => {
    const error = errorOf(() => readCalendarData(simulateRows([VERSION_ANSWER, FINGERPRINT_ANSWER])));
    expect(CONTENT_DATABASE_SCHEMA_VERSION).toBe(2);
    expect(error?.code).toBe('corrupt');
    expect(error?.message).toBe('Base de contenu au schéma 2 sans table temporal_substitutions.');
  });

  test('schéma 1 sans la table : aucun remplacement', () => {
    const rows = simulateRows([['user_version', [{ user_version: 1 }]], FINGERPRINT_ANSWER]);
    const data = readCalendarData(rows);
    expect(data.schemaVersion).toBe(1);
    expect(data.temporalSubstitutions.size).toBe(0);
  });
});
