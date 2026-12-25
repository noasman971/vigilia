/**
 * Catalogue des prières : une clé, un nom, des adresses. Aucun mot latin d'un texte prié n'est écrit ici.
 *
 * Adresses, sources et prières laissées de côté : docs/devotions.md, sections 5 à 7. Une prière en attente de
 * l'office, à relire ou à fournir n'est pas au catalogue : l'app ne la promet pas.
 */
import type { TextAddress, TextExcerpt } from './text-address.ts';

/** Groupes de la liste, dans l'ordre où elle les montre. */
export const PRAYER_GROUPS = [
  'daily',
  'morning',
  'evening',
  'virgin',
  'holySpirit',
  'blessedSacrament',
  'saints',
  'dead',
  'mass',
  'office',
] as const;

/** Groupe d'une prière. */
export type PrayerGroup = (typeof PRAYER_GROUPS)[number];

type PrayerEntry = {
  readonly id: string;
  readonly title: string;
  readonly group: PrayerGroup;
  readonly parts: readonly [TextAddress, ...TextAddress[]];
};

const inOffice = (file: string, section: string, excerpt?: TextExcerpt): TextAddress => ({
  domain: 'horas',
  file,
  section,
  ...(excerpt === undefined ? {} : { excerpt }),
});

const inMass = (file: string, section: string, excerpt?: TextExcerpt): TextAddress => ({
  domain: 'missa',
  file,
  section,
  ...(excerpt === undefined ? {} : { excerpt }),
});

/** Prières communes de l'office (`CP` de docs/devotions.md). */
const common = (section: string) => inOffice('Psalterium/Common/Prayers', section);
/** Antiennes finales à la Vierge (`MA`). */
const marian = (section: string) => inOffice('Psalterium/Mariaant', section);
/** Hymnes et antiennes de Complies (`MS`). */
const compline = (section: string) => inOffice('Psalterium/Special/Minor Special', section);
/** Office du Saint-Sacrement (`FD`). */
const corpusChristi = (section: string, excerpt?: TextExcerpt) =>
  inOffice('Tempora/Pent01-4', section, excerpt);
/** Prières d'après la messe. Les lignes d'indulgence de 1884 (l. 3 et 66) restent dehors : question 9. */
const afterMass = (firstLine: number, lineCount: number) =>
  inMass('Ordo/Post', '__preamble', { firstLine, lineCount });

/** Les clés sont dans les liens, les rappels et les sauvegardes : publiées, elles ne changent plus. */
const ENTRIES = [
  { id: 'pater', title: 'Pater', group: 'daily', parts: [common('Pater noster')] },
  { id: 'ave', title: 'Ave', group: 'daily', parts: [common('Ave Maria')] },
  { id: 'gloria-patri', title: 'Gloria Patri', group: 'daily', parts: [common('Gloria')] },
  { id: 'credo', title: 'Symbole des Apôtres', group: 'daily', parts: [common('Credo')] },
  { id: 'confiteor', title: 'Confiteor', group: 'daily', parts: [common('Confiteor')] },
  { id: 'te-deum', title: 'Te Deum', group: 'daily', parts: [common('Te Deum')] },
  { id: 'te-decet', title: 'Te decet laus', group: 'daily', parts: [common('Te decet')] },
  {
    id: 'jam-lucis',
    title: 'Jam lucis',
    group: 'morning',
    parts: [inOffice('Psalterium/Special/Prima Special', 'Hymnus Prima')],
  },
  // Ordre des trois morceaux : `horas` `Ordinarium/Prima`, l. 48-50.
  {
    id: 'domine-deus',
    title: 'Domine Deus omnipotens',
    group: 'morning',
    parts: [common('Oremus'), common('oratio_Domine'), common('Per Dominum')],
  },
  // Ordre : `horas` `Ordinarium/Prima`, l. 76-77.
  {
    id: 'dirigere',
    title: 'Dirigere',
    group: 'morning',
    parts: [common('dirigere'), common('Amen')],
  },
  { id: 'te-lucis', title: 'Te lucis', group: 'evening', parts: [compline('Hymnus Completorium')] },
  { id: 'salva-nos', title: 'Salva nos', group: 'evening', parts: [compline('Ant 4')] },
  // Ordre : `horas` `Ordinarium/Completorium`, l. 58-60.
  {
    id: 'visita',
    title: 'Visita',
    group: 'evening',
    parts: [common('Oremus'), common('Oratio Visita_'), common('Per Dominum')],
  },
  { id: 'salve-regina', title: 'Salve Regina', group: 'virgin', parts: [marian('Postpentecost')] },
  { id: 'regina-caeli', title: 'Regina cæli', group: 'virgin', parts: [marian('Paschalis')] },
  { id: 'alma-advent', title: 'Alma Redemptoris (Avent)', group: 'virgin', parts: [marian('Advent')] },
  { id: 'alma-christmas', title: 'Alma Redemptoris (Noël)', group: 'virgin', parts: [marian('Nativiti')] },
  { id: 'ave-regina', title: 'Ave Regina cælorum', group: 'virgin', parts: [marian('Quadragesimae')] },
  {
    id: 'sub-tuum',
    title: 'Sub tuum',
    group: 'virgin',
    parts: [inOffice('Commune/C12', 'Ant Completorium_')],
  },
  {
    id: 'ave-maris-stella',
    title: 'Ave maris stella',
    group: 'virgin',
    parts: [inOffice('Commune/C10', 'Hymnus Vespera')],
  },
  {
    id: 'stabat-mater',
    title: 'Stabat Mater',
    group: 'virgin',
    parts: [inMass('Sancti/09-15', 'Sequentia')],
  },
  {
    id: 'veni-creator',
    title: 'Veni Creator',
    group: 'holySpirit',
    parts: [inOffice('Tempora/Pasc7-0', 'Hymnus Vespera')],
  },
  {
    id: 'veni-sancte-spiritus',
    title: 'Veni, Sancte Spiritus',
    group: 'holySpirit',
    parts: [inMass('Tempora/Pasc7-0', 'Sequentia')],
  },
  {
    id: 'deus-qui-corda',
    title: 'Deus, qui corda fidelium',
    group: 'holySpirit',
    parts: [inMass('Ordo/Suffragium', 'Oratio Spiritu')],
  },
  {
    id: 'pange-lingua',
    title: 'Pange lingua',
    group: 'blessedSacrament',
    parts: [corpusChristi('Hymnus Vespera')],
  },
  {
    id: 'tantum-ergo',
    title: 'Tantum ergo',
    group: 'blessedSacrament',
    parts: [corpusChristi('Hymnus Vespera', { firstLine: 31, lineCount: 14 })],
  },
  {
    id: 'o-salutaris',
    title: 'O salutaris hostia',
    group: 'blessedSacrament',
    parts: [corpusChristi('Hymnus Laudes', { firstLine: 21, lineCount: 10 })],
  },
  {
    id: 'o-sacrum-convivium',
    title: 'O sacrum convivium',
    group: 'blessedSacrament',
    parts: [corpusChristi('Ant 3')],
  },
  {
    id: 'deus-qui-nobis',
    title: 'Oraison du Saint-Sacrement',
    group: 'blessedSacrament',
    parts: [corpusChristi('Oratio')],
  },
  { id: 'adoro-te', title: 'Adoro te', group: 'blessedSacrament', parts: [afterMass(67, 35)] },
  // Une des prières de Léon XIII, après la messe. La section dépend du jour, pas cette ligne.
  {
    id: 'sancte-michael',
    title: 'Prière à saint Michel',
    group: 'saints',
    parts: [inMass('Ordo/Ordo', '__preamble', { firstLine: 408, lineCount: 1 })],
  },
  {
    id: 'angeli-custodes',
    title: 'Oraison des anges gardiens',
    group: 'saints',
    parts: [inOffice('Sancti/10-02', 'Oratio')],
  },
  {
    id: 'te-joseph',
    title: 'Te, Joseph, celebrent',
    group: 'saints',
    parts: [inOffice('Sancti/03-19', 'Hymnus Vespera')],
  },
  { id: 'requiem', title: 'Requiem æternam', group: 'dead', parts: [common('Requiem')] },
  {
    id: 'fidelium-deus',
    title: 'Fidelium, Deus',
    group: 'dead',
    parts: [inOffice('Commune/C9', 'Oratio_Fid')],
  },
  { id: 'gratiarum-actio', title: 'Action de grâces', group: 'mass', parts: [afterMass(4, 53)] },
  { id: 'gratias-tibi-ago', title: 'Prière de saint Thomas', group: 'mass', parts: [afterMass(60, 1)] },
  { id: 'transfige', title: 'Prière de saint Bonaventure', group: 'mass', parts: [afterMass(63, 1)] },
  {
    id: 'asperges',
    title: 'Asperges me',
    group: 'mass',
    parts: [inMass('Ordo/Prayers', 'Asperges me')],
  },
  {
    id: 'vidi-aquam',
    title: 'Vidi aquam',
    group: 'mass',
    parts: [inMass('Ordo/Prayers', 'Vidi aquam')],
  },
  { id: 'ante-officium', title: 'Avant l’office', group: 'office', parts: [common('Ante')] },
  { id: 'post-officium', title: 'Après l’office', group: 'office', parts: [common('Post')] },
] as const satisfies readonly PrayerEntry[];

/** Clé stable d'une prière : « salve-regina ». */
export type PrayerId = (typeof ENTRIES)[number]['id'];

/** Prière que l'app propose. */
export type Prayer = {
  readonly id: PrayerId;
  /** Nom montré : un mot de l'app, sans accents de lecture. À valider par le propriétaire. */
  readonly title: string;
  readonly group: PrayerGroup;
  /** Morceaux, dans l'ordre où ils se disent. Un ordre de plusieurs morceaux cite sa source. */
  readonly parts: readonly [TextAddress, ...TextAddress[]];
};

/** Toutes les prières, dans l'ordre de la liste. */
export const PRAYERS: readonly Prayer[] = ENTRIES;

const PRAYERS_BY_ID: ReadonlyMap<string, Prayer> = new Map(PRAYERS.map((prayer) => [prayer.id, prayer]));

/** Prière de cette clé, ou `null` : lien ancien, sauvegarde d'une autre version. */
export const findPrayer = (id: string): Prayer | null => PRAYERS_BY_ID.get(id) ?? null;

/** Prière d'une clé connue. */
export function getPrayer(id: PrayerId): Prayer {
  const prayer = findPrayer(id);
  if (prayer === null) throw new Error(`Prière absente du catalogue : ${id}.`);
  return prayer;
}
