/**
 * Lecture des arguments de la ligne de commande (ADR 0008, section 9 ; `hour` : ADR 0010, lots L16 et L17), sans rien
 * exécuter :
 *
 * ```
 * liturgy-cli day <AAAA-MM-JJ> [--explain] [--json] [--policy …] [--rubric <id>=<option>]... [--db <chemin>]
 * liturgy-cli mass <AAAA-MM-JJ> [--mass-number <n>] [--structure] [--explain] [--json] [--policy …]
 *                  [--rubric …]... [--db <chemin>]
 * liturgy-cli hour <AAAA-MM-JJ> <heure> [--little-office] [--priest] [--structure] [--explain] [--json]
 *                  [--policy …] [--rubric …]... [--db <chemin>]
 * ```
 *
 * Les noms d'heure sont ceux du moteur (`OFFICE_HOURS`).
 *
 * Une option à valeur s'écrit `--policy current` ou `--policy=current`. Les réglages sont contrôlés
 * par le moteur (`listEngineSettingsProblems`) : politique, décision et option connues. Chaque problème
 * est rendu en français ; l'appelant répond par le code 2 (usage).
 */
import {
  listEngineSettingsProblems,
  parseCivilDate,
  OFFICE_HOURS,
  parseEngineSettings,
  type CivilDate,
  type EngineSettings,
  type OfficeHour,
} from '@vigilia/liturgy-engine';

/** Commandes qui calculent. */
export const ENGINE_COMMAND_NAMES = ['day', 'mass', 'hour'] as const;

/** Commande qui calcule. */
export type EngineCommandName = (typeof ENGINE_COMMAND_NAMES)[number];

/** Options communes à `day`, `mass` et `hour`. */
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

/** `liturgy-cli hour`. */
export type HourCommand = CommandOptions & {
  readonly name: 'hour';
  readonly hour: OfficeHour;
  /** `--structure` : en-tête, psaumes et sources, sans les textes. */
  readonly structure: boolean;
  /** `--priest` : récitant prêtre ou diacre ; faux par défaut, comme dans le moteur (`HourInput.isPriest`). */
  readonly isPriest: boolean;
  /** `--little-office` : l'heure du Petit Office de la Sainte Vierge, et non celle de l'office du jour. */
  readonly isLittleOffice: boolean;
};

/** Commande qui calcule, lue. */
export type EngineCommand = DayCommand | MassCommand | HourCommand;

/** Commande lue. */
export type ParsedCommand = { readonly name: 'help' } | EngineCommand;

/** Issue de la lecture : la commande, ou les problèmes d'usage. */
export type ParseResult =
  | { readonly ok: true; readonly command: ParsedCommand }
  | { readonly ok: false; readonly problems: readonly string[] };

/** Option sans valeur, et les commandes qui l'acceptent. */
const FLAG_OPTIONS: Readonly<Record<string, readonly EngineCommandName[]>> = {
  '--explain': ENGINE_COMMAND_NAMES,
  '--json': ENGINE_COMMAND_NAMES,
  '--structure': ['mass', 'hour'],
  '--priest': ['hour'],
  '--little-office': ['hour'],
};

/** Option à valeur, et les commandes qui l'acceptent. Seule `--rubric` se répète. */
const VALUE_OPTIONS: Readonly<Record<string, readonly EngineCommandName[]>> = {
  '--policy': ENGINE_COMMAND_NAMES,
  '--rubric': ENGINE_COMMAND_NAMES,
  '--db': ENGINE_COMMAND_NAMES,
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

/** Arguments libres de chaque commande : la date, puis l'heure pour `hour`. */
const POSITIONAL_COUNTS: Readonly<Record<EngineCommandName, number>> = { day: 1, mass: 1, hour: 2 };

/** Date, premier argument libre ; ou le problème. */
function readDate(positionals: readonly string[], command: EngineCommandName): CivilDate | string {
  const extra = positionals[POSITIONAL_COUNTS[command]];
  if (positionals.length === 0) return 'Date attendue (AAAA-MM-JJ).';
  if (extra !== undefined) return `Argument en trop : « ${extra} ».`;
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

/** Vrai si l'argument est un nom d'heure du moteur. */
function isOfficeHour(value: string): value is OfficeHour {
  return (OFFICE_HOURS as readonly string[]).includes(value);
}

/** Heure de `hour`, second argument libre ; `null` pour une autre commande ; ou le problème, avec la liste des noms. */
function readHour(
  positionals: readonly string[],
  command: EngineCommandName,
): OfficeHour | { readonly problem: string } | null {
  if (command !== 'hour') return null;
  const value = positionals[1];
  const names = OFFICE_HOURS.join(', ');
  if (value === undefined) return { problem: `Heure attendue après la date (${names}).` };
  return isOfficeHour(value) ? value : { problem: `Heure inconnue : « ${value} » (heures : ${names}).` };
}

/** Commande complète, une fois ses arguments acceptés. */
function completeCommand(
  name: EngineCommandName,
  options: CommandOptions,
  own: { massNumber: number | null; hour: OfficeHour | null; flags: ReadonlySet<string> },
): EngineCommand {
  const structure = own.flags.has('--structure');
  if (own.hour !== null) {
    const isPriest = own.flags.has('--priest');
    const isLittleOffice = own.flags.has('--little-office');
    return { name: 'hour', ...options, hour: own.hour, structure, isPriest, isLittleOffice };
  }
  if (name === 'mass') return { name, ...options, massNumber: own.massNumber, structure };
  return { name: 'day', ...options };
}

/** Commande qui calcule, ou ses problèmes. */
function buildEngineCommand(command: EngineCommandName, sorted: SortedArguments): ParseResult {
  const { flags, positionals, values } = sorted;
  const date = readDate(positionals, command);
  const hour = readHour(positionals, command);
  const settings = readSettings(sorted);
  const massNumber = readMassNumber(sorted);
  const problems = [
    ...sorted.problems,
    ...(typeof date === 'string' ? [date] : []),
    ...(typeof hour === 'object' && hour !== null ? [hour.problem] : []),
    ...(Array.isArray(settings) ? settings : []),
    ...(typeof massNumber === 'string' ? [massNumber] : []),
  ];
  if (problems.length > 0) return { ok: false, problems };
  const options: CommandOptions = {
    date: date as CivilDate,
    explain: flags.has('--explain'),
    json: flags.has('--json'),
    settings: settings as EngineSettings,
    databasePath: values.get('--db')?.[0] ?? null,
  };
  const own = { massNumber: massNumber as number | null, hour: hour as OfficeHour | null, flags };
  return { ok: true, command: completeCommand(command, options, own) };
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
