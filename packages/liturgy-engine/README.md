# @vigilia/liturgy-engine

Moteur liturgique de Vigilia : calendrier de 1960, composition de la messe et de l'office.

- TypeScript pur, **zéro I/O**, sans Expo ni React : il tourne dans Node, l'app et le site.
- Pas de types Node dans `tsconfig.json` : le compilateur refuse `process`, `fs` ou le DOM.
- Une date liturgique est un jour civil (année, mois, jour), sans heure ni fuseau (`CivilDate`).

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

Portés depuis `Date.pm` de Divinum Officium (lot P07, ADR 0008, section 5.1 ; règles dans
`docs/calendrier.md`, « Règles écrites ») : les **dates** (`src/dates/`). Jour civil et domaine
1583-4099, Ier dimanche de l'Avent (`getadvent`), lettres dominicales (d'après `load_transfers`,
`Directorium.pm`), semaine liturgique (`getweek`), clé du temporal (nom du jour d'`occurrence`,
`horascommon.pl` l. 141 et 906), semaine du mois d'août à novembre (`monthday`, 1960), clé du
sanctoral (`get_sday`). Pour le jour même : le « lendemain » (Vêpres, Complies) est en phase 5. La clé
`temporal` est comparée à DO sur 2020-2050 : 0 écart (`docs/fidelite.md`). Pâques n'est pas portée :
algorithme « anonyme » grégorien, écrit pour Vigilia (`geteaster` de DO, tiré d'un module CPAN de
licence non vérifiée, ne sert que d'oracle ; mêmes dates de 1583 à 4099).

Code de Vigilia, rien de porté :

- l'**échappement « ~ »** des lignes déjà traitées (`src/text/escapes.ts`, lot P04, ADR 0008,
  section 4.5, point 3). Le constructeur de la base l'applique aux lignes d'un texte devenu dépendant
  du jour par un renvoi gardé ; le moteur n'a pas d'étape à lui : `processConditionalLines` ôte ce
  « ~ », une seule fois, comme `process_conditional_lines` de Divinum Officium (SetupString.pl
  l. 464).

Le reste du calendrier et la messe arrivent dans les lots suivants de la phase 2 (ADR 0008).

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
| `CivilDate`, `DayOfWeek` | Types : jour civil `{ year, month, day }` ; jour de la semaine, 0 = dimanche … 6 = samedi. |
| `parseCivilDate(text)`, `formatCivilDate(date)`, `createCivilDate(year, month, day)` | Lit « AAAA-MM-JJ » ; écrit une date ; crée une date contrôlée. `RangeError` si la forme est autre, si la date n'existe pas ou est hors de 1583-4099. |
| `FIRST_SUPPORTED_YEAR`, `LAST_SUPPORTED_YEAR`, `isSupportedCivilDate`, `assertSupportedCivilDate`, `assertSupportedYear` | Domaine accepté (1583 à 4099) et contrôles. |
| `isLeapYear`, `countDaysInMonth`, `countDaysInYear` | Année bissextile grégorienne (`leapyear`), longueurs. |
| `computeDayOfWeek(date)`, `computeDayOfYear(date)`, `convertDayOfYearToDate(year, n)` | `day_of_week`, `date_to_ydays`, `ydays_to_date`. Tous contrôlés : `RangeError` pour une date inexistante ou hors du domaine. |
| `computeEasterDate(year)` | Pâques, algorithme « anonyme » grégorien (code de Vigilia ; mêmes dates que `geteaster` de DO). |
| `computeFirstAdventSunday(year)` | Ier dimanche de l'Avent (`getadvent`), du 27 novembre au 3 décembre. |
| `computeDominicalLetters(year)`, `DominicalLetter`, `DominicalLetters` | Lettres dominicales `{ beforeLeapDay, afterLeapDay }`, de « A » à « G », égales en année commune. |
| `computeLiturgicalWeek(date, domain)`, `LiturgicalWeek` | Nom de la semaine (`getweek`) : `Adv1`, `Nat02`, `Epi3`, `Quadp2`, `Quad6`, `Pasc0`, `Pent19`, `Pent24` ; à la messe, `PentEpi4` pour un dimanche après l'Épiphanie reporté. |
| `computeWeekNameAfterOccurrence(date, domain)` | Nom du jour après `occurrence` : `Nat<jour>` sans zéro en janvier avant le 14 (hors `Epi…`). |
| `describeWeekDay(week, dayOfWeek)`, `computeTemporalKey(date, domain)` | Clé du temporal : `Pent17-3`, `Nat2`, `PentEpi4-0`. |
| `computeMonthWeek(date, reading)`, `MonthWeekReading` | Semaine du mois d'août à novembre (`monthday`, 1960) : `093-3` (mercredi des Quatre-Temps de septembre), ou `null`. `reading` : option de la décision `monthWeeksOctoberNovember` (semaines omises en octobre et en novembre) : `do` ou `last-weeks-omitted` ; `do` jusqu'au point de décision (phase 5). |
| `computeSanctoralKey(date)`, `LEAP_DAY_SANCTORAL_KEY` | Clé `MM-JJ` du sanctoral (`get_sday`) : en année bissextile, le 24 février est `02-29`, les 25 à 29 février sont `02-24` à `02-28`. |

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

Algorithme des conditions, lecture des renvois et substitutions, dates : Divinum Officium, licence
MIT, Copyright (c) 2026 Divinum Officium. `src/text/escapes.ts` et le calcul de Pâques
(`computeEasterDate`) sont du code de Vigilia (MPL-2.0).
