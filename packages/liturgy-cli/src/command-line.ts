/** Nom de la commande, tel que la spécification l'écrit : « liturgy-cli day 2026-10-07 ». */
export const CLI_NAME = 'liturgy-cli';

/** Codes de sortie. */
export const EXIT_CODES = {
  success: 0,
  commandNotAvailableYet: 1,
  usageError: 2,
} as const;

/** Ce qu'une commande affiche, et son code de sortie. */
export type CommandResult = { exitCode: number; stdout: string; stderr: string };

type PlannedCommand = { name: string; usage: string; description: string; phase: number };

/** Commandes prévues, avec la phase de la spécification où elles arrivent. */
const PLANNED_COMMANDS: readonly PlannedCommand[] = [
  {
    name: 'day',
    usage: 'day <AAAA-MM-JJ> [--explain]',
    description: 'fête, classe, couleur, commémoraisons ; --explain dit pourquoi',
    phase: 2,
  },
  {
    name: 'mass',
    usage: 'mass <AAAA-MM-JJ>',
    description: 'propre complet de la messe du jour, en latin',
    phase: 2,
  },
];

const HELP_FLAGS = new Set(['help', '--help', '-h']);

/** Texte de l'aide. */
export function renderHelp(): string {
  const commandLines = PLANNED_COMMANDS.map(
    (command) => `  ${command.usage.padEnd(32)}${command.description} (phase ${command.phase})`,
  );
  return [
    `Usage : ${CLI_NAME} <commande> [options]`,
    '',
    'Teste le moteur liturgique de Vigilia sans interface.',
    '',
    'Commandes prévues :',
    ...commandLines,
    `  ${'help'.padEnd(32)}affiche cette aide`,
    '',
    'Phase 0 : seule l’aide est disponible. Les commandes day et mass arrivent en phase 2.',
    '',
  ].join('\n');
}

/**
 * Interprète les arguments de la ligne de commande, sans rien écrire.
 * @param args Arguments après le nom de la commande.
 * @returns Le texte à afficher et le code de sortie.
 */
export function runCommandLine(args: readonly string[]): CommandResult {
  const [commandName] = args;
  if (commandName === undefined || HELP_FLAGS.has(commandName)) {
    return { exitCode: EXIT_CODES.success, stdout: renderHelp(), stderr: '' };
  }
  const plannedCommand = PLANNED_COMMANDS.find((command) => command.name === commandName);
  if (plannedCommand) {
    return {
      exitCode: EXIT_CODES.commandNotAvailableYet,
      stdout: '',
      stderr: `La commande « ${plannedCommand.name} » arrive en phase ${plannedCommand.phase}. Elle n'est pas encore disponible.\n`,
    };
  }
  return {
    exitCode: EXIT_CODES.usageError,
    stdout: '',
    stderr: `Commande inconnue : « ${commandName} ».\n\n${renderHelp()}`,
  };
}
