/**
 * Noms et abréviations des livres de la Bible, tels que le missel latin et les vieux livres français les écrivent, et la clé que
 * l'app leur donne (`bible-books.json`). Numéros de la Vulgate : « I Rois » y est le premier livre de Samuel. Pur.
 */

/** Clé d'un livre de la Bible : « gn », « 1s », « mt ». */
export type BibleBookKey = string;

/** Livres sans numéro devant eux. Tous les noms sont repliés (`foldName`). */
const PLAIN: Readonly<Record<BibleBookKey, string>> = {
  gn: 'gen gn genes genese genesis',
  ex: 'ex exo exod exode exodi exodus',
  lv: 'lv lev levit levitic levitique leviticus',
  nb: 'nb nomb nombr nombres num numer numeri',
  dt: 'dt deut deuter deuteron deuteronome deuteronomium',
  jos: 'jos josue',
  jg: 'jg judic judicum juges',
  rt: 'rt ruth',
  esd: 'esdras',
  ne: 'neh nehem nehemie',
  tb: 'tb tob tobie tobiae',
  jdt: 'jdt judith',
  est: 'esth esther',
  jb: 'jb job',
  ps: 'ps psal psalm psalmus psaum psaume psaumes',
  pr: 'pr prov proverb proverbes',
  qo: 'eccle ecclesiaste ecclesiastes',
  ct: 'ct cant cantic cantique canticum',
  sg: 'sg sag sagesse sap sapient',
  si: 'si sir sirac sirach eccli ecclesiastique ecclesiasticus',
  is: 'is isa isai isaie isaia isaias',
  jr: 'jr jer jerem jeremie jeremias',
  lm: 'lm lam lament lamentations thren',
  ba: 'ba bar baruch',
  ez: 'ez ezech ezechiel',
  dn: 'dn dan daniel',
  os: 'os ose osee',
  jl: 'jl joel',
  am: 'am amos',
  ab: 'abd abdias',
  jon: 'jon jonas',
  mi: 'mi mich michee',
  na: 'na nah nahum',
  ha: 'ha hab habac habacuc',
  so: 'so soph sophon sophonie',
  ag: 'ag agg aggee',
  za: 'za zac zach zachar zacharie',
  ml: 'ml mal malach malachie',
  mt: 'mt mat matt math matth matthieu',
  mc: 'mc marc',
  lc: 'lc luc',
  jn: 'jn jean joan joann joannes joannem joh johan',
  ac: 'ac act acta actes acts',
  rm: 'rm rom romains',
  ga: 'ga gal galat galates',
  ep: 'ep eph ephes ephesiens',
  ph: 'ph phil philip philipp philippiens',
  col: 'col colos coloss colossiens',
  tt: 'tt tit tite titus',
  phm: 'phm philem philemon',
  he: 'he heb hebr hebreux',
  jc: 'jc ja jac jacq jacques jas',
  ap: 'ap apoc apocal apocalypse',
};

/** Livres qui n'ont leur nom qu'avec leur numéro. */
const NUMBERED: readonly {
  readonly names: string;
  readonly keys: Readonly<Record<number, BibleBookKey>>;
}[] = [
  { names: 'r reg regum rois', keys: { 1: '1s', 2: '2s', 3: '1r', 4: '2r' } },
  { names: 'par paral paralip paralipomenes', keys: { 1: '1ch', 2: '2ch' } },
  { names: 'esd esdr esdras', keys: { 1: 'esd', 2: 'ne' } },
  { names: 'mac mach machab machabees', keys: { 1: '1m', 2: '2m' } },
  { names: 'co cor corinth corinthiens', keys: { 1: '1co', 2: '2co' } },
  { names: 'th thes thess thessal thessaloniciens', keys: { 1: '1th', 2: '2th' } },
  { names: 'tm tim timot timoth timothee', keys: { 1: '1tm', 2: '2tm' } },
  { names: 'pet petr petri pier pierr pierre', keys: { 1: '1p', 2: '2p' } },
  { names: 'jn jean joan joann joannes joannis joh johan john', keys: { 1: '1jn', 2: '2jn', 3: '3jn' } },
];

/**
 * Noms que l'on reconnaît sans pouvoir dire le livre : une référence ainsi écrite reste telle quelle. « Eccl. » est l'Ecclésiaste
 * chez l'un, l'Ecclésiastique chez l'autre ; « Jud. », les Juges ou saint Jude ; « Ibid. » renvoie à ce qui précède.
 */
export const UNSURE_NAMES: ReadonlySet<string> = new Set(
  'eccl eccles ecclesi jud ibid ib id idem reg rois r par paral paralip cor co thess thes tim timoth pet petr pierre'.split(
    ' ',
  ),
);

const split = (names: string): readonly string[] => names.split(' ');
const PLAIN_KEYS: ReadonlyMap<string, BibleBookKey> = new Map(
  Object.entries(PLAIN).flatMap(([key, names]) => split(names).map((name) => [name, key] as const)),
);
const NUMBERED_KEYS: ReadonlyMap<string, Readonly<Record<number, BibleBookKey>>> = new Map(
  NUMBERED.flatMap(({ names, keys }) => split(names).map((name) => [name, keys] as const)),
);

/** « Isaï. » : « isai ». */
export const foldName = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[^A-Za-zÆæŒœ]/gu, '')
    .toLowerCase()
    .replace(/æ/gu, 'ae')
    .replace(/œ/gu, 'oe');

/**
 * Livre que ce nom désigne ; `null` s'il n'est pas sûr, ou inconnu.
 * @param rank Numéro écrit devant lui ; `null` : aucun.
 */
export function findBibleBook(name: string, rank: number | null): BibleBookKey | null {
  const folded = foldName(name);
  if (rank !== null) return NUMBERED_KEYS.get(folded)?.[rank] ?? null;
  return PLAIN_KEYS.get(folded) ?? null;
}

/** Vrai pour un nom connu, qu'on sache ou non quel livre il dit. */
export const isKnownName = (name: string): boolean => {
  const folded = foldName(name);
  return PLAIN_KEYS.has(folded) || NUMBERED_KEYS.has(folded) || UNSURE_NAMES.has(folded);
};
