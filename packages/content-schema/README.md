# @vigilia/content-schema

Ce que le contenu doit respecter : statuts de droits, fiches de sources, manifeste des actifs,
schémas SQLite de la base et de la bibliothèque ; et le contrat de données du moteur liturgique. Aucune I/O : utilisable
dans Node, l'app et le site.

## Statuts de droits

| Statut | Publiable ? | Sens |
|---|---|---|
| `libre` | oui | Domaine public, preuve à l'appui |
| `licence_ouverte` | oui | Licence ouverte (MIT, CC0, CC BY…), preuve à l'appui |
| `a_clarifier` | non | Droits incertains |
| `autorisation_requise` | non | Accord écrit nécessaire |

La base publique et la bibliothèque publique fonctionnent par **liste blanche** (`PUBLISHABLE_RIGHTS_STATUSES`) :
un statut ajouté plus tard reste dehors tant qu'on ne l'ajoute pas à cette liste.

## Fiche de source : `content/sources/<id>.json`

Tous les champs sont obligatoires et non vides, sauf `toProve` et `review`. Un champ
inconnu est refusé (les anciens noms français aussi). Schéma : ADR 0007, section 3.

| Champ | Contenu |
|---|---|
| `id` | Identifiant, égal au nom du fichier (minuscules, chiffres, tirets). `assets` est réservé |
| `name` | Nom lisible |
| `authors` | Liste des auteurs, traducteurs ou projets |
| `edition` | Édition ou version précise (date, commit, volume) |
| `url` | Lien http ou https vers la source |
| `license` | Licence ou situation juridique |
| `rightsStatus` | Statut pour l'application : la base et la bibliothèque publiques n'admettent que `libre` et `licence_ouverte` |
| `proof` | Où le statut a été établi |
| `digitalFile` | Fichier numérique utilisé (numérisation, OCR, saisie) : origine, conditions, preuve |
| `note` | Réserves, contrôles restants |
| `toProve` | Facultatif : ce qui reste à prouver, à demander ou à faire relire. L'app le montre dans « Sources et licences », sous « Reste à faire » |
| `review` | Facultatif : relecture de la **fiche**, `{ "reviewer": "…", "reviewedOn": "AAAA-MM-JJ" }`. Ce n'est pas la relecture des textes |

## Manifeste des actifs : `content/sources/assets.json`

`{ "assets": [{ "path", "origin", "license", "rightsStatus", "proof", "sha256" }] }`.

| Champ | Contenu |
|---|---|
| `path` | Depuis la racine du dépôt, avec « / » |
| `origin` | Auteur, outil, modèle, lien |
| `license` | Licence du fichier lui-même |
| `rightsStatus` | Un des statuts ci-dessus ; `verifier-droits` exige un statut publiable |
| `proof` | Où la licence est écrite |
| `sha256` | Empreinte du fichier, 64 caractères hexadécimaux en minuscules ; `verifier-droits` la compare |

Chaque média versionné (polices, images, audio, vidéo, partitions, documents : voir
`DECLARED_MEDIA_EXTENSIONS`), et tout fichier binaire, doit y figurer, une seule fois
(« path déclaré deux fois » sinon).

## Schéma SQLite de la base de contenu, version 2

`CONTENT_DATABASE_SCHEMA_SQL` crée, pour la base publique comme pour la base privée :

| Objet | Contenu |
|---|---|
| `metadata` | `name`, `value` : les 9 noms de `CONTENT_METADATA_NAMES` (version, sorte de base, date, commits, langues, nombre de textes, empreinte du contenu) |
| `sources` | Copie des fiches retenues : `authors` en tableau JSON, `digital_file`, `reviewer` et `reviewed_on` depuis `review` |
| `texts` | `domain`, `file`, `section`, `variant_condition`, `language`, `position`, `is_day_dependent`, `content`, `source_id`, `reviewer`, `reviewed_on`. Clé unique : `(domain, file, section, variant_condition, language)` |
| `calendar_entries` | Fêtes fixes de 1960 : `month_day`, `position`, `file`, `title`, `rank`, `source_id` |
| `temporal_substitutions` | Remplacements du temporal de 1960 (`Tabulae/Tempora/Generale.txt`) : `from_file` (clé primaire), `to_file`, `source_id` ; `STRICT`, `CHECK` : les deux fichiers commencent par `Tempora/` et diffèrent (depuis la version 2 ; ADR 0008, section 4.4) |
| `text_provenance` | Vue : chaque texte avec sa source, et les deux relectures (texte, fiche) séparées |

`PRAGMA user_version` vaut `CONTENT_DATABASE_SCHEMA_VERSION` (2 : table `temporal_substitutions`
depuis le lot P06 de la phase 2, ADR 0008, section 4.4). Les contraintes `CHECK` reprennent
`RIGHTS_STATUSES` et `TEXT_DOMAINS`. Une section sans en-tête s'appelle `__preamble`
(`PREAMBLE_SECTION_NAME`). Un renvoi introuvable laisse la marque « ⟦manquant Fichier:Section⟧ »
(`MISSING_REFERENCE_MARKER_PREFIX`). `PUBLIC_DATABASE_LANGUAGES` vaut `['la']` : la base publique est
latine jusqu'à la phase 7. Sens de chaque colonne : ADR 0007, section 2.

## Schéma SQLite de la bibliothèque, version 1

`src/library-schema.ts` : `LIBRARY_DATABASE_SCHEMA` crée les cinq tables, `LIBRARY_DATABASE_SCHEMA_VERSION` va dans
`PRAGMA user_version`. Le même schéma sert à la version publique et à la version privée.

| Table | Contenu |
|---|---|
| `metadata` | `kind` : « public » ou « private » |
| `bibles` | Une ligne par Bible : nom, langue, numéros des psaumes, mention de la licence, fiche, statut |
| `books` | Les livres, dans l'ordre de la Vulgate, avec leur nombre de chapitres |
| `verses` | Les versets, avec les numéros de leur source ; `ends_paragraph` pour un alinéa |
| `documents` | Textes en JSON : prières, chapelets, commentaires, églises, et `sources`, la liste des sources |

Trois lecteurs : le constructeur (`@vigilia/content-builder`, `src/library/`) importe le schéma ; l'app
(`apps/mobile/src/library/open-library.ts`) recopie la version, avec un type qui refuse la compilation si elle diffère ;
`apps/mobile/scripts/copy-content.mjs` les lit dans le texte du fichier. **Garder donc la forme des deux `export const`** : le nombre
sur une ligne, le SQL entre deux accents graves, sans accent grave dedans. Colonnes : `docs/modele-de-donnees.md`, « La bibliothèque ».

## API

| Export | Rôle |
|---|---|
| `RIGHTS_STATUSES`, `PUBLISHABLE_RIGHTS_STATUSES`, `isPublishableRightsStatus` | Statuts et liste blanche |
| `textSourceSchema`, `sourceReviewSchema`, `SOURCE_ID_PATTERN`, `RESERVED_SOURCE_IDS`, `TextSource` | Fiche de source (zod) |
| `assetManifestSchema`, `declaredAssetSchema`, `DECLARED_MEDIA_EXTENSIONS`, `ASSET_MANIFEST_FILE_NAME`, `isRepositoryRelativePath` | Manifeste des actifs |
| `validateTextSource`, `validateAssetManifest`, `validateWithSchema` | Validation, problèmes en français (« champ : message ») |
| `CONTENT_DATABASE_SCHEMA_SQL`, `CONTENT_DATABASE_SCHEMA_VERSION`, `CONTENT_METADATA_NAMES`, `CONTENT_DATABASE_KINDS`, `TEXT_DOMAINS`, `PREAMBLE_SECTION_NAME`, `MISSING_REFERENCE_MARKER_PREFIX`, `PUBLIC_DATABASE_LANGUAGES` | Base SQLite |
| `LIBRARY_DATABASE_SCHEMA`, `LIBRARY_DATABASE_SCHEMA_VERSION` | Bibliothèque : tables et version |
| `CalendarData`, `TextLookup`, `FileHeaders`, `StoredVariant`, `FixedCalendarEntry`, `FileId`, `CALENDAR_SECTION_PATTERN` | Contrat entre le moteur et les données (`src/engine-data.ts`, plus bas) |

### Sous-chemins

| Import | Contenu | Charge zod ? |
|---|---|---|
| `@vigilia/content-schema` | Tout ce qui précède | oui |
| `@vigilia/content-schema/database-schema` | Schéma SQL, version, `TEXT_DOMAINS`, noms de `metadata` (`src/database-schema.ts`) | non |
| `@vigilia/content-schema/engine-data` | Contrat du moteur (`src/engine-data.ts`) | non |

`content-reader` prend ses valeurs par les sous-chemins : zod, qui ne sert qu'à valider les fiches, n'entre pas dans
l'app par lui. Un `import type` peut viser l'index : il ne charge rien.

## Contrat du moteur : `src/engine-data.ts`

Types seulement, plus une expression régulière (ADR 0008, section 4.2). Le moteur l'importe par
`import type` (et réexporte par `export type { … } from`) : rien de ce paquet, zod compris, n'entre
dans le moteur. ESLint le contrôle dans le moteur (ADR 0008, section 3.7) : valeur importée,
`import { type X }`, `export { type X } from`, `export *`, `import()` refusés.
`@vigilia/content-reader` fabrique ces objets depuis la base ou depuis la mémoire.

| Type | Contenu |
|---|---|
| `CalendarData` | Instantané immuable : version du schéma, empreinte, fêtes fixes par `MM-JJ`, remplacements du temporal, en-têtes par `${domain}:${file}`, sections de `Psalterium/Comment` |
| `FileHeaders` | Pour un fichier latin d'un domaine : sections de `CALENDAR_SECTION_PATTERN` avec leurs variantes, et noms de toutes ses sections (au moins une variante dans la base ; l'existence un jour donné dépend des conditions) |
| `StoredVariant` | `variantCondition`, `text` (jamais réécrit), `isDayDependent` |
| `FixedCalendarEntry` | Une ligne de `calendar_entries` (déplacé de `content-reader` au lot P05) |
| `TextLookup` | `findVariants(domaine, fichier, section, langue)`, `hasFile(domaine, fichier)` (latin, un seul domaine : pas `checklatinfile` de Divinum Officium, voir le TSDoc), synchrones |

`CALENDAR_SECTION_PATTERN` : `Rank`, `Rule`, `Officium`, `Name` et toute section qui commence par
`Commemoratio`.

## Exemple

```ts
import { validateTextSource } from '@vigilia/content-schema';

const result = validateTextSource(JSON.parse(texteDeLaFiche));
if (!result.success) console.error(result.problems.join('\n')); // ex. « proof : … »
```

## Commandes

```
npm run typecheck -w @vigilia/content-schema
npm run test -w @vigilia/content-schema
```
