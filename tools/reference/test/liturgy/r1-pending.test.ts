// Garde « base au schéma 1 » (ADR 0008, section 4.4) : bornée aux unités dont la ligne de Divinum
// Officium cite une cible de `Generale.txt` ; refusée dès que la base a la table des remplacements.
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import {
  R1_PENDING_REASON,
  describeR1Evidence,
  isR1GuardActive,
  listCitedSubstitutions,
  listR1GuardProblems,
  readDatabaseSchemaState,
  readDatabaseSchemaStateFile,
  readOracleTemporalSubstitutions,
} from '../../src/liturgy/r1-pending.ts';
import {
  FIXTURE_COMMIT,
  FIXTURE_SUBSTITUTION,
  createFixturePaths,
  removeFixturePaths,
  writeFixtureDatabase,
  writeFixtureOracle,
} from './liturgy-fixtures.ts';
import { createMassLine, createOfficeLine } from './oracle-fixtures.ts';

afterEach(removeFixturePaths);

const SUBSTITUTIONS = [
  { line: 55, from: 'Tempora/Quad6-0', to: 'Tempora/Quad6-0r' },
  { line: 54, from: 'Tempora/Quad5-5', to: 'Tempora/Quad5-5Feria' },
];

describe('listCitedSubstitutions', () => {
  it('trouve une cible citée comme gagnant, avec « .txt » ou un suffixe de formulaire', () => {
    expect(
      listCitedSubstitutions(
        createOfficeLine('2030-04-13', { winner: 'Tempora/Quad6-0r.txt' }),
        SUBSTITUTIONS,
      ),
    ).toEqual([SUBSTITUTIONS[0]]);
    expect(
      listCitedSubstitutions(
        createMassLine('2030-04-13', { winner: 'Tempora/Quad6-0rm1.txt' }),
        SUBSTITUTIONS,
      ),
    ).toEqual([SUBSTITUTIONS[0]]);
  });

  it('trouve une cible citée dans une commémoraison', () => {
    const line = createOfficeLine('2030-04-12', {
      commemorations: [{ key: '1', source: 'embedded:Tempora/Quad5-5Feria.txt' }],
    });
    expect(listCitedSubstitutions(line, SUBSTITUTIONS)).toEqual([SUBSTITUTIONS[1]]);
  });

  it('ne prend ni le fichier de base, ni un nom plus long qui commence par la cible', () => {
    expect(
      listCitedSubstitutions(
        createOfficeLine('2030-04-13', { winner: 'Tempora/Quad6-0.txt' }),
        SUBSTITUTIONS,
      ),
    ).toEqual([]);
    expect(
      listCitedSubstitutions(
        createOfficeLine('2030-04-13', { winner: 'Tempora/Quad6-0r2.txt' }),
        SUBSTITUTIONS,
      ),
    ).toEqual([]);
    expect(listCitedSubstitutions(createOfficeLine('2030-05-01'), SUBSTITUTIONS)).toEqual([]);
  });
});

describe('état de la base', () => {
  it('schéma 1 : garde active ; schéma 2 avec la table : garde inactive', () => {
    const paths = createFixturePaths();
    const first = join(paths.root, 'one.sqlite');
    const second = join(paths.root, 'two.sqlite');
    writeFixtureDatabase(first, 1);
    writeFixtureDatabase(second, 2);
    const one = readDatabaseSchemaStateFile(first);
    const two = readDatabaseSchemaStateFile(second);
    expect(one).toMatchObject({
      userVersion: 1,
      hasTemporalSubstitutions: false,
      divinumOfficiumCommit: FIXTURE_COMMIT,
    });
    expect(two).toMatchObject({ userVersion: 2, hasTemporalSubstitutions: true });
    expect([isR1GuardActive(one), isR1GuardActive(two)]).toEqual([true, false]);
  });

  it('lit une base sans métadonnées, et refuse une base absente', () => {
    const database = new DatabaseSync(':memory:');
    expect(readDatabaseSchemaState(database)).toEqual({
      userVersion: 0,
      hasTemporalSubstitutions: false,
      divinumOfficiumCommit: null,
      contentFingerprint: null,
    });
    database.close();
    expect(() => readDatabaseSchemaStateFile(join(createFixturePaths().root, 'absente.sqlite'))).toThrow(
      /Base absente/u,
    );
  });
});

describe('refus au schéma 2', () => {
  const schema1 = {
    userVersion: 1,
    hasTemporalSubstitutions: false,
    divinumOfficiumCommit: null,
    contentFingerprint: null,
  };
  const schema2 = { ...schema1, userVersion: 2, hasTemporalSubstitutions: true };

  it('aucun problème au schéma 1, ni sans classement de la garde', () => {
    expect(listR1GuardProblems(schema1, 3)).toEqual([]);
    expect(listR1GuardProblems(schema2, 0)).toEqual([]);
  });

  it('un classement de la garde avec la table : refusé', () => {
    expect(listR1GuardProblems(schema2, 1)[0]).toContain(R1_PENDING_REASON);
  });
});

describe('remplacements et preuve', () => {
  it('lit les remplacements écrits par l’oracle', () => {
    const paths = createFixturePaths();
    writeFixtureOracle(paths.oracle, []);
    expect(readOracleTemporalSubstitutions(paths.oracle)).toEqual([FIXTURE_SUBSTITUTION]);
  });

  it('cite la ligne de Generale.txt, sans texte', () => {
    expect(describeR1Evidence(SUBSTITUTIONS[0]!)).toBe(
      'web/www/Tabulae/Tempora/Generale.txt l. 55 : Tempora/Quad6-0=Tempora/Quad6-0r',
    );
  });
});
