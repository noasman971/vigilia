/**
 * Document `lectio/meditations` de la bibliothèque : la lectio divina du jour, une méditation par évangile et par jour
 * liturgique, jamais par date (`docs/parcours-utilisateur.md`, « Lectio du jour »). Contrôlé à l'assemblage, lu par l'app.
 * Ni verset ni oraison n'y est recopié : leur place seulement.
 */
import * as z from 'zod';

const filledText = () => z.string().trim().min(1);
const number = () => z.int().positive();

/** Versets de suite d'un chapitre, aux numéros de la Vulgate : ceux de la Bible Fillion. */
const verseRangeSchema = z
  .strictObject({ chapter: number(), first: number(), last: number() })
  .refine(({ first, last }) => first <= last, { path: ['last'] });

/** Partie d'un verset : de ses mots `from` à ses mots `to`, compris. Sans eux : du début, ou jusqu'à la fin. */
const verseExcerptSchema = z.strictObject({
  ...{ chapter: number(), verse: number() },
  ...{ from: filledText().optional(), to: filledText().optional() },
});

const reflectionSchema = z.strictObject({
  verse: verseExcerptSchema,
  text: filledText(),
  father: z.strictObject({
    /** Son nom dans la Chaîne d'or, ou `null` : elle n'en donne pas à ce passage. */
    name: filledText().nullable(),
    /** Mot pour mot ; « […] » marque une coupe. */
    quote: filledText(),
    /** Où la Chaîne d'or le range : « lc », 2, 15. */
    passage: z.strictObject({ book: filledText(), chapter: number(), verse: number() }),
  }),
  question: filledText(),
});

const dayMeditationSchema = z.strictObject({
  /** « mt », « mc », « lc » ou « jn », et les versets de l'évangile. */
  gospel: z.strictObject({
    book: z.enum(['mt', 'mc', 'lc', 'jn']),
    ranges: z.array(verseRangeSchema).min(1).readonly(),
  }),
  /** Formulaires de messe pour lesquels elle est écrite : « Tempora/Nat30 ». Un autre jour au même évangile peut la prendre. */
  days: z.array(filledText()).min(1).readonly(),
  title: filledText(),
  /** Nom d'une gravure de l'app. */
  gravure: filledText(),
  /** « Je demande ». */
  ask: filledText(),
  reflections: z.tuple([reflectionSchema, reflectionSchema, reflectionSchema]).readonly(),
  /** Dialogue avec le Christ. */
  dialogue: filledText(),
  resolution: filledText(),
  /** Relecture par un prêtre, ou `null` : écrite, pas encore relue. */
  review: z.strictObject({ by: filledText(), on: z.iso.date() }).nullable(),
});

/** Par identifiant : « lc-2-15-20-nat30 ». */
export const dayMeditationsSchema = z.record(filledText(), dayMeditationSchema);

/** Nom du document. */
export const DAY_MEDITATIONS_DOCUMENT = 'lectio/meditations';

export type VerseRange = z.infer<typeof verseRangeSchema>;
export type VerseExcerpt = z.infer<typeof verseExcerptSchema>;
export type Reflection = z.infer<typeof reflectionSchema>;
export type DayMeditation = z.infer<typeof dayMeditationSchema>;
export type DayMeditations = z.infer<typeof dayMeditationsSchema>;
