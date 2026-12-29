/** Ordinaire de la messe : le missel, page à part, montré dans un cadre. */
import { linkTo, type SiteContent } from '../content/site-content.ts';

/** Fichier du missel ; sans lui, la page n'existe pas. */
export const MISSAL_FILE = 'missel/index.html';

export const renderMissal = (content: SiteContent): string =>
  `<iframe id="mis" src="${linkTo(content, 'accueil')}contenu/${MISSAL_FILE}" title="Ordinaire de la messe"></iframe>`;

/** Page de l'ordinaire avant tout script : le missel en a besoin. */
export const renderMissalFallback = (): string =>
  '<section class="b"><h1>L’ordinaire de la messe</h1><p style="margin-top:22px">Le missel suit le jour, la langue et la taille choisis. Il a besoin de JavaScript.</p></section>';
