// Instantané du calendrier en mémoire pour les tests du moteur (ADR 0008, section 3.4). Le moteur ne
// dépend pas de content-reader, même en test : la clé des en-têtes vient de makeCalendarHeadersKey
// (src). Valeurs de remplissage (« Titulus primus »…), aucun texte liturgique.
import type {
  CalendarData,
  FileHeaders,
  FixedCalendarEntry,
  StoredVariant,
  TextDomain,
} from '@vigilia/content-schema';
import { makeCalendarHeadersKey } from '../../src/data/office-header.ts';
import { createExplanationRecorder } from '../../src/explanation/explanation-step.ts';
import type { DecisionContext } from '../../src/rubric-decisions/apply-decision.ts';
import type { EngineSettings, RubricPolicyId } from '../../src/settings.ts';

/** Une section d'en-tête en mémoire. */
export type TestHeader = {
  readonly domain: TextDomain;
  readonly file: string;
  readonly section: string;
  readonly text: string;
  readonly condition?: string;
  readonly isDayDependent?: boolean;
};

/** Une entrée du calendrier en mémoire. */
export type TestCalendarEntry = {
  readonly monthDay: string;
  readonly file: string;
  readonly position?: number;
};

/** Ce qu'il faut pour un instantané de test. */
export type TestCalendarInput = {
  readonly headers?: readonly TestHeader[];
  readonly fixedEntries?: readonly TestCalendarEntry[];
  readonly temporalSubstitutions?: readonly (readonly [string, string])[];
  /** Sections de `Psalterium/Comment` (`Hebdomadae`, `Menses`). */
  readonly comment?: Readonly<Record<string, string>>;
};

function toVariant(header: TestHeader): StoredVariant {
  return {
    variantCondition: header.condition ?? '',
    text: header.text,
    isDayDependent: header.isDayDependent ?? false,
  };
}

function buildHeaders(headers: readonly TestHeader[]): Map<string, FileHeaders> {
  const sectionsByKey = new Map<
    string,
    { domain: TextDomain; file: string; sections: Map<string, StoredVariant[]> }
  >();
  for (const header of headers) {
    const key = makeCalendarHeadersKey(header.domain, header.file);
    const entry = sectionsByKey.get(key) ?? { domain: header.domain, file: header.file, sections: new Map() };
    entry.sections.set(header.section, [...(entry.sections.get(header.section) ?? []), toVariant(header)]);
    sectionsByKey.set(key, entry);
  }
  return new Map(
    [...sectionsByKey].map(([key, entry]) => [
      key,
      {
        domain: entry.domain,
        file: entry.file,
        sections: entry.sections,
        sectionNames: [...entry.sections.keys()],
      },
    ]),
  );
}

function buildFixedEntries(entries: readonly TestCalendarEntry[]): Map<string, FixedCalendarEntry[]> {
  const byDay = new Map<string, FixedCalendarEntry[]>();
  for (const [index, entry] of entries.entries()) {
    const fixed: FixedCalendarEntry = {
      monthDay: entry.monthDay,
      position: entry.position ?? index,
      file: entry.file,
      title: 'Titulus',
      rank: '1',
      sourceId: 'test',
    };
    byDay.set(entry.monthDay, [...(byDay.get(entry.monthDay) ?? []), fixed]);
  }
  return byDay;
}

/**
 * Instantané de test.
 * @param input En-têtes, calendrier, remplacements, sections de `Psalterium/Comment`.
 */
export function createTestCalendarData(input: TestCalendarInput = {}): CalendarData {
  const comment = Object.entries(input.comment ?? {}).map(
    ([section, text]) => [section, [{ variantCondition: '', text, isDayDependent: false }]] as const,
  );
  return {
    schemaVersion: 2,
    contentFingerprint: `sha256:${'0'.repeat(64)}`,
    fixedEntries: buildFixedEntries(input.fixedEntries ?? []),
    temporalSubstitutions: new Map(input.temporalSubstitutions ?? []),
    headers: buildHeaders(input.headers ?? []),
    commentSections: new Map(comment),
  };
}

/**
 * En-têtes [Rank] d'un fichier dans les deux domaines.
 * @param file Fichier.
 * @param rank Ligne de [Rank].
 * @param domains Domaines (les deux par défaut).
 */
export function rankHeaders(
  file: string,
  rank: string,
  domains: readonly TextDomain[] = ['horas', 'missa'],
): TestHeader[] {
  return domains.map((domain) => ({ domain, file, section: 'Rank', text: rank }));
}

/**
 * Réglages et carnet d'un calcul.
 * @param policy Politique.
 * @param overrides Options imposées.
 */
export function createDecisionContext(
  policy: RubricPolicyId = 'divinum-officium',
  overrides: EngineSettings['overrides'] = {},
): DecisionContext {
  return { settings: { policy, overrides }, recorder: createExplanationRecorder() };
}
