// Blocs « Décision à valider » et « Décision en attente », et décision citée par une étape, sans base
// (lot P16 ; ADR 0008, sections 7.4 et 9). L'état de chaque entrée est donné par le test
// (`overlayRegisterStates`), l'option par `--policy` ou `--rubric` : une réponse du propriétaire ne
// change rien ici. Le registre lu tel qu'il est : `command-line.test.ts`.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  describeCurrentOption,
  formatDoSourceCitation,
  formatRubricCitation,
  getRubricDecision,
  parseEngineSettings,
  type AppliedDecision,
  type RubricDecisionStatus,
} from '@vigilia/liturgy-engine';
import { collectOpenDecisions, EXIT_CODES, runCommandLine } from '../src/index.ts';
import { CODE_NUMBERS_NOTE } from '../src/render-common.ts';
import { renderHour } from '../src/render-hour.ts';
import { createMemoryEnvironment } from './support/memory-content.ts';
import { computeMemoryCompline, createMemoryHourData } from './support/memory-hours.ts';

const forcedStates = vi.hoisted(() => new Map<string, RubricDecisionStatus>());
vi.mock('@vigilia/liturgy-engine', async (importOriginal) => {
  const { overlayRegisterStates } = await import('./support/register-state.ts');
  return overlayRegisterStates(await importOriginal(), forcedStates);
});

beforeEach(() => forcedStates.clear());

/** Lignes d'une commande sur le contenu en mémoire. */
function runLines(...args: string[]): string[] {
  const result = runCommandLine(args, createMemoryEnvironment());
  expect(result.exitCode).toBe(EXIT_CODES.success);
  return result.stdout.split('\n');
}

/** Bloc d'une entrée, du titre à la ligne vide qui le suit ; vide sans bloc. */
function readBlock(lines: readonly string[], id: string): string[] {
  const isTitle = (line: string) => /^Décision (?:à valider|en attente) : /u.test(line);
  const start = lines.findIndex((line) => isTitle(line) && line.includes(` : ${id} (`));
  return start === -1 ? [] : lines.slice(start, lines.indexOf('', start));
}

const VIOLET_OR_ROSE: RubricDecisionStatus = { state: 'provisional', option: 'violet-or-rose' };
const DECIDED: RubricDecisionStatus = {
  state: 'decided',
  option: 'violet-or-rose',
  decidedOn: '2026-12-22',
  note: 'Réponse factice.',
};
const PROVISIONAL_TITLE =
  'Décision à valider : roseVestments (lecture des rubriques écrites : option violet-or-rose, réglage courant provisoire ; à valider par le propriétaire)';

describe('entrée provisional : roseVestments à Gaudete', () => {
  const decision = getRubricDecision('roseVestments');
  const rules = decision.rules.map(formatRubricCitation).join(', ');
  const doLines = decision.doSource.map(formatDoSourceCitation).join(', ');
  const describeOption = (option: string) => {
    const { label, rules: cited } = decision.options[option]!;
    const suffix = cited.length === 0 ? '' : ` [${cited.map(formatRubricCitation).join(', ')}]`;
    return `${option} (${label})${suffix}`;
  };

  test('bloc entier : titre, question, option prise, autre issue, règles, lignes de DO, registre', () => {
    forcedStates.set('roseVestments', VIOLET_OR_ROSE);
    const lines = runLines('day', '2026-12-13', '--policy', 'written-rubrics');
    expect(readBlock(lines, 'roseVestments')).toEqual([
      PROVISIONAL_TITLE,
      `  Question : ${decision.question}`,
      `  Option prise (politique written-rubrics) : ${describeOption('violet-or-rose')} ; issue : violet ou rose.`,
      `  Autre issue : ${describeOption('do')} ; issue : rose.`,
      `  Règles : ${rules}.`,
      `  Lignes de DO : ${doLines}.`,
      '  Registre : docs/decisions-rubriques.md, entrée roseVestments.',
    ]);
    expect(lines).toContain("Couleur de l'office : violet ou rose");
  });

  test('sous une autre politique et sous une option imposée : le titre ne dit pas « appliquée »', () => {
    forcedStates.set('roseVestments', VIOLET_OR_ROSE);
    const taken = `${describeOption('do')} ; issue : rose.`;
    const underDo = readBlock(runLines('day', '2026-12-13', '--policy', 'divinum-officium'), 'roseVestments');
    expect(underDo[0]).toBe(PROVISIONAL_TITLE);
    expect(underDo).toContain(`  Option prise (politique divinum-officium) : ${taken}`);
    expect(underDo).toContain(
      `  Autre issue : ${describeOption('violet-or-rose')} ; issue : violet ou rose.`,
    );
    const imposedLines = runLines('day', '2026-12-13', '--rubric', 'roseVestments=do');
    expect(imposedLines).toContain('Options imposées : roseVestments=do.');
    const imposed = readBlock(imposedLines, 'roseVestments');
    expect(imposed[0]).toBe(PROVISIONAL_TITLE);
    expect(imposed).toContain(`  Option prise (imposée par --rubric) : ${taken}`);
  });

  test('politique current : l’option prise est celle du registre', () => {
    forcedStates.set('roseVestments', VIOLET_OR_ROSE);
    const block = readBlock(runLines('day', '2026-12-13'), 'roseVestments');
    const taken = `  Option prise (politique current) : ${describeOption(describeCurrentOption(decision))} ; `;
    expect(block.filter((line) => line.startsWith(taken))).toHaveLength(1);
  });
});

describe('entrée pending et entrée decided', () => {
  test('pending : « Décision en attente », question ouverte', () => {
    forcedStates.set('roseVestments', { state: 'pending' });
    const [title, question] = readBlock(runLines('day', '2026-12-13'), 'roseVestments');
    expect(title).toBe('Décision en attente : roseVestments (question ouverte au propriétaire)');
    expect(question).toBe(`  Question : ${getRubricDecision('roseVestments').question}`);
  });

  test('decided : aucun bloc, même quand les options divergent', () => {
    forcedStates.set('roseVestments', DECIDED);
    const lines = runLines('day', '2026-12-13', '--policy', 'divinum-officium');
    expect(lines).toContain("Couleur de l'office : rose");
    expect(readBlock(lines, 'roseVestments')).toEqual([]);
  });

  test('options d’accord ce jour-là : aucun bloc ; en désaccord : une issue répétée ne compte qu’une fois', () => {
    forcedStates.set('roseVestments', { state: 'pending' });
    const applied = {
      decisionId: 'roseVestments',
      option: 'do',
      isDoOption: true,
      isOverride: false,
      outcomes: { do: 'violet', 'violet-or-rose': 'violet' },
      optionsDisagree: false,
    } as const;
    expect(collectOpenDecisions([applied])).toEqual([]);
    const outcomes = { do: 'rose', 'violet-or-rose': 'violet ou rose' };
    const divergent = { ...applied, outcomes, optionsDisagree: true };
    const open = collectOpenDecisions([applied, divergent, divergent]);
    expect(open.map((item) => item.applications)).toEqual([[divergent]]);
  });

  const steps: readonly (readonly [string, RubricDecisionStatus, string])[] = [
    ['provisional', VIOLET_OR_ROSE, 'provisoire, à valider par le propriétaire'],
    ['pending', { state: 'pending' }, 'en attente, question ouverte au propriétaire'],
    ['decided', DECIDED, 'décidée par le propriétaire le 2026-12-22'],
  ];
  test.each(steps)('--explain, %s : l’étape dit l’état, et l’option imposée', (_state, status, label) => {
    forcedStates.set('roseVestments', status);
    const byPolicy = runLines('day', '2026-12-13', '--explain', '--policy', 'written-rubrics');
    expect(byPolicy).toContain(`     Décision roseVestments : option violet-or-rose (${label}).`);
    const imposed = runLines('day', '2026-12-13', '--explain', '--rubric', 'roseVestments=do');
    expect(imposed).toContain(`     Décision roseVestments : option do (${label}, imposée par --rubric).`);
  });
});

describe('décisions de la messe', () => {
  test('messe : bloc de credoSecondClassFeasts, autre issue', () => {
    forcedStates.set('credoSecondClassFeasts', { state: 'provisional', option: 'listed-feasts-only' });
    const lines = runLines('mass', '2026-10-07', '--policy', 'written-rubrics');
    const block = readBlock(lines, 'credoSecondClassFeasts');
    expect(block[0]).toMatch(/^Décision à valider : credoSecondClassFeasts \(/u);
    expect(block).toContain('  Autre issue : do (Credo) ; issue : Credo.');
  });

  test('messe : note des numéros du Code quand un bloc ou l’explication cite le Code, sinon aucune', () => {
    forcedStates.set('credoSecondClassFeasts', { state: 'provisional', option: 'listed-feasts-only' });
    const withBlock = runLines('mass', '2026-10-07', '--policy', 'written-rubrics');
    expect(withBlock.filter((line) => line === CODE_NUMBERS_NOTE)).toHaveLength(1);
    forcedStates.set('credoSecondClassFeasts', { ...DECIDED, option: 'listed-feasts-only' });
    const withoutBlock = runLines('mass', '2026-10-07', '--policy', 'written-rubrics');
    expect(withoutBlock).not.toContain(CODE_NUMBERS_NOTE);
    const explained = runLines('mass', '2026-10-07', '--policy', 'written-rubrics', '--explain');
    expect(explained).toContain(CODE_NUMBERS_NOTE);
  });

  test('jour de la messe, deux messes au choix : un seul bloc de massNumbersShown', () => {
    forcedStates.set('massNumbersShown', { state: 'pending' });
    const lines = runLines('mass', '2026-11-17', '--rubric', 'massNumbersShown=choose-per-day');
    const block = readBlock(lines, 'massNumbersShown');
    expect(block[0]).toBe('Décision en attente : massNumbersShown (question ouverte au propriétaire)');
    expect(block.filter((line) => line.startsWith('  Option prise'))).toHaveLength(1);
    expect(block.filter((line) => line.startsWith('  Autre issue : do ('))).toHaveLength(1);
    expect(lines.filter((line) => line.startsWith('Décision en attente : massNumbersShown'))).toHaveLength(1);
  });
});

describe('décisions d’une heure', () => {
  const settings = parseEngineSettings({ policy: 'written-rubrics' });
  const apply = (decisionId: string, option: string, outcomes: Record<string, string>): AppliedDecision => ({
    decisionId,
    option,
    isDoOption: false,
    isOverride: false,
    outcomes,
    optionsDisagree: true,
  });
  const ofOffice = apply('roseVestments', 'violet-or-rose', { do: 'rose', 'violet-or-rose': 'violet' });
  const ofTexts = apply('easterOctaveNuncDimittis', 'no-antiphon', {
    do: 'antienne',
    'no-antiphon': 'aucune',
  });

  /** Lignes d'une heure dont le choix de l'office et les textes appliquent chacun une décision. */
  function renderWithDecisions(): string[] {
    const computed = computeMemoryCompline(settings);
    const explanation = { steps: [], decisions: [ofOffice] };
    const hour = {
      ...computed,
      office: { ...computed.office, explanation },
      explanation: { steps: [], decisions: [ofTexts, ofOffice] },
    };
    const { data } = createMemoryHourData();
    return renderHour({ hour, data, settings, isPriest: false, explain: false, structure: true });
  }

  test('l’office puis les textes, un bloc par décision, selon son état', () => {
    forcedStates.set('roseVestments', VIOLET_OR_ROSE);
    forcedStates.set('easterOctaveNuncDimittis', { state: 'pending' });
    const lines = renderWithDecisions();
    const titles = lines.filter((line) => line.startsWith('Décision '));
    expect(titles).toEqual([
      PROVISIONAL_TITLE,
      'Décision en attente : easterOctaveNuncDimittis (question ouverte au propriétaire)',
    ]);
    const block = readBlock(lines, 'easterOctaveNuncDimittis').join('\n');
    expect(block).toMatch(
      /\n {2}Option prise \(politique written-rubrics\) : no-antiphon .* ; issue : aucune\.\n/u,
    );
    expect(block).toMatch(/\n {2}Autre issue : do .* ; issue : antienne\.\n/u);
    expect(lines.slice(-2)).toEqual(['', CODE_NUMBERS_NOTE]);
  });

  test('décidée : aucun bloc', () => {
    forcedStates.set('roseVestments', DECIDED);
    forcedStates.set('easterOctaveNuncDimittis', { ...DECIDED, option: 'do' });
    expect(renderWithDecisions().join('\n')).not.toMatch(/Décision/u);
  });

  test('un seul bloc : une ligne vide le sépare des parties', () => {
    forcedStates.set('roseVestments', VIOLET_OR_ROSE);
    forcedStates.set('easterOctaveNuncDimittis', { ...DECIDED, option: 'do' });
    const lines = renderWithDecisions();
    expect(lines.filter((line) => line.startsWith('Décision '))).toEqual([PROVISIONAL_TITLE]);
    expect(lines[lines.indexOf(PROVISIONAL_TITLE) - 1]).toBe('');
  });
});
