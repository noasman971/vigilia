// Lignes factices de l'oracle : aucun texte liturgique, des noms de fichiers et des titres inventés.
import type {
  MassDayLine,
  OfficeDayLine,
  OrdinaryOutputLine,
  ProperLine,
} from '../../src/liturgy/oracle-line.ts';
import { computeShortFingerprint } from '../../src/liturgy/ordinary-output.ts';

/** Champs communs, inventés. */
function createDayFields(date: string) {
  return {
    schema: 2 as const,
    date,
    winner: 'Sancti/99-01.txt',
    rank: '5',
    rankLine: 'Titulus fictus;;Duplex;;5;;ex C99',
    classLabel: 'II. classis',
    title: 'Titulus fictus',
    color: 'white',
    commune: 'Commune/C99.txt',
    communeType: 'ex',
    week: 'Pent99',
    temporal: 'Pent99-3',
    dayOfWeek: 3,
    rule: ['ex C99;', '9 lectiones'],
    error: null,
  };
}

/** Une ligne de l'office, factice. */
export function createOfficeLine(date: string, overrides: Partial<OfficeDayLine> = {}): OfficeDayLine {
  return {
    ...createDayFields(date),
    domain: 'horas',
    massNumber: null,
    commemorations: [{ key: '8901', source: 'getcommemoratio:Sancti/99-01t.txt' }],
    ...overrides,
  };
}

/** Une ligne de la messe, factice. */
export function createMassLine(date: string, overrides: Partial<MassDayLine> = {}): MassDayLine {
  return {
    ...createDayFields(date),
    domain: 'missa',
    massNumber: 1,
    massCount: 1,
    massChoice: null,
    commemorations: [{ key: '1001', source: 'Sancti/99-01t.txt', code: 2 }],
    gloria: true,
    credo: false,
    isFullText: false,
    preface: 'Communis',
    communicantes: 'C-common1962',
    hancIgitur: null,
    dismissal: 'ite',
    lastGospel: 'Initium',
    coronatio: false,
    ...overrides,
  };
}

/** Une ligne des propres, factice (texte de remplissage). */
export function createProperLine(date: string, overrides: Partial<ProperLine> = {}): ProperLine {
  return {
    schema: 2,
    date,
    domain: 'missa',
    massNumber: 1,
    section: 'Introitus',
    winner: 'Sancti/99-01.txt',
    text: 'Textus primus.',
    source: {
      function: 'introitus',
      items: [{ type: 'Introitus', branch: 'winner', file: 'Sancti/99-01', section: 'Introitus' }],
    },
    error: null,
    ...overrides,
  };
}

/** Ordinaire factice d'une messe, en clair. */
export type FixtureOrdinary = {
  date: string;
  massNumber?: number;
  script: string;
  calls: Record<string, string>;
  finalText?: string[];
};

/**
 * Lignes de la sortie `ordinary`, dans l'ordre de Perl : définitions avant la première ligne qui les cite,
 * prières, puis messes.
 */
export function createOrdinaryLines(
  prayers: Record<string, string>,
  masses: readonly FixtureOrdinary[],
): OrdinaryOutputLine[] {
  const lines: OrdinaryOutputLine[] = [];
  const known = new Set<string>();
  const define = (text: string): string => {
    const fingerprint = computeShortFingerprint(text);
    if (!known.has(fingerprint)) lines.push({ schema: 3, define: fingerprint, text });
    known.add(fingerprint);
    return fingerprint;
  };
  const defineAll = (texts: Record<string, string>) =>
    Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, define(text)]));
  const defined = defineAll(prayers);
  lines.push({ schema: 3, prayers: defined });
  for (const { date, massNumber = 1, script, calls, finalText } of masses) {
    const line = {
      schema: 3 as const,
      date,
      domain: 'missa' as const,
      massNumber,
      winner: 'Sancti/99-01.txt',
    };
    const texts = { script: define(script), calls: defineAll(calls) };
    const units = finalText === undefined ? {} : { finalText: finalText.map(define) };
    lines.push({ ...line, ...texts, ...units, error: null });
  }
  return lines;
}

/** Une ligne JSON, clés triées comme JSON::PP canonique. */
export function toCanonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).sort(([left], [right]) => (left < right ? -1 : 1));
  return Object.fromEntries(entries.map(([key, item]) => [key, sortKeys(item)]));
}
