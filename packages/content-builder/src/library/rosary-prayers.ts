/** Prières des documents du chapelet, mot pour mot. */
import {
  readLine,
  sliceParagraphs,
  toDevotionRuns,
  type DevotionRun,
  type NamedPrayers,
  type WordParagraph,
} from './word-documents.ts';

/** Prière prête à afficher (type `DevotionText` de l'app). */
export type DevotionText = {
  readonly title: string;
  readonly paragraphs: readonly (readonly DevotionRun[])[];
};

type WordDocument = readonly WordParagraph[];

/** Prière d'un seul paragraphe, dont le document donne le nom en gras au début. */
function readLabelledPrayer(document: WordDocument, title: string, after?: RegExp): DevotionText {
  const [paragraph] = sliceParagraphs(document, new RegExp(`^${title}`));
  if (paragraph === undefined) throw new Error(`Chapelet : prière « ${title} » introuvable.`);
  return {
    title,
    paragraphs: [toDevotionRuns(paragraph, new RegExp(`^\\s*${title}\\s*:?\\s*"?`), after)],
  };
}

/** Prière d'un seul paragraphe, sans nom dans le document, trouvée par ses premiers mots. */
function readUnnamedPrayer(document: WordDocument, title: string, firstWords: RegExp): DevotionText {
  return {
    title,
    paragraphs: sliceParagraphs(document, firstWords)
      .slice(0, 1)
      .map((paragraph) => toDevotionRuns(paragraph)),
  };
}

const readSection = (paragraphs: WordDocument, title: string): DevotionText => ({
  title,
  paragraphs: paragraphs.map((paragraph) => toDevotionRuns(paragraph)),
});

/**
 * Symbole des Apôtres. Les documents Word y passent à la ligne, mais le JSON a perdu ces sauts : une ligne finit
 * là où un signe de ponctuation touche une majuscule.
 */
function readCredo(document: WordDocument): DevotionText {
  const { title, paragraphs } = readLabelledPrayer(document, 'Credo');
  const lines = paragraphs
    .flat()
    .flatMap(({ text, strong }) =>
      text.split(/(?<=[.,;])(?=\p{Lu})/u).map((line) => [{ text: line, strong }]),
    );
  return { title, paragraphs: lines };
}

/** « Je vous salue Marie », une ligne par paragraphe ; la consigne « 3 fois » s'ôte. */
function readAve(document: WordDocument): DevotionText {
  const paragraphs = sliceParagraphs(document, /^Je vous salue, Marie/, /^(?:Gloire au Père|Credo)/);
  return {
    title: 'Je vous salue Marie',
    paragraphs: paragraphs.map((paragraph) => toDevotionRuns(paragraph, undefined, /\s*3 fois\s*$/)),
  };
}

/** Prières de la forme simplifiée. */
export const readSimplePrayers = (document: WordDocument) => ({
  credo: readCredo(document),
  ave: readAve(document),
  'gloria-patri': readUnnamedPrayer(document, 'Gloire au Père', /^Gloire au Père, /),
  'o-my-jesus': readUnnamedPrayer(document, 'O mon Jésus', /^O mon Jésus, /),
  'o-mary-conceived': readUnnamedPrayer(document, 'O Marie, conçue sans péché', /^O Marie, conçue /),
});

/** Prières que seule la forme complète donne. */
export const readCompletePrayers = (document: WordDocument) => ({
  'holy-spirit': readLabelledPrayer(document, 'Prière pour l’Esprit Saint'),
  contrition: readLabelledPrayer(document, 'Acte de contrition'),
  offering: readLabelledPrayer(document, 'Acte d’offrande'),
  'nicene-creed': readLabelledPrayer(document, 'Credo de Nicée-Constantinople'),
  'first-small-bead': readLabelledPrayer(document, 'Première petite graine'),
  'second-small-bead': readLabelledPrayer(document, 'Deuxième petite graine'),
  'third-small-bead': readLabelledPrayer(document, 'Troisième petite graine'),
  'jesus-mary': readUnnamedPrayer(document, 'Jésus, Marie', /^Jésus, Marie je /),
  'final-prayer': readSection(sliceParagraphs(document, /^Prière$/, /^Ô Dieu écoutez /).slice(1), 'Prière'),
  'final-versicles': readSection(
    sliceParagraphs(document, /^Ô Dieu écoutez /, /^Litanies /),
    'Ô Dieu écoutez notre prière',
  ),
  litany: readSection(
    sliceParagraphs(document, /^Litanies /, /^Nous nous réfugions /).slice(1),
    'Litanies de la Sainte Vierge',
  ),
  'we-fly-to-you': readSection(
    sliceParagraphs(document, /^Nous nous réfugions /),
    'Nous nous réfugions sous votre protection',
  ),
});

/** Guillemet fermant, puis référence du Petit Journal : elle n'est pas dite. */
const DIARY_REFERENCE = /"?\s*\(Petit Journal[^)]*\)\s*$/;

/** Prières du chapelet de la Miséricorde. */
export function readMercyPrayers(document: WordDocument) {
  const [bloodAndWater] = sliceParagraphs(document, /^"Ô Sang et Eau/);
  if (bloodAndWater === undefined) throw new Error('Chapelet de la Miséricorde : prière introuvable.');
  return {
    'mercy-opening': readLabelledPrayer(document, 'Prières d’ouverture', DIARY_REFERENCE),
    'blood-and-water': {
      title: 'Ô Sang et Eau',
      paragraphs: [toDevotionRuns(bloodAndWater, /^\s*"/, DIARY_REFERENCE)],
    },
    'eternal-father': readLabelledPrayer(document, 'Père Éternel'),
    'sorrowful-passion': readLabelledPrayer(document, 'Par sa douloureuse Passion', /\s*\(x10\)\s*$/),
  };
}

/** Prières que les documents ne donnent que par leur nom. */
export function readNamedPrayers({ croix, pater }: NamedPrayers) {
  const toPrayer = ({ title, french }: NamedPrayers['croix']): DevotionText => ({
    title,
    paragraphs: [[{ text: french, strong: false }]],
  });
  return { 'sign-of-the-cross': toPrayer(croix), pater: toPrayer(pater) };
}

/** Coupe un document à son second titre, « Chapelet … (complet) ». */
export function splitForms(document: WordDocument): { simplified: WordDocument; complete: WordDocument } {
  const start = document.findIndex((paragraph) => /^Chapelet .*\(complet\)$/.test(readLine(paragraph)));
  if (start < 0) throw new Error('Chapelet : forme complète introuvable.');
  return { simplified: document.slice(0, start), complete: document.slice(start) };
}
