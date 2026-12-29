/**
 * Réponses fixées pour les essais du carnet. Une réponse du propriétaire ne doit pas les faire échouer : ils ne lisent
 * donc jamais les valeurs d'`owner-choices.ts`. L'autre réponse de chaque point, et l'accord de ces valeurs avec l'ADR :
 * `owner-choices.test.ts`.
 */
import type * as choices from '../../src/confession/owner-choices.ts';

export const TESTED_CHOICES: typeof choices = {
  IS_LOCK_ON_AT_START: true,
  CAN_KEEP_CONFESSION_DAY: true,
  OLD_NOTES_AFTER_DAYS: 30,
  CAN_ERASE_WHILE_CLOSED: true,
  IS_IPHONE_KEY_OUT_OF_BACKUPS: true,
  IDLE_LIMIT_MS: 600_000,
  IDLE_WARNING_MS: 60_000,
  ARE_ADDED_IPHONE_KEYBOARDS_REFUSED: true,
};
