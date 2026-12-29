/**
 * Ligne de commande (ADR 0008, section 9) : `day`, `mass` et `hour` (ADR 0010, lots L16 et L17), sans rien écrire ni lire elle-même.
 * `runCommandLine` reste pure : l'ouverture de la base lui est donnée (`CommandEnvironment`) ; dans
 * Node, `open-engine.ts` la fournit (`cli.ts`).
 */
import { ContentDatabaseError, type CalendarData, type TextLookup } from '@vigilia/content-reader';
import {
  composeMass,
  computeHour,
  computeLiturgicalDay,
  computeLittleOfficeHour,
  formatCivilDate,
  OFFICE_HOURS,
  planMass,
  RUBRIC_POLICY_IDS,
  type MassPlan,
} from '@vigilia/liturgy-engine';
import { describeHourJson, describeMassJson, formatJson } from './json-output.ts';
import {
  parseCommandLine,
  type DayCommand,
  type EngineCommand,
  type HourCommand,
  type MassCommand,
} from './parse-arguments.ts';
import { renderDay } from './render-day.ts';
import { renderHour } from './render-hour.ts';
import { renderMass } from './render-mass.ts';

/** Nom de la commande, tel que la spécification l'écrit : « liturgy-cli day 2026-10-07 ». */
export const CLI_NAME = 'liturgy-cli';

/**
 * Codes de sortie : 0 succès ; 1 erreur du calcul ; 2 usage ; 3 base absente, occupée, illisible ou
 * de version inconnue (`databaseUnavailable`).
 */
export const EXIT_CODES = {
  success: 0,
  computationError: 1,
  usageError: 2,
  databaseUnavailable: 3,
} as const;

/** Ce qu'une commande affiche, et son code de sortie. */
export type CommandResult = { exitCode: number; stdout: string; stderr: string };

/** Données du moteur lues dans une base, et sa fermeture. */
export type OpenedEngineData = {
  readonly data: CalendarData;
  readonly texts: TextLookup;
  close(): void;
};

/** Ce que la ligne de commande demande à son hôte. */
export type CommandEnvironment = {
  /**
   * Ouvre une base de contenu et lit l'instantané du calendrier.
   * @param databasePath Chemin donné par `--db`, tel quel ; `null` : base par défaut.
   * @throws ContentDatabaseError si la base manque, est occupée, est illisible ou n'a pas la version attendue.
   */
  readonly openEngineData: (databasePath: string | null) => OpenedEngineData;
};

/** Erreur d'usage trouvée pendant le calcul (messe demandée absente du jour). */
export class CommandUsageError extends Error {
  override readonly name = 'CommandUsageError';
}

/** Ce qu'il faut faire quand la base manque. Une base occupée dit elle-même d'attendre. */
const DATABASE_HINT =
  'Construis la base : « npm run contenu:construire » à la racine du dépôt ; ou donne son chemin par --db <chemin>.';

/** Texte de l'aide. */
export function renderHelp(): string {
  return [
    `Usage : ${CLI_NAME} <commande> <AAAA-MM-JJ> [options]`,
    '',
    'Teste le moteur liturgique de Vigilia sans interface (rubriques de 1960, latin).',
    '',
    'Commandes :',
    '  day <AAAA-MM-JJ>          office du jour : temps liturgique, temporal, fête, classe, couleur, mémoires de Laudes',
    '  mass <AAAA-MM-JJ>         messe du jour : clés de l’Ordo et propres, textes de la base',
    '  hour <AAAA-MM-JJ> <heure> heure de l’office : office choisi, puis chaque partie, ses sources et ses textes',
    `                            heures : ${OFFICE_HOURS.join(', ')}`,
    '                            ce que le moteur ne compose pas encore est dit en tête et à sa place',
    '  help                      affiche cette aide',
    '',
    'Options de day, de mass et de hour :',
    '  --explain                 étapes du calcul, règles citées, lignes de Divinum Officium',
    '  --json                    sortie JSON (dates en AAAA-MM-JJ)',
    `  --policy <politique>      ${RUBRIC_POLICY_IDS.join(', ')} (par défaut : current)`,
    '  --rubric <id>=<option>    impose une option d’une décision du registre (répétable)',
    '  --db <chemin>             base de contenu (par défaut : content/build/public.sqlite)',
    '',
    'Options de mass :',
    '  --mass-number <n>         messe n du jour (par défaut : celle que montre le plan, toutes si au choix)',
    '  --structure               en-tête et sources, sans les textes',
    '',
    'Options de hour :',
    '  --structure               en-tête, psaumes et sources, sans les textes',
    '  --priest                  récitant prêtre ou diacre (par défaut : ni l’un ni l’autre)',
    '  --little-office           Petit Office de la Sainte Vierge, livre à part (par défaut : office du jour)',
    '',
    'Codes de sortie : 0 succès, 1 erreur du calcul, 2 erreur d’usage, 3 base absente, occupée, illisible ou d’une autre version de schéma.',
    '',
  ].join('\n');
}

/** Erreur d'usage : problèmes, puis où trouver l'aide. */
function reportUsageError(problems: readonly string[]): CommandResult {
  const stderr = `${problems.join('\n')}\nAide : ${CLI_NAME} --help\n`;
  return { exitCode: EXIT_CODES.usageError, stdout: '', stderr };
}

/** Résultat d'un échec : base indisponible (3), usage (2) ou calcul (1). */
function reportFailure(error: unknown): CommandResult {
  if (error instanceof ContentDatabaseError) {
    const lines = error.code === 'busy' ? [error.message] : [error.message, DATABASE_HINT];
    const stderr = joinLines(lines);
    return { exitCode: EXIT_CODES.databaseUnavailable, stdout: '', stderr };
  }
  if (error instanceof CommandUsageError) return reportUsageError([error.message]);
  const message = error instanceof Error ? error.message : String(error);
  return { exitCode: EXIT_CODES.computationError, stdout: '', stderr: `Erreur du calcul : ${message}\n` };
}

/** Texte final : lignes jointes, saut de ligne final. */
const joinLines = (lines: readonly string[]) => `${lines.join('\n')}\n`;

/** `day` : jour liturgique, en texte ou en JSON. */
function runDay(command: DayCommand, opened: OpenedEngineData): string {
  const day = computeLiturgicalDay(command.date, opened.data, command.settings);
  if (command.json) return formatJson(day);
  return joinLines(renderDay(day, opened.data, { explain: command.explain, settings: command.settings }));
}

/** Messes à composer : celle demandée, sinon celle que montre le plan, sinon toutes (au choix). */
function selectMassNumbers(plan: MassPlan, requested: number | null): number[] {
  const numbers = plan.masses.map((mass) => mass.massNumber);
  if (requested === null) return plan.shownMassNumber === null ? numbers : [plan.shownMassNumber];
  if (numbers.includes(requested)) return [requested];
  throw new CommandUsageError(
    `Le ${formatCivilDate(plan.date)} n'a pas de messe ${requested} (messes du jour : ${numbers.join(', ')}).`,
  );
}

/** `mass` : plan du jour et messes composées, en texte ou en JSON. */
function runMass(command: MassCommand, opened: OpenedEngineData): string {
  const { data, texts } = opened;
  const plan = planMass(command.date, data, command.settings);
  const numbers = selectMassNumbers(plan, command.massNumber);
  const composed = numbers.map((massNumber) => composeMass(plan, massNumber, data, texts, command.settings));
  if (command.json) return formatJson(describeMassJson(plan, composed, command.structure));
  const { settings, explain, structure } = command;
  return joinLines(renderMass({ plan, composed, data, settings, explain, structure }));
}

/** `hour` : une heure de l'office du jour, ou du Petit Office (`--little-office`), en texte ou en JSON. */
function runHour(command: HourCommand, opened: OpenedEngineData): string {
  const { data, texts } = opened;
  const { settings, isPriest, explain, structure } = command;
  const compute = command.isLittleOffice ? computeLittleOfficeHour : computeHour;
  const hour = compute(command.date, command.hour, { data, texts, settings, isPriest });
  if (command.json) return formatJson(describeHourJson(hour, structure));
  return joinLines(renderHour({ hour, data, settings, isPriest, explain, structure }));
}

/** Calcule et rend une commande. */
function runOpenedCommand(command: EngineCommand, opened: OpenedEngineData): string {
  if (command.name === 'day') return runDay(command, opened);
  return command.name === 'mass' ? runMass(command, opened) : runHour(command, opened);
}

/** Ouvre la base, calcule, rend ; ferme la base dans tous les cas. */
function runEngineCommand(command: EngineCommand, environment: CommandEnvironment): CommandResult {
  let opened: OpenedEngineData;
  try {
    opened = environment.openEngineData(command.databasePath);
  } catch (error) {
    return reportFailure(error);
  }
  try {
    return { exitCode: EXIT_CODES.success, stdout: runOpenedCommand(command, opened), stderr: '' };
  } catch (error) {
    return reportFailure(error);
  } finally {
    opened.close();
  }
}

/**
 * Interprète les arguments de la ligne de commande, sans rien écrire.
 * @param args Arguments après le nom de la commande.
 * @param environment Ouverture de la base (injectée : la fonction reste pure).
 * @returns Le texte à afficher et le code de sortie.
 */
export function runCommandLine(args: readonly string[], environment: CommandEnvironment): CommandResult {
  const parsed = parseCommandLine(args);
  if (!parsed.ok) return reportUsageError(parsed.problems);
  if (parsed.command.name === 'help')
    return { exitCode: EXIT_CODES.success, stdout: renderHelp(), stderr: '' };
  return runEngineCommand(parsed.command, environment);
}
