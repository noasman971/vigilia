// Tests de l'oracle avec Perl et la copie de Divinum Officium (npm run test:oracle). Ils exigent
// .cache/divinum-officium (npm run contenu:sources) et Perl : sans eux, ce fichier échoue avec un
// message qui dit quoi faire. Ils vérifient l'ordre et les branches de l'Ordo (ADR 0008, section 8.6)
// sur des dates de 2020, sans citer de texte : les valeurs attendues sont lues dans la copie.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import {
  parseOracleLine,
  type MassDayLine,
  type OracleOutputKind,
  type ProperLine,
} from '../src/liturgy/oracle-line.ts';
import { LITURGY_ORACLE_SCRIPT_PATH } from '../src/liturgy/oracle-paths.ts';
import {
  ZERO_DIAGNOSTICS,
  buildPerlEnvironment,
  parseOracleDiagnostics,
  runPerlToFile,
} from '../src/liturgy/run-oracle.ts';
import { locatePerl, PERL_NOT_FOUND_MESSAGE } from '../src/perl-runtime.ts';

const COPY = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const perl = locatePerl();
if (!existsSync(join(COPY, 'web', 'cgi-bin', 'missa', 'propers.pl'))) {
  throw new Error(`Copie de Divinum Officium absente (${COPY}) : lance « npm run contenu:sources ».`);
}
if (perl === null) throw new Error(PERL_NOT_FOUND_MESSAGE);
const PERL = perl.executable;

let directory = '';
beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), 'vigilia-test-oracle-'));
});
afterAll(() => rmSync(directory, { recursive: true, force: true }));

/** Lance l'oracle comme le lanceur (même environnement, lignes validées) et rend les lignes. */
async function runOracle<T>(kind: OracleOutputKind, from: string, to: string): Promise<T[]> {
  const path = join(directory, `${kind}-${from}.jsonl`);
  const args = [LITURGY_ORACLE_SCRIPT_PATH, '--domain', 'missa', '--from', from, '--to', to];
  const lines: T[] = [];
  const run = await runPerlToFile({
    perlExecutable: PERL,
    args: kind === 'propers' ? [...args, '--propers'] : args,
    cwd: COPY,
    env: buildPerlEnvironment(process.env),
    path,
    onLine: (line) => lines.push(parseOracleLine(line, kind) as T),
  });
  expect(run.exitCode).toBe(0);
  const diagnostics = parseOracleDiagnostics(run.stderr);
  expect(diagnostics.otherLines).toEqual([]);
  for (const name of ZERO_DIAGNOSTICS.filter((name) => name !== 'unexpected-stderr-lines')) {
    expect(diagnostics.numbers[name], name).toBe(0);
  }
  expect(readFileSync(path, 'utf8').split('\n').filter(Boolean)).toHaveLength(lines.length);
  return lines;
}

/** Parties que la règle ajoute à l'Ordo : première et dernière ligne de chaque messe. */
const ADDED_PARTS: readonly string[] = ['Prelude', 'PostMissam'];

/** Lignes non vides d'une section d'un fichier de la messe, lues dans la copie. */
function readFileSectionLines(file: string, section: string): string[] {
  const content = readFileSync(join(COPY, 'web', 'www', 'missa', 'Latin', `${file}.txt`), 'utf8');
  const lines = content.split(/\r?\n/u);
  const start = lines.indexOf(`[${section}]`) + 1;
  if (start === 0) throw new Error(`${file} [${section}] absente de la copie.`);
  const length = lines.slice(start).findIndex((line) => line.startsWith('['));
  return lines.slice(start, length < 0 ? undefined : start + length).filter((line) => line.trim() !== '');
}

function findProper(lines: ProperLine[], date: string, massNumber: number, section: string): ProperLine {
  const line = lines.find(
    (item) => item.date === date && item.massNumber === massNumber && item.section === section,
  );
  if (line === undefined) throw new Error(`${date} messe ${massNumber} ${section} absent.`);
  return line;
}

function findMass(lines: MassDayLine[], date: string, massNumber = 1): MassDayLine {
  const line = lines.find((item) => item.date === date && item.massNumber === massNumber);
  if (line === undefined) throw new Error(`${date} messe ${massNumber} absente.`);
  return line;
}

describe('préface appelée une seule fois (Notre-Dame du Mont-Carmel commémorée, 16 juillet 2020)', () => {
  test('clé « Maria » et mot de la règle « Prefatio=Maria=…; » de Sancti/07-16 dans le texte', async () => {
    const rule = readFileSync(join(COPY, 'web', 'www', 'missa', 'Latin', 'Sancti', '07-16.txt'), 'utf8');
    const word = /Prefatio=Maria=(.*?);/u.exec(rule)?.[1];
    expect(word).toBeDefined();
    const propers = await runOracle<ProperLine>('propers', '2020-07-16', '2020-07-16');
    const prefatio = findProper(propers, '2020-07-16', 1, 'Prefatio');
    expect(prefatio.source.key).toBe('Maria');
    expect(prefatio.text).toContain(word);
    expect(prefatio.text).not.toContain('*');
    expect(prefatio.text).not.toContain('@@KEY');
    const days = await runOracle<MassDayLine>('missa', '2020-07-16', '2020-07-16');
    expect(findMass(days, '2020-07-16').preface).toBe('Maria');
  });
});

/** Première ligne d'une section de Ordo/Prefationes.txt, lue dans la copie. */
function readPrefationesFirstLine(section: string): string {
  const file = readFileSync(join(COPY, 'web', 'www', 'missa', 'Latin', 'Ordo', 'Prefationes.txt'), 'utf8');
  const lines = file.split(/\r?\n/u);
  const index = lines.indexOf(`[${section}]`);
  const first = index < 0 ? undefined : lines[index + 1];
  if (first === undefined) throw new Error(`[${section}] absent de Ordo/Prefationes.txt.`);
  return first;
}

describe('préface lue par renvoi (Avent 2020 : [Adv] renvoie à [Adv_])', () => {
  test('aucune marque ni renvoi manquant dans le texte, même première ligne que [Adv_]', async () => {
    const propers = await runOracle<ProperLine>('propers', '2020-11-29', '2020-11-30');
    const prefatio = findProper(propers, '2020-11-29', 1, 'Prefatio');
    expect(prefatio.source.key).toBe('Adv');
    expect(prefatio.text?.split('\n')[0]).toBe(readPrefationesFirstLine('Adv_'));
    for (const line of propers) {
      expect(line.text ?? '', `${line.date} ${line.section}`).not.toMatch(/KEY:|is missing/u);
    }
  });
});

describe('semaine sainte 2020 : branches de l’Ordo', () => {
  let days: MassDayLine[] = [];
  let propers: ProperLine[] = [];
  beforeAll(async () => {
    days = await runOracle<MassDayLine>('missa', '2020-04-05', '2020-04-11');
    propers = await runOracle<ProperLine>('propers', '2020-04-05', '2020-04-11');
  });

  test('férie ordinaire (lundi saint) : chaque section par sa fonction, aucune branche', () => {
    const monday = propers.filter((line) => line.date === '2020-04-06');
    expect(monday).toHaveLength(16);
    // Seules les deux parties que la règle peut ajouter sont hors de l'Ordo : non demandées ce jour-là.
    expect(monday.filter((line) => line.source.ordoBranch !== undefined).map((line) => line.section)).toEqual(
      ADDED_PARTS,
    );
    expect(monday.slice(1, -1).map((line) => line.source.ordoBranch)).toEqual(Array(14).fill(undefined));
    expect(findProper(propers, '2020-04-06', 1, 'UltimaEvangelium').text).not.toBeNull();
    const mass = { isFullText: false, gloria: false, credo: false, lastGospel: 'Initium' };
    expect(findMass(days, '2020-04-06')).toMatchObject(mass);
  });

  test('dimanche des Rameaux : dernier Évangile ôté par CheckUltimaEv, Ultimaev non appelé', () => {
    const last = findProper(propers, '2020-04-05', 1, 'UltimaEvangelium');
    expect(last.source.ordoBranch).toBe('skipped-by-check-ultima-ev');
    expect(last.text).toBeNull();
    expect(findMass(days, '2020-04-05').lastGospel).toBeNull();
  });

  test('Jeudi saint, messe 2 : section [Communicantes] du gagnant, Hanc igitur compris', () => {
    const mass = findMass(days, '2020-04-09', 2);
    expect(mass.winner).toMatch(/Quad6-4rm2/u);
    expect(mass).toMatchObject({ communicantes: 'winner:Communicantes', hancIgitur: 'winner:Communicantes' });
    const communicantes = findProper(propers, '2020-04-09', 2, 'Communicantes');
    expect(communicantes.source).toMatchObject({
      ordoBranch: 'winner-communicantes',
      key: 'winner:Communicantes',
    });
    expect(communicantes.text?.length ?? 0).toBeGreaterThan(0);
    const hancIgitur = findProper(propers, '2020-04-09', 2, 'HancIgitur');
    expect(hancIgitur.source.ordoBranch).toBe('inside-winner-communicantes');
    expect(hancIgitur.text).toBeNull();
    expect(findMass(days, '2020-04-09', 1).communicantes).not.toBe('winner:Communicantes');
  });

  test('vendredi et samedi saints, « Full text » : rien de l’Ordo, seule [Prelude] est affichée', () => {
    for (const date of ['2020-04-10', '2020-04-11']) {
      expect(findMass(days, date)).toMatchObject({
        isFullText: true,
        commemorations: [],
        gloria: null,
        credo: null,
        preface: null,
        communicantes: null,
        hancIgitur: null,
        dismissal: null,
        lastGospel: null,
      });
      const sections = propers.filter((line) => line.date === date);
      expect(sections).toHaveLength(16);
      for (const line of sections.filter((item) => !ADDED_PARTS.includes(item.section))) {
        expect(line.source.ordoBranch).toBe('full-text');
        expect(line.text).toBeNull();
      }
      const prelude = findProper(propers, date, 1, 'Prelude');
      expect(prelude.source.ordoBranch).toBeUndefined();
      expect(prelude.text?.length ?? 0).toBeGreaterThan(40_000);
    }
  });

  test('parties ajoutées : [Prelude] et [Post Missam] du gagnant, demandées par sa règle', () => {
    const requested = propers.filter((line) => ADDED_PARTS.includes(line.section) && line.text !== null);
    const describeLine = (line: ProperLine) => {
      const [item] = line.source.items;
      return [line.date, line.massNumber, line.section, item?.branch, item?.file, item?.section];
    };
    expect(requested.map(describeLine)).toEqual([
      ['2020-04-05', 1, 'Prelude', 'winner', 'Tempora/Quad6-0r', 'Prelude'],
      ['2020-04-09', 1, 'Prelude', 'winner', 'Tempora/Quad6-4rm1', 'Prelude'],
      ['2020-04-09', 2, 'PostMissam', 'winner', 'Tempora/Quad6-4rm2', 'Post Missam'],
      ['2020-04-10', 1, 'Prelude', 'winner', 'Tempora/Quad6-5r', 'Prelude'],
      ['2020-04-11', 1, 'Prelude', 'winner', 'Tempora/Quad6-6r', 'Prelude'],
    ]);
    // Texte entier : première et dernière lignes de la section du fichier (au milieu, des conditions ôtent
    // des lignes) ; « _ » et jetons gardés.
    for (const line of requested) {
      const { file, section } = line.source.items[0]!;
      const text = line.text ?? '';
      expect(text, line.section).not.toMatch(/@@|is missing/u);
      const lines = text.split('\n').filter((candidate) => candidate.trim() !== '');
      const expected = readFileSectionLines(file!, section);
      expect([lines[0], lines.at(-1)], `${file} [${section}]`).toEqual([expected[0], expected.at(-1)]);
    }
    expect(findProper(propers, '2020-04-11', 1, 'Prelude').text).toContain('\n&DominusVobiscum\n');
    const others = propers.filter((line) => ADDED_PARTS.includes(line.section) && line.text === null);
    expect(new Set(others.map((line) => line.source.ordoBranch))).toEqual(new Set(['part-not-requested']));
  });
});
