/**
 * Données en mémoire, pour les tests sans base : mêmes règles que la lecture de la base
 * (`assembleCalendarData`), textes donnés dans « l'ordre de la base ».
 */
import { CONTENT_DATABASE_SCHEMA_VERSION, type TextDomain } from '@vigilia/content-schema/database-schema';
import type {
  CalendarData,
  FileId,
  FixedCalendarEntry,
  StoredVariant,
  TextLookup,
} from '@vigilia/content-schema/engine-data';
import {
  assembleCalendarData,
  CALENDAR_LANGUAGE,
  COMMENT_FILE,
  type SectionVariant,
} from './calendar-data.ts';

/** Un texte en mémoire. Les champs facultatifs prennent la valeur la plus courante de la base. */
export interface MemoryText {
  readonly domain: TextDomain;
  readonly file: FileId;
  readonly section: string;
  /** « la » par défaut. */
  readonly language?: string;
  /** « » par défaut : section sans condition. */
  readonly variantCondition?: string;
  readonly text: string;
  /** Faux par défaut. */
  readonly isDayDependent?: boolean;
}

/** Ce qu'il faut pour un instantané en mémoire. */
export interface MemoryCalendarInput {
  /** `CONTENT_DATABASE_SCHEMA_VERSION` par défaut. */
  readonly schemaVersion?: number;
  /** Empreinte factice par défaut (« sha256: » et 64 zéros). */
  readonly contentFingerprint?: string;
  readonly fixedEntries?: readonly FixedCalendarEntry[];
  /** Remplacements du temporal : fichier de base → fichier de 1960. */
  readonly temporalSubstitutions?: readonly (readonly [FileId, FileId])[];
  /** Textes, dans l'ordre de la base : les variantes d'une section gardent cet ordre. */
  readonly texts?: readonly MemoryText[];
}

/** Empreinte factice des données en mémoire. */
export const MEMORY_CONTENT_FINGERPRINT = `sha256:${'0'.repeat(64)}`;

function toSectionVariant(text: MemoryText): SectionVariant {
  const variant: StoredVariant = {
    variantCondition: text.variantCondition ?? '',
    text: text.text,
    isDayDependent: text.isDayDependent ?? false,
  };
  return { domain: text.domain, file: text.file, section: text.section, variant };
}

function describeMemoryText(text: MemoryText): string {
  const condition = text.variantCondition ?? '';
  return `${text.domain}/${text.file} [${text.section}]${condition === '' ? '' : ` (${condition})`}`;
}

/** Refuse deux textes de même clé, comme la contrainte `UNIQUE` de la base. */
function assertUniqueKeys(texts: readonly MemoryText[]): void {
  const keys = new Set<string>();
  for (const text of texts) {
    const key = JSON.stringify([
      text.domain,
      text.file,
      text.section,
      text.variantCondition ?? '',
      text.language ?? CALENDAR_LANGUAGE,
    ]);
    if (keys.has(key)) throw new Error(`Texte en double en mémoire : ${describeMemoryText(text)}.`);
    keys.add(key);
  }
}

/**
 * Crée un instantané du calendrier à partir de données en mémoire (tests).
 * @throws {Error} si deux textes ont la même clé.
 */
export function createMemoryCalendarData(input: MemoryCalendarInput): CalendarData {
  const texts = input.texts ?? [];
  assertUniqueKeys(texts);
  const latin = texts
    .filter((text) => (text.language ?? CALENDAR_LANGUAGE) === CALENDAR_LANGUAGE)
    .map(toSectionVariant);
  return assembleCalendarData({
    schemaVersion: input.schemaVersion ?? CONTENT_DATABASE_SCHEMA_VERSION,
    contentFingerprint: input.contentFingerprint ?? MEMORY_CONTENT_FINGERPRINT,
    fixedEntries: input.fixedEntries ?? [],
    temporalSubstitutions: input.temporalSubstitutions ?? [],
    sectionLists: latin.map((item) => ({ domain: item.domain, file: item.file, sections: [item.section] })),
    headerTexts: latin,
    commentTexts: latin.filter((item) => item.domain === 'horas' && item.file === COMMENT_FILE),
  });
}

/**
 * Crée une lecture des textes à partir de données en mémoire (tests).
 * @throws {Error} si deux textes ont la même clé.
 */
export function createMemoryTextLookup(texts: readonly MemoryText[]): TextLookup {
  assertUniqueKeys(texts);
  const variantsByKey = new Map<string, StoredVariant[]>();
  const latinFiles = new Set<string>();
  for (const text of texts) {
    const language = text.language ?? CALENDAR_LANGUAGE;
    const key = JSON.stringify([text.domain, text.file, text.section, language]);
    const variants = variantsByKey.get(key) ?? [];
    variants.push(toSectionVariant(text).variant);
    variantsByKey.set(key, variants);
    if (language === CALENDAR_LANGUAGE) latinFiles.add(JSON.stringify([text.domain, text.file]));
  }
  return {
    findVariants: (domain, file, section, language) =>
      variantsByKey.get(JSON.stringify([domain, file, section, language])) ?? [],
    hasFile: (domain, file) => latinFiles.has(JSON.stringify([domain, file])),
  };
}
