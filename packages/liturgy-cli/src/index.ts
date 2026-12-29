/**
 * Ligne de commande de Vigilia, pour tester le moteur sans interface (ADR 0008, section 9).
 * Phase 2 (lot P16) : `day` et `mass` ; phase 5 (lots L16 et L17) : `hour`. `runCommandLine` est pure : l'ouverture de la base est
 * injectée (`CommandEnvironment`). L'hôte Node (`open-engine.ts`, `node:sqlite`) n'est pas exporté ici : seul
 * `cli.ts` l'importe.
 */
export { CLI_NAME, CommandUsageError, EXIT_CODES, renderHelp, runCommandLine } from './command-line.ts';
export type { CommandEnvironment, CommandResult, OpenedEngineData } from './command-line.ts';
export { ENGINE_COMMAND_NAMES, parseCommandLine } from './parse-arguments.ts';
export type {
  CommandOptions,
  DayCommand,
  EngineCommand,
  EngineCommandName,
  HourCommand,
  MassCommand,
  ParsedCommand,
  ParseResult,
} from './parse-arguments.ts';
export { assessHourCompleteness } from './hour-completeness.ts';
export type { HourCompleteness } from './hour-completeness.ts';
export { COMPARED_YEARS, LITTLE_OFFICE_COMPARED_YEARS, NOT_COMPARED_LINE } from './render-common.ts';
export { collectOpenDecisions, renderStepPhrase } from './render-explanation.ts';
