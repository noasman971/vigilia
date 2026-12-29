/** Morceaux que plusieurs pages montrent. */
import { findFile, hasPage, linkTo, type SiteContent } from '../content/site-content.ts';
import { escapeText, when } from './html.ts';

/** Questions de l'accueil et de la page de l'application. */
const QUESTIONS = [
  [
    'L’application est-elle disponible ?',
    'Pas encore : elle est en construction, pour iPhone et Android. En attendant, la messe du jour, le calendrier et les prières se lisent ici.',
  ],
  [
    'Sera-t-elle vraiment gratuite ?',
    'Oui. Rien de verrouillé, aucun achat, aucune publicité. Elle sera financée par des dons, et aucun don ne débloque quoi que ce soit.',
  ],
  [
    'Quels livres suit-elle ?',
    'Les livres liturgiques romains en vigueur en 1962 : le missel, le bréviaire et leur calendrier.',
  ],
  [
    'Faut-il savoir le latin ?',
    'Non. Le français se lit à côté du latin, partout où une traduction peut être publiée. Un texte qui manque est signalé, jamais inventé.',
  ],
  [
    'Que devient ce que j’écris ?',
    'Notes, surlignages et carnet de confession restent sur votre téléphone. Le carnet est chiffré et s’efface en un geste.',
  ],
] as const;

/** « Vos questions ». */
export const renderQuestions = (isFirstOpen: boolean): string =>
  `<section class="b faq"><h2>Vos questions</h2><div>${QUESTIONS.map(
    ([question, answer], index) =>
      `<details${when(isFirstOpen && index === 0, ' open')}><summary>${question}</summary><p>${answer}</p></details>`,
  ).join('')}</div></section>`;

/** Chapelet dessiné par calcul : cinq dizaines, le pendant et la croix. */
function drawRosary(): string {
  const bead = (x: number, y: number, radius: number) =>
    `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}"/>`;
  const ring = Array.from({ length: 54 }, (_, index) => {
    const angle = Math.PI / 2 + ((index + 1.1) / 55.2) * 2 * Math.PI;
    return bead(50 + 30 * Math.cos(angle), 37 + 30 * Math.sin(angle), index % 11 === 10 ? 1.9 : 1.15);
  });
  const pendant = [72, 75.5, 79, 82.5, 86].map((y, index) => bead(50, y, index % 4 === 0 ? 1.7 : 1.15));
  return `<svg viewBox="0 0 100 104" aria-hidden="true"><g fill="currentColor">${[...ring, ...pendant].join('')}</g><path d="M50 89v12M46 93h8" stroke="currentColor" stroke-width="1.8"/></svg>`;
}

/** Cartes des chapelets. Elles mènent à la page de l'application, si elle existe. */
export function renderRosaryCards(content: SiteContent): string {
  const cards = content.rosaries.map(([key, title, description]) => {
    const url = findFile(content, `img/${key}.jpg`);
    const picture =
      key === 'rosaire' ? drawRosary() : url === null ? '' : `<img src="${url}" alt="" loading="lazy">`;
    const target = hasPage(content, 'application') ? ` href="${linkTo(content, 'application')}"` : '';
    return `<a${target}><span class="im" style="display:grid">${picture}</span><b>${escapeText(title)}</b><span class="s">${escapeText(description)}</span></a>`;
  });
  return when(cards.length > 0, `<div class="cart">${cards.join('')}</div>`);
}
