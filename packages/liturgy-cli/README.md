# @vigilia/liturgy-cli

Teste le moteur liturgique sans interface : jour et messe (phase 2), heures de l'office (phase 5).

## État

Phase 2, lot P16 : les commandes `day` et `mass` calculent le jour et la messe sur la base de contenu
(syntaxe de l'ADR 0008, section 9). Elles montrent les décisions de rubriques encore ouvertes que le
jour consulte (blocs « Décision à valider » et « Décision en attente »).

Phase 5, lot L17 de l'ADR 0010 : la commande `hour` montre une heure de l'office, telle que le moteur la compose
(`computeHour`). Les huit heures de 2026 sont entières (relevé : `docs/office.md`, 14.1). S'il manque quelque chose, la
commande le lit dans l'heure rendue, et le dit. Aucune liste d'heures n'est écrite dans ce paquet. Depuis le lot L16,
`--little-office` donne la même heure du Petit Office de la Sainte Vierge (`computeLittleOfficeHour`).

Le paquet porte aussi, depuis le lot P09, les tests du moteur qui ont besoin de la base
(`test-content/`). Le moteur (`@vigilia/liturgy-engine`) ne dépend pas du lecteur de la base, même en
test : ces tests vivent donc ici, où les deux se rencontrent (ADR 0008, section 3.4).

## Dépendances

| Paquet | Pourquoi |
|---|---|
| `@vigilia/liturgy-engine` | Le moteur que la ligne de commande fait tourner. |
| `@vigilia/content-reader` | Lecture de la base : `readCalendarData`, `createTextLookup` ; `openContentDatabase` par `./node` (dans `open-engine.ts` seulement). |

## Commandes

```
liturgy-cli day <AAAA-MM-JJ> [--explain] [--json] [--policy divinum-officium|written-rubrics|current]
                [--rubric <id>=<option>]... [--db <chemin>]
liturgy-cli mass <AAAA-MM-JJ> [--mass-number <n>] [--structure] [--explain] [--json]
                 [--policy …] [--rubric …]... [--db <chemin>]
liturgy-cli hour <AAAA-MM-JJ> <heure> [--little-office] [--priest] [--structure] [--explain] [--json]
                 [--policy …] [--rubric …]... [--db <chemin>]
liturgy-cli help | --help | -h
```

| Commande | Rôle |
|---|---|
| `day` | Temps liturgique, temporal, office du jour (gagnant et titre), classe, numéro du tableau n. 91 (étiquette, rattachement supposé), couleur de l'office, mémoires de Laudes |
| `mass` | Messes du jour, et pour chacune : formulaire, couleur, Gloria, Credo, préface, Communicantes, Hanc igitur, mémoires, couronnement, Propagation de la foi, renvoi, dernier Évangile ; puis les dix sections des propres, avec leurs sources, et à leur place les parties que la règle ajoute avant (`[Prelude]`) et après la messe (`[Post Missam]`) |
| `hour` | Une heure de l'office : ce qui lui manque s'il y a lieu, office, jour de l'office, côté, office concurrent, temps, semaine, couleur, commun, mémoires ; puis chaque partie dans l'ordre où elle se dit, avec son titre, ses sources et son texte |

La commande vient d'abord ; les options suivent, avant ou après la date (et l'heure).

- `--explain` : étapes du calcul, une phrase chacune, avec les règles citées (*Rubricæ generales* ou
  « règle propre à Divinum Officium ») et les lignes de DO ; la décision de l'étape, son option et son
  état. Pour `mass` : jour de la messe, chaque messe, et ses propres. Pour `hour` : choix de l'office, puis textes.
- `--json` : `LiturgicalDay` pour `day` ; `{ plan, composed }` pour `mass` (`MassPlan`, puis une
  `ComposedMass` par messe composée) ; pour `hour`, ce qui manque (`isComplete`, `unassembledParts`,
  `absentTexts`), puis `hour` (`ComposedHour`). Dates en `AAAA-MM-JJ` ; les tables
  (`Map`) en objets.
- `--policy` : politique de rubriques ; `current` par défaut (réglage courant de chaque décision du
  registre).
- `--rubric <id>=<option>` : impose une option d'une décision (répétable). Décision ou option
  inconnue : code 2.
- `--db <chemin>` : base de contenu. Par défaut, `content/build/public.sqlite` du dépôt, quel que soit
  le dossier courant. Un chemin relatif se lit depuis le dossier de l'appelant (`INIT_CWD` que pose
  npm, sinon le dossier courant).
- `--mass-number <n>` : la messe n seule. Sans elle, la messe que montre le plan ; toutes les messes si
  le plan les laisse « au choix ». Une messe que le jour n'a pas : code 2.
- `--structure` (`mass`, `hour`) : en-tête et sources, sans les textes (et, avec `--json`, sections, parties ajoutées,
  textes et psaumes sans `text`). Pour `hour`, les psaumes restent annoncés.
- `--priest` (`hour`) : récitant prêtre ou diacre. Par défaut, ni l'un ni l'autre, comme dans le moteur
  (`HourInput.isPriest`) : le salut est « Dómine, exáudi », et non « Dóminus vobíscum » (CR n. 247, à vérifier).

- `--little-office` (`hour`) : l'heure du Petit Office de la Sainte Vierge, livre à part (« Petit Office », plus bas), au lieu
  de celle de l'office du jour. Se combine avec toutes les options de `hour`. Avec `day` ou `mass` : code 2.

Les textes sont affichés tels que la composition les rend : jetons `$…` et `&…`, marques
`⟦manquant …⟧`, lignes vides comprises. Rien n'est réécrit.

Parties ajoutées (Chandeleur, Cendres, Rameaux, Jeudi saint, vendredi et samedi saints) : l'en-tête les
annonce (« Parties ajoutées : [Prelude] avant l'Ordo »), et le texte vient à leur place, avant ou après
les propres. Une messe « Full text » (vendredi et samedi saints) n'a que `[Prelude]`, qui tient lieu de
l'Ordo ; la commande le dit, sans rien affirmer du Gloria, du Credo ni des autres clés de l'Ordo : s'il y en
a, ils sont dans ce texte (`null` avec `--json`). Ces textes sont longs (jusqu'à 70 000 caractères) :
`--structure` les ôte.

Heure de l'office (`hour`) :

- Noms d'heure, ceux du moteur (`OFFICE_HOURS`) : `matins`, `lauds`, `prime`, `terce`, `sext`, `none`, `vespers`,
  `compline`. Un autre nom : code 2, avec cette liste.
- **Ce qui manque se dit dès la deuxième ligne** : « Composition : heure entière », ou une ligne « HEURE INCOMPLÈTE » par
  sorte de manque : parties que le moteur ne compose pas encore, textes absents de la base. Et à sa place : « PAS ENCORE COMPOSÉE » sous la partie, « ABSENT DE LA BASE » là où le texte devait venir. Le code
  de sortie reste 0 : le calcul a réussi. Pour un script : `isComplete` avec `--json`.
- Dans une partie, la ligne « [clé] titre », la ligne « Sources : … » et les lignes qui commencent par « > » (psaume annoncé,
  omission et sa raison, titre d'un paragraphe, manque) viennent de l'outil. Tout le reste est le texte du moteur, tel quel.
- Aux premières Vêpres, « Jour de l'office » est le lendemain. Le côté (1, 2, 3) est celui du moteur, avec son sens.
- « Office concurrent … en mémoire à Vêpres », ou « sans mémoire à Vêpres » : ce que disent vraiment les Vêpres de ce soir,
  à Complies aussi (24 juin 2038 : la concurrence retient S. Jean, les Vêpres n'en font pas mémoire). Avec `--json` :
  `concurrent.isCommemoratedAtVespers`.
- Le soir, d'août au samedi avant l'Avent, « semaine du mois » suit le réglage de `eveningMonthWeek` : par défaut, celle de
  Divinum Officium. Les 322 soirs de 2020-2050 où elle n'est pas celle de l'office dit, un bloc « Décision en attente » le
  dit.

Petit Office (`hour … --little-office` ; règles : `docs/office.md`, section 12) :

- L'en-tête dit « Petit Office de la Sainte Vierge » et son formulaire (`Commune/C12`, `C12A`, `C12N` ou `C12Q`), puis le côté
  **de l'office du jour** (il choisit l'oraison des Vêpres au temps de Noël), la semaine et le commun. Ni classe, ni mémoire,
  ni couleur, ni office concurrent : il n'en a pas. L'office du jour ne change pas : la même commande sans l'option le donne.
- Ses deux questions, `littleOfficeTeDeum` et `littleOfficeChristmasVespersPrayer`, n'ont qu'une option (`do`) : aucun bloc
  « Décision en attente », rien n'y diverge. `--explain` les montre à l'étape qui les consulte, avec leur état.
- Il n'a été comparé à Divinum Officium qu'en 2024, 2026, 2028, 2035 et 2038 (`LITTLE_OFFICE_COMPARED_YEARS`). La ligne « Non
  comparé… » vient donc toutes les autres années, même en 2020-2050. Une année comparée de plus s'ajoute à cette liste.

Hors de 2020-2050, une ligne le dit : « Non comparé à Divinum Officium pour cette année. »

Blocs des décisions : une décision du registre que le jour consulte, dont les options divergent ce
jour-là, et qui n'est pas `decided`, donne un bloc après l'en-tête (avec ou sans `--explain`) :
« Décision à valider » (`provisional`) ou « Décision en attente » (`pending`). Le titre d'un bloc
« Décision à valider » dit le réglage courant du registre (« lecture des rubriques écrites : option X,
réglage courant provisoire »), pas l'option de ce calcul : sous une autre politique ou avec `--rubric`,
l'option prise est autre. Le bloc dit ensuite la question, l'option prise (par la politique ou par
`--rubric`) et son issue, l'issue de chaque autre option, les règles citées, les lignes de DO et l'entrée
du registre. Le registre est lu tel qu'il est : aucun nombre n'y est figé. Une sortie qui cite le Code
finit par la note : numéros de la traduction anglaise de l'aide de DO, « à vérifier ». C'est toujours
le cas de `day`, dont la ligne du tableau des préséances cite CR n. 91 ; pour `mass` et `hour`, dès qu'un bloc,
l'explication ou une omission cite le Code.

Codes de sortie : 0 succès ; 1 erreur du calcul ; 2 erreur d'usage (option, valeur absente ou vide,
date, heure, décision, numéro de messe) ; 3 base absente, occupée par une construction, illisible ou
d'une autre version de schéma (`ContentDatabaseError`).

## Lancer

```
npm start -w @vigilia/liturgy-cli -- day 2026-10-07 --explain
npm start -w @vigilia/liturgy-cli -- mass 2026-10-07
npm start -w @vigilia/liturgy-cli -- mass 2023-05-18 --rubric papalCoronationAnniversary=may-18-with-impediments
npm start -w @vigilia/liturgy-cli -- hour 2026-10-07 compline --explain
npm start -w @vigilia/liturgy-cli -- hour 2026-04-08 compline --rubric easterOctaveNuncDimittis=no-antiphon
npm start -w @vigilia/liturgy-cli -- hour 2026-12-28 vespers --little-office
npx liturgy-cli --help
```

La base publique doit exister (`npm run contenu:construire` à la racine). `npm run --silent start …`
ôte l'en-tête de npm (utile avec `--json`).

`npx liturgy-cli` marche après `npm install`, qui crée le lien vers `src/cli.ts`. Ce fichier commence
par `#!/usr/bin/env -S node --experimental-strip-types …` : Node 22.14 exécute le TypeScript en
retirant les types. Sous Windows, npm lit cette ligne pour créer `liturgy-cli.cmd`.

## API

| Export | Rôle |
|---|---|
| `runCommandLine(args, environment)` | Interprète les arguments, sans rien écrire. Rend `{ exitCode, stdout, stderr }`. Pure : la base est ouverte par `environment.openEngineData(chemin ou null)`, puis fermée. |
| `parseCommandLine(args)` | Lecture des arguments seule : commande, ou problèmes d'usage. |
| `renderHelp()` | Texte de l'aide. |
| `CLI_NAME`, `EXIT_CODES`, `CommandUsageError` | Nom de la commande, codes de sortie, erreur d'usage levée après l'ouverture (messe absente). |
| `collectOpenDecisions`, `renderStepPhrase` | Décisions ouvertes d'une liste de décisions appliquées ; phrase d'une étape de l'explication. |
| `assessHourCompleteness(hour)` | Ce qui manque à une heure composée (`HourCompleteness`) : parties, textes. |
| `COMPARED_YEARS`, `LITTLE_OFFICE_COMPARED_YEARS`, `NOT_COMPARED_LINE` | Années comparées à DO (2020-2050), celles du Petit Office, ligne des autres années. |

L'hôte Node (`src/open-engine.ts` : `openEngineData`, `createNodeEnvironment`, `DEFAULT_DATABASE_PATH`)
n'est pas exporté par `index.ts` : seul `cli.ts` l'importe (`node:sqlite`).

```ts
import { runCommandLine } from '@vigilia/liturgy-cli';

const result = runCommandLine(['day', '2026-10-07'], {
  openEngineData: () => ({ data, texts, close: () => {} }),
});
```

## Commandes de développement

```
npm run typecheck -w @vigilia/liturgy-cli
npm run test -w @vigilia/liturgy-cli
npm run test:contenu -w @vigilia/liturgy-cli
```

`test` (`test/`) n'exige ni la base, ni le réseau, ni Perl :

- ligne de commande sur un contenu en mémoire (`createMemoryCalendarData`, `createMemoryTextLookup` ;
  fichiers fictifs, textes de remplissage) : aide, codes 0 à 3, ligne des années non comparées, JSON,
  `cli.ts` lancé par Node, `--db` relatif lu depuis `INIT_CWD` (`command-line.test.ts`,
  `parse-arguments.test.ts`, lot P16) ;
- en-têtes de `day` et de `mass` ligne par ligne, chaque champ avec une valeur à lui, puis absent
  (`render-headers.test.ts`) ;
- `hour`, ligne par ligne : en-tête où chaque champ a une valeur à lui, puis absent ; chaque sorte de morceau, de raison
  d'omission et de manque ; `--structure`, `--json`, `--priest`, `--little-office` (`render-hour.test.ts`, `command-line.test.ts`,
  `support/memory-hours.ts`). Les heures y sont faites à la main : aucun test ne suppose lesquelles le moteur compose ;
- blocs « Décision à valider » et « Décision en attente », décision citée par une étape, sous chaque
  état d'entrée (`provisional`, `pending`, `decided`) donné par le test (`decision-blocks.test.ts`,
  `support/register-state.ts`) : une réponse du propriétaire ne les change pas ;
- ouverture de la base : chemin par défaut, chemin relatif, fermeture après une lecture impossible
  (`open-engine.test.ts`) ;
- fuseaux horaires : `process.env.TZ` à `Pacific/Kiritimati`, `America/Los_Angeles`, `Europe/Paris`,
  autour du 29 mars et du 25 octobre 2026 ; sorties égales à celles sous UTC (`time-zones.test.ts`,
  ADR 0008, section 10.1).

`test:contenu` (`test-content/`) exige la base publique `content/build/public.sqlite`
(`npm run contenu:construire` à la racine) :

- fichiers nommés par le code de Divinum Officium présents dans la base, clé des en-têtes
  (`special-files.test.ts`, lot P09) ;
- jours où le moteur consulte les points de décision du calendrier, de l'occurrence, de la préséance
  et de la classe, égaux à `appliesOn` du registre, et paramètres de chaque modèle de phrase
  (`decision-days.test.ts`, lots P09 et P10) ;
- invariant du tableau des préséances n. 91 et tableau d'occurrence de l'OCC transcrit
  (`precedence-invariant.test.ts`, `occurrence-table.test.ts`, lot P10) ;
- jours des décisions des commémoraisons (`commemoration-days.test.ts`, lot P11) ;
- plan de la messe : jours des points de décision de la messe, paramètres des phrases, exemples du
  registre (couronnement, Credo, rangs de la messe le 9 mars 2049) (`mass-plan.test.ts`, lot P12) ;
- propres composés : chaque messe de 2026 sous les deux politiques, sans exception ni marque
  « manquant » ; jours de `nonRubrica1960Condition` et de `secretPostcommunionCommemorations` ;
  les quatre 10 mai de DO hors de 2020-2050 (`compose-mass.test.ts`, lot P13) ;
- parties ajoutées avant et après la messe : les 217 messes de 2020-2050 qui en ont une, longueur et
  empreinte de chaque texte relevées dans l'oracle, sources (`added-parts.test.ts`) ;
- ordinaire de la messe au fil (phase 3) : titres, crochets et appels de l'Ordo connus du moteur ; toutes
  les messes de 2020-2050 (ordre des parties, omissions, aucun texte absent, aucun appel oublié) ; jours
  types ; `lowMassIncensation` sous ses deux options (`ordinary.test.ts`, environ 1 min 30) ;
- jours des décisions de la couleur, office et messe, égaux à `appliesOn`, et paramètres des étapes
  `color.*` (`color-days.test.ts`, lot P14) ;
- exemples des décisions de rubriques : 34 exemples de 33 entrées de la phase 2 à deux options ou
  plus (désaccords, affichages, entrées latentes), une fois par option, valeurs de `do` lues dans
  l'oracle (sauf `massNumbersShown` et `coronationOnMissionSunday`) ; `lordsFeastsList`, jamais
  consultée en 2020-2050, par un parcours à part (`rubric-decisions.test.ts`, lot P15) ;
- office de chaque heure, phase 5 : tableau de la concurrence refait par classes, phrases de l'explication
  (`hour-office.test.ts`, lot L6) ; jours des treize décisions que les heures seules consultent, égaux au registre,
  paramètres de leurs phrases, un exemple par option (`hour-decision-days.test.ts`, lot L7, environ 1 min) ;
- cas limites de l'ADR 0008, section 10.3 : chaque date du tableau, et chaque jour des lignes
  « chaque année » ou comptées (301 cas pour 300 jours, et les trois 3 février de la coquille de DO) ; sous
  `divinum-officium`, valeurs de DO notées en dur (oracle du 10 décembre 2026, commit de DO `12159e7`,
  relevé le 11 décembre 2026), écrites sous la forme de la clé de la comparaison (`comparable-day.ts` :
  fichiers normalisés, couleurs ramenées aux couleurs liturgiques, mémoires sous leur identifiant de
  `commemoration-key.ts`), pas telles que DO les écrit ; forme de la Propagation de la foi (`prop:`), qui
  n'est pas une clé de l'oracle ; sous `written-rubrics`, l'issue de la lecture écrite quand elle s'en
  écarte, attribuée à une décision consultée ce jour-là ; sous `current`, la même, tant que le registre
  ne règle pas autrement une décision consultée ce jour-là ; décisions nommées consultées ; rangs du Triduum (7) et
  des féries du 17 au 23 décembre (4.9, relèvement) ; semaine `093` des mercredis des Quatre-Temps ;
  `11-02oct` sans effet ; couronnement dans les deux sens ; dimanches après la Pentecôte des neuf années
  de l'ADR (`edge-cases.test.ts`, lot P16, complété à sa relecture) ;
- ligne de commande : chaque jour de 2026, `day --explain` et `mass --explain --structure` sans
  paramètre de phrase laissé tel quel ; sorties que le plan de P16 donne à vérifier ; en-tête entier de
  10 messes et de 5 offices qui séparent leurs champs (valeurs confrontées à l'oracle), bloc d'une
  décision née de la composition (`command-line.test.ts`, lot P16, complété à la relecture de la fusion
  de P15 et P16) ;
- `hour` : Complies de onze soirs, les textes de `composeHour`, dans l'ordre, chacun dans sa partie ; les huit heures des
  mêmes jours, et ce qui leur manque, lu dans l'heure rendue ; office concurrent annoncé « en mémoire » seulement si les
  Vêpres disent cette mémoire, jamais le 24 juin 2038 ; `--json` relu ; `--priest` ; `--rubric` qui change les
  Complies de l'octave de Pâques ; les 2 920 heures de 2026 avec `--explain --structure`, sans paramètre de phrase laissé tel
  quel ni partie vide (`hour-command.test.ts`, phase 5, lot L17) ;
- textes de l'office : chaque renvoi gardé d'un fichier du calendrier général se résout, à quatre heures et aux sept
  féries de sa saison ; liste des 38 conditions qui lisent le temps, le jour ou l'heure, sujet écrit ou non : une
  nouvelle fait échouer ; antienne d'un commun de martyrs, pascale au temps pascal ; nom du saint noté aux sources
  (`office-texts.test.ts`, phase 5, lot L4) ;
- mots de la [Rule] : aucune ligne inconnue en 2020-2050, un exemple pour chaque ligne des tableaux 11.1 à 11.4 de
  `docs/office.md`, lus par le test (`office-rules.test.ts`, phase 5, lot L3) ;
- psaumes et prières de l'office : aucun caractère perdu, chaque référence et chaque appel lus, 31 janvier 2026
  (`office-psalms.test.ts`, phase 5, lot L5) ;
- petites heures et Complies : sections que le moteur ne lit pas, absentes du calendrier général ; une antienne et des
  psaumes par heure, par jour et par temps (`office-minor-hours.test.ts`, phase 5, lot L9) ;
- heures entières, de la date au texte : les huit heures de chaque jour de 2026,
  sans absence, chaque texte avec sa source ; mémoires dites les jours où l'office en a (`compute-hour.test.ts`, phase 5) ;
- jours à part : un exemple par genre de jour, aux huit heures (psaumes, ce qui s'omet, se remplace ou se dit à part) ; ce
  qu'un jour prend à un autre, texte contre texte ; ce qu'en dit l'explication ; un texte absent de la base dit absent
  (`special-days.test.ts`, phase 5, lot L15). Le même fichier garde les jours des usages de Divinum Officium que le Code
  contredit, et cache une section à la fois : chacune doit être dite absente ;
- heures dont une option du registre change le texte, l'office restant le même ou non (`compute-hour.test.ts`).

Aucun test de ce paquet ne fige l'état d'une entrée du registre ni son réglage courant : politique
`written-rubrics` ou `divinum-officium`, option imposée, état donné par le test. Une réponse du
propriétaire n'y demande donc rien (registre, « Modifier ce registre »).

`npm run test:contenu` à la racine le lance avec les autres paquets. `typecheck` couvre
`src`, `test` et `test-content`.

## Limites (lot P16)

- Pas d'option pour les noms du pape et de l'évêque (`popeName`, `bishopName`) ni pour le jour du
  couronnement (`papalCoronation`) : ni le plan ni l'ADR ne les demandent. Sans eux, l'oraison du
  couronnement dit « N. ». Les réglages existent dans le moteur (`EngineSettings`).
- `createLiturgicalEngine` (ADR 0008, section 3.5) n'est pas écrit : la ligne de commande appelle
  `computeLiturgicalDay`, `planMass` et `composeMass`. La mesure du lot P17 ne le rend pas
  nécessaire ; à revoir avec l'app (phase 3).
- Le temps liturgique de `day` est celui de Laudes. Le Samedi saint et la vigile de la Pentecôte, la messe est déjà
  du temps suivant (`docs/calendrier.md`, « Temps liturgiques : bornes ») ; `mass` n'en dit rien.
- Les titres viennent de `[Rank]` (ou `[Officium]`) du fichier gagnant, en latin, sans traduction.
