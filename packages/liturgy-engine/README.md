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

- le **registre des décisions de rubriques**, les **politiques**, le **point de décision** et
  l'**explication** (lot P08, ADR 0008, sections 3.5, 3.6 et 7) :
  - `src/rubric-decisions/decision-register.ts` transcrit les 54 entrées de
    `docs/decisions-rubriques.md`, qui seul fait foi ; un méta-test de `tools/reference` vérifie que
    les deux disent la même chose, champ par champ ;
  - `src/settings.ts` : politiques `current` (par défaut), `divinum-officium`, `written-rubrics`, et
    options imposées par décision ;
  - `applyDecision` (`src/rubric-decisions/apply-decision.ts`) calcule l'issue de chaque option, garde
    celle des réglages et note dans le carnet si les options divergent ce jour-là ;
  - `src/rubric-decisions/decision-points-pending.ts` liste les décisions de la phase 2 dont le point
    de décision n'est pas encore écrit : toutes au lot P08 ; chaque lot retire les siennes, la liste
    est vide à la fin du lot P15 ;
  - `src/explanation/` : étapes de l'explication (`recordStep`), catalogue des règles
    (`RULE_CATALOGUE`, branches de l'occurrence et de la préséance de l'ADR 0008, section 5.4), et
    citations (« CR n. 91 », « `hc` l. 365 »). Le moteur ne fabrique aucune phrase.

  Aucun point de décision n'est encore branché dans un calcul : le calendrier et la messe arrivent dans
  les lots suivants de la phase 2 (ADR 0008).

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
| `RUBRIC_DECISIONS`, `RUBRIC_DECISION_IDS` | Registre des décisions de rubriques (54 entrées, ordre du registre) ; identifiants. |
| `getRubricDecision(id)`, `findRubricDecision(id)`, `isRubricDecisionId(value)`, `listRubricDecisionOptions(decision)` | Entrée d'un identifiant connu ; entrée ou `null` ; test d'un identifiant ; identifiants des options (`do` d'abord). |
| `RubricDecision`, `RubricDecisionId`, `RubricDecisionOptionId<Id>`, `RubricDecisionStatus`, `DaySet`… | Types du registre (ADR 0008, section 7.1). `RubricDecisionOptionId<Id>` : options d'une entrée, vérifiées à la compilation. |
| `DECISION_POINTS_PENDING`, `hasDecisionPoint(id)` | Décisions de la phase 2 sans point de décision écrit ; vrai si le point est écrit (phase 2, hors de la liste). |
| `RUBRIC_POLICY_IDS`, `EngineSettings`, `DEFAULT_ENGINE_SETTINGS` | Politiques ; réglages d'un calcul `{ policy, overrides }` ; réglages par défaut (`current`, aucune option imposée). |
| `parseEngineSettings(input)`, `listEngineSettingsProblems(input)`, `isRubricPolicyId(value)` | Contrôle des réglages reçus (politique, décision et option connues) ; erreur en français. |
| `selectPolicyOption(decision, policy)`, `selectDecisionOption(id, settings)`, `describeCurrentOption(decision)` | Option d'une entrée sous une politique ; option prise avec des réglages (option imposée d'abord) ; réglage courant. |
| `applyDecision(id, outcomes, context, describe)` | Point de décision : une issue par option du registre (fonctions sans effet ; options vérifiées à la compilation, figé par des `@ts-expect-error` dans les tests, et à l'exécution), l'issue de l'option prise est rendue ; la trace `AppliedDecision` (option, `isDoOption`, `isOverride`, issues décrites, `optionsDisagree`), gelée, est notée au carnet. Erreur si les options ne sont pas celles du registre, ou si une issue note au carnet. |
| `createExplanationRecorder()`, `recordStep(recorder, ruleId, parameters?, decision?)`, `listRecordedSteps(recorder)`, `listAppliedDecisions(recorder)`, `findLastAppliedDecision(recorder, id)` | Carnet d'un calcul, **opaque** : son contenu est dans une table interne du module. Un littéral n'est pas un carnet (refusé à la compilation : marque non exportée) ; une copie (`{ ...carnet }`) ou un objet converti (`as`) compilent, mais chaque fonction les refuse à l'exécution (« Carnet inconnu »). Les listes se lisent par copie, étapes et traces sont gelées. `recordStep` note une étape (la règle doit déclarer la décision dans `decisionIds`, et la décision doit être la trace notée par `applyDecision` dans ce calcul) ; `listAppliedDecisions` rend les traces que lit la comparaison ; `findLastAppliedDecision` rend la dernière application d'une décision. Les fonctions qui notent une trace, comptent les entrées ou contrôlent une étape (`recordAppliedDecision`, `countRecordedEntries`, `describeStepDecisionProblem`) restent internes, et le champ `exports` du paquet n'expose pas leur fichier : une trace ne vient que d'`applyDecision`. |
| `RULE_CATALOGUE`, `RULE_IDS`, `RuleId`, `getRuleCatalogueEntry(ruleId)`, `isRuleId(value)` | Catalogue des règles : modèle de phrase, citations, lignes de DO, `isDoOnly`, décisions consultées. Une règle qui n'est pas propre à DO cite le Code (CR), sauf une exception listée par le test avec sa raison (`precedence.epiphany-week-commune` : VAR n. 23 seul). |
| `formatRubricCitation(citation)`, `formatDoSourceCitation(source)`, `RUBRIC_SOURCES` | Citations au format du registre : « CR n. 91 », « TAB, note 1 », « `hc` l. 365 ». |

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
Copyright (c) 2026 Divinum Officium. `src/text/escapes.ts`, `src/settings.ts`, `src/rubric-decisions/` et
`src/explanation/` sont du code de Vigilia (MPL-2.0) : ils citent les lignes de Divinum Officium, sans
en porter le code.
