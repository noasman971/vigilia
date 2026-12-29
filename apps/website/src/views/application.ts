/** Page de l'application. */
import { findFile, type SiteContent } from '../content/site-content.ts';
import { renderEngraving, SOURCE_CODE_URL } from './html.ts';
import { renderQuestions } from './shared.ts';

/** Titre, écran (`img/app-<clé>.jpg`), points. */
const FEATURES = [
  [
    'Le missel dans l’ordre où on le prie',
    'messe',
    [
      'L’ordinaire et le propre réunis, sans chercher de page',
      'Quand s’agenouiller, se lever, faire le signe de croix',
      'Latin, français, ou les deux côte à côte',
    ],
  ],
  [
    'Une Bible pour lire et étudier',
    'bible',
    [
      'La Vulgate, la Bible Fillion et la Bible Crampon',
      'Les commentaires des Pères et de saint Thomas',
      'Surligner, annoter, chercher par mot ou par référence',
    ],
  ],
  [
    'Se préparer à la confession',
    'confession',
    [
      'Un examen de conscience à cocher, partie par partie',
      'Le déroulement, pas à pas',
      'Un carnet chiffré, effacé en un geste',
    ],
  ],
  [
    'Le chapelet, grain par grain',
    'chapelet',
    [
      'Les mystères du jour, avec le passage à méditer',
      'Les sept douleurs, saint Michel, la Miséricorde',
      'Le grain en cours toujours visible',
    ],
  ],
] as const;

/** Page « L'application ». */
export function renderApplicationPage(content: SiteContent): string {
  const features = FEATURES.map(([title, key, points]) => {
    const url = findFile(content, `img/app-${key}.jpg`);
    const image =
      url === null
        ? ''
        : `<div class="im"><img src="${url}" alt="Écran de l’application : ${title}" loading="lazy"></div>`;
    return `<section class="b fon">${image}<div><h2>${title}</h2><ul style="font-size:21px;margin-top:18px;padding-left:22px">${points.map((point) => `<li>${point}</li>`).join('')}</ul></div></section>`;
  });
  return `<section class="b hero"><div><h1>L’application Vigilia</h1><p>Un missel, un bréviaire, une Bible et un livre de prières, dans un seul téléphone. Elle est en construction, pour iPhone et Android.</p><a class="bt p" href="${SOURCE_CODE_URL}">Suivre le projet</a></div>${renderEngraving(content, 'communion')}</section>${features.join('')}${renderQuestions(false)}`;
}
