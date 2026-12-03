# @vigilia/content-reader

Lit la base de contenu derrière une interface unique, pour Node (CLI, site) et Expo (app).
Le reste du code ne parle jamais SQL directement.

## État en phase 0

Squelette : `src/index.ts` pose seulement les types et l'interface `ContentReader`.

| Phase | Ce qui arrive |
|---|---|
| 1 | Noms alignés sur le schéma définitif de `@vigilia/content-schema` |
| 2 | Implémentation Node (`node:sqlite`), utilisée par `liturgy-cli mass` |
| 3 | Implémentation Expo (`expo-sqlite`) : base préremplie en lecture seule, vérifiée par empreinte |

## API prévue

| Membre | Rôle |
|---|---|
| `findTexts(key)` | Variantes d'un texte (domaine, fichier, section, langue). Tableau vide si absent : l'app affiche « absent », sans remplacer le texte. |
| `listFixedCalendarEntries(monthDay)` | Fêtes fixes d'un jour (MM-JJ), la principale d'abord. |

Types : `TextKey`, `StoredText` (avec `sourceId`, pour afficher la source sous chaque texte),
`FixedCalendarEntry`. L'interface est asynchrone, car `expo-sqlite` l'est.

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
