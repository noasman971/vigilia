/**
 * Document `office/hours` de la bibliothèque : ce qu'est chaque heure de l'office, et une page générale. Contrôlé à
 * l'assemblage, lu par l'app (`docs/parcours-utilisateur.md`, « Comprendre une heure »). Un verset n'est jamais recopié : sa place seulement.
 */
import * as z from 'zod';

const filledText = () => z.string().trim().min(1);
const filledList = <Item extends z.ZodType>(item: Item) => z.array(item).min(1).readonly();

/** Lieu d'un verset, aux numéros de la Vulgate : ceux de la Bible Fillion. */
const verseReferenceSchema = z.strictObject({
  /** « ps », comme dans la table `books`. */
  book: filledText(),
  chapter: z.int().positive(),
  verse: z.int().positive(),
});

const hourGuideSchema = z.strictObject({
  /** Une phrase, sous le nom de l'heure. */
  hook: filledText(),
  /** « Quand ? », un paragraphe par entrée. */
  when: filledList(filledText()),
  /** « Pourquoi cette heure ? » */
  why: filledList(filledText()),
  /** « Ce qu'on y prie ». */
  prayed: filledList(filledText()),
  /** Ce qu'en dit un Père de l'Église, mot pour mot, sans les guillemets du dehors. */
  father: z.strictObject({ name: filledText(), text: filledText() }),
  verses: filledList(verseReferenceSchema),
});

export const hourGuidesSchema = z.strictObject({
  general: z.strictObject({ paragraphs: filledList(filledText()), verses: filledList(verseReferenceSchema) }),
  /** Les huit heures, sans en oublier une. */
  hours: z.strictObject({
    ...{ matins: hourGuideSchema, lauds: hourGuideSchema, prime: hourGuideSchema, terce: hourGuideSchema },
    ...{ sext: hourGuideSchema, none: hourGuideSchema, vespers: hourGuideSchema, compline: hourGuideSchema },
  }),
  /** D'où viennent ces mots : au bas de chaque page, et sous la citation du Père. */
  sources: z.strictObject({ text: filledText(), father: filledText() }),
});

/** Nom du document. */
export const HOUR_GUIDES_DOCUMENT = 'office/hours';

export type VerseReference = z.infer<typeof verseReferenceSchema>;
export type HourGuide = z.infer<typeof hourGuideSchema>;
export type HourGuides = z.infer<typeof hourGuidesSchema>;
