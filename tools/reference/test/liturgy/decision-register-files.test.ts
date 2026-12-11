// Méta-tests du registre des décisions qui lisent des fichiers (ADR 0008, section 7.4, point 4) :
// docs/decisions-rubriques.md, qui fait foi, et decision-register.ts, qui le transcrit, disent la même
// chose ; chaque point de décision écrit a son test sans base ; une fois tous les points écrits (fin du
// lot P15), chaque désaccord a son exemple dans les tests avec la base de la CLI.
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

  // La liste des points en attente est vide depuis la fusion des pistes P13 et P14 (11 décembre 2026),
  // avant le lot P15 qui écrit le fichier d'exemples. Ce contrôle est sauté (et compté comme tel) tant
  // que le fichier manque ; le lot P15 retire cette condition, pour qu'un fichier absent fasse échouer.
  it.skipIf(!existsSync(CLI_EXAMPLES))(
    'une fois tous les points écrits, chaque désaccord de la phase 2 a un exemple avec la base (CLI)',
    () => {
      if (DECISION_POINTS_PENDING.length > 0) return;
      expect(existsSync(CLI_EXAMPLES)).toBe(true);
      const examples = readFileSync(CLI_EXAMPLES, 'utf8');
      const missing = DECISIONS.filter((decision) => decision.phase === 2 && decision.kind === 'disagreement')
        .map((decision) => decision.id)
        .filter((id) => !examples.includes(`'${id}'`));
      expect(missing).toEqual([]);
    },
  );
});
