// Méta-tests du registre des décisions qui lisent des fichiers (ADR 0008, section 7.4, point 4) :
// docs/decisions-rubriques.md, qui fait foi, et decision-register.ts, qui le transcrit, disent la même
// chose ; chaque point de décision écrit a son test sans base, qui exerce chacune de ses options (deux
// sens ; la seule, `do`, pour une confirmation) ; tous les points sont écrits (lot P15) et chaque entrée
// de la phase 2 à deux options ou plus a son exemple dans les tests avec la base de la CLI ;
// `decisionDisagreements` de liturgy-expected-counts.json compte chaque décision du calendrier et de la
// messe à jours de désaccord, au nombre du registre ; celles des heures (phase 5) ont leur test avec la base. Ces contrôles lisent le texte des fichiers : ils approchent ce qu'un test
// exerce, sans l'exécuter. Dossier de validation : `validation-dossier-files.test.ts`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
  isDecisionOfTheHours,
  type DaySet,
  type RubricDecision,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';
// Par le chemin : cette liste d'attente n'est pas dans l'index du moteur.
import { DECISION_POINTS_NOT_MEASURED } from '../../../../packages/liturgy-engine/src/rubric-decisions/decision-points-pending.ts';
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
const ENGINE_SOURCES = join(REPOSITORY_ROOT, 'packages', 'liturgy-engine', 'src');
const CLI_EXAMPLES = join(
  REPOSITORY_ROOT,
  'packages',
  'liturgy-cli',
  'test-content',
  'rubric-decisions.test.ts',
);

/** Entrées de la phase 2 jamais consultées en 2020-2050 : un test à part de la CLI, sans jour d'exemple. */
const NEVER_CONSULTED_IN_RANGE: ReadonlySet<string> = new Set(['lordsFeastsList']);

/**
 * Code d'un fichier de test, sans ce qui n'exerce rien : commentaires (blocs, et lignes « // » hors d'une
 * URL), et unions de chaînes (« 'a' | 'b' »), qui ne sont que du type (second tour de la relecture de P15).
 */
function stripCommentsAndTypes(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/(^|[^:])\/\/.*$/gmu, '$1')
    .replace(/(['"])[^'"\n]*\1(?:\s*\|\s*(['"])[^'"\n]*\2)+/gu, '');
}

/** Une option entre apostrophes ou guillemets, pour une expression régulière. */
function quoteOption(option: string): string {
  return `['"]${option.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}['"]`;
}

/** Politique qui prend cette option : `do` en fidélité, le réglage courant (autre que `do`) sous `current`. */
function findPolicyOfOption(decision: RubricDecision, option: string): string | null {
  if (option === 'do') return 'divinum-officium';
  return option === describeCurrentOption(decision) ? 'current' : null;
}

/**
 * Options que le test n'exerce pas. Une option est exercée si le code (sans commentaires ni types)
 * l'impose (`<id>: '<option>'`), attend sa trace (`option: '<option>'`, ou `['<option>', true]` : option
 * et désaccord), ou la prend par sa politique, donnée en réglage (`policy: 'current'`) ou en dernier
 * argument d'un appel (`…, 'current')`). Ne suffisent pas : le seul nom de l'option (clé d'un objet
 * d'issues), une valeur du même nom (une couleur), la politique citée dans un type. Limite : une
 * politique prise un jour où la décision n'est pas consultée compte.
 */
function listUnexercisedOptions(decision: RubricDecision, text: string): string[] {
  const code = stripCommentsAndTypes(text);
  return Object.keys(decision.options).filter((option) => {
    const quoted = quoteOption(option);
    const forms = [
      `\\b${decision.id}['"]?\\s*:\\s*${quoted}`,
      `\\boption\\s*:\\s*${quoted}`,
      `\\[\\s*${quoted}\\s*,\\s*(?:true|false)\\s*\\]`,
    ];
    const policy = findPolicyOfOption(decision, option);
    if (policy !== null) {
      forms.push(`\\bpolicy\\s*:\\s*['"]${policy}['"]\\s*[,}]`, `[(,]\\s*['"]${policy}['"]\\s*,?\\s*\\)`);
    }
    return !forms.some((form) => new RegExp(form, 'u').test(code));
  });
}

/** Vrai si les tests avec la base de la CLI ont un exemple de l'entrée (ou son test à part). */
function hasCliExample(id: string, code: string): boolean {
  if (NEVER_CONSULTED_IN_RANGE.has(id)) return code.includes(`describe('${id}`);
  return code.includes(`decisionId: '${id}'`);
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

/**
 * Décision nommée par un appel : « applyDecision('id', … », « decideWithTrace('id', … », « confirmWithTrace(… », avec ou
 * sans types entre chevrons (« applyDecision<'id', T>('id', … »).
 */
const DECISION_CALL = /\b(?:applyDecision|decideWithTrace|confirmWithTrace)(?:<[^()]*>)?\(\s*'(\w+)'/gu;

/** Décisions que le code du moteur consulte, d'après son texte. */
function listConsultedDecisions(): readonly string[] {
  const files = readdirSync(ENGINE_SOURCES, { recursive: true, encoding: 'utf8' });
  const ids = files
    .filter((file) => file.endsWith('.ts'))
    .flatMap((file) => [...readFileSync(join(ENGINE_SOURCES, file), 'utf8').matchAll(DECISION_CALL)])
    .map((match) => match[1]!);
  return [...new Set(ids)].sort();
}

describe('décisions que le moteur consulte', () => {
  const consulted = listConsultedDecisions();
  const isDeclared = (id: string) => hasDecisionPoint(id as RubricDecisionId);
  const notMeasured: readonly string[] = DECISION_POINTS_NOT_MEASURED;

  it('chacune est dite « point écrit », ou « écrit, pas encore mesuré »', () => {
    expect(consulted.length).toBeGreaterThan(30);
    expect(consulted.filter((id) => !isDeclared(id) && !notMeasured.includes(id))).toEqual([]);
  });

  it('« pas encore mesuré » : consultée, pas déjà dite écrite, et son test sans base est là', () => {
    expect(notMeasured.filter((id) => !consulted.includes(id) || isDeclared(id))).toEqual([]);
    expect(notMeasured.filter((id) => !existsSync(join(ENGINE_TESTS, `${id}.test.ts`)))).toEqual([]);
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
      const code = readFileSync(join(ENGINE_TESTS, `${decision.id}.test.ts`), 'utf8');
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

  it('le contrôle des options refuse une politique citée dans un type, et une valeur du même nom', () => {
    const decision = DECISIONS.find((item) => item.id === 'triduumOfficeColor')!;
    const fidelity = [
      "function day(file: string, policy: 'divinum-officium' | 'current') {",
      '  return compute(file, { policy });',
      '}',
      "expect(read(day('Tempora/Quad6-4', 'divinum-officium'))).toEqual(['white', mass]);",
    ].join('\n');
    expect(listUnexercisedOptions(decision, fidelity)).toEqual(['violet']);
    expect(
      listUnexercisedOptions(decision, `${fidelity}\nexpect(colors).toEqual(['violet', mass]);`),
    ).toEqual(['violet']);
    for (const exercise of [
      "day('Tempora/Quad6-4', 'current');",
      "compute(file, { policy: 'current' });",
      "expect(traces).toEqual([['violet', true]]);",
    ]) {
      expect(listUnexercisedOptions(decision, `${fidelity}\n${exercise}`), exercise).toEqual([]);
    }
  });

  // Lot P15 : tous les points de la phase 2 sont écrits (liste vide depuis la fusion des pistes P13 et
  // P14) ; le fichier d'exemples avec la base doit exister, un fichier absent fait échouer. Relecture de
  // P15 : les entrées à deux options ou plus qui ne sont pas des désaccords (affichages, latentes) aussi.
  it('tous les points écrits ; chaque entrée de la phase 2 à deux options ou plus a un exemple avec la base', () => {
    expect(DECISION_POINTS_PENDING).toEqual([]);
    expect(existsSync(CLI_EXAMPLES)).toBe(true);
    const code = stripCommentsAndTypes(readFileSync(CLI_EXAMPLES, 'utf8'));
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

  // Les décisions des heures de l'office n'y sont pas : le calendrier et la messe ne les consultent jamais. Leurs jours
  // sont vérifiés avec la base (packages/liturgy-cli/test-content/hour-decision-days.test.ts).
  it('decisionDisagreements compte chaque décision du calendrier ou de la messe à jours de désaccord, et elles seules', () => {
    const expected = DECISIONS.filter(({ id }) => {
      const decisionId = id as RubricDecisionId;
      return hasDecisionPoint(decisionId) && !isDecisionOfTheHours(decisionId);
    })
      .filter((decision) => decision.disagreesOn !== null)
      .map((decision) => decision.id);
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
