# @vigilia/liturgy-engine

Moteur liturgique de Vigilia : calendrier de 1960, composition de la messe et de l'office.

- TypeScript pur, **zéro I/O**, sans Expo ni React : il tourne dans Node, l'app et le site.
- Pas de types Node dans `tsconfig.json` : le compilateur refuse `process`, `fs` ou le DOM.
- Une date liturgique sera un jour civil (année, mois, jour), sans heure ni fuseau.

## État en phase 1

Seules les **conditions de rubriques** sont là, portées depuis `SetupString.pl` de
[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT).
Le code vient du prototype (`socle-liturgique/src/conditions.ts`). Ses noms sont passés en anglais
en phase 1 (ADR 0007) ; sa logique est inchangée. Le calendrier et la messe arrivent en phase 2.

## API

| Export | Rôle |
|---|---|
| `evaluateCondition(condition, context?)` | Évalue une condition (« rubrica 196 aut tempore paschali »). Rend `true`, `false`, ou `null` si la réponse dépend du jour. |
| `processConditionalLines(lines, context?)` | Applique les conditions « (sed rubrica …) » à une suite de lignes. Rend `{ lines, isDayDependent }`. |
| `CONDITIONAL_PATTERN` | Motif d'une condition entre parenthèses, utilisé par le lecteur de fichiers. |
| `BLANK_LINE_PATTERN` | Ligne vide pour les conditions (Perl `$blankline_regex`) : rien, des espaces, ou « _ » seul. Elle ferme un bloc « versus » ou « omittitur ». Utilisé par le lecteur de fichiers (`isSingleFixedLine`). |
| `DEFAULT_RUBRICS_VERSION` | Version des rubriques par défaut : « Rubrics 1960 - 1960 ». |
| `ConditionTruth`, `ConditionContext` | Types : valeur à trois états ; contexte `{ rubricsVersion?, subjects? }` (sujets connus du jour). |

## Exemple

```ts
import { evaluateCondition, processConditionalLines } from '@vigilia/liturgy-engine';

evaluateCondition('rubrica 196'); // true
evaluateCondition('tempore paschali'); // null : dépend du jour
evaluateCondition('tempore paschali', { subjects: { tempore: 'Octava Paschæ' } }); // true

processConditionalLines(['ancien', '(sed rubrica 196)', 'nouveau']).lines; // ['nouveau']
```

## Commandes

```
npm run typecheck -w @vigilia/liturgy-engine
npm run test -w @vigilia/liturgy-engine
```

## Mentions

Algorithme des conditions : Divinum Officium, licence MIT, Copyright (c) 2026 Divinum Officium.
