/** Messe factice : la forme que rend le moteur, avec des textes qui ne sont d'aucun livre. */
import { createMemoryTextLookup } from '@vigilia/content-reader';
import type {
  ComposedOrdinary,
  MassBlock,
  MassOmission,
  MassPart,
  MassPartKey,
  MassTextPiece,
  OmittedItem,
  OmissionReason,
} from '@vigilia/liturgy-engine';
import type { DisplaySettings } from '../../../src/prayer-text/display-blocks.ts';

/** Assez long pour une lettrine du propre, trop court pour celle de l'ordinaire. */
export const LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.';

export const SETTINGS: DisplaySettings = {
  showRubrics: true,
  showVerseNumbers: true,
  popeName: { accusative: '', ablative: '' },
  bishopName: { accusative: '', ablative: '' },
};

export const NO_TEXTS = createMemoryTextLookup([]);

/** Morceau de l'ordinaire. */
export const piece = (text: string, options: Partial<MassTextPiece> = {}): MassTextPiece => ({
  kind: 'text',
  nature: 'ordinary',
  text,
  token: null,
  parentheses: 'rubric',
  sources: [
    { domain: 'missa', file: 'Ordo/Ordo', section: '__preamble', variantCondition: '', lines: [1, 2] },
  ],
  isJoined: false,
  ...options,
});

/** Morceau du propre. */
export const proper = (text: string, options: Partial<MassTextPiece> = {}): MassTextPiece =>
  piece(text, {
    nature: 'proper',
    token: '&collect',
    parentheses: 'said',
    sources: [
      { domain: 'missa', file: 'Tempora/Test', section: 'Oratio', variantCondition: '', lines: null },
    ],
    ...options,
  });

export const omission = (item: OmittedItem, reason: OmissionReason = 'rule'): MassOmission => ({
  kind: 'omission',
  item,
  reason,
  codeNumbers: [],
});

export const paragraph = (...items: MassBlock['items']): MassBlock => ({ title: null, items });

export const part = (
  key: MassPartKey,
  blocks: readonly MassBlock[],
  options: Partial<MassPart> = {},
): MassPart => ({ key, title: null, nature: 'ordinary', blocks, omission: null, ...options });

export const omittedPart = (key: MassPartKey, reason: OmissionReason = 'plan'): MassPart =>
  part(key, [], { omission: omission('part', reason) });

export const mass = (
  parts: readonly MassPart[],
  options: Partial<ComposedOrdinary> = {},
): ComposedOrdinary => ({
  date: { year: 2026, month: 12, day: 23 },
  massNumber: 1,
  file: 'Tempora/Test',
  isFullText: false,
  parts,
  explanation: { steps: [], decisions: [] },
  ...options,
});
