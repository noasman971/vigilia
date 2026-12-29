/** « Sources et licences » : les sources de la bibliothèque, telles que sa base les nomme (document « sources »). Pur. */
import type { Library } from '../../library/library-types.ts';
import { isRecord } from '../../preferences/stored-json.ts';
import { SOURCE_CODE_URL } from './about.ts';

export type LibraryCredit = {
  readonly id: string;
  readonly name: string;
  readonly lines: readonly string[];
  /** Vide : aucune adresse connue. */
  readonly url: string;
};

/** Domaine réservé : la fiche d'une source sans adresse le porte, le champ étant obligatoire. */
const NO_ADDRESS = /\.invalid\/?$/u;
const endSentence = (text: string): string => (text === '' || /[.!?]$/u.test(text) ? text : `${text}.`);

/** L'ODbL demande de donner la base dérivée à qui la reçoit dans l'app. Aucun texte n'est dans le dépôt : elle se demande. */
const DERIVED_BASE = `Cette base dérivée, sous la même licence, se demande ici : ${SOURCE_CODE_URL}/issues`;

function readCredit(source: unknown): LibraryCredit | null {
  if (!isRecord(source)) return null;
  const { id, name, authors, edition, url, license, toProve } = source;
  if (typeof id !== 'string' || typeof name !== 'string' || !Array.isArray(authors)) return null;
  if (typeof edition !== 'string' || typeof url !== 'string' || typeof license !== 'string') return null;
  const lines = [authors.join(', '), edition, license].map(endSentence).filter((line) => line !== '');
  if (license.includes('ODbL')) lines.push(DERIVED_BASE);
  // Un texte pas encore relu, ou sans accord, le dit ici.
  if (typeof toProve === 'string') lines.push(`Reste à faire : ${endSentence(toProve)}`);
  return { id, name, lines, url: NO_ADDRESS.test(url) ? '' : url };
}

/** Mentions de chaque source de la bibliothèque ouverte ; vide si elle n'en nomme aucune. */
export function readLibraryCredits(library: Library | null): readonly LibraryCredit[] {
  const sources = library?.readDocument('sources');
  return Array.isArray(sources) ? sources.flatMap((source) => readCredit(source) ?? []) : [];
}
