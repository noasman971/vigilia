/**
 * Prières de la base de contenu, en latin, à la place de celles que la bibliothèque n'a pas : l'écran garde son dessin, avec
 * un texte public. Pur ; aucun mot d'une prière n'est écrit ici.
 */
import type { TextLookup } from '@vigilia/content-reader';
import { buildPrayerBlocks } from '../devotions/prayer-blocks.ts';
import { getPrayer, type Prayer, type PrayerId } from '../devotions/prayer-catalogue.ts';
import type { TextAddress } from '../devotions/text-address.ts';
import type { DisplayBlock, DisplaySettings } from '../prayer-text/display-blocks.ts';
import { joinRuns } from '../prayer-text/line-breaker.ts';
import type { CompanionPrayer, Devotions } from './texts.ts';

/** Prière publique : sa clé dans l'app, son nom, et d'où vient son latin. */
type PublicPrayer = { readonly id: string; readonly title: string; readonly from: PrayerId | TextAddress };

/** Signe de la croix en latin : l'ouverture de la messe, la seule ligne de la base qui le donne seul. */
export const SIGN_OF_THE_CROSS: TextAddress = {
  domain: 'missa',
  file: 'Ordo/Ordo',
  section: '__preamble',
  excerpt: { firstLine: 5, lineCount: 1 },
};

/** Les mêmes prières que dans la bibliothèque, sous la même clé. */
const SHARED_PRAYERS: readonly PublicPrayer[] = [
  { id: 'croix', title: 'Signe de la croix', from: SIGN_OF_THE_CROSS },
  { id: 'pater', title: 'Notre Père', from: 'pater' },
  { id: 'ave', title: 'Je vous salue, Marie', from: 'ave' },
  { id: 'gloria', title: 'Gloire au Père', from: 'gloria-patri' },
  { id: 'credo', title: 'Symbole des apôtres', from: 'credo' },
  { id: 'salve', title: 'Salve Regina', from: 'salve-regina' },
  { id: 'visita', title: 'Pour la nuit', from: 'visita' },
  { id: 'michel', title: 'À saint Michel', from: 'sancte-michael' },
  { id: 'subtuum', title: 'Sous votre protection', from: 'sub-tuum' },
];
const SHARED_IDS: ReadonlySet<string> = new Set(SHARED_PRAYERS.map(({ id }) => id));

/** Prières du matin et du soir au bréviaire : dites seulement sans celles de la bibliothèque. */
const BREVIARY_IDS = [
  'jam-lucis',
  'domine-deus',
  'dirigere',
  'angeli-custodes',
  'te-lucis',
  'salva-nos',
] as const satisfies readonly PrayerId[];
const PUBLIC_PRAYERS: readonly PublicPrayer[] = [
  ...SHARED_PRAYERS,
  ...BREVIARY_IDS.map((id) => ({ id, title: getPrayer(id).title, from: id })),
];

/** Clé au catalogue des prières que l'app a aussi sous une clé de la bibliothèque : `salve`, `salve-regina`. */
export const CATALOGUE_IDS: ReadonlyMap<string, PrayerId> = new Map(
  PUBLIC_PRAYERS.flatMap(({ id, from }) => (typeof from === 'string' ? [[id, from] as const] : [])),
);

const MORNING = [
  ['croix', 'jam-lucis', 'domine-deus', 'dirigere'],
  ['pater', 'ave', 'credo', 'angeli-custodes'],
] as const;
const EVENING = [
  ['croix', 'te-lucis', 'salva-nos', 'visita'],
  ['pater', 'ave', 'salve'],
] as const;

/** Aucun texte : ce que l'app montre tant que sa base s'ouvre. */
export const NO_DEVOTIONS: Devotions = {
  ...{ prayers: [], morning: [[], []], evening: [[], []], groups: [], saints: [], shelf: [] },
};

/** Le texte seul : ni rubrique, ni numéro, ni nom à régler. */
const PLAIN: DisplaySettings = {
  ...{ showRubrics: false, showVerseNumbers: false },
  popeName: { accusative: '', ablative: '' },
  bishopName: { accusative: '', ablative: '' },
};

/** Ce qui se dit d'un bloc ; `null` : rien à dire. */
function writeBlock(block: DisplayBlock): string | null {
  switch (block.kind) {
    case 'signed':
      return `${block.sign}${block.sign.endsWith('.') ? '' : '.'} ${joinRuns(block.runs)}`;
    case 'stanza':
      return block.lines
        .map(({ sign, runs }) => (sign === null ? '' : `${sign} `) + joinRuns(runs))
        .join('\n');
    case 'text':
    case 'dropCap':
    case 'psalmVerse':
    case 'consecration':
    case 'caption':
      return joinRuns(block.runs);
    default:
      return null;
  }
}

/** Latin d'une prière, ou vide si la base ne l'a pas en entier : mieux vaut la masquer que la donner coupée. */
function readLatin(from: PublicPrayer['from'], texts: TextLookup): string {
  // Une adresse seule se lit comme une prière du catalogue ; son nom ne sert qu'à ôter un titre redit.
  const prayer: Prayer =
    typeof from === 'string' ? getPrayer(from) : { ...getPrayer('pater'), parts: [from] };
  const blocks = buildPrayerBlocks(prayer, texts, PLAIN);
  if (blocks.some(({ kind }) => kind === 'missing')) return '';
  const written = blocks.flatMap((block) => {
    const words = writeBlock(block);
    return words === null ? [] : [{ words, isStanza: block.kind === 'stanza' }];
  });
  return written
    .map(({ words, isStanza }, index) => (index === 0 ? '' : isStanza ? '\n\n' : '\n') + words)
    .join('')
    .trim();
}

/** Prières publiques, et celles du matin et du soir. Ni saints, ni livres : la base n'en a pas. */
export function readPublicDevotions(texts: TextLookup): Devotions {
  const prayers = PUBLIC_PRAYERS.map(({ id, title, from }): CompanionPrayer => ({
    ...{ id, title, latin: readLatin(from, texts), french: '', note: '' },
  })).filter(({ latin }) => latin !== '');
  const keep = (ids: readonly string[]) => ids.filter((id) => prayers.some((prayer) => prayer.id === id));
  return {
    ...NO_DEVOTIONS,
    prayers,
    morning: [keep(MORNING[0]), keep(MORNING[1])],
    evening: [keep(EVENING[0]), keep(EVENING[1])],
  };
}

/**
 * Prières de la bibliothèque dont le latin n'a aucune source : ni dans la base de contenu, ni dans une fiche. Comparé à
 * Divinum Officium le 28 décembre 2026 (`docs/devotions.md`, section 1). Une clé s'ôte quand un livre est nommé.
 */
const LATIN_WITHOUT_SOURCE: ReadonlySet<string> = new Set([
  ...['fatima', 'ange', 'memorare', 'suscipe', 'etude', 'adoro'],
  // Ses versets sont dans la base, mais rien n'y atteste leur ordre (section 3).
  'angelus',
]);

/** Un latin que rien ne garantit ne se montre pas : la prière reste, dans son français. */
const hideDoubtfulLatin = (prayer: CompanionPrayer): CompanionPrayer =>
  LATIN_WITHOUT_SOURCE.has(prayer.id) ? { ...prayer, latin: '' } : prayer;

/** Textes de la bibliothèque, complétés des prières communes qu'elle n'a pas ; sans elle, les prières publiques. */
export function completeDevotions(library: Partial<Devotions> | null, common: Devotions): Devotions {
  if (library === null) return common;
  const { saints = [], shelf = [], prayers } = library;
  if (prayers === undefined) return { ...common, saints, shelf };
  const shown = prayers.map(hideDoubtfulLatin).filter(({ latin, french }) => latin !== '' || french !== '');
  const own = new Set(shown.map(({ id }) => id));
  const missing = common.prayers.filter(({ id }) => SHARED_IDS.has(id) && !own.has(id));
  return { ...NO_DEVOTIONS, ...library, prayers: [...shown, ...missing] };
}
