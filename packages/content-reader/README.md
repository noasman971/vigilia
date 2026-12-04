# @vigilia/content-reader

Lit la base de contenu derrière une interface unique, pour Node (CLI, site) et Expo (app).
Le reste du code ne parle jamais SQL directement.

## État en phase 1

Interface seule : `src/index.ts` pose les types et l'interface `ContentReader`, sans implémentation.
Les noms suivent le schéma version 1 de `@vigilia/content-schema` (ADR 0007) : `snake_case` de la base
devient `camelCase`, `is_day_dependent` devient un booléen, `authors` et `languages` des tableaux.

| Phase | Ce qui arrive |
|---|---|
| 2 | Implémentation Node (`node:sqlite`), utilisée par `liturgy-cli mass` |
| 3 | Implémentation Expo (`expo-sqlite`) : base préremplie en lecture seule, vérifiée par empreinte |

Une implémentation lit d'abord `PRAGMA user_version` : version inconnue, elle s'arrête avec un message
clair, sans lire « au mieux ».

## API prévue

| Membre | Rôle |
|---|---|
| `readMetadata()` | Table `metadata` : version, sorte de base, commits, langues, nombre de textes, empreinte. |
| `findTexts(key)` | Variantes d'un texte (domaine, fichier, section, langue), par `position` croissante. Tableau vide si absent : l'app affiche « absent », sans remplacer le texte. |
| `readTextProvenance(key)` | Source, auteurs, édition, lien, licence, statut, preuve, fichier numérique, et les deux relectures (texte, fiche). `null` si absent. |
| `listFixedCalendarEntries(monthDay)` | Fêtes fixes d'un jour (MM-JJ), la principale d'abord. `01-00` n'est pas une date : c'est la clé d'une fête sans date fixe (« Sanctissimi Nominis Iesu »), à placer en phase 2 (`docs/calendrier.md`). |

Types : `TextKey`, `TextVariantKey` (clé stable, avec `variantCondition` : celle que gardent les notes et
signets, jamais `texts.id`), `StoredText` (avec `sourceId`, `reviewer`, `reviewedOn`),
`FixedCalendarEntry`, `ContentDatabaseMetadata`, `TextProvenance`, `TextDomain`, `LanguageCode`.
L'interface est asynchrone, car `expo-sqlite` l'est.

## Exemple (dès la phase 2)

```ts
import type { ContentReader } from '@vigilia/content-reader';

async function readIntroit(reader: ContentReader): Promise<string | undefined> {
  const [introit] = await reader.findTexts({
    domain: 'missa',
    file: 'Sancti/10-07',
    section: 'Introitus',
    language: 'la',
  });
  return introit?.content;
}
```

## Commandes

```
npm run typecheck -w @vigilia/content-reader
```
