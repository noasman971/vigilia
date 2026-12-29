/** Base de contenu ouverte, et état de l’installation d’une base livrée avec l’app. */
import type { CalendarData, SqlRows, TextLookup } from '@vigilia/content-reader';

/** Base ouverte, calendrier déjà lu. */
export type OpenContent = {
  readonly rows: SqlRows;
  readonly data: CalendarData;
  readonly texts: TextLookup;
  /** Empreinte du contenu (`metadata.content_fingerprint`). */
  readonly fingerprint: string;
  close(): void;
};

/** Base ouverte, quelle qu'elle soit : l'installation ne sait que la fermer. */
export type ClosableDatabase = { close(): void };

/** Pourquoi les textes n'ont pas pu être installés. */
export type InstallFailure = {
  readonly reason: 'no-space' | 'damaged' | 'unreadable';
  /** Place à libérer, en Mo (`no-space`). */
  readonly missingMegabytes?: number;
  /** « Voir le détail » : texte technique, sans aucune donnée de prière. */
  readonly detail: string;
};

/** Ce que l'app sait d'une base livrée avec elle. */
export type InstallState<Database> =
  | {
      readonly status: 'installing';
      readonly receivedBytes: number;
      /** `null` tant que la taille n'est pas connue : aucun pourcentage inventé. */
      readonly totalBytes: number | null;
    }
  | {
      readonly status: 'ready';
      readonly content: Database;
      /** Vrai si la nouvelle version n'a pas pu être installée : l'ancienne reste en service. */
      readonly keptPreviousVersion: boolean;
      /** « Voir le détail » de cet échec. */
      readonly detail?: string;
    }
  | ({ readonly status: 'failed' } & InstallFailure);

/** Ce que l'app sait de sa base de contenu. */
export type ContentState = InstallState<OpenContent>;
