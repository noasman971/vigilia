// Avancement de l'office divin, tel que les documents le disent (réunion des lots L6, L8 et L9 : chacun avait gardé
// une phrase d'avant). Ces contrôles lisent le texte des fichiers, sans rien calculer :
// - docs/office.md : les lots faits sont ceux de l'ADR 0010 (5.1), et aucun n'y est annoncé pour plus tard ;
// - docs/fidelite.md : nombre de soirs particuliers de `hour-office.test.ts` (liturgy-cli) ;
// - cinq documents disent les sept heures égales à DO : sous quelle politique, et ce que les réglages courants changent ;
// - ADR 0010, section 7 : heures où les clés `script`, `text` et `preces` sont actives.
// Chaque phrase périmée a ici sa copie, qui doit être refusée.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';
import { readHoursExpectedCounts } from '../../src/liturgy/hours-expected-counts.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../../src/liturgy/hours-paths.ts';

function readRepositoryFile(...path: readonly string[]): string {
  return readFileSync(join(REPOSITORY_ROOT, ...path), 'utf8').replaceAll('\r\n', '\n');
}

const OFFICE = readRepositoryFile('docs', 'office.md');
const FIDELITY = readRepositoryFile('docs', 'fidelite.md');
const DECISION = readRepositoryFile('docs', 'decisions', '0010-moteur-de-l-office-divin.md');
const EVENINGS = readRepositoryFile('packages', 'liturgy-cli', 'test-content', 'hour-office.test.ts');

/** Paragraphe qui commence par ces mots, sur une seule ligne. */
function readParagraph(text: string, start: string): string {
  const paragraph = text.split(/\n{2,}/u).find((candidate) => candidate.startsWith(start));
  if (paragraph === undefined) throw new Error(`Paragraphe absent : « ${start} ».`);
  return paragraph.replace(/\s+/gu, ' ');
}

/** Premier groupe du motif ; échoue s'il est absent. */
function readGroup(text: string, pattern: RegExp): string {
  const group = pattern.exec(text)?.[1];
  if (group === undefined) throw new Error(`Motif absent : ${pattern.source}`);
  return group;
}

/** Numéros des lots cités, intervalles compris (« L0 à L6, L8 et L9 »). */
function listLots(text: string): number[] {
  const lots = [...text.matchAll(/\bL(\d+)(?: à L(\d+))?/gu)].flatMap(([, first, last = first]) =>
    Array.from({ length: Number(last) - Number(first) + 1 }, (_, index) => Number(first) + index),
  );
  return [...new Set(lots)].sort((a, b) => a - b);
}

/** Lots que l'ADR dit faits (5.1). */
function listDoneLots(decision: string): number[] {
  const state = readParagraph(decision, '**État au ');
  const lists = [...state.matchAll(/((?:L\d+(?: à L\d+)?(?:, | et )?)+) faits?\b/gu)];
  return listLots(lists.map(([, lots]) => lots).join(' ; '));
}

/** Gabarits, règles et oracle : faits, sans code du moteur. */
const LOTS_WITHOUT_ENGINE_CODE: ReadonlySet<number> = new Set([0, 1, 2]);

/** Lots que l'état de docs/office.md cite, selon ce qu'il en dit. */
function readOfficeState(office: string) {
  const state = readParagraph(office, 'État au ');
  const later = state.split(/[.;] /u).filter((sentence) => /\bvien(?:t|nent) avec\b/u.test(sentence));
  return {
    done: listLots(readGroup(state, /\(lots ([^)]*)\)/u)),
    coded: listLots(readGroup(state, /Codés : (.*?)\. /u)),
    later: listLots(later.join(' ; ')),
  };
}

const HOUR_NAMES: Readonly<Record<OfficeHour, string>> = {
  matins: 'Matines',
  lauds: 'Laudes',
  prime: 'Prime',
  terce: 'Tierce',
  sext: 'Sexte',
  none: 'None',
  vespers: 'Vêpres',
  compline: 'Complies',
};

/** Heures où la clé est active, comme l'ADR les écrit : « à Laudes, à Complies ». */
function describeActiveHours(key: string): string {
  const { comparedKeys } = readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH);
  return OFFICE_HOURS.filter((hour) => comparedKeys[`hours.${hour}.${key}`] === 'active')
    .map((hour) => `à ${HOUR_NAMES[hour]}`)
    .join(', ');
}

/** Copie d'un texte où une phrase est remplacée ; échoue si elle n'y est pas. */
function damage(text: string, pattern: RegExp, replacement: string): string {
  const damaged = text.replace(pattern, () => replacement);
  if (damaged === text) throw new Error(`Copie abîmée : motif absent (${pattern.source}).`);
  return damaged;
}

describe('docs/office.md : état de l’office', () => {
  const done = listDoneLots(DECISION);

  it('mêmes lots faits que l’ADR 0010 (5.1), chacun avec ce qu’il a codé', () => {
    const state = readOfficeState(OFFICE);
    expect(state.done).toEqual(done);
    expect(state.coded).toEqual(done.filter((lot) => !LOTS_WITHOUT_ENGINE_CODE.has(lot)));
  });

  it('aucun lot fait n’est annoncé pour plus tard', () => {
    const { later } = readOfficeState(OFFICE);
    expect(later.filter((lot) => done.includes(lot))).toEqual([]);
  });

  it('voit une liste en retard, un lot codé oublié, un lot fait annoncé', () => {
    const late = damage(OFFICE, /\(lots L0 à L\d+/u, '(lots L0 à L5');
    expect(readOfficeState(late).done).not.toEqual(done);
    const forgotten = damage(OFFICE, /, lot L6\)/u, ')');
    expect(readOfficeState(forgotten).coded).not.toContain(6);
    const announced = damage(
      OFFICE,
      /Chaque lot relit/u,
      'Le choix de l’office vient avec les lots L6 et L7. Chaque lot relit',
    );
    expect(readOfficeState(announced).later).toEqual(expect.arrayContaining([6, 7]));
  });
});

describe('docs/fidelite.md : soirs particuliers de hour-office.test.ts', () => {
  const table = readGroup(
    EVENINGS,
    /describe\('soirs particuliers [\s\S]*?test\.each\(\[([\s\S]*?)\n {2}\]\)/u,
  );
  const years = [...table.matchAll(/\[\s*'(\d{4})-\d{2}-\d{2}',/gu)].map(([, year]) => Number(year));

  it('même nombre que la table, dedans et hors de 2020-2050', () => {
    const outside = years.filter((year) => year < 2020 || year > 2050).length;
    expect(years.length).toBeGreaterThan(0);
    const written = readGroup(
      FIDELITY,
      /`hour-office\.test\.ts`\) : (\d+ soirs particuliers[^;]*?2020-2050)/u,
    );
    expect(written).toBe(`${years.length} soirs particuliers, dont ${outside} hors de 2020-2050`);
  });
});

describe('sept heures égales à DO : sous la politique de fidélité, pas sous les réglages courants', () => {
  // Le nombre vient de `compute-hour.test.ts` (liturgy-cli, avec la base), qui recalcule ces heures.
  const HOURS = readRepositoryFile('packages', 'liturgy-cli', 'test-content', 'compute-hour.test.ts');
  const count = readGroup(HOURS, /const HOURS_CHANGED_BY_SETTINGS = (\d+);/u);
  const documents: readonly (readonly [name: string, text: string])[] = [
    ['docs/office.md', OFFICE],
    ['docs/fidelite.md', FIDELITY],
    ['docs/decisions/0010', DECISION],
    ['CHANGELOG.md', readRepositoryFile('CHANGELOG.md')],
    ['CLAUDE.md', readRepositoryFile('CLAUDE.md')],
  ];

  /** Paragraphe, ou point d'une liste, qui dit les sept heures égales ; le reste du document n'y change rien. */
  function listClaims(text: string): readonly string[] {
    return text
      .split(/\n{2,}|\n(?=- )/u)
      .map((block) => block.replace(/\s+/gu, ' '))
      .filter((block) => /sept heures .* ég(?:ales|aux) à (?:DO|Divinum Officium)/iu.test(block));
  }

  /** Vrai si le passage dit la politique, et combien d'heures changent sous les réglages courants. */
  const isExact = (claim: string): boolean =>
    claim.includes('politique de fidélité') &&
    claim.includes(`${count} heures ont un autre texte, chacune par une décision du registre`);

  it.each(documents)('%s', (_name, text) => {
    const claims = listClaims(text);
    expect(claims.length).toBeGreaterThan(0);
    expect(claims.filter((claim) => !isExact(claim))).toEqual([]);
  });

  it('refuse la phrase d’avant, sans politique', () => {
    const before = damage(
      OFFICE,
      / sous la politique de fidélité ; sous les réglages\s+courants, [^.]*\./u,
      '.',
    );
    expect(listClaims(before).every(isExact)).toBe(false);
  });
});

describe('ADR 0010, section 7 : clés d’une heure entière', () => {
  it('heures où `script`, `text` et `preces` sont actives, comme hours-expected-counts.json', () => {
    const whole = describeActiveHours('script');
    expect(describeActiveHours('text')).toBe(whole);
    const preces = describeActiveHours('preces');
    const sentence = readParagraph(DECISION, 'Clés `script`, `text` et `preces` : ');
    expect(readGroup(sentence, /`script` et `text` actives (à \p{L}+(?:, à \p{L}+)*)/u)).toBe(whole);
    expect(readGroup(sentence, /(`preces` (?:inactive|active .*))\.$/u)).toBe(
      preces === '' ? '`preces` inactive' : `\`preces\` active ${preces}`,
    );
  });
});
