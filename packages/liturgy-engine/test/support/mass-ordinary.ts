// Ordinaire au fil sur un instantané de test (phase 3) : un Ordo de remplissage, avec la forme du vrai
// (titres, crochets, appels, « _ »), des prières de remplissage, et la messe composée des deux façons.
// Aucun texte liturgique.
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { composeMass, type ComposedMass } from '../../src/mass/compose-mass.ts';
import { planMass, type MassPlan } from '../../src/mass/mass-plan.ts';
import { composeOrdinary } from '../../src/mass/ordinary/compose-ordinary.ts';
import { assembleOrdinaryScript, type OrdinaryScript } from '../../src/mass/ordinary/ordinary-script.ts';
import type {
  ComposedOrdinary,
  MassOmission,
  MassPart,
  MassPartKey,
  MassTextPiece,
} from '../../src/mass/ordinary/ordinary-types.ts';
import { parseEngineSettings, type EngineSettingsInput } from '../../src/settings.ts';
import { createTestCalendarData, type TestCalendarInput, type TestHeader } from './calendar-data.ts';
import { CLASS_COMMENT, officeHeaders } from './liturgical-day.ts';
import { PREFATIONES_SECTIONS } from './mass-plan.ts';
import { createTestTextLookup, missaSections, PRAYERS } from './mass-texts.ts';

/** Ordo de remplissage : un paragraphe par ligne du tableau, une ligne vide entre deux paragraphes. */
const ORDO_PARAGRAPHS: readonly (readonly string[])[] = [
  ['&Vidiaquam'],
  ['# Incipit', '!Rubrica incipit'],
  ['!*D ', '!Nota defunctorum'],
  ['S. Antiphona ficta', '!*&Introibo', 'S. Psalmus fictus'],
  ['v. Confessio ficta'],
  ['!*S ', '# Incensatio', 'v. Fumus fictus'],
  ['# Introitus', '&introitus'],
  ['# Kyrie', 'S. Clamor fictus'],
  ['!! Gloria', '!*&GloriaM', 'v. Hymnus fictus'],
  ['#Oratio', '&DominusVobiscum', '!Rubrica collectæ', '&collect'],
  ['# Lectio', '&lectio'],
  ['# Graduale', '&graduale'],
  ['!*SnD', '# Evangelium', 'D. Forma sollemnis', '&evangelium', '!Post formam sollemnem'],
  ['!*RnD', '# Evangelium', 'v. Forma lecta', '&evangelium'],
  ['!*D ', '# Evangelium', 'v. Forma defunctorum', '&evangelium'],
  ['# Credo', '!*&Credo', 'v. Symbolum fictum'],
  ['# Offertorium', '!Rubrica offertorii', '&offertorium'],
  ['v. Oblatio ficta'],
  ['!*S', '# Incensatio', 'v. Fumus offertorii'],
  ['v. Lavabo fictum', '!*nD', '&Gloria'],
  ['S. Orate ficti', '_', '!!Secreta', '&secreta'],
  ['# Præfatio', 'V. Sursum ficta', '_', '&prefatio', '_', 'v. Sanctus fictus'],
  ['# Canon', 'v. Te fictum N.p et N.b'],
  ['&communicantes', 'et ficti apostoli'],
  ['(Rubrica ficta:)', 'v. Hanc fictam', '&hancigitur', 'quæsumus ficti'],
  ['!!!VERBA FICTA', '!Post verba'],
  ['# Preparatio Communionis ', 'v. Oratio ficta'],
  ['!*nD', 'v. Agnus primus', 'v. Agnus secundus', 'v. Agnus tertius', '!&AgnusHook'],
  ['!*D', 'v. Agnus defunctorum'],
  ['!Ante pacem', '!*&CheckQuiDixisti', 'v. Oratio pacis'],
  ['!*&CheckPax', 'v. Osculum fictum'],
  ['&Communio_Populi', 'wait16'],
  ['# Communio', '&communio'],
  ['# Postcommunio', '&postcommunio'],
  ['# Conclusio', 'S. Salutatio ficta'],
  ['&itemissaest'],
  ['!*&placeattibi', 'v. Placeat fictum'],
  ['!*&CheckBlessing', 'v. Benedictio ficta'],
  ['!*&CheckUltimaEv', 'V. Ante ultimum', '&Ultimaev', '!Post ultimum'],
  ['!*R', '# Orationes Leonis XIII', 'S. Preces fictæ', '_', 'O. Finis fictus'],
];

/** Lignes de l'Ordo de remplissage. */
export const TEST_ORDO: readonly string[] = ORDO_PARAGRAPHS.flatMap((paragraph, index) =>
  index === 0 ? paragraph : ['', ...paragraph],
);

/**
 * Numéro, compté depuis 1, de la première ligne égale à `line`.
 * @throws Error si l'Ordo de remplissage ne l'a pas.
 */
export function findOrdoLine(line: string): number {
  const index = TEST_ORDO.indexOf(line);
  if (index === -1) throw new Error(`Ordo de remplissage : pas de ligne « ${line} ».`);
  return index + 1;
}

/** Prières de remplissage, en plus de celles des propres. */
const ORDINARY_PRAYERS = missaSections('Ordo/Prayers', {
  Gloria: 'V. Doxologia ficta\nR. Responsum fictum',
  Requiem: 'V. Requies ficta\nR. Lux ficta',
  'Per Dominum': 'r. Per fictum\nR. Finis',
  'Gloria tibi': 'R. Gloria ficta',
  'Laus tibi': 'R. Laus ficta',
  'Deo gratias': 'R. Gratias fictas',
  'Pater noster': 'v. Pater fictus',
  'Ultima Evangelium': 'V. Initium fictum\n!Fict. 1, 1\nTextus ultimus',
  IteMissa: ['Ite', 'Ite alleluia', 'Benedicamus', 'Requiescant']
    .flatMap((name) => [`V. ${name} fictum`, `R. Responsum ${name}`])
    .join('\n'),
});

/** Préfaces et inserts du canon, chacun avec son nom : on voit lequel est pris. */
const PREFACES = PREFATIONES_SECTIONS.map((section): TestHeader => ({
  domain: 'missa',
  file: 'Ordo/Prefationes',
  section,
  text: `v. Textus ${section}`,
}));

const ORDO_HEADER: TestHeader = {
  domain: 'missa',
  file: 'Ordo/Ordo',
  section: '__preamble',
  text: TEST_ORDO.join('\n'),
};

/** Textes communs : Ordo, prières, préfaces. */
export const ORDINARY_HEADERS: readonly TestHeader[] = [
  ORDO_HEADER,
  ...PRAYERS,
  ...ORDINARY_PRAYERS,
  ...PREFACES,
];

/** Propres de remplissage d'un formulaire. */
export const TEST_PROPERS: Readonly<Record<string, string>> = {
  Introitus: '!Ps 1:1\nv. Introitus fictus\n&Gloria\nv. Introitus fictus',
  Oratio: 'Collecta ficta\n$Per Dominum',
  Lectio: 'Lectio ficta',
  Graduale: 'Graduale fictum (Allelúja, allelúja)',
  Evangelium: 'Evangelium fictum',
  Offertorium: 'Offertorium fictum',
  Secreta: 'Secreta ficta\n$Per Dominum',
  Communio: 'Communio ficta',
  Postcommunio: 'Postcommunio ficta\n$Per Dominum',
};

/** Jour de test : la date, le formulaire, sa règle, ses sections. */
export type TestMassDay = {
  readonly date?: string;
  readonly file?: string;
  readonly rank?: string;
  readonly rule?: string;
  /** Sections ajoutées aux propres de remplissage, ou qui les remplacent. */
  readonly sections?: Readonly<Record<string, string>>;
  readonly headers?: readonly TestHeader[];
  /** Textes communs : les ôter ou les changer (texte absent). */
  readonly common?: readonly TestHeader[];
};

/** Fête du 7 juillet : ni temps de la Passion, ni octave. */
export const TEST_FEAST = { date: '2026-07-07', file: 'Sancti/07-07', rank: 'S. Ficti;;Duplex;;3' } as const;

/** Instantané du calendrier d'un jour de test ; un formulaire du temporal n'a pas d'entrée fixe. */
function describeInput(day: TestMassDay): TestCalendarInput & { readonly headers: readonly TestHeader[] } {
  const file = day.file ?? TEST_FEAST.file;
  const headers = [
    ...(day.common ?? ORDINARY_HEADERS),
    ...officeHeaders(file, day.rank ?? TEST_FEAST.rank, day.rule ?? ''),
    ...missaSections(file, { ...TEST_PROPERS, ...day.sections }),
    ...(day.headers ?? []),
  ];
  const monthDay = /^Sancti\/(\d\d-\d\d)/.exec(file)?.[1];
  return { headers, fixedEntries: monthDay === undefined ? [] : [{ monthDay, file }] };
}

/** Une messe de test, composée des deux façons. */
export type TestOrdinary = {
  readonly plan: MassPlan;
  /** Propres seuls, sans rubriques (`composeMass` par défaut). */
  readonly mass: ComposedMass;
  readonly ordinary: ComposedOrdinary;
  readonly script: OrdinaryScript;
};

/**
 * Compose l'ordinaire d'un jour de test.
 * @param day Jour, formulaire et textes.
 * @param settings Politique (`divinum-officium` par défaut), options imposées, noms.
 * @param massNumber Numéro de la messe (1 par défaut).
 */
export function composeTestOrdinary(
  day: TestMassDay = {},
  settings: EngineSettingsInput = {},
  massNumber = 1,
): TestOrdinary {
  const input = describeInput(day);
  const data = createTestCalendarData({ ...input, comment: CLASS_COMMENT });
  const texts = createTestTextLookup(input.headers);
  const engineSettings = parseEngineSettings({ policy: 'divinum-officium', ...settings });
  const plan = planMass(parseCivilDate(day.date ?? TEST_FEAST.date), data, engineSettings);
  return {
    plan,
    mass: composeMass(plan, massNumber, data, texts, engineSettings),
    ordinary: composeOrdinary(plan, massNumber, data, texts, engineSettings),
    script: assembleOrdinaryScript(plan, massNumber, data, texts, engineSettings),
  };
}

/**
 * Une partie de la messe.
 * @throws Error si la messe ne l'a pas.
 */
export function readPart({ ordinary }: TestOrdinary, key: MassPartKey): MassPart {
  const part = ordinary.parts.find((candidate) => candidate.key === key);
  if (part === undefined) throw new Error(`Pas de partie « ${key} ».`);
  return part;
}

/** Morceaux d'une partie, dans l'ordre. */
export function listPieces(composed: TestOrdinary, key: MassPartKey): MassTextPiece[] {
  const items = readPart(composed, key).blocks.flatMap((block) => block.items);
  return items.filter((item): item is MassTextPiece => item.kind === 'text');
}

/** Textes d'une partie, dans l'ordre. */
export const listPieceTexts = (composed: TestOrdinary, key: MassPartKey): string[] =>
  listPieces(composed, key).map((piece) => piece.text);

/** Omissions d'une partie, la sienne et celles de ses paragraphes : « ce qui est omis : raison ». */
export function listOmissions(composed: TestOrdinary, key: MassPartKey): string[] {
  const { omission, blocks } = readPart(composed, key);
  const inside = blocks.flatMap((block) => block.items).filter((item) => item.kind === 'omission');
  const omissions: readonly MassOmission[] = omission === null ? inside : [omission, ...inside];
  return omissions.map(({ item, reason, codeNumbers }) => [`${item} : ${reason}`, ...codeNumbers].join(', '));
}
