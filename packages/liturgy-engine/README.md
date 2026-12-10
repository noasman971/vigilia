# @vigilia/liturgy-engine

Moteur liturgique de Vigilia : calendrier de 1960, composition de la messe et de l'office.

- TypeScript pur, **zéro I/O**, sans Expo ni React : il tourne dans Node, l'app et le site.
- Pas de types Node dans `tsconfig.json` : le compilateur refuse `process`, `fs` ou le DOM.
- Une date liturgique sera un jour civil (année, mois, jour), sans heure ni fuseau.

## État

Portés depuis `SetupString.pl` de
[Divinum Officium](https://github.com/DivinumOfficium/divinum-officium) (licence MIT) :

- les **conditions de rubriques** (`src/conditions.ts`). Le code vient du prototype
  (`socle-liturgique/src/conditions.ts`). Ses noms sont passés en anglais en phase 1 (ADR 0007) ; sa
  logique est inchangée ;
- la **lecture des renvois** « @Fichier:Section:substitutions » et leurs **substitutions** à la façon
  de Perl (`src/text/perl-substitution.ts`). Déplacées de `content-builder` en phase 2 (lot P03,
  ADR 0008, section 4.5), sans changement : le constructeur de la base s'en sert, le moteur s'en
  servira pour les renvois gardés. À la relecture de P03, la sélection de lignes a été alignée sur
  Perl (longueur négative, fin « 0 ») et un début « 0 » est refusé (`docs/fidelite.md`).

Code de Vigilia, rien de porté :

- l'**échappement « ~ »** des lignes déjà traitées (`src/text/escapes.ts`, lot P04, ADR 0008,
  section 4.5, point 3). Le constructeur de la base l'applique aux lignes d'un texte devenu dépendant
  du jour par un renvoi gardé ; le moteur n'a pas d'étape à lui : `processConditionalLines` ôte ce
  « ~ », une seule fois, comme `process_conditional_lines` de Divinum Officium (SetupString.pl
  l. 464).

Le calendrier et la messe arrivent dans les lots suivants de la phase 2 (ADR 0008).

Garde-fous ESLint (ADR 0008, section 3.7), dans `src` : ni `Date` (valeur, `new Date`, type,
`typeof Date`, `globalThis.Date`) ni `Intl.DateTimeFormat`, qui lit l'horloge et le fuseau ; fonctions
de 40 lignes au plus. Dans tout le paquet (code et tests) : aucun module de Node (`node:*` et noms
nus), aucun `import()` (dynamique ou dans un type), aucun paquet `@vigilia/*` sauf `content-schema`
(ci-dessous). Ces règles évitent une erreur ; elles n'arrêtent pas un contournement voulu.

Données (lot P05, ADR 0008, section 4.2) : le moteur ne lit pas la base. Il recevra un instantané
`CalendarData` et un `TextLookup` synchrone, dont les types sont dans `@vigilia/content-schema`
(`src/engine-data.ts`), sa seule dépendance. Il les importe par `import type` seulement, et les
réexporte par `export type { … } from` : rien de ce paquet, zod compris, n'entre dans le moteur.
ESLint refuse une valeur importée, `import { type X }` et `export { type X } from`, qui gardent le
module à l'exécution. `@vigilia/content-reader` fabrique ces objets ; le moteur ne dépend pas de lui,
même en test (ESLint le refuse aussi) : la clé de `CalendarData.headers` (`${domain}:${file}`) sera
écrite par le moteur lui-même (lot P09), pas prise à `makeHeadersKey`.

## API

| Export | Rôle |
|---|---|
| `evaluateCondition(condition, context?)` | Évalue une condition (« rubrica 196 aut tempore paschali »). Rend `true`, `false`, ou `null` si la réponse dépend du jour. |
| `processConditionalLines(lines, context?)` | Applique les conditions « (sed rubrica …) » à une suite de lignes. Rend `{ lines, isDayDependent }`. |
| `CONDITIONAL_PATTERN` | Motif d'une condition entre parenthèses, utilisé par le lecteur de fichiers. |
| `BLANK_LINE_PATTERN` | Ligne vide pour les conditions (Perl `$blankline_regex`) : rien, des espaces, ou « _ » seul. Elle ferme un bloc « versus » ou « omittitur ». Utilisé par le lecteur de fichiers (`isSingleFixedLine`). |
| `DEFAULT_RUBRICS_VERSION` | Version des rubriques par défaut : « Rubrics 1960 - 1960 ». |
| `ConditionTruth`, `ConditionContext` | Types : valeur à trois états ; contexte `{ rubricsVersion?, subjects? }` (sujets connus du jour). |
| `parseInclusion(line)` | Lit un renvoi « @Fichier:Section:substitutions » (ligne qui commence par « @ »). Rend `{ file?, section?, substitutions? }` ou `null`. |
| `INCLUSION_PATTERN` | Motif d'un renvoi (Perl `$InclusionRegex`), lu sur une ligne. |
| `applyInclusionSubstitutions(text, substitutions)` | Applique les substitutions d'un renvoi, comme `do_inclusion_substitutions` : `s/motif/remplacement/drapeaux` à la façon de Perl, sélection de lignes (« 2 », « 2-4 », « !2 » ; « 4-2 » et « 2-0 » comme Perl). Rend `{ text, rejectedSubstitutions }` ; une expression refusée (motif non pris en charge, sélection qui commence à la ligne 0) laisse le texte inchangé. |
| `substituteLikePerl`, `translatePerlPattern`, `selectLines` | Pièces de la précédente : une substitution, la traduction d'un motif Perl (`$` de fin, `^` avec `/m`, `\w` Unicode ; `null` si non pris en charge), une sélection de lignes (`splice` de Perl ; `RangeError` si la première ligne est avant 1). |
| `Inclusion`, `InclusionSubstitutionResult` | Types des deux fonctions ci-dessus. |
| `escapeFixedText(text)` | Échappe chaque ligne d'un texte déjà traité (`escapeFixedLine`). Appelé par le constructeur de la base, jamais sur un `__preamble` ; `processConditionalLines` ôte ensuite le « ~ », une fois. |
| `escapeFixedLine(line)` | « ~ » devant une ligne qui commence par une condition ou par « ~ », la ligne telle quelle sinon : `processConditionalLines([escapeFixedLine(line)], context).lines` vaut `[line]` pour tout contexte. |
| `isAlteredByConditions(line)` | La ligne changerait-elle en passant par `processConditionalLines` ? Oui si elle commence par une condition (espaces compris) ou par « ~ ». |
| `LINE_ESCAPE` | Marque d'échappement de Divinum Officium en tête de ligne : « ~ ». |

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

Algorithme des conditions, lecture des renvois et substitutions : Divinum Officium, licence MIT,
Copyright (c) 2026 Divinum Officium. `src/text/escapes.ts` est du code de Vigilia (MPL-2.0).
