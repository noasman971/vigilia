// Contrôle croisé des remplacements du temporal (ADR 0008, section 8.8) : table de la base face aux
// lignes 1960 de Generale.txt lues par l'outil de l'oracle. Noms de fichiers factices.
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkTemporalSubstitutions,
  readDatabaseTemporalSubstitutions,
} from '../../src/liturgy/check-temporal-substitutions.ts';
import {
  FIXTURE_SUBSTITUTION,
  createFixturePaths,
  removeFixturePaths,
  writeFixtureDatabase,
} from './liturgy-fixtures.ts';

afterEach(removeFixturePaths);

const ORACLE = [
  { line: 7, from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0r' },
  { line: 9, from: 'Tempora/Fict2-0', to: 'Tempora/Fict2-0r' },
];

describe('readDatabaseTemporalSubstitutions', () => {
  it('lit la table au schéma 2, triée ; rend null sans la table', () => {
    const paths = createFixturePaths();
    const two = join(paths.root, 'two.sqlite');
    const one = join(paths.root, 'one.sqlite');
    writeFixtureDatabase(two, 2, undefined, [ORACLE[1]!, ORACLE[0]!]);
    writeFixtureDatabase(one, 1);
    expect(readDatabaseTemporalSubstitutions(two)).toEqual([
      { from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0r' },
      { from: 'Tempora/Fict2-0', to: 'Tempora/Fict2-0r' },
    ]);
    expect(readDatabaseTemporalSubstitutions(one)).toBeNull();
  });

  it('base absente : erreur', () => {
    const paths = createFixturePaths();
    expect(() => readDatabaseTemporalSubstitutions(join(paths.root, 'absente.sqlite'))).toThrow(
      /Base absente/u,
    );
  });
});

describe('checkTemporalSubstitutions', () => {
  it('table égale aux lignes de l’oracle : aucun problème', () => {
    const table = ORACLE.map(({ from, to }) => ({ from, to }));
    expect(checkTemporalSubstitutions(table, ORACLE)).toEqual({
      table: 2,
      oracle: 2,
      identical: 2,
      problems: [],
    });
  });

  it('sans la table (schéma 1) : rien de contrôlé', () => {
    expect(checkTemporalSubstitutions(null, ORACLE)).toEqual({
      table: null,
      oracle: 2,
      identical: 0,
      problems: [],
    });
  });

  it('fichier lu différent, ligne en plus, ligne en moins : un problème par fichier remplacé', () => {
    const table = [
      { from: 'Tempora/Fict1-0', to: 'Tempora/Fict1-0s' },
      { from: 'Tempora/Fict3-0', to: 'Tempora/Fict3-0r' },
    ];
    expect(checkTemporalSubstitutions(table, ORACLE).problems).toEqual([
      'remplacement du temporal différent de Generale.txt (ADR 0008, section 8.8) : Tempora/Fict1-0, ' +
        'base Tempora/Fict1-0=Tempora/Fict1-0s, oracle Tempora/Fict1-0=Tempora/Fict1-0r',
      'remplacement du temporal différent de Generale.txt (ADR 0008, section 8.8) : Tempora/Fict2-0, ' +
        'base absent, oracle Tempora/Fict2-0=Tempora/Fict2-0r',
      'remplacement du temporal différent de Generale.txt (ADR 0008, section 8.8) : Tempora/Fict3-0, ' +
        'base Tempora/Fict3-0=Tempora/Fict3-0r, oracle absent',
    ]);
  });

  it('base de l’exemple face à l’oracle de l’exemple : identiques', () => {
    const table = [{ from: FIXTURE_SUBSTITUTION.from, to: FIXTURE_SUBSTITUTION.to }];
    expect(checkTemporalSubstitutions(table, [FIXTURE_SUBSTITUTION]).identical).toBe(1);
  });
});
