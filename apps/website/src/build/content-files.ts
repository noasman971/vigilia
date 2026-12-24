/**
 * Contenu qui n'est pas du code : images, polices, missel, textes français. Il est lu d'abord dans
 * `apps/website/contenu/`, qui est publié, puis, pour l'aperçu local seulement, dans
 * `content/private/site/`, que Git ignore. Quand un fichier obtient ses droits, il suffit de le déplacer du
 * second dossier au premier. Un fichier absent n'arrête rien : la page montre ce qui le remplace, ou rien.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import type { SiteMass, SiteTexts, Translation } from '../content/site-content.ts';
import type { MassLine } from '../content/mass-lines.ts';

/** Dossiers, depuis celui du site (`scripts/astro.js` s'y place). */
const PUBLIC_DIRECTORY = 'contenu';
const PRIVATE_DIRECTORY = '../../content/private/site';
/** Polices de l'app : le site s'en sert dès qu'elles sont dans le dépôt. */
const APP_FONTS_DIRECTORY = '../mobile/assets/fonts';

/** Variables posées par `scripts/astro.js apercu`, et par les tests. */
type Environment = Readonly<Record<string, string | undefined>>;

/** Vrai pour l'aperçu local : lui seul lit le dossier privé. */
export const isPreview = (environment: Environment = process.env): boolean =>
  environment['VIGILIA_SITE_APERCU'] === '1';

/** Dossiers de contenu, le premier trouvé l'emporte. */
export const listContentDirectories = (environment: Environment = process.env): string[] => [
  PUBLIC_DIRECTORY,
  ...(isPreview(environment) ? [environment['VIGILIA_SITE_PRIVE'] ?? PRIVATE_DIRECTORY] : []),
];

const isHidden = (path: string): boolean => path.split(sep).some((part) => part.startsWith('.'));

function listFiles(directory: string): string[] {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
    .filter((path) => !isHidden(path));
}

/** Polices du site, et leurs licences. Les autres fichiers de l'app ne sont pas servis. */
const FONT_FILES: ReadonlySet<string> = new Set([
  'Cormorant_500Medium.ttf',
  'Cormorant_600SemiBold.ttf',
  'EBGaramond_400Regular.ttf',
  'EBGaramond_400Regular_Italic.ttf',
  'EBGaramond_600SemiBold.ttf',
  'OFL-cormorant.txt',
  'OFL-eb-garamond.txt',
]);

/**
 * Fichiers à servir sous `contenu/`, avec leur place sur le disque. Les textes (`*.json` à la racine) n'y
 * sont pas : les pages les contiennent.
 */
export function findServedFiles(directories = listContentDirectories()): Map<string, string> {
  const files = new Map<string, string>();
  const add = (served: string, path: string) => {
    if (!files.has(served)) files.set(served, path);
  };
  for (const name of listFiles(APP_FONTS_DIRECTORY).filter((file) => FONT_FILES.has(basename(file)))) {
    add(`polices/${basename(name)}`, join(APP_FONTS_DIRECTORY, name));
  }
  for (const directory of directories) {
    for (const path of listFiles(directory).filter((file) => file.includes(sep))) {
      add(path.split(sep).join('/'), join(directory, path));
    }
  }
  return files;
}

/** Textes d'un même genre, réunis dossier par dossier. Le contenu est celui que décrit `README.md`. */
function readTexts(name: string, directories: readonly string[]): unknown[] {
  return directories
    .map((directory) => join(directory, `${name}.json`))
    .filter((path) => existsSync(path))
    .map((path) => JSON.parse(readFileSync(path, 'utf8')) as unknown);
}

const readRecord = <T>(name: string, directories: readonly string[]): Record<string, T> =>
  Object.assign({}, ...(readTexts(name, directories) as object[]).toReversed()) as Record<string, T>;

/** Textes du site, vides quand le fichier manque. */
export function readSiteTexts(directories = listContentDirectories()): SiteTexts {
  const prayers = readTexts('prieres', directories) as SiteTexts['prayers'][];
  return {
    titles: readRecord('titres', directories),
    verses: readRecord('versets', directories),
    saints: readRecord('saints', directories),
    gospels: readRecord('evangiles', directories),
    prayers: {
      groupes: prayers.flatMap(({ groupes }) => groupes),
      textes: Object.assign({}, ...prayers.map(({ textes }) => textes)) as SiteTexts['prayers']['textes'],
    },
    rosaries: (readTexts('chapelets', directories) as SiteTexts['rosaries'][]).flat(),
  };
}

/** Messe des fichiers de contenu : nom français, traductions, et latin s'il est donné. */
export type MassText = {
  readonly id: string;
  readonly about: string;
  readonly latin?: Readonly<Record<string, readonly MassLine[]>>;
  readonly francais: Readonly<Record<string, Translation>>;
};

/** Messes traduites, par identifiant. */
export const readMassTexts = (directories = listContentDirectories()): Map<SiteMass['id'], MassText> =>
  new Map((readTexts('messes', directories) as MassText[][]).flat().map((mass) => [mass.id, mass]));
