/** Page « Soutenir ». */
import type { SiteContent } from '../content/site-content.ts';
import { renderEngraving, renderToProvide, SOURCE_CODE_URL } from './html.ts';

export const renderDonations = (content: SiteContent): string =>
  `<section class="b don"><div><h1>Soutenir Vigilia</h1><p style="margin-top:18px">Vigilia est gratuite : rien de verrouillé, aucun achat, aucune publicité. Elle sera financée par des dons à une association. Aucun don ne débloque quoi que ce soit.</p></div>${renderEngraving(content, 'croix', { alt: 'Le Christ en croix, avec Marie, Jean et Madeleine' })}</section><section class="b"><div class="pa"><h2 style="margin-top:0">Faire un don</h2><p>Les dons ne sont pas encore ouverts. Ils passeront par HelloAsso, dans le navigateur.</p><dl>${renderToProvide('Association')}${renderToProvide('Lien HelloAsso')}</dl><h2>Aider autrement</h2><p>Relire un texte, signaler une erreur ou contribuer au code : tout se passe sur <a href="${SOURCE_CODE_URL}">GitHub</a>.</p></div></section>`;
