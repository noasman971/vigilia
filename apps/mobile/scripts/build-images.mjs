/**
 * Dessine les images de l'app : la lampe sur son fil, motif de tous les écrans (docs/design-system.md).
 *
 * Usage : node scripts/build-images.mjs [dossier]   (par défaut assets/images)
 *
 * Aucun outil de dessin ni dépendance : chaque pixel est calculé, puis écrit en PNG par `node:zlib`. Le
 * dessin est original, et le script suffit à le refaire. Après l'avoir lancé, mettre à jour les SHA-256 de
 * `content/sources/assets.json` et d'`ASSETS.md`.
 */
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

/** Couleurs du thème Église (`src/theme/tokens.ts`) : fond, contour, lueur d'un jour blanc, flamme. */
const BACKGROUND = [6, 3, 1];
const THREAD = [128, 96, 58];
const GLOW = [255, 207, 135];
const LAMP = [255, 244, 223];

/** Part de la lueur gardée à une distance donnée du centre (0 au centre, 1 au bord), adoucie au bord. */
function glowAt(distance) {
  if (distance >= 1) return 0;
  const rest = 1 - distance;
  return 0.8 * rest * rest * (0.55 + 0.45 * rest);
}

/** Couverture d'une forme à son bord, sur un pixel : anticrénelage. */
const coverage = (signedDistance) => Math.min(1, Math.max(0, 0.5 - signedDistance));

const blend = (under, over, share) =>
  under.map((channel, index) => channel + (over[index] - channel) * share);

/**
 * Couleur et opacité d'un pixel. `isTransparent` : sans fond (premier plan de l'icône Android, démarrage).
 * Sans fond, la lueur devient une couleur unie d'opacité variable : même résultat sur un fond sombre.
 */
function drawPixel(x, y, image) {
  const { size, scale, isTransparent } = image;
  const centerX = size / 2;
  const lampY = size / 2 - 0.09 * size * scale;
  const distance = Math.hypot(x - centerX, y - lampY);
  const lampRadius = 0.074 * size * scale;
  const glow = glowAt(distance / (0.36 * size * scale));
  const threadEnd = image.isThreadCut ? size / 2 + 0.4 * size * scale : size;
  const threadStart = image.isThreadCut ? size / 2 - 0.4 * size * scale : 0;
  const thread =
    y < threadStart || y > threadEnd ? 0 : coverage(Math.abs(x - centerX) - 0.0065 * size * scale);
  const lamp = coverage(distance - lampRadius);
  let color = blend(BACKGROUND, GLOW, glow);
  color = blend(color, THREAD, thread * (1 - lamp) * (1 - glow));
  color = blend(color, LAMP, lamp);
  if (!isTransparent) return [...color, 255];
  const alpha = Math.max(glow, thread, lamp);
  if (alpha === 0) return [0, 0, 0, 0];
  const solid = color.map((channel, i) => BACKGROUND[i] + (channel - BACKGROUND[i]) / alpha);
  return [...solid.map((channel) => Math.min(255, Math.max(0, channel))), alpha * 255];
}

function encodeChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const chunk = Buffer.alloc(body.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  body.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(body), body.length + 4);
  return chunk;
}

/** Image PNG, 8 bits par canal ; RVB sans fond transparent (exigé par l'App Store), RVBA sinon. */
function encodePng(image) {
  const { size, isTransparent } = image;
  const channels = isTransparent ? 4 : 3;
  const rows = Buffer.alloc(size * (size * channels + 1));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const pixel = drawPixel(x + 0.5, y + 0.5, image);
      const offset = y * (size * channels + 1) + 1 + x * channels;
      for (let channel = 0; channel < channels; channel += 1)
        rows[offset + channel] = Math.round(pixel[channel]);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, isTransparent ? 6 : 2, 0, 0, 0], 8);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const data = deflateSync(rows, { level: 9 });
  return Buffer.concat([
    signature,
    encodeChunk('IHDR', header),
    encodeChunk('IDAT', data),
    encodeChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** `scale` : place du dessin ; Android rogne une icône adaptative jusqu'aux deux tiers du centre. `isThreadCut` : fil court. */
const IMAGES = [
  { file: 'icon.png', size: 1024, scale: 1, isTransparent: false },
  { file: 'android-icon-foreground.png', size: 512, scale: 0.72, isTransparent: true },
  { file: 'splash-icon.png', size: 480, scale: 1, isTransparent: true, isThreadCut: true },
];

const directory = process.argv[2] ?? join(import.meta.dirname, '..', 'assets', 'images');
mkdirSync(directory, { recursive: true });
for (const image of IMAGES) writeFileSync(join(directory, image.file), encodePng(image));
