# @vigilia/content-schema

Ce que le contenu doit respecter : statuts de droits, fiches de sources, manifeste des actifs,
schéma SQLite de la base. Aucune I/O : utilisable dans Node, l'app et le site.

## Statuts de droits

| Statut | Base publique ? | Sens |
|---|---|---|
| `libre` | oui | Domaine public, preuve à l'appui |
| `licence_ouverte` | oui | Licence ouverte (MIT, CC0, CC BY…), preuve à l'appui |
| `a_clarifier` | non | Droits incertains |
| `autorisation_requise` | non | Accord écrit nécessaire |

La base publique fonctionne par **liste blanche** (`PUBLISHABLE_RIGHTS_STATUSES`) : un statut
ajouté plus tard reste dehors tant qu'on ne l'ajoute pas à cette liste.

## Fiche de source : `content/sources/<id>.json`

Tous les champs sont obligatoires et non vides, sauf `relecture`. Un champ inconnu est refusé.

| Champ | Contenu |
|---|---|
| `id` | Identifiant, égal au nom du fichier (minuscules, chiffres, tirets) |
| `nom` | Nom lisible |
| `auteurs` | Liste des auteurs, traducteurs ou projets |
| `edition` | Édition ou version précise (date, commit, volume) |
| `lien` | Lien http ou https vers la source |
| `licence` | Licence ou situation juridique |
| `statut` | Un des statuts ci-dessus |
| `preuve` | Où le statut a été établi |
| `note` | Réserves, contrôles restants |
| `relecture` | Facultatif : `{ "relecteur": "…", "date": "AAAA-MM-JJ" }` |

## Manifeste des actifs : `content/sources/actifs.json`

`{ "actifs": [{ "chemin", "origine", "licence", "statut", "preuve", "sha256" }] }`.

| Champ | Contenu |
|---|---|
| `chemin` | Depuis la racine du dépôt, avec « / » |
| `origine` | Auteur, outil, modèle, lien |
| `licence` | Licence du fichier lui-même |
| `statut` | Un des statuts ci-dessus ; `verifier-droits` exige un statut publiable |
| `preuve` | Où la licence est écrite |
| `sha256` | Empreinte du fichier, 64 caractères hexadécimaux en minuscules ; `verifier-droits` la compare |

Chaque média versionné (polices, images, audio, vidéo, partitions, documents : voir
`DECLARED_MEDIA_EXTENSIONS`), et tout fichier binaire, doit y figurer, une seule fois.

## Schéma SQLite

`CONTENT_DATABASE_SCHEMA_SQL` crée les tables `sources`, `textes` et `calendrier`. Il est repris
tel quel du socle ; le schéma définitif arrive en phase 1. `PUBLIC_DATABASE_LANGUAGES` vaut
`['la']` : la base publique est latine jusqu'à la phase 7.

## API

| Export | Rôle |
|---|---|
| `RIGHTS_STATUSES`, `PUBLISHABLE_RIGHTS_STATUSES`, `isPublishableRightsStatus` | Statuts et liste blanche |
| `textSourceSchema`, `sourceReviewSchema`, `TextSource` | Fiche de source (zod) |
| `assetManifestSchema`, `declaredAssetSchema`, `DECLARED_MEDIA_EXTENSIONS`, `ASSET_MANIFEST_FILE_NAME` | Manifeste des actifs |
| `validateTextSource`, `validateAssetManifest`, `validateWithSchema` | Validation, problèmes en français (« champ : message ») |
| `CONTENT_DATABASE_SCHEMA_SQL`, `PUBLIC_DATABASE_LANGUAGES` | Base SQLite |

## Exemple

```ts
import { validateTextSource } from '@vigilia/content-schema';

const result = validateTextSource(JSON.parse(texteDeLaFiche));
if (!result.success) console.error(result.problems.join('\n')); // ex. « preuve : Entrée invalide… »
```

## Commandes

```
npm run typecheck -w @vigilia/content-schema
npm run test -w @vigilia/content-schema
```
