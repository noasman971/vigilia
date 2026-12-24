// Heures factices de l'oracle : aucun texte liturgique, des noms de fichiers et des textes inventés.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { listMonthDates } from '../../src/liturgy/hours-command.ts';
import {
  ORACLE_HOURS_SCHEMA_VERSION,
  ORACLE_HOUR_NAMES,
  type HoursTemplateState,
  type OracleHour,
  type OracleHourContent,
  type OracleHourState,
} from '../../src/liturgy/hours-line.ts';
import {
  listKeptOutputs,
  readHoursManifest,
  writeHoursManifest,
  type HoursCacheKey,
  type HoursManifestOutput,
} from '../../src/liturgy/hours-manifest.ts';
import { describeHoursFileName } from '../../src/liturgy/hours-paths.ts';
import { HOURS_ZERO_DIAGNOSTICS } from '../../src/liturgy/hours-run.ts';
import { HOURS_TEMPLATE_NAMES } from '../../src/liturgy/hours-template.ts';
import { computeFileSha256Label } from '../../src/liturgy/oracle-fingerprints.ts';
import { computeShortFingerprint } from '../../src/liturgy/ordinary-output.ts';

/** Vert, dans les mots de Divinum Officium. */
export const FAKE_COLOR = 'green';

/** Commit inventé. */
export const FAKE_COMMIT = 'a'.repeat(40);

/** État inventé, le même que `createOfficeLine` (`oracle-fixtures.ts`) pour les champs communs, sauf la couleur. */
export function createHourState(overrides: Partial<OracleHourState> = {}): OracleHourState {
  return {
    winner: 'Sancti/99-01.txt',
    rank: '5',
    rankLine: 'Titulus fictus;;Duplex;;5;;ex C99',
    title: 'Titulus fictus',
    classLabel: 'II. classis',
    color: FAKE_COLOR,
    commune: 'Commune/C99.txt',
    communeType: 'ex',
    week: 'Pent99',
    temporal: 'Pent99-3',
    dayOfWeek: 3,
    monthWeek: null,
    side: 2,
    concurrent: null,
    concurrentSide: 0,
    commemorated: null,
    scripture: null,
    laudesScheme: 1,
    duplex: 3,
    rule: ['ex C99;', '9 lectiones'],
    ...overrides,
  };
}

/** Contenu vide, sauf ce que le test donne. */
export function createHourContent(overrides: Partial<OracleHourContent> = {}): OracleHourContent {
  return {
    invitatory: null,
    hymn: null,
    versicle: null,
    psalmody: null,
    chapter: null,
    versicleInPlaceOfChapter: null,
    shortResponsory: null,
    canticle: null,
    collect: null,
    commonConclusion: null,
    martyrology: null,
    shortLesson: null,
    finalAntiphon: null,
    absolutions: [],
    benedictions: [],
    preces: [],
    nocturns: [],
    lessons: [],
    ...overrides,
  };
}

/** Une heure factice : Laudes d'une mémoire, sauf ce que le test donne. */
export function createHour(overrides: Partial<OracleHour> = {}): OracleHour {
  return {
    date: '2026-02-03',
    hour: 'Laudes',
    template: 'scaffold',
    isSpecial: false,
    state: createHourState(),
    commemorations: [
      { key: '8901', source: 'getcommemoratio:Sancti/99-01t.txt', text: 'Commemoratio ficta.' },
    ],
    content: createHourContent({ psalmody: 'Antiphona ficta.', collect: 'Collecta ficta.' }),
    sections: [
      {
        label: 'Pars ficta',
        comment: null,
        script: 'Linea ficta.\n&voca',
        display: 'Linea ficta.\nTextus.',
        calls: [{ call: '&voca', text: 'Textus.' }],
      },
    ],
    error: null,
    ...overrides,
  };
}

/** Lignes que le script écrirait : chaque texte défini une fois, avant d'être cité. */
export function serializeHours(hours: readonly OracleHour[]): string[] {
  const known = new Set<string>();
  return hours.flatMap((hour) => {
    const lines: string[] = [];
    const cite = (text: string | null): string | null => {
      if (text === null) return null;
      const define = computeShortFingerprint(text);
      if (!known.has(define))
        lines.push(JSON.stringify({ define, schema: ORACLE_HOURS_SCHEMA_VERSION, text }));
      known.add(define);
      return define;
    };
    const { content } = hour;
    const line = {
      ...hour,
      schema: ORACLE_HOURS_SCHEMA_VERSION,
      commemorations: hour.commemorations?.map((item) => ({ ...item, text: cite(item.text) })) ?? null,
      content: {
        ...Object.fromEntries(
          Object.entries(content).map(([part, value]) => [
            part,
            typeof value === 'string' ? cite(value) : value,
          ]),
        ),
        absolutions: content.absolutions.map(cite),
        benedictions: content.benedictions.map(cite),
        preces: content.preces.map(cite),
        nocturns: content.nocturns.map((item) => ({
          psalmody: cite(item.psalmody),
          versicle: cite(item.versicle),
        })),
        lessons: content.lessons.map((item) => ({
          ...item,
          lesson: cite(item.lesson),
          responsory: cite(item.responsory),
        })),
      },
      sections: hour.sections.map((section) => ({
        ...section,
        script: cite(section.script),
        display: cite(section.display),
        calls: section.calls.map(({ call, text }) => ({ call, text: cite(text) })),
      })),
    };
    return [...lines, JSON.stringify(line)];
  });
}

/** Les huit heures de chaque jour d'un mois ; `change` modifie une heure. */
export function createMonth(
  month: string,
  change: (hour: OracleHour) => OracleHour = (hour) => hour,
): OracleHour[] {
  return listMonthDates(month).flatMap((date) =>
    ORACLE_HOUR_NAMES.map((name) => {
      const isEvening = name === 'Vespera' || name === 'Completorium';
      const base = createHour({ date, hour: name, state: createHourState({ side: isEvening ? 3 : 2 }) });
      const says = name === 'Laudes' || name === 'Vespera';
      return change(says ? base : { ...base, commemorations: null, content: createHourContent() });
    }),
  );
}

/** Clé de cache inventée ; `state` : gabarits présents ou non. */
export function createHoursCacheKey(state: HoursTemplateState = 'scaffold'): HoursCacheKey {
  const fingerprint = state === 'scaffold' ? null : `sha256:${'b'.repeat(64)}`;
  return {
    divinumOfficiumCommit: FAKE_COMMIT,
    sparseCheckoutPatterns: ['/web/www/horas/Latin/'],
    scripts: { 'perl/fake.pl': `sha256:${'c'.repeat(64)}` },
    perlVersion: 'v5.38.2',
    platform: 'win32-x64',
    template: {
      state,
      files: Object.fromEntries(
        HOURS_TEMPLATE_NAMES.map((name) => [name, fingerprint]),
      ) as HoursCacheKey['template']['files'],
    },
  };
}

/** Diagnostics d'une sortie sans défaut. */
export function createHoursDiagnostics(units: number): HoursManifestOutput['diagnostics'] {
  return { ...Object.fromEntries(HOURS_ZERO_DIAGNOSTICS.map((name) => [name, 0])), units };
}

/** Écrit un mois et l'ajoute au manifeste, comme le lanceur. */
export function writeMonth(
  directory: string,
  month: string,
  hours: readonly OracleHour[],
  cacheKey: HoursCacheKey = createHoursCacheKey(),
): void {
  const fileName = describeHoursFileName(month);
  const path = join(directory, fileName);
  writeFileSync(path, `${serializeHours(hours).join('\n')}\n`);
  const output = {
    month,
    sha256: computeFileSha256Label(path),
    hourCount: hours.length,
    diagnostics: createHoursDiagnostics(hours.length),
  };
  const kept = listKeptOutputs(readHoursManifest(directory), cacheKey);
  writeHoursManifest(directory, cacheKey, { ...kept, [fileName]: output });
}
