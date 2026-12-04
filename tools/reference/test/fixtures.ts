// Données factices communes aux tests de l'outil : aucun texte liturgique n'est recopié ici.
import type { ComparableText, ContentExclusions } from '@vigilia/content-builder';
import type { TextDomain } from '@vigilia/content-schema';
import type { ReferenceSection } from '../src/reference-dump.ts';

/** Exclusions vides. */
export const NO_EXCLUSIONS: ContentExclusions = { files: [], sectionNames: [], sections: [] };

/** Un texte de la base, latin, sans condition, par défaut. */
export function createText(
  overrides: Partial<ComparableText> & { file: string; section: string },
): ComparableText {
  return {
    domain: 'missa',
    variantCondition: '',
    language: 'la',
    position: 0,
    isDayDependent: false,
    content: 'Verba exempli.',
    sourceId: 'do-latin',
    isRenamedPreamble: false,
    ...overrides,
  };
}

/** Une section rendue par Divinum Officium. */
export function createReference(
  file: string,
  section: string,
  text = 'Verba exempli.',
  domain: TextDomain = 'missa',
): ReferenceSection {
  return { domain, file, section, text };
}
