# @vigilia/liturgy-engine

Moteur liturgique de Vigilia : calendrier de 1960, composition de la messe et de l'office.

- TypeScript pur, **zéro I/O**, sans Expo ni React : il tourne dans Node, l'app et le site.
- Pas de types Node dans `tsconfig.json` : le compilateur refuse `process`, `fs` ou le DOM.
- Une date liturgique sera un jour civil (année, mois, jour), sans heure ni fuseau.

## État en phase 0

Seules les **conditions de rubriques** sont là, portées depuis `SetupString.pl` de
[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT).
Le code vient de `socle-liturgique/src/conditions.ts` et garde ses noms français.
Le renommage en anglais est prévu en phase 1. Le calendrier et la messe arrivent en phase 2.

## API

| Export | Rôle |
|---|---|
| `vero(condition, ctx?)` | Évalue une condition (« rubrica 196 aut tempore paschali »). Rend `true`, `false`, ou `null` si la réponse dépend du jour. |
| `traiterLignes(lignes, ctx?)` | Applique les conditions « (sed rubrica …) » à une suite de lignes. Rend les lignes retenues et `dynamique`. |
| `COND` | Motif d'une condition entre parenthèses, utilisé par le lecteur de fichiers. |
| `VERSION` | Version des rubriques par défaut : « Rubrics 1960 - 1960 ». |
| `Verite`, `Contexte` | Types : valeur à trois états, sujets connus du jour. |

## Exemple

```ts
import { traiterLignes, vero } from '@vigilia/liturgy-engine';

vero('rubrica 196'); // true
vero('tempore paschali'); // null : dépend du jour
vero('tempore paschali', { sujets: { tempore: 'Octava Paschæ' } }); // true

traiterLignes(['ancien', '(sed rubrica 196)', 'nouveau']).lignes; // ['nouveau']
```

## Commandes

```
npm run typecheck -w @vigilia/liturgy-engine
npm run test -w @vigilia/liturgy-engine
```

## Mentions

Algorithme des conditions : Divinum Officium, licence MIT, Copyright (c) 2026 Divinum Officium.
