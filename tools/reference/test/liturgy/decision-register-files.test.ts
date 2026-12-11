// Méta-tests du registre des décisions qui lisent des fichiers (ADR 0008, section 7.4, point 4) :
// docs/decisions-rubriques.md, qui fait foi, et decision-register.ts, qui le transcrit, disent la même
// chose ; chaque point de décision écrit a son test sans base, qui exerce chacune de ses options (deux
// sens ; la seule, `do`, pour une confirmation) ; tous les points sont écrits (lot P15) et chaque entrée
// de la phase 2 à deux options ou plus a son exemple dans les tests avec la base de la CLI ;
// `decisionDisagreements` de liturgy-expected-counts.json compte chaque décision à jours de désaccord,
// au nombre du registre ; le dossier de validation (docs/validation-des-rubriques.md) a une section par
// entrée, qui reprend les champs et les notes du registre, et une vue d'ensemble aux nombres mesurés.
// Ces contrôles lisent le texte des fichiers : ils approchent ce qu'un test exerce, sans l'exécuter.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';
import {
  DECISION_POINTS_PENDING,
  RUBRIC_DECISIONS,
  describeCurrentOption,
  formatDoSourceCitation,
  formatRubricCitation,
  hasDecisionPoint,
  type DaySet,
  type RubricDecision,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';
import {
  DECISION_MARKDOWN_FIELDS,
  readDecisionRegisterMarkdown,
  type MarkdownDaySet,
  type MarkdownDecision,
} from '../../src/liturgy/decision-register-markdown.ts';
import { readLiturgyExpectedCounts } from '../../src/liturgy/liturgy-expected-counts.ts';
import { LITURGY_EXPECTED_COUNTS_PATH } from '../../src/liturgy/oracle-paths.ts';

const MARKDOWN = readDecisionRegisterMarkdown(join(REPOSITORY_ROOT, 'docs', 'decisions-rubriques.md'));
const DECISIONS: readonly RubricDecision[] = RUBRIC_DECISIONS;
const ENGINE_TESTS = join(REPOSITORY_ROOT, 'packages', 'liturgy-engine', 'test', 'rubric-decisions');
const CLI_EXAMPLES = join(
  REPOSITORY_ROOT,
  'packages',
  'liturgy-cli',
  'test-content',
  'rubric-decisions.test.ts',
);
const VALIDATION_FILE = join(REPOSITORY_ROOT, 'docs', 'validation-des-rubriques.md');

/** Entrées de la phase 2 jamais consultées en 2020-2050 : un test à part de la CLI, sans jour d'exemple. */
const NEVER_CONSULTED_IN_RANGE: ReadonlySet<string> = new Set(['lordsFeastsList']);

/** Code d'un fichier de test, sans ses commentaires (blocs, et lignes « // » hors d'une URL). */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/(^|[^:])\/\/.*$/gmu, '$1');
}

/** Une option entre apostrophes ou guillemets, pour une expression régulière. */
function quoteOption(option: string): string {
  return `['"]${option.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}['"]`;
}

/**
 * Options que le test n'exerce pas. Une option est exercée si le code (sans commentaires) l'impose
 * (`<id>: '<option>'`), attend sa trace (`option: '<option>'` ou `['<option>', …]`), ou la prend par
 * sa politique : `do` sous `'divinum-officium'`, le réglage courant (autre que `do`) sous `'current'`.
 * Le seul nom de l'option (clé d'un objet d'issues) ne suffit pas (relecture de P15).
 */
function listUnexercisedOptions(decision: RubricDecision, code: string): string[] {
  const current = describeCurrentOption(decision);
  return Object.keys(decision.options).filter((option) => {
    const quoted = quoteOption(option);
    const forms = [
      `\\b${decision.id}['"]?\\s*:\\s*${quoted}`,
      `\\boption\\s*:\\s*${quoted}`,
      `\\[\\s*${quoted}\\s*,`,
    ];
    const policy = option === 'do' ? 'divinum-officium' : option === current ? 'current' : null;
    if (policy !== null) forms.push(`['"]${policy}['"]`);
    return !forms.some((form) => new RegExp(form, 'u').test(code));
  });
}

/** Vrai si les tests avec la base de la CLI ont un exemple de l'entrée (ou son test à part). */
function hasCliExample(id: string, code: string): boolean {
  if (NEVER_CONSULTED_IN_RANGE.has(id)) return code.includes(`describe('${id}`);
  return code.includes(`decisionId: '${id}'`);
}

/** Sections « ### `<id>` » du dossier de validation, chacune jusqu'au titre suivant. */
function readValidationSections(text: string): Map<string, string> {
  const sections = new Map<string, string>();
  for (const part of text.split(/\n(?=#{2,3} )/u)) {
    const id = /^### `([^`]+)`/u.exec(part)?.[1];
    if (id !== undefined) sections.set(id, part);
  }
  return sections;
}

/** Colonnes « Jours » et « Écarts » de la vue d'ensemble du dossier, par entrée. */
function readValidationOverview(text: string): Map<string, { days: string; attributed: string }> {
  const rows = new Map<string, { days: string; attributed: string }>();
  for (const line of text.split('\n')) {
    const id = /^\| \[`([^`]+)`\]/u.exec(line)?.[1];
    if (id === undefined) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    rows.set(id, { days: cells[7] ?? '', attributed: cells[8] ?? '' });
  }
  return rows;
}

/** Textes du registre qu'une section du dossier reprend tels quels (champs, notes des jours, notes). */
function listRegisterTexts(decision: MarkdownDecision): string[] {
  return [
    decision.question,
    decision.doBehaviour,
    decision.readingOfRubrics,
    ...decision.options.map((option) => option.label),
    decision.appliesOn.note,
    decision.disagreesOn?.note ?? null,
    decision.notes === '—' ? null : decision.notes,
    `Réglage courant : \`${decision.currentOption}\` ; état : \`${decision.state}\``,
  ].filter((text): text is string => text !== null && text !== '');
}

/** Nombre de jours de désaccord écrit au registre ; `null` : « à mesurer ». */
function readRegisterDisagreeingDays(decision: RubricDecision): number | null {
  const set = decision.disagreesOn;
  if (set === null) return null;
  return set.kind === 'measured' ? set.expectedCount : set.dates.length;
}

/** Jours du moteur, sous la forme lue dans le registre. */
function describeDaySet(set: DaySet): MarkdownDaySet {
  const note = set.note ?? null;
  if (set.kind === 'measured') return { kind: 'measured', count: set.expectedCount, dates: [], note };
  return { kind: set.kind, count: set.dates.length, dates: [...set.dates], note };
}

/** Jours où les options divergent, tels que la vue d'ensemble les écrit. */
function describeDisagreeingDays(set: RubricDecision['disagreesOn']): string {
  if (set === null) return '—';
  const count = set.kind === 'measured' ? set.expectedCount : set.dates.length;
  return count === null ? 'à mesurer' : String(count);
}

/** Entrée du moteur, sous la forme lue dans le registre (sans « Comportement de DO » ni notes). */
function describeDecision(decision: RubricDecision) {
  const { status } = decision;
  return {
    id: decision.id,
    kind: decision.kind,
    phase: String(decision.phase),
    group: decision.group,
    question: decision.question,
    rules: decision.rules.map(formatRubricCitation),
    doSource: decision.doSource.map(formatDoSourceCitation),
    readingOfRubrics: decision.readingOfRubrics,
    readingIsExplicit: decision.readingIsExplicit,
    options: Object.entries(decision.options).map(([id, option]) => ({
      id,
      label: option.label,
      rules: option.rules.map(formatRubricCitation),
    })),
    writtenRubricsOption: decision.writtenRubricsOption,
    currentOption: describeCurrentOption(decision),
    state: status.state,
    decidedOn: status.state === 'decided' ? status.decidedOn : null,
    decisionNote: status.state === 'decided' ? status.note : null,
    appliesOn: describeDaySet(decision.appliesOn),
    disagreesOn: decision.disagreesOn === null ? null : describeDaySet(decision.disagreesOn),
  };
}

/** Champs transcrits dans le moteur : tous, sauf « Comportement de DO », les notes et l'ordre des champs. */
function selectComparedFields(
  decision: MarkdownDecision,
): Omit<MarkdownDecision, 'doBehaviour' | 'notes' | 'fieldNames'> {
  const compared: Partial<MarkdownDecision> = { ...decision };
  delete compared.doBehaviour;
  delete compared.notes;
  delete compared.fieldNames;
  return compared as Omit<MarkdownDecision, 'doBehaviour' | 'notes' | 'fieldNames'>;
}

describe('registre : docs/decisions-rubriques.md et decision-register.ts', () => {
  it('mêmes entrées, dans le même ordre', () => {
    expect(MARKDOWN.decisions.map((decision) => decision.id)).toEqual(
      DECISIONS.map((decision) => decision.id),
    );
  });

  it('chaque entrée du registre a tous ses champs, dans l’ordre', () => {
    for (const decision of MARKDOWN.decisions) {
      expect(decision.fieldNames, decision.id).toEqual([...DECISION_MARKDOWN_FIELDS]);
    }
  });

  it('chaque entrée dit la même chose, champ par champ', () => {
    for (const [index, decision] of DECISIONS.entries()) {
      expect(selectComparedFields(MARKDOWN.decisions[index]!), decision.id).toEqual(
        describeDecision(decision),
      );
    }
  });

  it('vue d’ensemble : une ligne par entrée, conforme à l’entrée', () => {
    expect(MARKDOWN.overview).toEqual(
      DECISIONS.map((decision) => ({
        id: decision.id,
        kind: decision.kind,
        phase: String(decision.phase),
        currentOption: describeCurrentOption(decision),
        state: decision.status.state,
        disagreeingDays: describeDisagreeingDays(decision.disagreesOn),
      })),
    );
  });
});

describe('tests des points de décision', () => {
  it('chaque point de décision écrit a son test sans base (<id>.test.ts)', () => {
    const missing = DECISIONS.filter((decision) => hasDecisionPoint(decision.id as RubricDecisionId))
      .map((decision) => `${decision.id}.test.ts`)
      .filter((name) => !existsSync(join(ENGINE_TESTS, name)));
    expect(missing).toEqual([]);
  });

  it('chaque test sans base exerce chaque option de son point : imposée, trace attendue ou politique', () => {
    const unexercised = DECISIONS.filter((decision) =>
      hasDecisionPoint(decision.id as RubricDecisionId),
    ).flatMap((decision) => {
      const code = stripComments(readFileSync(join(ENGINE_TESTS, `${decision.id}.test.ts`), 'utf8'));
      return listUnexercisedOptions(decision, code).map((option) => `${decision.id} : ${option}`);
    });
    expect(unexercised).toEqual([]);
  });

  it('le contrôle des options refuse un test qui ne fait que nommer une option (objet d’issues)', () => {
    const decision = DECISIONS.find((item) => item.id === 'massPrecedenceRanks')!;
    const namesOnly =
      "const OUTCOMES = { do: 'a', 'office-ranks': 'b' };\nexpect(x).toEqual([{ option: 'do' }]);";
    expect(listUnexercisedOptions(decision, namesOnly)).toEqual(['office-ranks']);
    expect(listUnexercisedOptions(decision, `${namesOnly}\nplan({ policy: 'current' });`)).toEqual([]);
    expect(
      listUnexercisedOptions(decision, "run({ overrides: { massPrecedenceRanks: 'office-ranks' } });"),
    ).toEqual(['do']);
  });

  // Lot P15 : tous les points de la phase 2 sont écrits (liste vide depuis la fusion des pistes P13 et
  // P14) ; le fichier d'exemples avec la base doit exister, un fichier absent fait échouer. Relecture de
  // P15 : les entrées à deux options ou plus qui ne sont pas des désaccords (affichages, latentes) aussi.
  it('tous les points écrits ; chaque entrée de la phase 2 à deux options ou plus a un exemple avec la base', () => {
    expect(DECISION_POINTS_PENDING).toEqual([]);
    expect(existsSync(CLI_EXAMPLES)).toBe(true);
    const code = stripComments(readFileSync(CLI_EXAMPLES, 'utf8'));
    const missing = DECISIONS.filter(
      (decision) => decision.phase === 2 && Object.keys(decision.options).length >= 2,
    )
      .map((decision) => decision.id)
      .filter((id) => !hasCliExample(id, code));
    expect(missing).toEqual([]);
  });
});

describe('jours de désaccord mesurés (liturgy-expected-counts.json)', () => {
  const measured = readLiturgyExpectedCounts(LITURGY_EXPECTED_COUNTS_PATH).decisionDisagreements;

  it('decisionDisagreements compte chaque décision à point écrit et à jours de désaccord, et elles seules', () => {
    const expected = DECISIONS.filter(
      (decision) => hasDecisionPoint(decision.id as RubricDecisionId) && decision.disagreesOn !== null,
    ).map((decision) => decision.id);
    expect(Object.keys(measured).sort()).toEqual([...expected].sort());
  });

  it('aucune décision « à mesurer » ; chaque nombre du registre égale celui de la comparaison', () => {
    const differences = Object.entries(measured)
      .map(([id, counts]) => {
        const written = readRegisterDisagreeingDays(DECISIONS.find((decision) => decision.id === id)!);
        return { id, written, measured: counts.optionsDisagreeDays };
      })
      .filter((item) => item.written !== item.measured);
    expect(differences).toEqual([]);
  });
});

describe('dossier de validation (docs/validation-des-rubriques.md)', () => {
  const text = readFileSync(VALIDATION_FILE, 'utf8').replace(/\r\n/gu, '\n');
  const measured = readLiturgyExpectedCounts(LITURGY_EXPECTED_COUNTS_PATH).decisionDisagreements;

  it('une section « ### `<id>` » par entrée du registre, une seule fois', () => {
    const headings = text
      .split('\n')
      .map((line) => /^### `([^`]+)`/u.exec(line)?.[1])
      .filter((id): id is string => id !== undefined);
    expect([...headings].sort()).toEqual(DECISIONS.map((decision) => decision.id).sort());
  });

  // Relecture de P15 : le dossier recopiait une copie du registre d'avant la dernière mesure.
  it('chaque section reprend du registre question, DO, lecture, options, réglage, notes des jours et notes', () => {
    const sections = readValidationSections(text);
    const missing = MARKDOWN.decisions.flatMap((decision) => {
      const section = sections.get(decision.id) ?? '';
      return listRegisterTexts(decision)
        .filter((item) => !section.includes(item))
        .map((item) => `${decision.id} : ${item.slice(0, 80)}`);
    });
    expect(missing).toEqual([]);
  });

  it('vue d’ensemble : jours de divergence du registre, écarts attribués de la comparaison', () => {
    const rows = readValidationOverview(text);
    const wrong = MARKDOWN.overview.flatMap((row) => {
      const counts = measured[row.id];
      const expected = {
        days: counts === undefined ? row.disagreeingDays : String(counts.optionsDisagreeDays),
        attributed: counts === undefined ? '—' : String(counts.attributedDifferences),
      };
      const found = rows.get(row.id);
      return JSON.stringify(found) === JSON.stringify(expected)
        ? []
        : [`${row.id} : ${JSON.stringify(found)}`];
    });
    expect(wrong).toEqual([]);
    expect([...rows.keys()].sort()).toEqual(MARKDOWN.overview.map((row) => row.id).sort());
  });

  it('chaque section donne les écarts attribués de la comparaison', () => {
    const sections = readValidationSections(text);
    const wrong = Object.entries(measured)
      .filter(([id, counts]) => {
        const line = `attribués à cette entrée (jour × clé) : ${counts.attributedDifferences}.`;
        return !(sections.get(id) ?? '').includes(line);
      })
      .map(([id]) => id);
    expect(wrong).toEqual([]);
  });
});
