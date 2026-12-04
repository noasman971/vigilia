import * as z from 'zod';
import { RIGHTS_STATUSES } from './rights-status.ts';

/** Nom du manifeste des actifs, rangé avec les fiches dans content/sources/. */
export const ASSET_MANIFEST_FILE_NAME = 'assets.json';

/**
 * Extensions des médias qui doivent être déclarés dans le manifeste avant d'être versionnés.
 * En plus de cette liste, verifier-droits traite comme un média tout fichier binaire
 * (octet nul dans ses premiers octets), quelle que soit son extension.
 */
export const DECLARED_MEDIA_EXTENSIONS = [
  // Polices.
  '.ttf',
  '.otf',
  '.ttc',
  '.woff',
  '.woff2',
  '.eot',
  // Images.
  '.png',
  '.apng',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.ico',
  '.bmp',
  '.tif',
  '.tiff',
  '.avif',
  '.heic',
  '.heif',
  '.jxl',
  '.psd',
  // Audio.
  '.mp3',
  '.m4a',
  '.ogg',
  '.oga',
  '.opus',
  '.wav',
  '.flac',
  '.aac',
  '.aif',
  '.aiff',
  '.wma',
  // Vidéo.
  '.mp4',
  '.m4v',
  '.mov',
  '.webm',
  '.mkv',
  '.avi',
  // Partitions.
  '.gabc',
  '.gtex',
  '.ly',
  '.mid',
  '.midi',
  '.musicxml',
  '.mxl',
  '.mei',
  '.abc',
  '.mscx',
  '.mscz',
  '.sib',
  '.mus',
  // Documents et graphismes vectoriels (PostScript, Illustrator).
  '.pdf',
  '.djvu',
  '.epub',
  '.eps',
  '.ps',
  '.ai',
] as const;

/** Empreinte SHA-256 en hexadécimal minuscule. */
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

const nonEmptyText = () => z.string().trim().min(1);

/**
 * Dit si un chemin est relatif à la racine du dépôt, au format de Git :
 * séparateur « / », sans « . » ni « .. », sans « / » au début.
 * @param path Chemin à contrôler.
 */
export function isRepositoryRelativePath(path: string): boolean {
  if (path.includes('\\')) return false;
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/** Un actif versionné : image, police, audio, partition ou document. */
export const declaredAssetSchema = z.strictObject({
  /** Chemin depuis la racine du dépôt, avec « / » (ex. apps/mobile/assets/icon.png). */
  path: z.string().refine(isRepositoryRelativePath, {
    error: 'chemin attendu depuis la racine du dépôt, avec « / » (ex. apps/mobile/assets/icon.png)',
  }),
  /** D'où vient le fichier : auteur, outil, modèle, lien. */
  origin: nonEmptyText(),
  /** Licence du fichier lui-même. */
  license: nonEmptyText(),
  /** Statut de droits du fichier : verifier-droits exige un statut publiable. */
  rightsStatus: z.enum(RIGHTS_STATUSES),
  /** Où la licence est écrite : fichier, page, courrier. */
  proof: nonEmptyText(),
  /** Empreinte SHA-256 du fichier : verifier-droits la compare au fichier versionné. */
  sha256: z.string().regex(SHA256_PATTERN, {
    error: 'empreinte SHA-256 attendue : 64 caractères hexadécimaux en minuscules',
  }),
});

/** Manifeste des actifs (content/sources/assets.json). Un chemin n'y figure qu'une fois. */
export const assetManifestSchema = z
  .strictObject({
    assets: z.array(declaredAssetSchema),
  })
  .superRefine((manifest, context) => {
    const seenPaths = new Set<string>();
    manifest.assets.forEach((asset, index) => {
      if (seenPaths.has(asset.path)) {
        context.addIssue({
          code: 'custom',
          path: ['assets', index, 'path'],
          message: `path déclaré deux fois : ${asset.path}`,
        });
      }
      seenPaths.add(asset.path);
    });
  });

/** Un actif déclaré, après validation. */
export type DeclaredAsset = z.infer<typeof declaredAssetSchema>;

/** Manifeste des actifs, après validation. */
export type AssetManifest = z.infer<typeof assetManifestSchema>;
