// Contrôles du dossier de validation (docs/validation-des-rubriques.md) face au registre et aux nombres
// attendus de la comparaison. Fonctions pures, sans fichier : `validation-dossier-files.test.ts` les
// applique au dossier, puis à des copies abîmées. Le dossier se tient à la main : chaque problème cite
// la ligne attendue, à recopier telle quelle.
import type { MarkdownDaySet, MarkdownDecision } from '../../src/liturgy/decision-register-markdown.ts';

/** Nombres d'une décision dans `decisionDisagreements` (liturgy-expected-counts.json). */
type MeasuredCounts = { optionsDisagreeDays: number; attributedDifferences: number };

/** Une ligne du tableau « Impact mesuré de chaque option » du registre. */
export type ImpactRow = {
  id: string;
  currentOption: string;
  option: string;
  days: number;
  units: number;
  /** « clé nombre, clé nombre », sans accents graves ; vide si aucun jour ne change. */
  keys: string;
};

/** Ce que le dossier recopie. */
export type DossierSources = {
  decisions: readonly MarkdownDecision[];
  measured: Readonly<Record<string, MeasuredCounts>>;
  impacts: readonly ImpactRow[];
};

/** Colonnes contrôlées de la vue d'ensemble du dossier. */
type OverviewRow = {
  kind: string;
  phase: string;
  currentOption: string;
  state: string;
  days: string;
  attributed: string;
};

const IMPACT_HEADING = '## Impact mesuré de chaque option';
/** Au-delà, une section du dossier ne donne que le nombre de jours. */
const LONGEST_DATE_LIST = 12;

const GROUP_LABELS: Readonly<Record<string, string>> = {
  calendar: 'calendrier',
  commemorations: 'commémoraisons',
  mass: 'messe',
  color: 'couleur',
  text: 'textes',
  'office-phase-5': 'office (phase 5)',
  'display-phase-3': 'affichage (phase 3)',
  'out-of-phase': 'hors phase',
  local: 'propres locaux',
};

function splitCells(line: string): string[] {
  return line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim().replaceAll('`', ''));
}

/** Lignes du tableau d'impact du registre (la section du même nom, jusqu'au titre suivant). */
export function readImpactTable(registerText: string): ImpactRow[] {
  const start = registerText.indexOf(IMPACT_HEADING);
  if (start < 0) return [];
  const section = registerText.slice(start).split(/\n(?=## )/u)[0]!;
  return section
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .map((line) => {
      const [id = '', currentOption = '', option = '', days, units, keys = ''] = splitCells(line);
      return {
        id,
        currentOption,
        option,
        days: Number(days),
        units: Number(units),
        keys: keys === '—' ? '' : keys,
      };
    });
}

/** Sections « ### `<id>` » du dossier, chacune jusqu'au titre suivant. */
function readSections(text: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  for (const part of text.split(/\n(?=#{2,3} )/u)) {
    const id = /^### `([^`]+)`/u.exec(part)?.[1];
    if (id !== undefined) sections.set(id, part.split('\n'));
  }
  return sections;
}

/** Vue d'ensemble du dossier, par entrée. */
function readOverview(text: string): Map<string, OverviewRow> {
  const rows = new Map<string, OverviewRow>();
  for (const line of text.split('\n')) {
    const id = /^\| \[`([^`]+)`\]/u.exec(line)?.[1];
    if (id === undefined) continue;
    // Colonnes : entrée, partie (non contrôlée), sorte, phase, réglage courant, état, jours, écarts.
    const [, , kind = '', phase = '', currentOption = '', state = '', days = '', attributed = ''] =
      splitCells(line);
    rows.set(id, { kind, phase, currentOption, state, days, attributed });
  }
  return rows;
}

function endWithPoint(text: string): string {
  return /[.!?]$/u.test(text) ? text : `${text}.`;
}

function countDays(count: number): string {
  return `${count} jour${count > 1 ? 's' : ''}`;
}

function describeDays(set: MarkdownDaySet): string {
  const note = set.note === null ? '' : `. ${set.note}`;
  if (set.kind === 'measured') {
    return `${set.count === null ? 'à mesurer' : `${countDays(set.count)} (mesuré)`}${note}`;
  }
  const isListed = set.dates.length > 0 && set.dates.length <= LONGEST_DATE_LIST;
  const count = set.kind === 'examples' ? 'exemples' : countDays(set.count ?? set.dates.length);
  return `${count}${isListed ? ` : ${set.dates.join(', ')}` : ''}${note}`;
}

function describeAnswer(decision: MarkdownDecision): string {
  if (decision.state !== 'decided') return '- Réponse du propriétaire : à venir.';
  return endWithPoint(`- Réponse du propriétaire (${decision.decidedOn}) : ${decision.decisionNote}`);
}

/** Lignes d'une section recopiées du registre, écrites exactement ainsi. */
function listRegisterLines(decision: MarkdownDecision): string[] {
  const written =
    decision.writtenRubricsOption === null
      ? ''
      : ` ; lecture écrite proposée : \`${decision.writtenRubricsOption}\``;
  const lines = [
    `- Sorte : \`${decision.kind}\` ; phase : \`${decision.phase}\` ; groupe : ${GROUP_LABELS[decision.group]}.`,
    `- Question : ${decision.question}`,
    `- Règles citées : ${decision.rules.length === 0 ? '—' : decision.rules.join(' ; ')}.`,
    `- Comportement de DO : ${decision.doBehaviour}`,
    `- Lecture des rubriques (${decision.readingIsExplicit ? 'explicite' : 'non explicite'}) : ${decision.readingOfRubrics}`,
    ...decision.options.map(
      (option) =>
        `  - \`${option.id}\` : ${option.label}${option.rules.length === 0 ? '' : ` (${option.rules.join(' ; ')})`}.`,
    ),
    `- Réglage courant : \`${decision.currentOption}\` ; état : \`${decision.state}\`${written}.`,
    endWithPoint(`  - jours où la règle joue (\`appliesOn\`) : ${describeDays(decision.appliesOn)}`),
    `- Notes du registre (recopiées) : ${decision.notes}`,
    describeAnswer(decision),
  ];
  if (decision.disagreesOn !== null) {
    const days = describeDays(decision.disagreesOn);
    lines.push(
      endWithPoint(`  - jours où les options divergent (\`disagreesOn\`, passe de fidélité) : ${days}`),
    );
  }
  return lines;
}

/** Lignes « si `x` remplaçait le réglage courant » d'une section, sous la forme du tableau du registre. */
function readSectionImpacts(id: string, currentOption: string, lines: readonly string[]): ImpactRow[] {
  return lines.flatMap((line) => {
    const match = /^ {2}- si `([^`]+)` remplaçait le réglage courant : (.*)\.$/u.exec(line);
    if (match === null) return [];
    const row = { id, currentOption, option: match[1]! };
    if (match[2] === 'aucun jour changé') return [{ ...row, days: 0, units: 0, keys: '' }];
    const counts = /^(\d+) jours? \([^)]*\), (\d+) unités? : (.*)$/u.exec(match[2]!);
    return [{ ...row, days: Number(counts?.[1]), units: Number(counts?.[2]), keys: counts?.[3] ?? '' }];
  });
}

/** « clé nombre » dans l'ordre alphabétique : le dossier et le registre peuvent les ranger autrement. */
function describeImpact(row: ImpactRow): string {
  const keys = row.keys.split(', ').sort().join(', ');
  return `${row.currentOption} → ${row.option} : ${row.days} j., ${row.units} u. (${keys})`;
}

function listSectionProblems(decision: MarkdownDecision, sources: DossierSources, lines: string[]): string[] {
  const { id } = decision;
  const expected = listRegisterLines(decision);
  const counts = sources.measured[id];
  if (counts !== undefined) {
    expected.push(
      `  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : ${counts.attributedDifferences}.`,
    );
  }
  const problems = expected
    .filter((line) => !lines.includes(line))
    .map((line) => `${id}, section, ligne attendue : ${line}`);
  const written = sources.impacts.filter((row) => row.id === id).map(describeImpact);
  const found = readSectionImpacts(id, decision.currentOption, lines).map(describeImpact);
  if (written.sort().join('\n') !== found.sort().join('\n')) {
    problems.push(`${id}, section, impact attendu : ${written.join(' ; ') || 'aucun'}`);
  }
  return problems;
}

function describeDisagreeingDays(decision: MarkdownDecision): string {
  if (decision.disagreesOn === null) return '—';
  return decision.disagreesOn.count === null ? 'à mesurer' : String(decision.disagreesOn.count);
}

function listOverviewProblems(sources: DossierSources, text: string): string[] {
  const rows = readOverview(text);
  const known = new Set(sources.decisions.map((decision) => decision.id));
  const extra = [...rows.keys()]
    .filter((id) => !known.has(id))
    .map((id) => `${id}, vue d’ensemble : en trop`);
  const wrong = sources.decisions.flatMap((decision) => {
    const counts = sources.measured[decision.id];
    const expected: OverviewRow = {
      kind: decision.kind,
      phase: decision.phase,
      currentOption: decision.currentOption,
      state: decision.state,
      days: counts === undefined ? describeDisagreeingDays(decision) : String(counts.optionsDisagreeDays),
      attributed: counts === undefined ? '—' : String(counts.attributedDifferences),
    };
    const isSame = JSON.stringify(rows.get(decision.id)) === JSON.stringify(expected);
    return isSame ? [] : [`${decision.id}, vue d’ensemble, attendu : ${Object.values(expected).join(' | ')}`];
  });
  return [...extra, ...wrong];
}

/** Titres « ### `<id>` » : un par entrée du registre, une seule fois. */
function listHeadingProblems(sources: DossierSources, text: string): string[] {
  const headings = [...text.matchAll(/^### `([^`]+)`/gmu)].map((match) => match[1]!);
  const ids = sources.decisions.map((decision) => decision.id);
  return [
    ...ids
      .filter((id) => headings.filter((heading) => heading === id).length !== 1)
      .map((id) => `${id} : une section attendue, une seule`),
    ...headings.filter((id) => !ids.includes(id)).map((id) => `${id} : section en trop`),
  ];
}

function describeStateCounts(decisions: readonly MarkdownDecision[]): string {
  const count = (state: string) => decisions.filter((decision) => decision.state === state).length;
  return `- ${decisions.length} entrées : ${count('provisional')} \`provisional\`, ${count('pending')} \`pending\`, ${count('decided')} \`decided\`.`;
}

/**
 * Écarts entre le dossier et ce qu'il recopie. Contrôlés : une section par entrée ; dans chaque section,
 * sorte, phase, groupe, question, règles citées, comportement de DO, lecture et son caractère explicite,
 * options et leurs règles, réglage, état, lecture proposée, jours (nombre, dates listées, note), notes,
 * réponse, écarts attribués, impact de chaque option (jours, unités, clés) ; vue d'ensemble, sauf la
 * colonne « Partie » ; nombre d'entrées de chaque état. Non contrôlés : remarques sur la mesure, dates
 * des lignes d'impact, « Tests », recommandations, et le texte hors des sections.
 */
export function listDossierProblems(text: string, sources: DossierSources): string[] {
  const sections = readSections(text);
  const states = describeStateCounts(sources.decisions);
  return [
    ...listHeadingProblems(sources, text),
    ...sources.decisions.flatMap((decision) =>
      listSectionProblems(decision, sources, sections.get(decision.id) ?? []),
    ),
    ...listOverviewProblems(sources, text),
    ...(text.split('\n').includes(states) ? [] : [`état du registre, ligne attendue : ${states}`]),
  ];
}
