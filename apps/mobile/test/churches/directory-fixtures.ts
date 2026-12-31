// Annuaires inventés : aucune église vraie, aucun horaire vrai.
import { readChurchDirectory, type ChurchDirectory } from '../../src/churches/church-directory.ts';
import type { ConfessioUpdate } from '../../src/churches/confessio-update.ts';
import type {
  Church,
  ChurchTile,
  ConfessioDocument,
  HourRule,
  QuietTile,
  TraditionalDocument,
} from '../../src/churches/church-types.ts';
import type { Library } from '../../src/library/library-types.ts';

/** Un lundi, à midi en France. */
export const NOW = new Date('2026-12-28T11:00:00Z');
export const RELEASE = '2026-12-28';
export const PLACE = { name: 'Bourg-Inventé', lat: 48, lon: 2 };
/** Tous les jours de 17 h à 18 h. */
export const EVERY_EVENING: HourRule = [127, 1020, 1080];

/** Point à tant de kilomètres au nord du lieu. */
export const goNorth = (kilometres: number): number => PLACE.lat + kilometres / 111.195;

export const uuid = (digit: string): string => `${digit.repeat(8)}-aaaa-4aaa-8aaa-${digit.repeat(12)}`;

type ConfessioEntry = ConfessioDocument['e'][number];
type ConfessioFields = Partial<
  Pick<Church, 'name' | 'lat' | 'url'> & { sentences: number[]; dates: number[]; site: number }
>;

export const confessio = (id: string, fields: ConfessioFields = {}): ConfessioEntry => {
  const {
    name = 'Église inventée',
    lat = PLACE.lat,
    url = '',
    sentences = [],
    dates = [],
    site = 0,
  } = fields;
  return [name, '1 rue Inventée', '00000', 'Bourg-Inventé', lat, PLACE.lon, url, id, sentences, dates, site];
};

type TraditionalEntry = TraditionalDocument['e'][number];

export const traditional = (
  number: number,
  community: TraditionalEntry[9],
  { name = 'Chapelle inventée', lat = PLACE.lat, sentences = [] as number[] } = {},
): TraditionalEntry => {
  const id = `node/${number}`;
  return [name, '', '', 'près de Bourg-Inventé', 'FR', lat, PLACE.lon, '', id, community, sentences];
};

type TileEntry = ChurchTile['e'][number];
type TileFields = { name?: string; lat?: number; verified?: string; rite?: number; rules?: HourRule[] };

const tileEntry = (fields: TileFields): TileEntry => {
  const { name = 'Église inventée', lat = PLACE.lat, verified = '2026-12-01', rite = 0, rules = [] } = fields;
  return [name, '', 'Bourg-Inventé', '', 'FR', lat, PLACE.lon, 0, '', verified, rite, '', rules];
};

type QuietFields = { id: string; name?: string; lat?: number; lon?: number; town?: string };

const quietEntry = (fields: QuietFields): QuietTile['e'][number] => {
  const {
    id,
    name = 'Église sans horaire',
    lat = PLACE.lat,
    lon = PLACE.lon,
    town = 'Bourg-Inventé',
  } = fields;
  return [id, name, '2 rue Inventée', '00000', town, lat, lon, 0];
};

/** Points d'un relevé lu par morceaux, comme le constructeur les écrit. */
export const encodePoints = (places: readonly { lat?: number; lon?: number }[]): string => {
  const points = places.flatMap(({ lat = PLACE.lat, lon = PLACE.lon }) => [
    Math.round(((lat + 90) / 180) * 65535),
    Math.round(((lon + 180) / 360) * 65535),
  ]);
  return Buffer.from(new Uint16Array(points).buffer).toString('base64');
};

type Sources = {
  readonly confessio?: Partial<ConfessioDocument>;
  /** Églises de Confessio sans horaire. */
  readonly quiet?: readonly QuietFields[];
  readonly traditional?: Partial<TraditionalDocument>;
  readonly ember?: readonly TileFields[];
  readonly localMass?: readonly TileFields[];
  readonly others?: Readonly<Record<string, unknown>>;
};

const WORLD = [[-90, -180, 90, 180]];
const makeTile = (entries: readonly TileFields[]): ChurchTile => ({
  z: ['Europe/Paris'],
  e: entries.map(tileEntry),
});

export function makeLibrary(sources: Sources): Library {
  const { confessio: release, quiet, traditional: places, ember, localMass, others } = sources;
  const documents: Readonly<Record<string, unknown>> = {
    ...(release && { 'churches/confessio': { le: RELEASE, x: [], e: [], ...release } }),
    ...(places && { 'churches/openstreetmap': { le: RELEASE, x: [], e: [], ...places } }),
    ...(quiet && {
      'churches/c-index': { b: WORLD, p: encodePoints(quiet) },
      'churches/c0': { u: ['https://paroisse.example'], e: quiet.map(quietEntry) },
      'churches/c-names': [quiet.map(quietEntry).map(([, name, , , town]) => `${name}|${town}`)],
    }),
    'churches/index': {
      ...(ember && { e: { b: WORLD, p: '' } }),
      ...(localMass && { l: { b: WORLD, p: '' } }),
    },
    ...(ember && { 'churches/e0': makeTile(ember) }),
    ...(localMass && { 'churches/l0': makeTile(localMass) }),
    ...others,
  };
  return { readDocument: (name: string) => documents[name] ?? null } as unknown as Library;
}

export function openChurches(sources: Sources, update: ConfessioUpdate | null = null): ChurchDirectory {
  const directory = readChurchDirectory(makeLibrary(sources), { confessio: update, parishes: null });
  if (directory === null) throw new Error('Annuaire vide.');
  return directory;
}
