/**
 * Points du carnet qui attendent le propriétaire : la valeur recommandée de chacun (ADR 0013, section 13).
 *
 * Une réponse se porte ici et dans la colonne « Recommandé » de l'ADR : un test garde les deux d'accord. Les phrases
 * suivent (`notebook-words.ts`), et les tests essaient déjà les deux options.
 * Aucune de ces valeurs n'est décidée : d'ici là, rien n'est diffusé.
 *
 * Quatre recommandations sont dans la forme du code, pas dans une valeur : le verrou est celui du téléphone (point 2,
 * `judgePhoneAnswer`), rien ne s'efface sans que la personne le demande (point 4), les notes sont une page, pas une liste
 * (point 16, `NotesPage`), et une perte s'oublie si le téléphone arrête l'app (point 18, `hasLostChange`). Les autres points
 * ne touchent pas encore de code.
 */

/** Point 3 : verrou allumé tant que la personne n'a rien choisi. Un téléphone sans code ouvre quand même, et l'app le dit. */
export const IS_LOCK_ON_AT_START: boolean = true;

/** Point 5 : la personne peut demander que l'app garde le jour de sa dernière confession. Faux : jamais gardé. */
export const CAN_KEEP_CONFESSION_DAY: boolean = true;

/** Point 6 : au-delà, une ligne sous les notes propose de les garder. `null` : l'app ne dit rien. */
export const OLD_NOTES_AFTER_DAYS: number | null = 30;

/** Point 7 : effacer sans ouvrir le verrou, après confirmation. Un proche pourrait effacer, pas lire. */
export const CAN_ERASE_WHILE_CLOSED: boolean = true;

/**
 * Point 14 : la clé d'un iPhone **qui a un code** n'entre dans aucune sauvegarde. Sans code, elle y entre toujours. Faux :
 * dans les deux cas. Restaurer cet iPhone peut alors rendre des notes effacées, et l'app le dit.
 */
export const IS_IPHONE_KEY_OUT_OF_BACKUPS: boolean = true;

/** Point 15 : le carnet se ferme après dix minutes sans activité, et prévient une minute avant. */
export const IDLE_LIMIT_MS: number = 600_000;
export const IDLE_WARNING_MS = 60_000;

/** Point 17 : sur iPhone, seul le clavier d'Apple écrit dans l'app. */
export const ARE_ADDED_IPHONE_KEYBOARDS_REFUSED: boolean = true;
