/** Phrases de l'écran « Diocèse ». Pur. À valider par le propriétaire. */
import type { StoredDiocese } from '@vigilia/content-schema';
import { findBishop } from '../../dioceses/diocese-library.ts';
import type { DioceseAnswer } from '../../dioceses/locate-diocese.ts';

/** « Mgr Benoît Bertrand », ou ce que l'app sait du siège. */
export function describeBishop(diocese: StoredDiocese, today: string): string {
  const bishop = findBishop(diocese, today);
  return bishop === null ? 'Pas d’évêque à nommer' : `Mgr ${bishop.name}`;
}

/** Ligne « Diocèse » des réglages. */
export const describeDiocese = (diocese: StoredDiocese | null, today: string): string =>
  diocese === null ? 'À trouver, ou à choisir' : `${diocese.name}. ${describeBishop(diocese, today)}`;

/** Pourquoi l'app n'a pas trouvé le diocèse. */
export const DIOCESE_NOT_FOUND: Readonly<Record<Exclude<DioceseAnswer['status'], 'found'>, string>> = {
  refused: 'La position n’est pas permise ici. Choisissez votre diocèse dans la liste.',
  unavailable: 'La position n’est pas disponible. Choisissez votre diocèse dans la liste.',
  outside: 'Vous n’êtes dans aucun diocèse que l’app connaît.',
};
