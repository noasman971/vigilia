/** Choix des pages à lire sur un site : celles qui ont le plus de chances de donner les confessions. Pur. */
import { fold } from './fold.ts';
import type { PageLink } from './types.ts';

const PROMISING: readonly (readonly [pattern: RegExp, points: number])[] = [
  [/confess|confis|reconcil|riconcil|penitenc|beicht|spowied|gyon|biecht/u, 5],
  [/horaire|schedule|horario|orari|gottesdienst|zeiten|times|godziny|miserend|vieringen|horaris/u, 4],
  [/messe|mass|misa|missa|celebra|msze|nabozenst/u, 3],
  [/sacrement|sacrament|sakrament|szentseg/u, 3],
  [/paroisse|parish|parroquia|paroquia|parrocchia|contact|parafia|plebania|parochie/u, 1],
];
const USELESS =
  /\.(jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp[34]|ics|xml|css|js)([?#]|$)|\/(wp-admin|wp-login|login|connexion|admin|panier|cart|feed|tag|author)\b|[?&](replytocom|share|print)=/iu;
const DOCUMENT = /\.pdf([?#]|$)/iu;
const BULLETIN =
  /bulletin|feuill|annonce|hoja|boletim|foglio|foglietto|pfarrbrief|gemeindebrief|newsletter|ogloszenia|hirdetes|kerkblad|full (parroquial|dominical)|horaire|horario|orari|schedule|confess|mass ?times/u;
/** Une page de liste de paroisses, sur le site d'un diocèse. */
const PARISH_LIST =
  /paroisses|parishes|parroquias|paroquias|parrocchie|pfarreien|parafie|plebaniak|parochies|annuaire|directory|directorio|annuario|guia|find a (parish|church)|trouver|our churches|clochers|unites? pastorale|decanat|arciprest|vicariat|zona/u;

const describe = ({ url, text }: PageLink): string => {
  const { pathname } = new URL(url);
  try {
    return fold(`${decodeURIComponent(pathname)} ${text}`);
  } catch {
    return fold(`${pathname} ${text}`);
  }
};

export const isDocument = (url: string): boolean => DOCUMENT.test(url);

/** @returns 0 : rien à y attendre. */
export function rateLink(link: PageLink): number {
  if (USELESS.test(link.url) || isDocument(link.url)) return 0;
  const words = describe(link);
  return PROMISING.reduce((sum, [pattern, points]) => sum + (pattern.test(words) ? points : 0), 0);
}

export const isBulletin = (link: PageLink): boolean => isDocument(link.url) && BULLETIN.test(describe(link));

export const isParishList = (link: PageLink): boolean =>
  !USELESS.test(link.url) && !isDocument(link.url) && PARISH_LIST.test(describe(link));
