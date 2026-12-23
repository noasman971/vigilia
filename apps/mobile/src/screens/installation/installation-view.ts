/**
 * Ce que montre l'installation des textes : phrases (parcours, « États »), progression réelle, place de la
 * lampe sur le fil. Pur : les octets et l'échec arrivent en arguments, rien n'est estimé.
 */
import type { InstallFailure } from '../../content/content-state.ts';

/** Textes en cours de copie. `totalBytes` est `null` tant que la taille n'est pas lue dans le fichier. */
export type InstallationProgress = { readonly receivedBytes: number; readonly totalBytes: number | null };

/** Installation arrêtée : sa raison, et la place à libérer. */
export type InstallationFailure = Pick<InstallFailure, 'reason' | 'missingMegabytes'>;

/** Progression montrée ; `null` : inconnue, on ne donne pas de chiffre. */
export type ProgressView = { readonly percent: number | null; readonly amount: string | null };

export type InstallationView = {
  readonly title: string;
  readonly body: string;
  /** Place de la lampe : part de la hauteur de l'écran, depuis le haut. */
  readonly lampShare: number;
  readonly progress: ProgressView | null;
  readonly canRetry: boolean;
  readonly hasDetail: boolean;
};

/** Course de la lampe (maquette C) : du dixième de l'écran à un peu moins de la moitié. */
export const LAMP_COURSE = { start: 0.1, length: 0.38, stopped: 0.3 } as const;

const BYTES_PER_MEGABYTE = 1_000_000;

/** « 18,9 » : mégaoctets, une décimale, virgule française. */
export function formatMegabytes(bytes: number): string {
  return (bytes / BYTES_PER_MEGABYTE).toFixed(1).replace('.', ',');
}

/** Part reçue, de 0 à 1 ; `null` si la taille totale est inconnue. */
function computeReceivedShare({ receivedBytes, totalBytes }: InstallationProgress): number | null {
  if (totalBytes === null || totalBytes <= 0) return null;
  return Math.min(1, Math.max(0, receivedBytes / totalBytes));
}

function formatAmount({ receivedBytes, totalBytes }: InstallationProgress): string | null {
  if (totalBytes !== null) return `${formatMegabytes(receivedBytes)} Mo sur ${formatMegabytes(totalBytes)}`;
  return receivedBytes > 0 ? `${formatMegabytes(receivedBytes)} Mo` : null;
}

/** Installation en cours. Le pourcentage est arrondi vers le bas : « 100 % » veut dire tout reçu. */
export function describeProgress(progress: InstallationProgress): InstallationView {
  const share = computeReceivedShare(progress);
  return {
    title: 'Nous préparons les textes sur votre téléphone.',
    body: 'Cela n’arrive qu’une fois, sans réseau.',
    lampShare: LAMP_COURSE.start + (share ?? 0) * LAMP_COURSE.length,
    progress: {
      percent: share === null ? null : Math.floor(share * 100),
      amount: formatAmount(progress),
    },
    canRetry: false,
    hasDetail: false,
  };
}

function describeMissingSpace(missingMegabytes: number | undefined): string {
  if (missingMegabytes === undefined || missingMegabytes <= 0) {
    return 'Libérez de la place, puis réessayez.';
  }
  return `Libérez environ ${Math.ceil(missingMegabytes)} Mo, puis réessayez.`;
}

/** Installation arrêtée : ce qui manque, et quoi faire. */
export function describeFailure(failure: InstallationFailure): InstallationView {
  const isFull = failure.reason === 'no-space';
  return {
    title: isFull
      ? 'Il manque de la place pour installer les textes.'
      : 'Les textes n’ont pas pu être installés.',
    body: isFull ? describeMissingSpace(failure.missingMegabytes) : 'Rien n’est perdu sur votre téléphone.',
    lampShare: LAMP_COURSE.stopped,
    progress: null,
    canRetry: true,
    hasDetail: !isFull,
  };
}

/** Ce que dit un lecteur d'écran de la progression : « 62 %, 11,7 Mo sur 18,9 ». */
export function describeSpokenProgress(progress: ProgressView): string | undefined {
  const percent = progress.percent === null ? null : `${progress.percent} %`;
  const words = [percent, progress.amount].filter((word) => word !== null);
  return words.length === 0 ? undefined : words.join(', ');
}
