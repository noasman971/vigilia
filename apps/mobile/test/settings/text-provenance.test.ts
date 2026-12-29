/// <reference types="node" />
// Petite base en mémoire, au vrai schéma. Textes de test : aucun texte liturgique.
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';
import type { SqlRow, SqlRows } from '@vigilia/content-reader';
import type { TextSource } from '@vigilia/liturgy-engine';
import {
  describeEdition,
  describeProvenance,
  describeReviews,
  describeTextVersion,
  formatDay,
  formatPassage,
  readContentFacts,
  UNCHECKED_EDITION_NOTE,
} from '../../src/sheets/text-provenance.ts';

const opened: DatabaseSync[] = [];
afterEach(() => {
  for (const database of opened.splice(0)) database.close();
});

type ReviewValues = readonly [reviewer: string | null, reviewedOn: string | null];
const NOT_REVIEWED: ReviewValues = [null, null];

function createRows(reviews: Readonly<Record<string, ReviewValues>> = {}): SqlRows {
  const database = new DatabaseSync(':memory:');
  opened.push(database);
  database.exec(CONTENT_DATABASE_SCHEMA_SQL);
  const metadata = database.prepare('INSERT INTO metadata VALUES (?, ?)');
  metadata.run('built_at', '2026-12-23T09:22:04Z');
  metadata.run('divinum_officium_commit', '12159e7156102b5c1aad29c612beab281ea96ec5');
  metadata.run('languages', '["la"]');
  database
    .prepare(
      `INSERT INTO sources VALUES ('do-latin', 'Divinum Officium, textes latins', '["Essai"]', 'Essai',
      'https://exemple.test', 'MIT, Copyright (c) 2026 Divinum Officium', 'licence_ouverte', 'Essai', 'Essai',
      ?, NULL, NULL)`,
    )
    .run(`Essai. ${UNCHECKED_EDITION_NOTE} : essai.`);
  const text = database.prepare(
    `INSERT INTO texts (domain, file, section, variant_condition, language, position, is_day_dependent, content,
      source_id, reviewer, reviewed_on) VALUES ('missa', 'Essai/Jour', ?, '', 'la', 0, 0, 'essai', 'do-latin', ?, ?)`,
  );
  for (const [section, values] of Object.entries(reviews)) text.run(section, ...values);
  return { all: (sql, ...values) => database.prepare(sql).all(...values) as SqlRow[] };
}

const passage = (section: string, variantCondition = ''): TextSource => ({
  domain: 'missa',
  file: 'Essai/Jour',
  section,
  variantCondition,
});

describe('readContentFacts', () => {
  it('lit la date, la version et la fiche dans la base', () => {
    const facts = readContentFacts(createRows());
    expect(facts).toMatchObject({ builtOn: '2026-12-23', textVersion: '12159e715610', hasFrench: false });
    expect(facts.sources).toEqual([
      {
        id: 'do-latin',
        shortName: 'Divinum Officium',
        shortLicense: 'MIT',
        license: 'MIT, Copyright (c) 2026 Divinum Officium',
        url: 'https://exemple.test',
        edition: 'Essai',
        hasUncheckedEdition: true,
      },
    ]);
  });

  it('dit l’édition comme la fiche : à contrôler, notée, ou absente', () => {
    const [source] = readContentFacts(createRows()).sources;
    if (source === undefined) throw new Error('fiche attendue');
    const checked = { ...source, hasUncheckedEdition: false };
    expect(describeEdition(source)).toBe('Édition : non établie, à contrôler avant publication.');
    expect(describeEdition(checked)).toBe('Édition : Essai');
    expect(describeEdition({ ...checked, edition: '' })).toBe('Édition : non notée.');
  });

  it('rend `null` pour ce que la base ne dit pas', () => {
    const silent: SqlRows = { all: () => [] };
    expect(readContentFacts(silent)).toEqual({
      builtOn: null,
      textVersion: null,
      hasFrench: false,
      sources: [],
    });
  });
});

describe('describeProvenance', () => {
  const describeSections = (rows: SqlRows, passages: readonly TextSource[]) =>
    describeProvenance(rows, readContentFacts(rows), passages);

  it('écrit chaque passage une fois, dans l’ordre de lecture', () => {
    const rows = createRows({ Secreta: NOT_REVIEWED, Introitus: NOT_REVIEWED });
    const result = describeSections(rows, [passage('Secreta'), passage('Introitus'), passage('Secreta')]);
    expect(result.passages).toEqual(['missa/Essai/Jour [Secreta]', 'missa/Essai/Jour [Introitus]']);
    expect(result.sources.map(({ id }) => id)).toEqual(['do-latin']);
  });

  it('écrit la condition de la variante', () => {
    expect(formatPassage(passage('Rank', 'rubrica 1960'))).toBe('missa/Essai/Jour [Rank] (rubrica 1960)');
  });

  it('dit qu’aucun texte n’est relu', () => {
    const rows = createRows({ Introitus: NOT_REVIEWED });
    expect(describeSections(rows, [passage('Introitus')])).toMatchObject({
      reviews: [],
      hasUnreviewedText: true,
    });
  });

  it('nomme le relecteur une fois, et garde la trace des passages non relus', () => {
    const review: ReviewValues = ['Relecteur d’essai', '2027-03-01'];
    const rows = createRows({ Introitus: review, Oratio: review, Secreta: NOT_REVIEWED });
    const all = describeSections(rows, [passage('Introitus'), passage('Oratio'), passage('Secreta')]);
    expect(all.reviews).toEqual([{ reviewer: 'Relecteur d’essai', reviewedOn: '2027-03-01' }]);
    expect(all.hasUnreviewedText).toBe(true);
    expect(describeSections(rows, [passage('Introitus')]).hasUnreviewedText).toBe(false);
  });

  it('sans passage noté, donne les fiches de la base et ne dit jamais « relu »', () => {
    const result = describeSections(createRows(), []);
    expect(result).toMatchObject({ passages: [], reviews: [], hasUnreviewedText: true });
    expect(result.sources).toHaveLength(1);
  });

  it('tient un passage introuvable pour non relu', () => {
    expect(describeSections(createRows(), [passage('Absente')]).hasUnreviewedText).toBe(true);
  });
});

describe('phrases', () => {
  it('écrivent une date et une version, ou disent qu’elles manquent', () => {
    expect(formatDay('2026-12-23')).toBe('23 décembre 2026');
    expect(formatDay('2027-01-01')).toBe('1er janvier 2027');
    expect([formatDay(null), formatDay('hier'), formatDay('2026-02-30')]).toEqual([null, null, null]);
    const facts = readContentFacts(createRows());
    expect(describeTextVersion(facts)).toBe('Version des textes : 12159e715610 (dépôt de Divinum Officium).');
    expect(describeTextVersion({ ...facts, textVersion: null })).toBe('Version des textes : non notée.');
  });

  it('disent qui a relu, et ce qui ne l’est pas', () => {
    const provenance = { passages: [], sources: [], reviews: [], hasUnreviewedText: true };
    const reviews = [{ reviewer: 'Relecteur d’essai', reviewedOn: '2027-03-01' }];
    expect(describeReviews(provenance)).toEqual(['Relecteur : aucun pour l’instant.']);
    expect(describeReviews({ ...provenance, reviews })).toEqual([
      'Relecteur : Relecteur d’essai, le 1er mars 2027.',
      'Une partie de ce texte n’est pas encore relue.',
    ]);
    expect(describeReviews({ ...provenance, reviews, hasUnreviewedText: false })).toHaveLength(1);
  });
});
