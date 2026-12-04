/**
 * Tri du contenu : règles d'exclusion de divinum-officium.json (ADR 0007, section 4).
 *
 * - `files` : un fichier entier, « domaine/chemin » strictement égal ;
 * - `sectionNames` : un nom de section strictement égal, casse comprise, dans tous les fichiers ;
 * - `sections` : une section d'un fichier, toutes variantes comprises.
 *
 * Priorité : `file`, puis `sectionName`, puis `section`. Une ligne est comptée une fois, sous la
 * première règle qui la vise. Une exclusion retire une ligne de la base, pas un contenu : un fichier
 * exclu reste lisible par les renvois des autres fichiers.
 */
import type { TextDomain } from '@vigilia/content-schema';
import type { ContentExclusions } from './divinum-officium.ts';

export type { ContentExclusions } from './divinum-officium.ts';

/** Désigne une section d'un fichier de Divinum Officium, toutes langues et variantes confondues. */
export type SectionKey = { domain: TextDomain; file: string; section: string };

/** Genre de règle, dans l'ordre de priorité. */
export type ExclusionKind = 'file' | 'sectionName' | 'section';

/** Genres de règle, dans l'ordre de priorité. */
export const EXCLUSION_KINDS: readonly ExclusionKind[] = ['file', 'sectionName', 'section'];

/**
 * Règle qui vise une section : son genre, sa raison, et l'élément de règle
 * (« missa/Ordo/OrdoN », « Comment », « horas/Sancti/04-23 [Lectio94] »).
 */
export type ExclusionMatch = { kind: ExclusionKind; reason: string; element: string };

/** Un élément de règle : chaque chemin de `files`, chaque nom, chaque section. */
export type ExclusionElement = { kind: ExclusionKind; element: string; reason: string };

/**
 * Décrit un élément de la règle `sections` : « horas/Sancti/04-23 [Lectio94] ».
 * @param path Chemin « domaine/fichier ».
 * @param section Nom de section.
 */
export function describeSectionElement(path: string, section: string): string {
  return `${path} [${section}]`;
}

type CompiledExclusions = {
  files: Map<string, string>;
  sectionNames: Map<string, string>;
  sections: Map<string, Map<string, string>>;
};

const compiledExclusions = new WeakMap<ContentExclusions, CompiledExclusions>();

function compileExclusions(exclusions: ContentExclusions): CompiledExclusions {
  const cached = compiledExclusions.get(exclusions);
  if (cached) return cached;
  const compiled: CompiledExclusions = { files: new Map(), sectionNames: new Map(), sections: new Map() };
  for (const group of exclusions.files) {
    for (const path of group.paths) if (!compiled.files.has(path)) compiled.files.set(path, group.reason);
  }
  for (const group of exclusions.sectionNames) {
    for (const name of group.names) {
      if (!compiled.sectionNames.has(name)) compiled.sectionNames.set(name, group.reason);
    }
  }
  for (const entry of exclusions.sections) {
    const sectionsOfFile = compiled.sections.get(entry.path) ?? new Map<string, string>();
    if (!sectionsOfFile.has(entry.section)) sectionsOfFile.set(entry.section, entry.reason);
    compiled.sections.set(entry.path, sectionsOfFile);
  }
  compiledExclusions.set(exclusions, compiled);
  return compiled;
}

/**
 * Cherche la première règle qui vise une section (`file`, puis `sectionName`, puis `section`).
 * Égalité stricte, sensible à la casse : « Comment » ne vise ni « comment », ni
 * « Aproniani-Commentariensis », ni le fichier « Psalterium/Comment ».
 * @param exclusions Règles lues dans divinum-officium.json.
 * @param key Domaine, fichier (sans « .txt », avec « / ») et nom de section.
 * @returns La règle, ou `null` si la section est gardée.
 */
export function matchExclusionRule(exclusions: ContentExclusions, key: SectionKey): ExclusionMatch | null {
  const compiled = compileExclusions(exclusions);
  const path = `${key.domain}/${key.file}`;
  const fileReason = compiled.files.get(path);
  if (fileReason !== undefined) return { kind: 'file', reason: fileReason, element: path };
  const sectionNameReason = compiled.sectionNames.get(key.section);
  if (sectionNameReason !== undefined) {
    return { kind: 'sectionName', reason: sectionNameReason, element: key.section };
  }
  const sectionReason = compiled.sections.get(path)?.get(key.section);
  if (sectionReason !== undefined) {
    return { kind: 'section', reason: sectionReason, element: describeSectionElement(path, key.section) };
  }
  return null;
}

/**
 * Tous les éléments de règle, dans l'ordre du fichier.
 * @param exclusions Règles lues dans divinum-officium.json.
 */
export function listExclusionElements(exclusions: ContentExclusions): ExclusionElement[] {
  return [
    ...exclusions.files.flatMap((group) =>
      group.paths.map((path) => ({ kind: 'file' as const, element: path, reason: group.reason })),
    ),
    ...exclusions.sectionNames.flatMap((group) =>
      group.names.map((name) => ({ kind: 'sectionName' as const, element: name, reason: group.reason })),
    ),
    ...exclusions.sections.map((entry) => ({
      kind: 'section' as const,
      element: describeSectionElement(entry.path, entry.section),
      reason: entry.reason,
    })),
  ];
}

/** Clé d'un élément de règle, pour les comptes. */
function describeElementKey(kind: ExclusionKind, element: string): string {
  return `${kind}\u0000${element}`;
}

/**
 * Compte les lignes écartées par chaque élément de règle, pour prouver que chacun sert.
 */
export class ExclusionCounter {
  private readonly countsByElement = new Map<string, number>();
  private readonly exclusions: ContentExclusions;

  /** @param exclusions Règles lues dans divinum-officium.json : leurs éléments sont comptés. */
  constructor(exclusions: ContentExclusions) {
    this.exclusions = exclusions;
  }

  /**
   * Note une ligne écartée par une règle.
   * @param match Règle qui a écarté la ligne (`matchExclusionRule`).
   */
  record(match: ExclusionMatch): void {
    const key = describeElementKey(match.kind, match.element);
    this.countsByElement.set(key, (this.countsByElement.get(key) ?? 0) + 1);
  }

  /**
   * Lignes écartées par un élément de règle.
   * @param kind Genre de règle.
   * @param element Élément de règle (chemin, nom ou section).
   */
  countElement(kind: ExclusionKind, element: string): number {
    return this.countsByElement.get(describeElementKey(kind, element)) ?? 0;
  }

  /** Éléments de règle qui n'ont écarté aucune ligne. */
  listIneffectiveElements(): ExclusionElement[] {
    return listExclusionElements(this.exclusions).filter(
      (element) => this.countElement(element.kind, element.element) === 0,
    );
  }
}

/**
 * Message d'échec pour des éléments de règle sans effet.
 * @param elements Éléments qui n'ont écarté aucune ligne (`listIneffectiveElements`).
 * @returns `null` si chaque élément a écarté au moins une ligne.
 */
export function describeIneffectiveExclusions(elements: ExclusionElement[]): string | null {
  if (elements.length === 0) return null;
  const labels: Record<ExclusionKind, string> = {
    file: 'fichier',
    sectionName: 'nom de section',
    section: 'section',
  };
  const listed = elements.map((element) => `${labels[element.kind]} « ${element.element} »`).join(' ; ');
  return (
    `Exclusion sans effet : ${listed} (faute de frappe, règle redondante, ou commit de Divinum Officium changé ?). ` +
    'Chaque élément de règle de divinum-officium.json doit écarter au moins une ligne.'
  );
}
