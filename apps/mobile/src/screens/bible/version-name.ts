/** Noms courts des Bibles, pour l'en-tête et les choix. Pur. */
import type { Bible } from '../../library/library-types.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/** « Bible de Tours » : « Tours ». */
export const nameVersion = ({ name }: Bible): string => name.replace(/^Bible (?:de )?/, '');

/** « Bible Fillion », ou « Fillion et Vulgate » ; d'un seul tenant. */
export const nameVersions = (bible: Bible, second: Bible | null): string =>
  (second === null ? bible.name : [bible, second].map(nameVersion).join(' et ')).replace(
    / /g,
    NO_BREAK_SPACE,
  );
