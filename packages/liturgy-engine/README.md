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
  ADR 0008, section 4.5), sans changement : le constructeur de la base s'en sert, et le moteur pour
  les renvois gardés depuis le lot P13 (`src/text/kept-references.ts`). À la relecture de P03, la sélection de lignes a été alignée sur
  Perl (longueur négative, fin « 0 ») et un début « 0 » est refusé (`docs/fidelite.md`).

Portés depuis `Date.pm` de Divinum Officium (lot P07, ADR 0008, section 5.1 ; règles dans
`docs/calendrier.md`, « Règles écrites ») : les **dates** (`src/dates/`). Jour civil et domaine
1583-4099, Ier dimanche de l'Avent (`getadvent`), lettres dominicales (d'après `load_transfers`,
`Directorium.pm`), semaine liturgique (`getweek`), clé du temporal (nom du jour d'`occurrence`,
`horascommon.pl` l. 141 et 906), semaine du mois d'août à novembre (`monthday`, 1960), clé du
sanctoral (`get_sday`). Pour le jour même ; le « lendemain » (Vêpres, Complies) est au lot L6 (`src/calendar/next-day-week.ts`). La clé
`temporal` est comparée à DO sur 2020-2050 : 0 écart (`docs/fidelite.md`). La semaine de DO
ne suit pas les bornes des temps : le **temps liturgique** d'un jour (Avent, Carême, Semaine sainte…) est un
code à part, écrit pour Vigilia (`computeLiturgicalSeason`, `LiturgicalDay.season` ; `docs/calendrier.md`,
« Temps liturgiques : bornes »). Pâques n'est pas portée non plus :
algorithme « anonyme » grégorien, écrit pour Vigilia (`geteaster` de DO, tiré d'un module CPAN de
licence non vérifiée, ne sert que d'oracle ; mêmes dates de 1583 à 4099).

Portés depuis `SetupString.pl`, `horascommon.pl` et `Directorium.pm` (`transfered`, l. 233-290 :
office transféré ailleurs) (lot P09, ADR 0008, sections 5.2 et 5.3 ; règles dans `docs/calendrier.md`) :
le **calendrier d'un jour avant l'occurrence**.

- `src/data/` : en-têtes d'un fichier dans l'instantané `CalendarData` (variante gardée, titre pris
  dans [Officium], ligne de [Rank], lignes de [Rule], renvois d'une ligne, domaine lu par la messe,
  existence en latin).
- `src/calendar/` : transferts de l'année calculés par règles (T1 à T17, `transfer-rules.ts`, code
  de Vigilia : les 70 tables de DO ne servent que d'oracle) ; transferts d'un jour ; candidats du
  temporal (remplacements de 1960, effets d'`officestring`) et du sanctoral ; fichiers nommés par
  DO (`special-files.ts`). `computeCalendarCandidates` réunit tout et note chaque règle au carnet.
- Douze points de décision y sont branchés (`calendar-decisions.ts`). L'occurrence, qui choisit le
  gagnant, est au lot P10 (ci-dessous).

Portés depuis `horascommon.pl` (`occurrence`, `precedence`, `extract_common`, `rankname`) (lot P10,
ADR 0008, sections 5.4 à 5.7 ; règles dans `docs/calendrier.md`) : le **gagnant et la classe d'un
jour**, dans `src/precedence/`.

- Occurrence : retraits du sanctoral (c1, c3, c4, c5) et du temporal (b1, b2), office de la Vierge le
  samedi, dimanche dans l'octave de Noël, abaissements, gagnant ; une fonction par branche, avec sa
  règle au catalogue. Préséance : gagnant lu, règle du jour, commun, retraits de toutes les mémoires,
  rang de l'office du samedi. Classe : libellé de `Psalterium/Comment` et numéro (1 à 4).
- `src/compute-day.ts` : `computeDayInDomain` (un domaine, `horas` ou `missa`) et
  `computeLiturgicalDay` (le jour, à l'office, avec l'explication).
- Neuf points de décision de plus (`holyNameSundayJanuary5Commemoration`, `saturdayJanuary12Office`,
  `saturdayOfOurLadyInChristmastide`, `christmasOctaveSundayCommemoration`,
  `holyFamilyJanuary13Sunday`, `lordsFeastsList`, `immaculateOnAdventSunday`,
  `ascensionVigilMassRank`, `saturdayOfficeClass`), et la branche c3 de `vigilsOmitted`.

Écrits pour Vigilia (MPL-2.0) : le tableau des préséances n. 91 en étiquettes (`precedence-table.ts`,
rattachement supposé) et les neuf inversions latentes (`latent-inversions.ts`).

Portés depuis `horascommon.pl` (fin d'`occurrence`, `climit1960`), `orationes.pl` (`oratio`,
`getcommemoratio`, titres de `getrefs`) et `missa/propers.pl` (`oratio`, `setcc`, `getcc`,
`commemoratio`) (lot P11, ADR 0008, sections 6.1, 6.2 et 8.4 ; règles dans `docs/calendrier.md`) :
les **mémoires dites**, dans `src/commemorations/` et `src/precedence/temporal-commemoration.ts`.

- `computePrecedence` rend la liste des mémoires après l'occurrence et la mémoire retenue ;
  `computeLaudesCommemorations` (aussi dans `computeLiturgicalDay`) et `computeMassCommemorations`
  (messe n) rendent les mémoires dites, dans l'ordre, avec un identifiant normalisé
  (`COMMEMORATION_ID_PATTERN`).
- Cinq points de décision (`seasonCommemoration`, `commemorationOrder`,
  `massCommemorationLimitChoice`, `commemorationCountLowerClasses`, `rogationsGreaterLitanies`).
  Écrits pour Vigilia : identifiants, candidates (`commemoration-candidate.ts`), option écrite des
  grandes litanies (`greater-litanies.ts`).

Portés depuis `missa/missa.pl` (`setmissanumber`, messes d'un jour), `missa/ordo.pl` (ordre des
crochets, « Full text »), `missa/propers.pl` (`gloriflag`, `Credo`, `prefatio`, `communicantes`,
`hancigitur`, `itemissaest`, `CheckUltimaEv`, `oratio` pour le couronnement), `Directorium.pm`
(`check_coronatio`), `horascommon.pl` (`precedence` pour les formulaires `m<n>`, `extract_common`)
et `SetupString.pl` (sujet `missa` des conditions) (lot P12, ADR 0008, sections 3.5 et 6.3 ; règles
dans `docs/messe.md`) : le **plan de la messe**, dans `src/mass/`.

- `planMass(date, data, settings)` : jour de la messe, messes du jour, et pour chacune son formulaire
  (nom de la messe, rang, règle jugée pour la messe n, commun), Gloria, Credo, préface,
  Communicantes, Hanc igitur, renvoi, dernier Évangile, oraison du couronnement, mémoires (lot P11),
  explication. Sans textes : la composition est au lot P13.
- Douze points de décision : `massPrecedenceRanks`, `massNumbersShown`, `credoSecondClassFeasts`,
  `credoThirdClassMarianFeasts`, `prefaceFromCommemoration`, `dataPrefaces`, `adventPreface`,
  `firstClassFeastOnSundayPreface`, `saturdayOfOurLadyChristmastidePreface`,
  `pentecostVigilHancIgitur`, `palmSundayLastGospel`, `papalCoronationAnniversary`. Écrits pour
  Vigilia : les options autres que `do` de ces points (fêtes listées du Credo, empêchement et renvoi
  de l'oraison du couronnement, réglage `papalCoronation`).

Écrite pour Vigilia (lot P14, ADR 0008, section 6.5 ; règles dans `docs/calendrier.md`, « Couleur
liturgique ») : la **couleur liturgique** de l'office et de chaque messe, dans `src/color/`. Règles
du Code (CR n. 117-132) : plages du temps, 21 exceptions du sanctoral (`color-exceptions.ts`), commun
→ genre → couleur, temps de Noël ; parties (Rameaux, Vendredi saint, vigile pascale, vigile de la
Pentecôte). `computeLiturgicalDay` rend `color` (office) ; `planMass`, `color` de chaque messe.
Huit points de décision (`roseVestments`, `dayColorSource`, `triduumOfficeColor`,
`easterVigilMassColor`, `pentecostVigilOfficeColor`, `sacredHeartColor`, `dedicationFeasts`,
`trinityAndCorpusChristiColor` ; quatre de plus à la relecture du lot ; `sacredHeartColor`, confirmation,
devient un désaccord à sa seconde relecture). `liturgical_color` de DO (`Main.pm` l. 26-58, heuristique du titre) n'est pas
porté : l'option `do` rend sa couleur là où elle diffère de la règle écrite (cas écrits dans le
code, contrôlés par la comparaison).

Porté pour l'office (phase 5, lot L6 ; règles dans `docs/office.md`, section 3) : l'**office d'une heure**
(`src/concurrence/`). `computeHourOffice(date, hour, data, settings)` rend un `HourOffice` : de Matines à None, l'office
du jour ; à Vêpres et à Complies, le lendemain vu de la veille, le jour à ses secondes Vêpres, puis la concurrence,
branche par branche, dans l'ordre de DO. Le calendrier et l'occurrence reçoivent un `OfficeMoment` facultatif ; absent,
c'est Laudes ou la messe.

Le lot L7 y ajoute les **mémoires dites** de Laudes et de Vêpres (`HourOffice.commemorations`, filtres du soir compris :
`memory-filters.ts`, `src/commemorations/vespers-commemorations.ts`), la semaine du mois et ses questions, l'Écriture de
Matines, et treize points de décision (`concurrence-decisions.ts`, `month-week-decisions.ts`,
`src/office/prayers/holy-week-alleluia.ts`). Règles et liste : `docs/office.md`, section 3.6.

Porté pour l'office (phase 5, lot L5 ; règles dans `docs/office.md`, sections 4.3 à 4.5) : les **psaumes** et les
**prières appelées** :

- `src/office/psalms/` : références (« 144('13b'-21) », « &psalm(144,'13b',21) »), coupe par lignes entières, titre
  des cantiques, marque « /:‡:/ » là où finit l'antienne reprise (CR n. 198), doxologie (`readPsalm`). Le texte est
  celui de la base, lettres et flexes comprises ;
- `src/office/prayers/` : « Allelúja » ajouté ou ôté selon le temps, *Glória Patri* et ses exceptions, appels « $… »
  et « &… » développés à leur place (`expandPrayer` ; `splitHourText` pour un texte entier, antiennes comprises).
  Contexte : `PrayerContext`, une part de `HourContext`.

Porté pour l'office (phase 5, lot L3 ; règles dans `docs/office.md`, section 11) : les **mots de la [Rule]**, en lecture
fermée (`src/office/office-rule.ts`, `hour-rules.ts`). `readOfficeRule` lit une [Rule], `readHourRules` les cinq d'une
heure, `omitsSection` dit si une partie est omise. Une ligne inconnue va dans `unknownWords`, et un test avec la base
échoue. Motifs de DO, licence MIT.

Porté pour l'office (phase 5, lot L8 ; règles dans `docs/office.md`, sections 6.4, 8.3, 11.6 et 11.7) : l'**assemblage
d'une heure**. `createHourContext` réunit l'office, ses règles et ses textes ; `buildHourScript` rend les sections dans
l'ordre du gabarit, avant que leurs appels soient développés ; `composeHour` en fait l'heure à lire (`ComposedHour`).
Une partie qui change avec le jour vient d'un **fournisseur** (`src/office/hour-provider.ts` : contrat et exemple), que
chaque lot met dans la table `providers.ts` de son dossier. Sans fournisseur, la partie est « pas assemblée »
(`isAssembled`), jamais inventée ; un texte que ses conditions vident est une omission (`empty-text`), jamais une partie
muette. Un contexte sert à une seule composition : son carnet donne l'explication. Tests sans base :
`test/office/hour-template.test.ts`, `hour-script.test.ts`, `compose-hour.test.ts`, et
`test/rubric-decisions/aprilRogationLitanies.test.ts`.

Porté pour l'office (phase 5, lot L9 ; règles dans `docs/office.md`, sections 4.1, 6.3 et 9) : les **petites heures** et
**Complies**, une fonction par partie, chacune testable seule (contexte : `MinorHourContext`, une part de `HourContext`) :

- `src/office/minor-hours/` : psaumes et antienne de Prime, Tierce, Sexte, None et Complies
  (`selectMinorHourPsalmody`), hymne, capitule, répons bref et verset ; lettrines et script d'une psalmodie, que Laudes
  et Vêpres peuvent reprendre (`line-initials.ts`, `script-parts.ts`) ;
- `src/office/compline/` : leçon brève, capitule, répons, *Nunc dimíttis* (décision `easterOctaveNuncDimittis`),
  antienne de la Sainte Vierge ;
- `providers.ts` de chaque dossier : la table que lit le répartiteur (lot L8).

Porté pour l'office (phase 5, lot L10 ; règles dans `docs/office.md`, sections 4.2, 6.2 et 7) : **Laudes et Vêpres** ;
l'oraison et les mémoires sont au lot L11, plus bas. `src/office/lauds-vespers/` : antiennes et psaumes (`selectMajorHourPsalmody`),
capitule, hymne et verset (`major-hour-texts.ts`), *Benedíctus* et *Magníficat* (`selectGospelCanticle`, décision
`fridayBeforePentecostMagnificat`), preces (`readFerialPreces`). Contexte : `MajorHourContext`, une part de
`HourContext`.

Porté pour l'office (phase 5, lot L14 ; règles dans `docs/office.md`, section 9) : ce que **Prime** a en propre
(`src/office/prime/`, contexte `PrimeContext`) : capitule, répons bref et son verset, leçon brève (`prime-texts.ts`),
martyrologe du lendemain (`martyrology.ts`) et sa lune (`moon.ts`). L'oraison du triduum vient du lot L11.

Porté pour l'office (phase 5, lot L11 ; règles dans `docs/office.md`, section 8) : l'**oraison** de toute heure, le texte des
**mémoires** de Laudes et de Vêpres, leur conclusion unique et les **litanies**, dans `src/office/orations/`. La liste des
mémoires est lue dans `HourOffice.commemorations` ; ce dossier n'en choisit aucune. Un texte que la base n'a pas est une
absence. Tests sans base : `test/office/orations/`, par la table des fournisseurs.

Porté pour l'office (phase 5, lot L12 ; règles dans `docs/office.md`, sections 5.1 à 5.4) : la **partie chantée des
Matines** (`src/office/matins/`). `computeMatinsPlan` rend le type de l'office, l'invitatoire, l'hymne et les nocturnes :
psaumes sous leurs antiennes, verset (décision `singleNocturnSundayVersicle`), absolution, bénédictions, rang des leçons.

Porté pour l'office (phase 5, lot L13 ; règles dans `docs/office.md`, sections 5.5 et 5.6) : les **leçons de Matines**, même
dossier. `computeMatinsLesson` rend une leçon, puis son répons ou le *Te Deum* ; `buildLessonCall` en fait les paragraphes de
l'heure. Un « livre » (`lesson-book.ts`) dit d'où se lit chaque section, et l'explication nomme celui de la leçon lue ;
`first-nocturn.ts` choisit l'Écriture que la [Rule] demande (décisions `january12Scripture`,
`saintJamesEpistleBeginning`), `lesson-source.ts` la source de chaque leçon, `lesson-text.ts` son texte (décision
`conversionOfSaintPaulLesson`), `lesson-responsory.ts` le répons, `te-deum.ts` le *Te Deum*. L'oraison vient du lot L11.

Une heure **de bout en bout** : `computeHour(date, hour, { data, texts, settings, isPriest })`
(`src/office/compute-hour.ts`) choisit l'office, ouvre ses textes et compose. Pour un office déjà calculé :
`openHourContext(office, …)`, puis `composeHour` ; un contexte par composition. Les huit heures de l'office du jour sont
entières, égales à Divinum Officium de 2020 à 2050 (`npm run liturgie:heures`). L'app s'en sert.

Le **Petit Office de la Sainte Vierge** (phase 5, lot L16 ; règles dans `docs/office.md`, section 12) est un livre à part :
`computeLittleOfficeHour(date, hour, { data, texts, settings, isPriest })` (`src/office/little-office/`) rend la même
`ComposedHour`, dont l'office est un `LittleOffice`. Pour un office du jour déjà calculé : `computeLittleOffice(day, …)`, puis
`openLittleOfficeContext(office, …)` et `composeHour`. `computeHour` n'en sait rien. Deux décisions, à une seule option :
`littleOfficeTeDeum`, `littleOfficeChristmasVespersPrayer`.

Code de Vigilia, rien de porté :

- l'**échappement « ~ »** des lignes déjà traitées (`src/text/escapes.ts`, lot P04, ADR 0008,
  section 4.5, point 3). Le constructeur de la base l'applique aux lignes d'un texte devenu dépendant
  du jour par un renvoi gardé ; le moteur n'a pas d'étape à lui : `processConditionalLines` ôte ce
  « ~ », une seule fois, comme `process_conditional_lines` de Divinum Officium (SetupString.pl
  l. 464).

- le **registre des décisions de rubriques**, les **politiques**, le **point de décision** et
  l'**explication** (lot P08, ADR 0008, sections 3.5, 3.6 et 7) :
  - `src/rubric-decisions/decision-register.ts` transcrit les 85 entrées de
    `docs/decisions-rubriques.md`, qui seul fait foi ; un méta-test de `tools/reference` vérifie que
    les deux disent la même chose, champ par champ ;
  - `src/settings.ts` : politiques `current` (par défaut), `divinum-officium`, `written-rubrics`, et
    options imposées par décision ;
  - `applyDecision` (`src/rubric-decisions/apply-decision.ts`) calcule l'issue de chaque option, garde
    celle des réglages et note dans le carnet si les options divergent ce jour-là ;
  - `src/rubric-decisions/decision-points-pending.ts` liste les décisions de la phase 2 dont le point
    de décision n'est pas encore écrit : toutes au lot P08 ; chaque lot a retiré les siennes, la liste
    est vide depuis la fusion des pistes P13 et P14 ;
  - `src/explanation/` : étapes de l'explication (`recordStep`), catalogue des règles
    (`RULE_CATALOGUE`, branches de l'occurrence et de la préséance de l'ADR 0008, section 5.4 ; règles
    du calendrier au lot P09), et
    citations (« CR n. 91 », « `hc` l. 365 »). Le moteur ne fabrique aucune phrase.

  Le lot P09 branche les douze premiers points de décision (calendrier, plus haut), le lot P10 neuf de
  plus (occurrence, préséance, classe), le lot P11 cinq (commémoraisons), le lot P12 douze (messe),
  le lot P13 trois (textes et composition : `nonRubrica1960Condition`, puis, à sa relecture,
  `secretPostcommunionCommemorations` et `coronationOnMissionSunday`), le lot P14 huit (couleur) :
  49 points écrits, tous ceux de la phase 2 (ADR 0008).

Composition des propres (lot P13, ADR 0008, section 6.4 ; règles dans `docs/messe.md`,
« Composition des propres ») : `src/text/` lit un texte de la base comme `setupstring` le rend un jour
donné (variante, conditions avec le contexte complet du jour, renvois gardés) ; `src/mass/` compose
les dix sections d'une messe du plan (`composeMass`), avec leurs sources. Port de `missa/propers.pl`
(licence MIT, avis en tête de chaque fichier).

Textes de l'office (phase 5, lot L4 ; règles dans `docs/office.md`, section 6.1) : `src/office/texts/` ouvre les
fichiers d'une heure (`createOfficeTexts`) et y cherche un texte : propre puis commun (`findProperText`), antienne et
verset (`findAntiphonOrVersicle`), nom du temps dans le psautier (`selectSeasonName`), alléluia du temps pascal, « N. »,
renvois d'une mémoire (`expandInsertedReferences`). Chaque texte rend ses sources avec leur provenance. Port de
`horascommon.pl`, `specials.pl`, `orationes.pl` et `horas.pl` (licence MIT, avis en tête de chaque fichier).

Parties ajoutées avant et après la messe (23 décembre 2026 ; port de `missa/ordo.pl`, l. 35-66) :
`src/mass/added-parts.ts` lit la règle du formulaire (« Prelude », « Post Missam », « Full text »). Le
plan les annonce (`PlannedMass.addedParts`), la composition en rend le texte et les sources
(`ComposedMass.prelude`, `postMissam`), à part des dix sections. Une messe « Full text » (vendredi et
samedi saints) n'a que `prelude` ; son plan n'a aucune clé de l'Ordo (`gloria` et `credo` compris :
`null`, ni dit, ni omis).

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
même en test (ESLint le refuse aussi) : la clé de `CalendarData.headers` (`${domain}:${file}`) est
écrite par le moteur lui-même (`makeCalendarHeadersKey`, lot P09), pas prise à `makeHeadersKey`. Un
test avec base de `@vigilia/liturgy-cli` vérifie que les deux clés sont égales.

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
| `computeMonthWeek(date, reading)`, `MonthWeekReading` | Semaine du mois d'août à novembre (`monthday`, 1960) : `093-3` (mercredi des Quatre-Temps de septembre), ou `null`. `reading` : option de la décision `monthWeeksOctoberNovember` (semaines omises en octobre et en novembre) : `do` ou `last-weeks-omitted`. Les heures de l'office la lisent au point de décision (lot L7 ; lecture `provisional`, à valider par le propriétaire) ; le calendrier et la messe gardent `do`. |
| `computeSanctoralKey(date)`, `LEAP_DAY_SANCTORAL_KEY` | Clé `MM-JJ` du sanctoral (`get_sday`) : en année bissextile, le 24 février est `02-29`, les 25 à 29 février sont `02-24` à `02-28`. |
| `RUBRIC_DECISIONS`, `RUBRIC_DECISION_IDS` | Registre des décisions de rubriques (85 entrées, ordre du registre) ; identifiants. |
| `getRubricDecision(id)`, `findRubricDecision(id)`, `isRubricDecisionId(value)`, `listRubricDecisionOptions(decision)` | Entrée d'un identifiant connu ; entrée ou `null` ; test d'un identifiant ; identifiants des options (`do` d'abord). |
| `RubricDecision`, `RubricDecisionId`, `RubricDecisionOptionId<Id>`, `RubricDecisionStatus`, `DaySet`… | Types du registre (ADR 0008, section 7.1). `RubricDecisionOptionId<Id>` : options d'une entrée, vérifiées à la compilation. |
| `DECISION_POINTS_PENDING`, `DECISION_POINTS_OUTSIDE_PHASE_2`, `DECISION_POINTS_OF_THE_HOURS`, `hasDecisionPoint(id)`, `isDecisionOfTheHours(id)` | Décisions de la phase 2 sans point de décision écrit ; décisions des autres phases dont le point est écrit et mesuré : l'ordinaire (`lowMassIncensation`) et les heures de l'office (vingt : treize du lot L7, sept que consultent les textes d'une heure) ; vrai si le point est écrit et mesuré ; vrai si seules les heures la consultent. Écrit, pas encore mesuré : `DECISION_POINTS_NOT_MEASURED`, hors de l'index (les deux du Petit Office, à une seule option). |
| `RUBRIC_POLICY_IDS`, `EngineSettings`, `DEFAULT_ENGINE_SETTINGS` | Politiques ; réglages d'un calcul `{ policy, overrides }`, et, s'ils sont donnés, jour du couronnement (`papalCoronation` : mois, jour) et noms du pape et de l'évêque (`popeName`, `bishopName`, relecture de P13) ; réglages par défaut (`current`, aucune option imposée). |
| `LatinNameForms`, `PopeNameForms` | Nom sous les deux formes des textes (`accusative`, `ablative`), saisies telles quelles, jamais déclinées (`docs/messe.md`, « Noms du pape et de l'évêque »). |
| `parseEngineSettings(input)`, `listEngineSettingsProblems(input)`, `isRubricPolicyId(value)` | Contrôle des réglages reçus (politique, décision et option connues) ; erreur en français. |
| `selectPolicyOption(decision, policy)`, `selectDecisionOption(id, settings)`, `describeCurrentOption(decision)` | Option d'une entrée sous une politique ; option prise avec des réglages (option imposée d'abord) ; réglage courant. |
| `applyDecision(id, outcomes, context, describe)` | Point de décision : une issue par option du registre (fonctions sans effet ; options vérifiées à la compilation, figé par des `@ts-expect-error` dans les tests, et à l'exécution), l'issue de l'option prise est rendue ; la trace `AppliedDecision` (option, `isDoOption`, `isOverride`, issues décrites, `optionsDisagree`), gelée, est notée au carnet. Erreur si les options ne sont pas celles du registre, ou si une issue note au carnet. |
| `createExplanationRecorder()`, `recordStep(recorder, ruleId, parameters?, decision?)`, `listRecordedSteps(recorder)`, `listAppliedDecisions(recorder)`, `findLastAppliedDecision(recorder, id)` | Carnet d'un calcul, **opaque** : son contenu est dans une table interne du module. Un littéral n'est pas un carnet (refusé à la compilation : marque non exportée) ; une copie (`{ ...carnet }`) ou un objet converti (`as`) compilent, mais chaque fonction les refuse à l'exécution (« Carnet inconnu »). Les listes se lisent par copie, étapes et traces sont gelées. `recordStep` note une étape (la règle doit déclarer la décision dans `decisionIds`, et la décision doit être la trace notée par `applyDecision` dans ce calcul) ; `listAppliedDecisions` rend les traces que lit la comparaison ; `findLastAppliedDecision` rend la dernière application d'une décision. Les fonctions qui notent une trace, comptent les entrées ou contrôlent une étape (`recordAppliedDecision`, `countRecordedEntries`, `describeStepDecisionProblem`) restent internes, et le champ `exports` du paquet n'expose pas leur fichier : une trace ne vient que d'`applyDecision`. |
| `HourOffice`, `LittleOffice`, `OfficeRule`, `HourRuleSet`, `HourRules`, `HourContext`, `PsalmAssignment`, `ComposedHour`, `OFFICE_HOURS`… | Office divin (phase 5, lot L1) : **types** (`src/office/office-types.ts` ; `HourOffice` est rempli par `computeHourOffice`, lot L6 ; ADR 0010, section 3). Les règles de l'office auront leurs fichiers dans le catalogue (`src/explanation/rule-catalogue-office-*.ts` ; premier rempli : `-psalmody.ts`, lot L5). Règles et références : `docs/office.md`. |
| `computeHour(date, hour, input)`, `openHourContext(office, input)`, `HourInput` | Une heure de bout en bout : de la date à `ComposedHour` ; contexte neuf d'un office calculé, pour `composeHour` ou `buildHourScript`. `input` : `data`, `texts`, `settings`, `isPriest` (faux par défaut). |
| `computeLittleOfficeHour(date, hour, input)`, `computeLittleOffice(day, data, settings)`, `openLittleOfficeContext(office, input)` | Petit Office (lot L16) : une heure de bout en bout ; l'office, d'après celui du jour à la même heure ; son contexte, neuf à chaque appel. Mêmes `input` et `ComposedHour` que `computeHour`. |
| `selectMajorHourPsalmody`, `buildMajorPsalmodyScript`, `readMajorHourChapter`, `readMajorHourHymn`, `readMajorHourVersicle`, `selectGospelCanticle`, `hasFerialPreces`, `readFerialPreces`, `MajorHour`, `MajorHourContext` | Parties de Laudes et de Vêpres (lot L10), chacune lisible seule, avec un `HourContext`. |
| `computeHourOffice(date, hour, data, settings)`, `viewOffice`, `computeNextDay`, `resolveCommuneFile`, `ConcurrenceRuleId`, `OfficeMoment`, `CommemoratedOffice` | Office d'une heure (lot L6) : l'office dit, son côté, ses règles ; un jour vu à une heure ; lendemain ; fichier du commun, forme pascale comprise. |
| `RULE_CATALOGUE`, `RULE_IDS`, `RuleId`, `getRuleCatalogueEntry(ruleId)`, `isRuleId(value)` | Catalogue des règles : modèle de phrase, citations, lignes de DO, `isDoOnly`, décisions consultées. Une règle qui n'est pas propre à DO cite le Code (CR), sauf les exceptions listées par le test avec leur raison (`precedence.epiphany-week-commune` : VAR n. 23 seul ; `calendar.leap-year-sanctoral-key` : CAL et TAB seuls ; `concurrence.all-souls-on-saturday` : VAR n. 58 seul ; `mass.ordinary-prayer-for-peace` : OM, rubrique de l'Ordo). Les paramètres d'un modèle (« {key} ») sont ceux de l'étape notée ; un test avec base de `liturgy-cli` vérifie, sur 2020-2050, que chaque étape les fournit. |
| `makeCalendarHeadersKey`, `findFileHeaders`, `findHeaderReadingDomain`, `selectVariant`, `readHeaderSection`, `readRankLine`, `createHeaderConditionContext` | En-têtes d'un fichier (lot P09) : clé de `CalendarData.headers`, domaine lu (`setupstring_layers`), variante gardée, section un jour donné, ligne de [Rank] avec le titre de [Officium], contexte des conditions sans l'occurrence. |
| `parseRankLine`, `appendToRankTitle`, `replaceRankNumber`, `readPerlNumber`, `RankLine` ; `parseRuleLines`, `matchesRule`, `RuleLines` | Ligne de [Rank] (`Titre;;Rang;;Nombre;;Commun`) ; lignes de [Rule]. |
| `isLatinFile`, `findLatinFileDomain`, `normalizeFileId` | Existence en latin (`checklatinfile`) ; chemin sans « dossier/../ ». |
| `computeTransferTable(year, choices)`, `describeTransferYear`, `describeTransferYearFromEaster`, `DIVINUM_OFFICIUM_TRANSFER_CHOICES`, `TransferTable`… | Transferts de l'année par règles (T1 à T17), au format des tables de DO. |
| `computeDayTransfer(date, context)`, `listTransferFiles`, `isMissionSunday`, `DayTransfer`, `MissionSundayOutcome`, `MissionSundayCollect` | Ligne de transfert d'un jour, après les décisions qui la changent ou la confirment (`context` : réglages et carnet) ; fichiers d'une valeur de table ; dimanche des Missions. |
| `findDayTransferDestination(file, transfer, context)`, `TransferDestination`, `DestinationTables` | Office transféré ailleurs, sous les réglages : jour d'arrivée et trace d'`annunciationAndJosephAfterEaster` quand ses deux options donnent deux jours (en 2020-2050 : 19 et 25 mars de 2035 et 2046) ; tables de l'année sous chaque option de cette décision. C'est le chemin du moteur (temporal et sanctoral). |
| `findTransferDestination(file, table)` | La même recherche dans une seule table (`transfered`, `Directorium.pm` l. 233-290), sans décision. |
| `SPECIAL_FILES`, `REMOVAL_TRANSFER_VALUES`, `findTemporalSubstitution` | Fichiers nommés par DO, avec leur ligne ; valeurs qui ôtent l'office (`X-X`, `X/X`) ; remplacement du temporal de 1960. |
| `readOfficeHeaders`, `readOfficeString`, `computeOfficeMonthWeek`, `describeMonthWeekTitle`, `OfficeHeaders` | En-têtes d'un office avec les effets d'`officestring` (Avent, semaine du mois, Quatre-Temps). |
| `computeTemporalCandidate`, `computeSanctoralCandidate`, `computeCalendarCandidates`, `CalendarCandidates` | Candidats du temporal et du sanctoral d'un jour, avant l'occurrence (lot P10). |
| `planMass(date, data, settings)`, `MassPlan`, `PlannedMass`, `MassExplanation` | Plan de la messe d'un jour (lot P12) : jour de la messe (`day`), messes (`masses`, une par numéro), messe montrée (`shownMassNumber`), explication. Pour chaque messe : `choice`, `file`, `rankLine`, `rule`, `commune`, `communeRule`, `isRequiem`, `isFullText`, `addedParts`, `gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronation`, `commemorations`, explication. |
| `listMassChoices(rule)`, `findMassFormularyFile(winner, massNumber, data)`, `readMassFormulary(day, massNumber, input)`, `isFullTextMass(formulary)`, `MassFormulary` | Messes d'un jour (« celebranda aut … », « multiple »), formulaire `<gagnant>m<n>`, en-têtes de la messe n, règle « Full text ». |
| `createMassConditionContext(conditions, massNumber)`, `createMassInput(candidates, massNumber, data, decisions)` | Numéro de la messe comme sujet `missa` des conditions (« (si missa secunda) ») ; contexte de lecture de la messe n. |
| `isGloriaSaid`, `isCredoSaid`, `selectPreface`, `selectCanonInserts`, `selectDismissal`, `selectLastGospel`, `selectCoronation` | Clés d'une messe depuis son formulaire, avec leurs points de décision. Types `CanonInserts`, `MassDismissal`, `LastGospel`, `MassCoronation`, `CoronationDay`. |
| `PREFATIONES_FILE`, `hasPrefationesSection(data, section)`, `WINNER_COMMUNICANTES_KEY` | `Ordo/Prefationes` ; présence d'une section (sinon aucune clé, comme l'oracle) ; clé `winner:Communicantes` (Jeudi saint, messe du soir). |
| `PapalCoronationSetting`, `ForcedWinner` | Réglage du couronnement (mois, jour ; 29 février refusé ; le nom vient du réglage `popeName`, sous chaque option, « N. » sans lui) ; gagnant imposé à l'occurrence (`office-ranks` de `massPrecedenceRanks`). |
| `composeMass(plan, massNumber, data, texts, settings, options?)`, `ComposeMassOptions`, `ComposedMass`, `ComposedSection`, `PROPER_SECTIONS` | Propres d'une messe du plan : dix sections dans l'ordre de l'Ordo, texte et sources de chacune, explication (lot P13) ; `prelude` et `postMissam`, parties ajoutées avant et après, ou `null`. `options.showsRubrics` garde les rubriques du Mandatum et de la préface (faux par défaut, comme l'oracle). |
| `ADDED_MASS_PARTS`, `AddedMassPart`, `ComposedPart` | Parties qu'une règle ajoute à l'Ordo (`Prelude`, `Post Missam`) ; partie composée : section, texte, sources. |
| `composeOrdinary(plan, massNumber, data, texts, settings)`, `ComposedOrdinary`, `MassPart`, `MassPartKey`, `MASS_PART_KEYS`, `MassBlock`, `MassTextPiece`, `MassTextNature`, `PieceSource`, `MassOmission`, `OmittedItem`, `OmissionReason` | Messe entière, au fil (`src/mass/ordinary/`, `docs/messe.md`, « Ordinaire de la messe ») : parties dans l'ordre, paragraphes, morceaux de texte brut avec leurs sources, omissions avec leur raison. |
| `assembleOrdinaryScript(plan, massNumber, data, texts, settings)`, `readOrdinaryCalls(plan, massNumber, tokens, data, texts, settings)`, `OrdinaryScript`, `OrdinaryScriptLine` | Étages d'avant la composition, pour la comparaison avec DO : lignes de l'Ordo gardées ce jour-là ; valeur de chaque appel. |
| `readOrdoLines(texts)`, `readCallToken(line)`, `ORDINARY_HOOK_NAMES`, `ORDINARY_CALL_NAMES`, `PART_ANCHORS` | Lignes de l'Ordo de la base ; jeton d'une ligne d'appel ; crochets, appels et débuts de parties connus, contrôlés contre la base. |
| `readSection`, `openOfficeFile`, `readOfficeSection`, `findTextReadingDomain`, `createTextConditionContext`, `evaluateTextCondition`, `expandKeptReferences` | Lecture d'un texte un jour donné : domaine de `setupstring_layers`, variante, conditions, renvois gardés (lot P13). |
| `computeOfficeColor(day, context)`, `computeMassColor(day, mass, context)`, `computeColor(subject, context)`, `collectDayColors(office, plan)` | Couleur de l'office, d'une messe, d'un sujet (fichier, commun, règle, date, semaine du mois) ; office et messes d'un jour (`ColorResult`). `null` si aucune règle ne s'applique. Note l'étape `color.*` et la décision consultée. |
| `ColorAssignment`, `ColorPart`, `LITURGICAL_COLORS`, `COLOR_PARTS`, `describeColorAssignment`, `formatVestmentColor` | Couleur, couleur permise (rose sous `violet-or-rose`), règle, parties ; description en français ; valeur comparée (`violet-or-rose` quand le rose est permis). |
| `COLOR_EXCEPTIONS`, `readCommuneGenre(commune)` | Table des 21 exceptions du sanctoral ; genre d'un commun (`C1` à `C12`, `dedication` pour `C8`). |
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

Algorithme des conditions, lecture des renvois et substitutions, dates, en-têtes et candidats du
calendrier, plan et propres de la messe, textes de l'office (`SetupString.pl`, `Date.pm`, `horascommon.pl`,
`Directorium.pm`, `LanguageTextTools.pm`, `missa/propers.pl`, `horas/specials.pl`, `horas/horas.pl`,
`horas/specials/orationes.pl`) : Divinum Officium,
licence MIT, Copyright (c) 2026 Divinum Officium. `src/text/escapes.ts` et le calcul de Pâques
(`computeEasterDate`) sont du code de Vigilia (MPL-2.0). `src/settings.ts`, `src/rubric-decisions/`
et `src/explanation/` aussi : ils citent les lignes de Divinum Officium, sans en porter le code.
`src/color/` (lot P14) aussi : écrit d'après le Code des rubriques, sans code de Divinum Officium.
