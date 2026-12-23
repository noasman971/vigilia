/** Base de contenu ouverte, et état de son installation. */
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

/** Pourquoi les textes n'ont pas pu être installés. */
export type InstallFailure = {
  readonly reason: 'no-space' | 'damaged' | 'unreadable';
  /** Place à libérer, en Mo (`no-space`). */
  readonly missingMegabytes?: number;
  /** « Voir le détail » : texte technique, sans aucune donnée de prière. */
  readonly detail: string;
};

/** Ce que l'app sait de sa base. */
export type ContentState =
  | {
      readonly status: 'installing';
      readonly receivedBytes: number;
      /** `null` tant que la taille n'est pas connue : aucun pourcentage inventé. */
      readonly totalBytes: number | null;
    }
  | {
      readonly status: 'ready';
      readonly content: OpenContent;
      /** Vrai si la nouvelle version n'a pas pu être installée : l'ancienne reste en service. */
      readonly keptPreviousVersion: boolean;
      /** « Voir le détail » de cet échec. */
      readonly detail?: string;
    }
  | ({ readonly status: 'failed' } & InstallFailure);
