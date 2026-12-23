/**
 * Lecture des arguments de la ligne de commande (ADR 0008, section 9), sans rien exécuter :
 *
 * ```
 * liturgy-cli day <AAAA-MM-JJ> [--explain] [--json] [--policy …] [--rubric <id>=<option>]... [--db <chemin>]
 * liturgy-cli mass <AAAA-MM-JJ> [--mass-number <n>] [--structure] [--explain] [--json] [--policy …]
 *                  [--rubric …]... [--db <chemin>]
 * ```
 *
 * Une option à valeur s'écrit `--policy current` ou `--policy=current`. Les réglages sont contrôlés
 * par le moteur (`listEngineSettingsProblems`) : politique, décision et option connues. Chaque problème
 * est rendu en français ; l'appelant répond par le code 2 (usage).
 */
import {
  listEngineSettingsProblems,
  parseCivilDate,
  parseEngineSettings,
  type CivilDate,
  type EngineSettings,
} from '@vigilia/liturgy-engine';

/** Commandes qui calculent. */
export const ENGINE_COMMAND_NAMES = ['day', 'mass'] as const;

/** Commande qui calcule. */
export type EngineCommandName = (typeof ENGINE_COMMAND_NAMES)[number];

/** Options communes à `day` et `mass`. */
export type CommandOptions = {
  readonly date: CivilDate;
  readonly explain: boolean;
  readonly json: boolean;
  readonly settings: EngineSettings;
  /** Chemin donné par `--db`, tel quel ; `null` : base par défaut. */
  readonly databasePath: string | null;
};

/** `liturgy-cli day`. */
export type DayCommand = CommandOptions & { readonly name: 'day' };

/** `liturgy-cli mass`. */
export type MassCommand = CommandOptions & {
  readonly name: 'mass';
  /** Messe demandée par `--mass-number`, ou `null` : celle que montre le plan. */
  readonly massNumber: number | null;
  /** `--structure` : en-tête et sources, sans les textes. */
  readonly structure: boolean;
};

/** Commande lue. */
export type ParsedCommand = { readonly name: 'help' } | DayCommand | MassCommand;

/** Issue de la lecture : la commande, ou les problèmes d'usage. */
export type ParseResult =
  | { readonly ok: true; readonly command: ParsedCommand }
  | { readonly ok: false; readonly problems: readonly string[] };

/** Option sans valeur, et les commandes qui l'acceptent. */
const FLAG_OPTIONS: Readonly<Record<string, readonly EngineCommandName[]>> = {
  '--explain': ['day', 'mass'],
  '--json': ['day', 'mass'],
  '--structure': ['mass'],
};

/** Option à valeur, et les commandes qui l'acceptent. Seule `--rubric` se répète. */
const VALUE_OPTIONS: Readonly<Record<string, readonly EngineCommandName[]>> = {
  '--policy': ['day', 'mass'],
  '--rubric': ['day', 'mass'],
  '--db': ['day', 'mass'],
  '--mass-number': ['mass'],
};

/** Demandes d'aide : « help » à la place de la commande, `--help` ou `-h` n'importe où. */
const HELP_COMMAND = 'help';
const HELP_OPTIONS = new Set(['--help', '-h']);

/** Arguments triés : options sans valeur, options à valeur (dans l'ordre), arguments libres. */
type SortedArguments = {
  readonly flags: Set<string>;
  readonly values: Map<string, string[]>;
  readonly positionals: string[];
  readonly problems: string[];
};

/** Vrai si l'argument est une commande qui calcule. */
function isEngineCommandName(value: string): value is EngineCommandName {
  return (ENGINE_COMMAND_NAMES as readonly string[]).includes(value);
}

/** Problème d'une option inconnue ou réservée à une autre commande, ou `null`. */
function describeOptionProblem(name: string, command: EngineCommandName): string | null {
  const commands = FLAG_OPTIONS[name] ?? VALUE_OPTIONS[name];
  if (commands === undefined) return `Option inconnue : « ${name} ».`;
  if (!commands.includes(command)) return `L'option « ${name} » n'existe pas pour la commande ${command}.`;
  return null;
}

/**
 * Ajoute une valeur à une option ; `--rubric` seule se répète. Une valeur absente ou vide (`--db=`,
 * `--db ""`) est une erreur d'usage : un chemin vide désignerait le dossier courant.
 */
function addOptionValue(sorted: SortedArguments, name: string, value: string): void {
  if (value === '') {
    sorted.problems.push(`Valeur attendue après « ${name} ».`);
    return;
  }
  const values = sorted.values.get(name) ?? [];
  if (values.length > 0 && name !== '--rubric')
    sorted.problems.push(`Option donnée deux fois : « ${name} ».`);
  sorted.values.set(name, [...values, value]);
}

/**
 * Trie les arguments qui suivent le nom de la commande.
 * @param args Arguments après le nom de la commande.
 * @param command Commande lue.
 */
function sortArguments(args: readonly string[], command: EngineCommandName): SortedArguments {
  const sorted: SortedArguments = { flags: new Set(), values: new Map(), positionals: [], problems: [] };
  for (let index = 0; index < args.length; index++) {
    const argument = args[index] ?? '';
    if (!argument.startsWith('--')) {
      sorted.positionals.push(argument);
      continue;
    }
    const [name = argument, inlineValue] = splitInlineValue(argument);
    const problem = describeOptionProblem(name, command);
    if (problem !== null) sorted.problems.push(problem);
    else if (name in FLAG_OPTIONS) {
      if (inlineValue !== undefined) sorted.problems.push(`L'option « ${name} » ne prend pas de valeur.`);
      sorted.flags.add(name);
    } else {
      const next = args[index + 1];
      const takesNext = inlineValue === undefined && next !== undefined && !next.startsWith('--');
      if (takesNext) index++;
      addOptionValue(sorted, name, inlineValue ?? (takesNext ? next : ''));
    }
  }
  return sorted;
}

/** `--policy=current` → [`--policy`, `current`] ; `--json` → [`--json`, undefined]. */
function splitInlineValue(argument: string): [string, string | undefined] {
  const equals = argument.indexOf('=');
  return equals < 0 ? [argument, undefined] : [argument.slice(0, equals), argument.slice(equals + 1)];
}

/** Date libre unique, lue ; ou le problème. */
function readDate(positionals: readonly string[]): CivilDate | string {
  if (positionals.length === 0) return 'Date attendue (AAAA-MM-JJ).';
  if (positionals.length > 1) return `Argument en trop : « ${positionals[1]} ».`;
  try {
    return parseCivilDate(positionals[0] ?? '');
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Options imposées par `--rubric <id>=<option>`, et leurs problèmes de forme. */
function readOverrides(values: readonly string[]): { overrides: Record<string, string>; problems: string[] } {
  const overrides: Record<string, string> = {};
  const problems: string[] = [];
  for (const value of values) {
    const equals = value.indexOf('=');
    const id = value.slice(0, Math.max(equals, 0));
    const option = value.slice(equals + 1);
    if (equals <= 0 || option === '')
      problems.push(`Forme attendue : --rubric <id>=<option> (reçu « ${value} »).`);
    else if (Object.hasOwn(overrides, id)) problems.push(`Décision imposée deux fois : « ${id} ».`);
    else overrides[id] = option;
  }
  return { overrides, problems };
}

/** Réglages du moteur, contrôlés ; ou leurs problèmes. */
function readSettings(sorted: SortedArguments): EngineSettings | string[] {
  const { overrides, problems } = readOverrides(sorted.values.get('--rubric') ?? []);
  const policy = sorted.values.get('--policy')?.[0];
  const input = { ...(policy === undefined ? {} : { policy }), overrides };
  const all = [...problems, ...listEngineSettingsProblems(input).map((problem) => `Réglage : ${problem}.`)];
  return all.length > 0 ? all : parseEngineSettings(input);
}

/** Numéro de messe de `--mass-number` : entier de 1 à 9 ; `null` sans l'option. */
function readMassNumber(sorted: SortedArguments): number | null | string {
  const value = sorted.values.get('--mass-number')?.[0];
  if (value === undefined) return null;
  if (!/^[1-9]$/u.test(value)) return `Numéro de messe attendu (1, 2, 3…), reçu « ${value} ».`;
  return Number(value);
}

/** Commande `day` ou `mass`, ou ses problèmes. */
function buildEngineCommand(command: EngineCommandName, sorted: SortedArguments): ParseResult {
  const date = readDate(sorted.positionals);
  const settings = readSettings(sorted);
  const massNumber = readMassNumber(sorted);
  const problems = [
    ...sorted.problems,
    ...(typeof date === 'string' ? [date] : []),
    ...(Array.isArray(settings) ? settings : []),
    ...(typeof massNumber === 'string' ? [massNumber] : []),
  ];
  if (problems.length > 0) return { ok: false, problems };
  const options: CommandOptions = {
    date: date as CivilDate,
    explain: sorted.flags.has('--explain'),
    json: sorted.flags.has('--json'),
    settings: settings as EngineSettings,
    databasePath: sorted.values.get('--db')?.[0] ?? null,
  };
  if (command === 'day') return { ok: true, command: { name: 'day', ...options } };
  const mass = { massNumber: massNumber as number | null, structure: sorted.flags.has('--structure') };
  return { ok: true, command: { name: 'mass', ...options, ...mass } };
}

/**
 * Lit les arguments de la ligne de commande.
 * @param args Arguments après le nom du programme.
 * @returns La commande, ou les problèmes d'usage (en français, un par phrase).
 */
export function parseCommandLine(args: readonly string[]): ParseResult {
  const [commandName, ...rest] = args;
  const asksHelp = commandName === HELP_COMMAND || args.some((argument) => HELP_OPTIONS.has(argument));
  if (commandName === undefined || asksHelp) {
    return { ok: true, command: { name: 'help' } };
  }
  if (!isEngineCommandName(commandName)) {
    return { ok: false, problems: [`Commande inconnue : « ${commandName} ».`] };
  }
  return buildEngineCommand(commandName, sortArguments(rest, commandName));
}
