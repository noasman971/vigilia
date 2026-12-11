// Méta-tests du registre des décisions qui lisent des fichiers (ADR 0008, section 7.4, point 4) :
// docs/decisions-rubriques.md, qui fait foi, et decision-register.ts, qui le transcrit, disent la même
// chose ; chaque point de décision écrit a son test sans base, qui nomme chacune de ses options (deux
// sens ; la seule, `do`, pour une confirmation) ; tous les points sont écrits (lot P15) et chaque
// désaccord a son exemple dans les tests avec la base de la CLI ; `decisionDisagreements` de
// liturgy-expected-counts.json compte chaque décision à jours de désaccord, au nombre du registre ; le
// dossier de validation (docs/validation-des-rubriques.md) a une section par entrée.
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

/** Options qu'un test nomme : « 'option' », « "option" » ou « option: » (clé d'un objet). */
function listUnnamedOptions(decision: RubricDecision, text: string): string[] {
  return Object.keys(decision.options).filter(
    (option) => ![`'${option}'`, `"${option}"`, `${option}:`].some((form) => text.includes(form)),
  );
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

  it('chaque test sans base nomme chaque option de son point (deux sens ; do pour une confirmation)', () => {
    const unnamed = DECISIONS.filter((decision) => hasDecisionPoint(decision.id as RubricDecisionId)).flatMap(
      (decision) => {
        const text = readFileSync(join(ENGINE_TESTS, `${decision.id}.test.ts`), 'utf8');
        return listUnnamedOptions(decision, text).map((option) => `${decision.id} : ${option}`);
      },
    );
    expect(unnamed).toEqual([]);
  });

  // Lot P15 : tous les points de la phase 2 sont écrits (liste vide depuis la fusion des pistes P13 et
  // P14) ; le fichier d'exemples avec la base doit exister, un fichier absent fait échouer.
  it('tous les points écrits ; chaque désaccord de la phase 2 a un exemple avec la base (CLI)', () => {
    expect(DECISION_POINTS_PENDING).toEqual([]);
    expect(existsSync(CLI_EXAMPLES)).toBe(true);
    const examples = readFileSync(CLI_EXAMPLES, 'utf8');
    const missing = DECISIONS.filter((decision) => decision.phase === 2 && decision.kind === 'disagreement')
      .map((decision) => decision.id)
      .filter((id) => !examples.includes(`'${id}'`));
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
  it('une section « ### `<id>` » par entrée du registre, une seule fois', () => {
    const headings = readFileSync(VALIDATION_FILE, 'utf8')
      .replace(/\r\n/gu, '\n')
      .split('\n')
      .map((line) => /^### `([^`]+)`/u.exec(line)?.[1])
      .filter((id): id is string => id !== undefined);
    expect([...headings].sort()).toEqual(DECISIONS.map((decision) => decision.id).sort());
  });
});
