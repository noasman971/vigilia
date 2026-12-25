/** Heure factice : la forme que rend le moteur, avec des textes qui ne sont d'aucun livre. */
import type {
  HourAbsence,
  HourItem,
  HourOmission,
  HourPart,
  HourPartKey,
  HourPsalmPiece,
  HourTextPiece,
  HourTextSource,
} from '@vigilia/liturgy-engine';
import { buildHourPage } from '../../../src/screens/office/hour-page.ts';
import { NO_TEXTS, SETTINGS } from '../mass/mass-fixtures.ts';

const source = (section: string): HourTextSource => ({
  ...{ domain: 'horas', file: 'Psalterium/Test', section, variantCondition: '', lines: null },
  provenance: 'psalter',
});

export const piece = (text: string, options: Partial<HourTextPiece> = {}): HourTextPiece => ({
  ...{ kind: 'text', text, token: null, parentheses: 'rubric', sources: [source('Text')] },
  ...options,
});

export const psalm = (text: string, options: Partial<HourPsalmPiece> = {}): HourPsalmPiece => ({
  ...{ kind: 'psalm', text, doxology: 'gloria', heading: null, resumesAntiphon: false },
  psalm: { number: 4, from: null, to: null },
  sources: [source('Psalm4')],
  ...options,
});

/** Appel qui ne se dit pas. */
export const omission = (token: string | null, notice: string | null = null): HourOmission => ({
  ...{ kind: 'omission', part: 'psalmody', reason: 'office', codeNumbers: [] },
  ...{ token, notice },
});

export const ABSENCE: HourAbsence = { kind: 'absence', file: 'Psalterium/Test', section: 'Absent' };

export const hourPart = (
  key: HourPartKey,
  items: readonly HourItem[],
  options: Partial<HourPart> = {},
): HourPart => ({
  ...{ key, title: null, omission: null, isAssembled: true },
  blocks: [{ title: null, items }],
  ...options,
});

/** Partie entière qui ne se dit pas ce jour-là. */
export const omittedPart = (key: HourPartKey): HourPart =>
  hourPart(key, [], { blocks: [], omission: { ...omission(null), part: key } });

/** Page de Complies, faite de ces parties. */
export const buildPage = (parts: readonly HourPart[], settings = SETTINGS) =>
  buildHourPage({ parts }, 'compline', NO_TEXTS, settings);
