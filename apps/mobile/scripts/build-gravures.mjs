/**
 * Fait les « pochoirs » des gravures : noir partout, l'encre dans le canal alpha. L'app donne la couleur
 * par `tintColor` (ASSETS.md, « Gravures »).
 *
 * Usage, depuis apps/mobile : node scripts/build-gravures.mjs <dossier des gravures> <dossier de sharp>
 *
 * - Dossier des gravures : les images déjà recadrées et passées en gris (`<nom>.webp`, papier blanc, encre
 *   noire). Elles ne sont pas dans le dépôt.
 * - Dossier de sharp : là où `npm install sharp` a été lancé. L'app n'en dépend pas.
 *
 * Écrit `assets/gravures/<nom>.webp`, `src/gravures/gravure-names.ts` et `src/gravures/gravure-files.ts`.
 * Mettre ensuite à jour les SHA-256 de `content/sources/assets.json`.
 */
import { Buffer } from 'node:buffer';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [sourceDirectory, sharpDirectory] = process.argv.slice(2);
if (sourceDirectory === undefined || sharpDirectory === undefined) {
  console.error('Usage : node scripts/build-gravures.mjs <dossier des gravures> <dossier de sharp>');
  process.exit(2);
}
const sharp = createRequire(join(resolve(sharpDirectory), 'index.js'))('sharp');

const APP_DIRECTORY = fileURLToPath(new URL('..', import.meta.url));
const OUTPUT_DIRECTORY = join(APP_DIRECTORY, 'assets/gravures');
const MODULE_DIRECTORY = join(APP_DIRECTORY, 'src/gravures');

const MAX_WIDTH = 720;
/** Compression du canal alpha, où est tout le dessin. */
const ALPHA_QUALITY = 45;
/** Au-dessus, c'est du papier : tout à fait transparent. */
const PAPER_LUMINANCE = 245;
/** Au-dessous, c'est de l'encre : tout à fait opaque. */
const INK_LUMINANCE = 12;

/** Opacité de l'encre pour une luminance de 0 à 255. */
function inkOpacity(luminance) {
  const share = (PAPER_LUMINANCE - luminance) / (PAPER_LUMINANCE - INK_LUMINANCE);
  return Math.round(255 * Math.min(1, Math.max(0, share)));
}

/** Écrit le pochoir d'une gravure et rend ses dimensions. */
async function buildStencil(name) {
  const { data, info } = await sharp(join(sourceDirectory, `${name}.webp`))
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const pixels = Buffer.alloc(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    pixels[index * 4 + 3] = inkOpacity(data[index * channels]);
  }
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 40, alphaQuality: ALPHA_QUALITY, effort: 6 })
    .toFile(join(OUTPUT_DIRECTORY, `${name}.webp`));
  return { name, width, height };
}

/** Clé d'objet, entre guillemets si le nom porte un trait d'union. */
const formatKey = (name) => (/^\w+$/.test(name) ? name : `'${name}'`);

function formatNamesModule(stencils) {
  const ratios = stencils.map(
    ({ name, width, height }) => `  ${formatKey(name)}: ${Number((width / height).toFixed(3))},`,
  );
  return `/** Largeur sur hauteur de chaque gravure. Écrit par \`scripts/build-gravures.mjs\`. */
export const GRAVURE_RATIOS = {
${ratios.join('\n')}
} as const;

/** Nom d'une gravure : celui de son fichier, sans l'extension (sujets et auteurs : \`ASSETS.md\`). */
export type GravureName = keyof typeof GRAVURE_RATIOS;
`;
}

function formatFilesModule(stencils) {
  const files = stencils.map(
    ({ name }) => `  ${formatKey(name)}: require('../../assets/gravures/${name}.webp'),`,
  );
  return `import type { ImageSourcePropType } from 'react-native';
import type { GravureName } from './gravure-names';

/**
 * Fichier de chaque gravure : un pochoir noir, à colorer par \`tintColor\`. Le type oblige à en donner un
 * par nom. Écrit par \`scripts/build-gravures.mjs\`.
 */
export const GRAVURE_FILES: Readonly<Record<GravureName, ImageSourcePropType>> = {
${files.join('\n')}
};
`;
}

mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
mkdirSync(MODULE_DIRECTORY, { recursive: true });
const names = readdirSync(sourceDirectory)
  .filter((file) => file.endsWith('.webp'))
  .map((file) => basename(file, '.webp'))
  .sort();
const stencils = [];
for (const name of names) stencils.push(await buildStencil(name));
writeFileSync(join(MODULE_DIRECTORY, 'gravure-names.ts'), formatNamesModule(stencils));
writeFileSync(join(MODULE_DIRECTORY, 'gravure-files.ts'), formatFilesModule(stencils));

const sizes = names.map((name) => statSync(join(OUTPUT_DIRECTORY, `${name}.webp`)).size);
const total = sizes.reduce((sum, size) => sum + size, 0);
console.log(`${names.length} gravures, ${(total / 1e6).toFixed(2)} Mo.`);
