/**
 * Explications des heures de l'office : le document « office/hours » de la bibliothèque, contrôlé champ par champ. Aucun mot
 * n'est changé ; un document incomplet est refusé en entier, plutôt que montré avec un trou. Pur.
 */
import type { HourGuide, HourGuides, VerseReference } from '@vigilia/content-schema';
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import type { Library } from '../library/library-types.ts';
import { asFields, asFilledList, asFilledText, asInteger, FieldError } from '../library/read-fields.ts';

const readTexts = (value: unknown, where: string) => asFilledList(value, asFilledText, where);

/** Numéro d'un chapitre ou d'un verset : un ou plus. */
function readNumber(value: unknown, where: string): number {
  const number = asInteger(value, where);
  if (number < 1) throw new FieldError(where, 'numéro');
  return number;
}

function readVerse(value: unknown, where: string): VerseReference {
  const { book, chapter, verse } = asFields(value, where);
  return {
    book: asFilledText(book, `${where}.book`),
    chapter: readNumber(chapter, `${where}.chapter`),
    verse: readNumber(verse, `${where}.verse`),
  };
}

function readGuide(value: unknown, where: string): HourGuide {
  const guide = asFields(value, where);
  const father = asFields(guide.father, `${where}.father`);
  return {
    hook: asFilledText(guide.hook, `${where}.hook`),
    when: readTexts(guide.when, `${where}.when`),
    why: readTexts(guide.why, `${where}.why`),
    prayed: readTexts(guide.prayed, `${where}.prayed`),
    father: {
      name: asFilledText(father.name, `${where}.father.name`),
      text: asFilledText(father.text, `${where}.father.text`),
    },
    verses: asFilledList(guide.verses, readVerse, `${where}.verses`),
  };
}

function parseHourGuides(document: unknown): HourGuides {
  const root = asFields(document, 'office/hours');
  const [general, hours, sources] = [
    asFields(root.general, 'general'),
    asFields(root.hours, 'hours'),
    asFields(root.sources, 'sources'),
  ];
  return {
    general: {
      paragraphs: readTexts(general.paragraphs, 'general.paragraphs'),
      verses: asFilledList(general.verses, readVerse, 'general.verses'),
    },
    hours: Object.fromEntries(
      OFFICE_HOURS.map((hour) => [hour, readGuide(hours[hour], `hours.${hour}`)]),
    ) as HourGuides['hours'],
    sources: {
      text: asFilledText(sources.text, 'sources.text'),
      father: asFilledText(sources.father, 'sources.father'),
    },
  };
}

/** @returns `null` : cette bibliothèque ne les a pas, ou pas en entier. */
export function readHourGuides(library: Library | null): HourGuides | null {
  const document = library?.readDocument('office/hours') ?? null;
  if (document === null) return null;
  try {
    return parseHourGuides(document);
  } catch (error) {
    if (error instanceof FieldError) return null;
    throw error;
  }
}
