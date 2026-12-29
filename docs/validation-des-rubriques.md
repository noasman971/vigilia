# Dossier de validation des rubriques (phase 2)

Dossier préparé pour le propriétaire au lot P15 (11 décembre 2026). Il reprend **chaque entrée** du
[registre des décisions de rubriques](decisions-rubriques.md), point par point, pour qu'il y réponde
une à une. **Le registre fait foi** : questions, règles, comportement de DO, lectures, options, jours
et notes (recommandations, réponses possibles, réserves) sont recopiés de lui (notes entières, sous
« Notes du registre ») ; les jours touchés sont mesurés. Contrat :
[ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md), sections 7 (registre) et 8.7
(rapports d'impact).

**Ce dossier se tient à la main** : le script qui l'a préparé n'est pas versionné. Un méta-test
(`tools/reference/test/liturgy/validation-dossier-files.test.ts`) le compare au registre et aux
nombres attendus de la comparaison, et cite la ligne attendue. Contrôlés, dans chaque section : sorte,
phase, groupe, question, règles citées, comportement de DO, lecture et son caractère explicite,
options et leurs règles, réglage, état, lecture proposée, jours (nombre, dates listées, note), notes,
réponse, écarts attribués, impact de chaque option (jours, unités, clés, face au tableau du registre) ;
dans la vue d'ensemble, toutes les colonnes sauf « Partie » ; le nombre d'entrées de chaque état. Non
contrôlés : les remarques sur la mesure, les dates des lignes d'impact, les lignes « Tests », les
recommandations, et le texte hors des sections.

**Aucune décision n'est prise ici.** Le propriétaire n'a encore répondu à aucune entrée : aucune
n'est `decided`. Les réglages courants sont ceux de la politique A (décision du 4 décembre 2026).

## État du registre (25 décembre 2026)

- 85 entrées : 36 `provisional`, 49 `pending`, 0 `decided`.
- 36 `provisional` : lecture écrite explicite, réglage à titre provisoire. 22 sont réglées sur une
  autre option que `do` (partie 1, et trois en partie 4.1) ; 14 sur `do`, parce que le Code y dit la même chose que DO
  (partie 2, et quatre en partie 4.1). Des trois de la partie 4.1, une seule change un jour (`sameClassConcurrence`).
  Cinq des 19 de la partie 1 ne changent aucun jour de 2020-2050 (mesuré au lot P15) : deux ne sont
  jamais en cause (`ascensionVigilMassRank`, latente ; `commemorationCountLowerClasses`, jamais
  consultée), une est hors phase (`sungMassCommemorations` : réglage retenu, que rien n'applique
  encore, faute de point de décision), deux sont consultées avec des options aux mêmes issues
  (`commemorationOrder`, `massCommemorationLimitChoice`). `dedicationFeasts` ne change que la règle
  citée, pas la couleur.
- 49 `pending` : lecture non explicite, réglage `do`, question ouverte. 21 sont de la phase 2
  (partie 3) : 16 à deux options, 5 à une seule (quatre confirmations et un affichage, dont les notes
  décrivent les deux réponses possibles). Les 28 autres (phases 3 et 5, hors phase, propres locaux)
  sont en partie 4. Neuf viennent de l'ordinaire de la messe (phase 3, 23 et 24 décembre 2026) : elles
  attendent une réponse, avec une recommandation chacune ; `lowMassIncensation` a seule un point de
  décision et deux options. Onze viennent de la conception de l'office (phase 5, lot L1, 24 décembre
  2026), avec une recommandation chacune : une réponse est possible dès maintenant. Quatre autres ont leur point de
  décision depuis le lot L7 (25 décembre 2026) et attendent aussi une réponse : `septemberEmberUnderMatthew`,
  `laurenceVigilSecondVespers`, `firstClassOctaveDaysConcurrence`, `eveningMonthWeek`. Les 4 dernières
  (`laudesOnlyCommemorationsDisplay`, hors phase, propres locaux) n'ont pas de point de décision avant leur phase :
  aucune réponse n'est attendue maintenant.
- Ces nombres sont recomptés depuis le registre (script du lot P15, hors Git) ; ils égalent ceux de
  l'ADR 0008, section 7.6.

## Comment répondre

- Une réponse par entrée, qui la nomme : par exemple « `massPrecedenceRanks` : valider » (la lecture
  écrite proposée), « `adventPreface` : `do` », « `palmSundayLastGospel` : `do` » ou une autre lecture
  à écrire. Jamais en bloc : une entrée ne passe à `decided` que sur une réponse qui la nomme.
- Pour une confirmation (une seule option) : « confirmer DO », ou dire l'autre lecture ; elle
  deviendrait alors une option, à coder.
- Après chaque réponse, l'entrée passe à `decided` (date et note) dans le registre, dans
  `packages/liturgy-engine/src/rubric-decisions/decision-register.ts`, dans
  [calendrier.md](calendrier.md) **et dans ce dossier** : ligne du réglage et de l'état ; « Réponse du
  propriétaire (AAAA-MM-JJ) : note. » à la place de « à venir » ; ligne de la vue d'ensemble ; nombres
  d'« État du registre ». Puis `npm run liturgie:comparer -- --update-expected-counts`, diff relu et
  justifié au commit : chaque nombre d'écarts qui bouge se reporte ici, section et vue d'ensemble, y
  compris pour les autres entrées. Si l'option change, son impact se mesure de nouveau, et les tests
  qui disent l'issue de l'ancien réglage sous `policy: 'current'` se corrigent (moteur et
  `tools/reference` ; aucun dans `liturgy-cli`). Étapes complètes :
  [registre](decisions-rubriques.md), « Modifier ce registre ».
- Une question nouvelle au registre a aussi sa section et sa ligne de la vue d'ensemble ici.
- Un écart attribué passe de la catégorie `owner-decision` à `documented-choice` quand **toutes** les
  entrées auxquelles il est attribué sont décidées (`tools/reference/src/liturgy/decision-checks.ts`).
  Sous les réglages courants, quatre paires partagent des écarts, le même jour : `adventPreface` et
  `roseVestments` (dimanches Gaudete), `papalCoronationAnniversary` et `pentecostVigilOfficeColor`
  (18 mai 2024), `dayColorSource` et `triduumOfficeColor` (Vendredi saint),
  `prefaceFromCommemoration` et `rogationsGreaterLitanies` (dimanches 25 avril 2021, 2027, 2032).
  Une réponse sur une seule entrée d'une paire laisse ces écarts en `owner-decision`.
- Une réponse qui retient une lecture non codée (par exemple la lecture (b) du jour de renvoi de
  `papalCoronationAnniversary`) demande d'abord une option nouvelle, testée dans les deux sens.

## Lire les mesures

Mesures du 11 décembre 2026, sur 2020-2050 (11 323 jours, 11 592 messes), base publique
`sha256:836bc43e…`, copie de DO au commit `12159e7…`, oracle de DO repris du cache. Refaites le
23 décembre 2026, le titre et le rang (`horas.` et `missa.`) et les parties ajoutées avant et après la
messe étant comparés aussi : seuls changent les nombres de `massPrecedenceRanks`,
`saturdayJanuary12Office` et `annunciationAndJosephAfterEaster` (mêmes jours, plus de clés par jour).
Refaites encore le même jour, l'ordinaire de la messe étant comparé (`missa.ordinary.script`, les lignes de
l'Ordo gardées ; `missa.ordinary.calls`, la valeur des appels ; `missa.ordinary.text`, la messe entière) :
aucun jour ne change ; les nombres de 11 entrées montent, parce qu'un propre, une préface, un Credo ou un
dernier Évangile changé change aussi le texte de la messe, compté une fois de plus.

- « Jours où la règle joue » (`appliesOn`) et « jours où les options divergent » (`disagreesOn`) :
  ceux du registre. Les jours de divergence sont mesurés sur la passe de fidélité (toutes les autres
  entrées à `do`) ; chaque nombre du registre égale celui de la comparaison (méta-test).
- « Écarts avec DO sous le réglage courant, attribués » : nombre d'écarts (jour × clé comparée) de la
  passe des réglages (politique `current`) que la comparaison attribue à l'entrée
  (`decisionDisagreements` de `tools/reference/liturgy-expected-counts.json`). L'attribution se fait
  par jour : un écart compte pour chaque entrée dont l'issue de l'option prise diffère ce jour-là de
  celle de `do`, et pour chaque clé active. Au total : 3 278 écarts sous `current`, dont 3 275 hors de la passe de
  fidélité, tous attribués (catégorie `owner-decision`) ; les 3 autres sont classés
  (`divinum-officium-bug`, couleur du 3 février).
- « Si `x` remplaçait le réglage courant » : rapport d'impact de
  `npm run liturgie:comparer -- --decision <id>=<x>` (réglages courants, cette option imposée), face
  au réglage courant. Jours touchés, et unités (jour × lieu × clé) par clé : `horas.winner` (gagnant
  de l'office), `horas.laudesCommemorations`, `horas.color`, `missa.winner` (formulaire de la messe),
  `missa.commemorations`, `missa.preface`, `missa.credo`, `missa.color`, `missa.propers.<section>`
  (texte composé d'une section des propres), etc. Une messe compte une fois par messe du jour.
  Rapports (hors Git, sans texte) : `.cache/reference/liturgy/impact/impact-<id>-<option>.json`.
  Le rapport isole l'effet d'une seule option : il peut différer des écarts attribués, comptés par
  jour (`roseVestments` : 217 écarts attribués, 124 unités changées ; aussi `adventPreface`,
  `papalCoronationAnniversary`, `pentecostVigilOfficeColor`, `dayColorSource`,
  `prefaceFromCommemoration`, `rogationsGreaterLitanies` : remarque de chaque entrée). Il ne voit que
  les clés comparées : une option qui ne change que la règle citée ou la messe montrée d'abord n'y
  change aucune unité ; les parties d'une couleur n'y entrent pas non plus (`dayColorSource` : 15
  jours vus, et 93 où la couleur reste la même : les parties changent et, aux Rameaux et au Vendredi
  saint, 62 jours, la règle citée de la couleur de la messe).
- Politique `written-rubrics` : aujourd'hui identique à `current` (rapport
  `impact-policy-written-rubrics.json` : aucun jour). Elles se sépareront dès qu'une lecture écrite
  sera refusée, ou qu'une question ouverte recevra une autre option que `do`.
- Numéros du Code (CR) : ceux de la traduction anglaise de l'aide de DO, **à vérifier** (Q-E1) ; le
  n. 109 manque.
- Exemples sur de vraies dates, une fois par option, valeur de DO lue dans l'oracle (sauf
  `massNumbersShown`, hors des clés comparées, et `coronationOnMissionSunday`, essayée avec des
  réglages que l'oracle n'a pas) : `packages/liturgy-cli/test-content/rubric-decisions.test.ts` ;
  tests sans base, dans les deux sens : `packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`.

## Entrées liées : à répondre ensemble

- `footOfTheAltarAfterProcession`, `lowMassIncensation`, `palmSundayLastGospel` : la messe montrée le
  2 février, aux Cendres et aux Rameaux suit-elle la bénédiction ? DO le suppose (ni prières au bas de
  l'autel, ni dernier Évangile aux Rameaux). La première la pose aussi pour la messe des Rogations, où DO
  suppose le contraire : prières dites, donc sans procession (CR n. 424e). La procession elle-même :
  `litaniesProcession`, hors phase. `requiemLastGospelBeforeAbsolution` pose la même question pour
  l'absoute (CR n. 510).
- `holyThursdaySolemnMass`, `kissOfPeaceInLowMass`, `leoninePrayers` : la forme solennelle du Jeudi saint
  chez DO donne le baiser de paix à la messe chrismale et ôte les prières de Léon XIII.
- `massNumbersShown` : le 2 novembre et à Noël, l'ordinaire suit la messe choisie ; rien de plus à
  décider pour lui.
- `massPrecedenceRanks` et `ascensionVigilMassRank` : sous le réglage courant (`office-ranks`), la
  messe suit le côté gagnant de l'office ; `ascensionVigilMassRank` n'y change alors plus rien. Mesuré
  le 11 décembre 2026 aux quatre années que cite le registre (vigile le 11 mai 2067, 2078 et 2089,
  le 31 mai 2079 ; 109 années de 1583 à 4099) : sous `current`, la fête gagne la messe sous les deux options
  de `ascensionVigilMassRank` ; sous la politique de fidélité, la vigile gagne sous `do`, la fête sous
  `feast`. Elle ne décide seule que si `massPrecedenceRanks` revient à `do`.
- `adventPreface` et `firstClassFeastOnSundayPreface` : sous le réglage courant de `adventPreface`
  (pas de préface de l'Avent), la vigile de Noël un dimanche (2023, 2028, 2034, 2045) passe par
  `firstClassFeastOnSundayPreface` : préface de la Trinité sous `do`, commune sous `common`. DO y dit
  la préface de l'Avent (la comparaison le signale par un avertissement).
- `lordsFeastsList`, `dedicationFeasts`, `trinityAndCorpusChristiColor`, `sacredHeartColor` : quelles
  fêtes sont « fêtes du Seigneur ». Les recommandations s'opposent (`do` pour la première,
  `lords-feast` pour les deux dernières) ; suivies ensemble, la Trinité, la Fête-Dieu et la messe du
  Sacré-Cœur seraient fêtes du Seigneur pour la couleur seulement. Aucune couleur ne change (blanc sous
  toutes les options) ; seule la règle citée change. Détail : notes de `lordsFeastsList`.
- `missionSundayCollect`, `coronationOnMissionSunday`, `papalCoronationAnniversary` : oraison de la
  Propagation de la foi, forme de l'option `sub-unica`, et couronnement réglé un dimanche des Missions.
- `sameClassConcurrence`, `concurrentUnderHighestRank`, `firstClassOctaveDaysConcurrence`, `newYearsEveConcurrence` :
  Vêpres entre deux jours de Ire classe, ou avant le 1er janvier ; quel office, et quelle mémoire. Les trois premières
  tiennent au même numéro (n. 105).
- `monthWeeksOctoberNovember` et `eveningMonthWeek` : semaine du mois ; la première dit laquelle, et avec elle
  l'antienne du *Magníficat* du samedi soir ; la seconde, de quel office, le soir.
- `january12Scripture`, `saintJamesEpistleBeginning`, `monthWeeksOctoberNovember` : ordre des leçons de l'Écriture à
  Matines (n. 212, 213, 220, 225).
- `littleOfficeTeDeum`, `littleOfficeChristmasVespersPrayer` : un même livre du Petit Office répond aux deux.
- `aprilRogationLitanies` et `litaniesProcession` : ce qui reste des litanies mineures dans l'office et à la messe.
- `commemorationOrder` et `commemorationCountLowerClasses` : départage de l'égalité de n. 91 quand trois
  mémoires dépassent le plafond (14 avril, vendredi de la Passion : 2079 et autres années hors de
  2020-2050). `seasonCommemoration` et `christmasOctaveSundayCommemoration` touchent la même liste.
- `holyNameSundayJanuary5Commemoration` et `lordsFeastOnSundayCommemoration` : même sens (une fête qui
  prend la place d'un dimanche de IIe classe n'admet que la mémoire d'une fête de IIe classe).
- `dayColorSource`, `triduumOfficeColor`, `pentecostVigilOfficeColor`, `easterVigilMassColor` : la
  couleur de DO partout demande `do` aux quatre. `roseVestments` : rose (DO) ou violet, rose permis.

## Vue d'ensemble

Une ligne par entrée, dans l’ordre du dossier. « Jours » : jours de 2020-2050 où les options divergent
(passe de fidélité) ; « Écarts » : écarts avec DO sous le réglage courant, attribués à l’entrée.

| Entrée | Partie | Sorte | Phase | Réglage courant | État | Jours | Écarts |
|---|---|---|---|---|---|---|---|
| [`massPrecedenceRanks`](#massprecedenceranks) | 1.1 | `disagreement` | `2` | `office-ranks` | `provisional` | 1 | 20 |
| [`saturdayJanuary12Office`](#saturdayjanuary12office) | 1.1 | `disagreement` | `2` | `saturday-office` | `provisional` | 4 | 84 |
| [`ascensionVigilMassRank`](#ascensionvigilmassrank) | 1.1 | `latent` | `2` | `feast` | `provisional` | 0 | 0 |
| [`missionSundayCollect`](#missionsundaycollect) | 1.2 | `disagreement` | `2` | `sub-unica` | `provisional` | 31 | 128 |
| [`rogationsGreaterLitanies`](#rogationsgreaterlitanies) | 1.2 | `disagreement` | `2` | `privileged` | `provisional` | 8 | 46 |
| [`papalCoronationAnniversary`](#papalcoronationanniversary) | 1.2 | `disagreement` | `2` | `configured` | `provisional` | 34 | 156 |
| [`commemorationOrder`](#commemorationorder) | 1.2 | `disagreement` | `2` | `precedence-table` | `provisional` | 0 | 0 |
| [`commemorationCountLowerClasses`](#commemorationcountlowerclasses) | 1.2 | `disagreement` | `2` | `two` | `provisional` | 0 | 0 |
| [`massCommemorationLimitChoice`](#masscommemorationlimitchoice) | 1.2 | `disagreement` | `2` | `first-by-order` | `provisional` | 0 | 0 |
| [`credoSecondClassFeasts`](#credosecondclassfeasts) | 1.3 | `disagreement` | `2` | `listed-feasts-only` | `provisional` | 27 | 81 |
| [`credoThirdClassMarianFeasts`](#credothirdclassmarianfeasts) | 1.3 | `disagreement` | `2` | `no-credo` | `provisional` | 50 | 150 |
| [`adventPreface`](#adventpreface) | 1.3 | `disagreement` | `2` | `trinity-or-common` | `provisional` | 708 | 2267 |
| [`prefaceFromCommemoration`](#prefacefromcommemoration) | 1.3 | `disagreement` | `2` | `never` | `provisional` | 56 | 195 |
| [`roseVestments`](#rosevestments) | 1.4 | `display` | `2` | `violet-or-rose` | `provisional` | 62 | 217 |
| [`dayColorSource`](#daycolorsource) | 1.4 | `disagreement` | `2` | `office-and-mass` | `provisional` | 108 | 46 |
| [`triduumOfficeColor`](#triduumofficecolor) | 1.4 | `disagreement` | `2` | `violet` | `provisional` | 62 | 62 |
| [`pentecostVigilOfficeColor`](#pentecostvigilofficecolor) | 1.4 | `disagreement` | `2` | `white-until-mass` | `provisional` | 31 | 36 |
| [`dedicationFeasts`](#dedicationfeasts) | 1.4 | `disagreement` | `2` | `all-dedications` | `provisional` | 27 | 0 |
| [`sungMassCommemorations`](#sungmasscommemorations) | 1.5 | `disagreement` | `out-of-phase` | `privileged-only` | `provisional` | — | — |
| [`saturdayOfOurLadyInChristmastide`](#saturdayofourladyinchristmastide) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`transferArrivalDayCommemorations`](#transferarrivaldaycommemorations) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`holyNamePlacement`](#holynameplacement) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`leapYearFeasts`](#leapyearfeasts) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`twentyThreeSundaysAfterPentecost`](#twentythreesundaysafterpentecost) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`holyFamilyJanuary13Sunday`](#holyfamilyjanuary13sunday) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`purificationOnPreLentSunday`](#purificationonprelentsunday) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`vigilsOmitted`](#vigilsomitted) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`allSoulsOnSunday`](#allsoulsonsunday) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`immaculateOnAdventSunday`](#immaculateonadventsunday) | 2 | `confirmation` | `2` | `do` | `provisional` | — | — |
| [`holyNameSundayJanuary5Commemoration`](#holynamesundayjanuary5commemoration) | 3.1 | `disagreement` | `2` | `do` | `pending` | 5 | 0 |
| [`christmasOctaveSundayCommemoration`](#christmasoctavesundaycommemoration) | 3.1 | `disagreement` | `2` | `do` | `pending` | 12 | 0 |
| [`annunciationAndJosephAfterEaster`](#annunciationandjosephaftereaster) | 3.1 | `disagreement` | `2` | `do` | `pending` | 8 | 0 |
| [`lordsFeastsList`](#lordsfeastslist) | 3.1 | `disagreement` | `2` | `do` | `pending` | 0 | 0 |
| [`seasonCommemoration`](#seasoncommemoration) | 3.1 | `disagreement` | `2` | `do` | `pending` | 0 | 0 |
| [`coronationOnMissionSunday`](#coronationonmissionsunday) | 3.2 | `latent` | `2` | `do` | `pending` | 0 | 0 |
| [`secretPostcommunionCommemorations`](#secretpostcommunioncommemorations) | 3.2 | `disagreement` | `2` | `do` | `pending` | 4 | 0 |
| [`dataPrefaces`](#dataprefaces) | 3.3 | `disagreement` | `2` | `do` | `pending` | 120 | 0 |
| [`firstClassFeastOnSundayPreface`](#firstclassfeastonsundaypreface) | 3.3 | `disagreement` | `2` | `do` | `pending` | 9 | 0 |
| [`saturdayOfOurLadyChristmastidePreface`](#saturdayofourladychristmastidepreface) | 3.3 | `disagreement` | `2` | `do` | `pending` | 18 | 0 |
| [`palmSundayLastGospel`](#palmsundaylastgospel) | 3.3 | `disagreement` | `2` | `do` | `pending` | 31 | 0 |
| [`pentecostVigilHancIgitur`](#pentecostvigilhancigitur) | 3.3 | `disagreement` | `2` | `do` | `pending` | 31 | 0 |
| [`massNumbersShown`](#massnumbersshown) | 3.3 | `display` | `2` | `do` | `pending` | 207 | 0 |
| [`easterVigilMassColor`](#eastervigilmasscolor) | 3.4 | `disagreement` | `2` | `do` | `pending` | 31 | 0 |
| [`sacredHeartColor`](#sacredheartcolor) | 3.4 | `disagreement` | `2` | `do` | `pending` | 31 | 0 |
| [`trinityAndCorpusChristiColor`](#trinityandcorpuschristicolor) | 3.4 | `disagreement` | `2` | `do` | `pending` | 62 | 0 |
| [`septemberEmberDays`](#septemberemberdays) | 3.5 | `confirmation` | `2` | `do` | `pending` | — | — |
| [`lordsFeastOnSundayCommemoration`](#lordsfeastonsundaycommemoration) | 3.5 | `confirmation` | `2` | `do` | `pending` | — | — |
| [`carmelOnSaturday`](#carmelonsaturday) | 3.5 | `confirmation` | `2` | `do` | `pending` | — | — |
| [`saturdayOfficeClass`](#saturdayofficeclass) | 3.5 | `display` | `2` | `do` | `pending` | — | — |
| [`nonRubrica1960Condition`](#nonrubrica1960condition) | 3.5 | `confirmation` | `2` | `do` | `pending` | — | — |
| [`septemberEmberUnderMatthew`](#septemberemberundermatthew) | 4.1 | `disagreement` | `5` | `do` | `pending` | 9 | — |
| [`sameClassConcurrence`](#sameclassconcurrence) | 4.1 | `disagreement` | `5` | `preceding-day` | `provisional` | 1 | — |
| [`laurenceVigilSecondVespers`](#laurencevigilsecondvespers) | 4.1 | `confirmation` | `5` | `do` | `pending` | — | — |
| [`lordsFeastReplacingSundayConcurrence`](#lordsfeastreplacingsundayconcurrence) | 4.1 | `confirmation` | `5` | `do` | `provisional` | — | — |
| [`firstClassOctaveDaysConcurrence`](#firstclassoctavedaysconcurrence) | 4.1 | `disagreement` | `5` | `do` | `pending` | 31 | — |
| [`allSoulsFirstVespers`](#allsoulsfirstvespers) | 4.1 | `confirmation` | `5` | `do` | `provisional` | — | — |
| [`immaculateConceptionVespers`](#immaculateconceptionvespers) | 4.1 | `confirmation` | `5` | `do` | `provisional` | — | — |
| [`monthWeeksOctoberNovember`](#monthweeksoctobernovember) | 4.1 | `disagreement` | `5` | `do` | `provisional` | 889 | — |
| [`newYearsEveConcurrence`](#newyearseveconcurrence) | 4.1 | `disagreement` | `5` | `do` | `pending` | 31 | — |
| [`concurrentUnderHighestRank`](#concurrentunderhighestrank) | 4.1 | `disagreement` | `5` | `do` | `pending` | 1 | — |
| [`secondClassFeastBeforeFirstClass`](#secondclassfeastbeforefirstclass) | 4.1 | `latent` | `5` | `nothing-of-day` | `provisional` | 0 | — |
| [`holyWeekAntiphonAlleluia`](#holyweekantiphonalleluia) | 4.1 | `latent` | `5` | `omitted` | `provisional` | 0 | — |
| [`eveningMonthWeek`](#eveningmonthweek) | 4.1 | `disagreement` | `5` | `do` | `pending` | 322 | — |
| [`january12Scripture`](#january12scripture) | 4.1 | `disagreement` | `5` | `do` | `pending` | 4 | — |
| [`saintJamesEpistleBeginning`](#saintjamesepistlebeginning) | 4.1 | `disagreement` | `5` | `do` | `pending` | 1 | — |
| [`conversionOfSaintPaulLesson`](#conversionofsaintpaullesson) | 4.1 | `disagreement` | `5` | `do` | `pending` | 27 | — |
| [`singleNocturnSundayVersicle`](#singlenocturnsundayversicle) | 4.1 | `disagreement` | `5` | `do` | `pending` | 865 | — |
| [`fridayBeforePentecostMagnificat`](#fridaybeforepentecostmagnificat) | 4.1 | `disagreement` | `5` | `do` | `pending` | 22 | — |
| [`easterOctaveNuncDimittis`](#easteroctavenuncdimittis) | 4.1 | `disagreement` | `5` | `do` | `pending` | 186 | — |
| [`littleOfficeTeDeum`](#littleofficetedeum) | 4.1 | `disagreement` | `5` | `do` | `pending` | — | — |
| [`littleOfficeChristmasVespersPrayer`](#littleofficechristmasvespersprayer) | 4.1 | `disagreement` | `5` | `do` | `pending` | — | — |
| [`aprilRogationLitanies`](#aprilrogationlitanies) | 4.1 | `disagreement` | `5` | `do` | `pending` | 2 | — |
| [`laudesOnlyCommemorationsDisplay`](#laudesonlycommemorationsdisplay) | 4.2 | `display` | `3` | `do` | `pending` | — | — |
| [`footOfTheAltarAfterProcession`](#footofthealtarafterprocession) | 4.2 | `disagreement` | `3` | `do` | `pending` | — | — |
| [`lowMassIncensation`](#lowmassincensation) | 4.2 | `disagreement` | `3` | `do` | `pending` | 93 | 0 |
| [`holyThursdaySolemnMass`](#holythursdaysolemnmass) | 4.2 | `display` | `3` | `do` | `pending` | — | — |
| [`communionOfTheFaithful`](#communionofthefaithful) | 4.2 | `display` | `3` | `do` | `pending` | — | — |
| [`leoninePrayers`](#leonineprayers) | 4.2 | `display` | `3` | `do` | `pending` | — | — |
| [`kissOfPeaceInLowMass`](#kissofpeaceinlowmass) | 4.2 | `display` | `3` | `do` | `pending` | — | — |
| [`lavaboGloriaPatriInPassiontide`](#lavabogloriapatriinpassiontide) | 4.2 | `disagreement` | `3` | `do` | `pending` | — | — |
| [`requiemLastGospelBeforeAbsolution`](#requiemlastgospelbeforeabsolution) | 4.2 | `disagreement` | `3` | `do` | `pending` | — | — |
| [`requiemPrayerAfterGospel`](#requiemprayeraftergospel) | 4.2 | `disagreement` | `3` | `do` | `pending` | — | — |
| [`litaniesProcession`](#litaniesprocession) | 4.2 | `disagreement` | `out-of-phase` | `do` | `pending` | — | — |
| [`condition196WithoutSubject`](#condition196withoutsubject) | 4.2 | `disagreement` | `local` | `do` | `pending` | — | — |
| [`passauCommemorations1960`](#passaucommemorations1960) | 4.2 | `disagreement` | `local` | `do` | `pending` | — | — |

## 1. Lectures écrites appliquées, autres que DO (19)

Lecture écrite explicite ; le réglage courant la suit déjà (politique A). Exception :
`sungMassCommemorations` (1.5), hors phase, a ce réglage, mais aucun point de décision ne le lit : il n'a
pas d'effet aujourd'hui. Réponse attendue : valider, ou refuser (retour à `do`). Les réserves que le
registre attache à une lecture codée (« supposé », « à valider ») sont dans ses notes, recopiées :
elles se valident avec elle. Ordre : calendrier, commémoraisons, messe, couleur, hors phase.

## 1.1 Calendrier

### `massPrecedenceRanks`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Quand les rangs de la messe et de l'office diffèrent, lesquels décident du gagnant de la messe ?
- Règles citées : CR n. 91.
- Comportement de DO : Rangs du domaine missa pour la messe (repli horas). missa/Latin/Tempora/Quad1-2.txt est à 2.1 (Feria major) sans variante 1960 : Ste Françoise Romaine (IIIe classe) gagne la messe, la férie de Carême gagne l'office. Relevé à la relecture de P09 : missa/Tempora/Adv3-6 (samedi des Quatre-Temps de l'Avent, toujours du 17 au 23 décembre) reste à 2.1, car officestring ne relève pas son titre (SS l. 877-879) ; l'office est à 4.9 (IIe classe, CR n. 24). En 2020-2050, DO rend ces 31 jours le même gagnant, la même classe et les mêmes commémoraisons aux deux domaines (oracle) : aucun gagnant différent de plus. Le rang de la messe compte sous l'option do ; effet sur `disagreesOn` à revoir au lot P10, avec le point de décision.
- Lecture des rubriques (explicite) : Une férie de Carême (IIIe classe) passe avant une fête de IIIe classe (n. 91, n° 22 avant n° 24) : la messe suit l'office.
- Options :
  - `do` : Rangs missa pour la messe.
  - `office-ranks` : Rangs horas pour le jour et la messe (CR n. 91).
- Réglage courant : `office-ranks` ; état : `provisional` ; lecture écrite proposée : `office-ranks`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 1 jour : 2049-03-09.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 1 jour : 2049-03-09.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 20.
  - si `do` remplaçait le réglage courant : 1 jour (2049-03-09), 20 unités : missa.color 1, missa.commemorations 1, missa.commune 1, missa.gloria 1, missa.ordinary.script 1, missa.ordinary.text 1, missa.propers.Communio 1, missa.propers.Evangelium 1, missa.propers.Graduale 1, missa.propers.Introitus 1, missa.propers.Lectio 1, missa.propers.Offertorium 1, missa.propers.Oratio 1, missa.propers.Postcommunio 1, missa.propers.Secreta 1, missa.rank 1, missa.rankLine 1, missa.rule 1, missa.title 1, missa.winner 1.
  - remarque sur la mesure (lot P15) : aux vigiles de l’Ascension latentes, sous les réglages courants, cette entrée décide aussi de l’issue d’`ascensionVigilMassRank` (voir « Entrées liées »).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/massPrecedenceRanks.test.ts` ; avec la base, une fois par option : 2049-03-09.
- Notes du registre (recopiées) : Seul gagnant différent entre domaines sur 342 fichiers aux rangs différents (vérifié).
- Recommandation : valider `office-ranks` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `saturdayJanuary12Office`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Samedi 12 janvier quand le 13 est un dimanche : office de la Vierge le samedi, ou férie du 12 ?
- Règles citées : CR n. 78 ; VAR n. 24 ; CR n. 169 ; CR n. 213 ; CR n. 221a.
- Comportement de DO : La férie Sancti/01-12 (rang 1.8) empêche le samedi de la Vierge (seuil 1.4).
- Lecture des rubriques (explicite) : Le samedi de la Vierge se dit quand la férie est de IVe classe (n. 78) ; la férie du 12 janvier en est une.
- Options :
  - `do` : Férie Sancti/01-12.
  - `saturday-office` : Office de la Vierge le samedi (CR n. 78).
- Réglage courant : `saturday-office` ; état : `provisional` ; lecture écrite proposée : `saturday-office`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 4 jours : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 84.
  - si `do` remplaçait le réglage courant : 4 jours (2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12), 84 unités : horas.rank 4, horas.title 4, horas.winner 4, missa.commune 4, missa.ordinary.text 4, missa.preface 4, missa.propers.Communio 4, missa.propers.Evangelium 4, missa.propers.Graduale 4, missa.propers.Introitus 4, missa.propers.Lectio 4, missa.propers.Offertorium 4, missa.propers.Oratio 4, missa.propers.Postcommunio 4, missa.propers.Prefatio 4, missa.propers.Secreta 4, missa.rank 4, missa.rankLine 4, missa.rule 4, missa.title 4, missa.winner 4.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/saturdayJanuary12Office.test.ts` ; avec la base, une fois par option : 2030-01-12.
- Notes du registre (recopiées) : VAR n. 24 et CR n. 213 : quand le Ier dimanche après l’Épiphanie tombe le 13 janvier, le début de la Ire épître aux Corinthiens (Écriture occurrente) se lit le samedi qui précède. L’office de la Vierge le samedi est un office ordinaire (CR n. 169) ; ses deux premières leçons sont de l’Écriture occurrente (CR n. 221a) : il lit donc ce début. Les trois règles s’accordent avec n. 78. Lecture proposée, à valider par le propriétaire comme toute writtenRubricsOption.
- Recommandation : valider `saturday-office` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `ascensionVigilMassRank`

- Sorte : `latent` ; phase : `2` ; groupe : calendrier.
- Question : Messe : la vigile de l'Ascension (rang 5 dans missa) contre une fête de IIe classe un 11 ou 31 mai, qui l'emporte ?
- Règles citées : CR n. 91.
- Comportement de DO : Égalité de rang 5 : le temporal (la vigile) gagne.
- Lecture des rubriques (explicite) : Une fête de IIe classe de l'Église universelle (n° 16) passe avant une vigile de IIe classe (n° 21).
- Options :
  - `do` : Vigile (temporal à égalité).
  - `feast` : Fête de IIe classe (CR n. 91).
- Réglage courant : `feast` ; état : `provisional` ; lecture écrite proposée : `feast`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Aucun cas en 2020-2050. De 1583 à 4099 : 109 années (Pâques le 3 avril, vigile le 11 mai : 81 ; le 23 avril, vigile le 31 mai : 28), dont 2067, 2078, 2079, 2089 (test des inversions latentes, lot P10).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour. Latente : aucun jour en 2020-2050.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : latente en 2020-2050. Mesuré aux quatre années que cite le registre (vigile le 11 mai 2067, 2078 et 2089, le 31 mai 2079) : sous les réglages courants, la fête gagne la messe sous les deux options, car `massPrecedenceRanks` (`office-ranks`) fait déjà suivre l’office ; sous la politique de fidélité, la vigile gagne sous `do`, la fête sous `feast`. Exemple avec la base (2079-05-31) : sous la politique de fidélité.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/ascensionVigilMassRank.test.ts` ; avec la base, une fois par option : 2079-05-31.
- Notes du registre (recopiées) : Inversion latente n° 7.
- Recommandation : valider `feast` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

## 1.2 Commémoraisons

### `missionSundayCollect`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Dimanche des Missions (avant-dernier d'octobre) : comment dire l'oraison pour la Propagation de la foi ?
- Règles citées : CR n. 111b ; CR n. 444 ; CR n. 445 ; CR n. 446 ; CR n. 453.
- Comportement de DO : Messe seulement. Mémoire de la Propagation (Tempora/10-DUP) les dimanches du 18 au 24 octobre, sans conclusion propre ; perdue le 18 quand S. Luc est inséré d’abord (limite de setcc). Quand le 20 octobre est un dimanche, Transfer/f.txt l. 22 met Commune/Propaganda à la place du sanctoral du 20 : messe du dimanche, mémoire de Commune/Propaganda (vérifié : 2024, 2030, 2041, 2047 ; jamais gagnant).
- Lecture des rubriques (explicite) : Oraison pour la Propagation de la foi jointe sous une seule conclusion à celle de la messe, chaque avant-dernier dimanche d’octobre (n. 453), comptée avec elle (n. 446) : une mémoire reste admise (n. 111b). L’exception des n° 1, 2, 3 et 8 de n. 91 ne joue jamais ce dimanche.
- Options :
  - `do` : Comportement de DO.
  - `sub-unica` : Oraison jointe sub unica chaque dimanche des Missions (CR n. 453).
- Réglage courant : `sub-unica` ; état : `provisional` ; lecture écrite proposée : `sub-unica`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours. Chaque dimanche du 18 au 24 octobre (avant-dernier dimanche d’octobre).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 128.
  - si `do` remplaçait le réglage courant : 31 jours (du 2020-10-18 au 2050-10-23), 128 unités : missa.ordinary.text 31, missa.propers.Oratio 31, missa.propers.Postcommunio 31, missa.commemorations 26, missa.propers.Secreta 9.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/missionSundayCollect.test.ts` ; avec la base, une fois par option : 2021-10-24.
- Notes du registre (recopiées) : Jours notables : oraison perdue le 18 (2020, 2026, 2037, 2043, 2048) ; mémoire de Commune/Propaganda le 20 (2024, 2030, 2041, 2047). Transfert T17. Incohérence des données de DO (f.txt seul). Deux questions ouvertes sur l'option sub-unica (relecture de P13, 11 décembre 2026 ; ADR 0008, « Points laissés au propriétaire » ; docs/messe.md, règle 7). (1) Forme : la composition joint l'oraison de la Propagation (Tempora/10-DUP, [Commemoratio <type>]) juste après l'oraison du jour, sans « _ » ni $Oremus, titre « !Pro fidei propagatione » gardé ; la conclusion de la Propagation conclut les deux (chemin sub unica de DO d'avant 1960, `pr` l. 218-238, 263-264 et 765-791). Les n. 444 à 446 disent « sous une seule conclusion » sans décrire la forme. Réponses possibles : (a) garder la forme codée ; (b) prendre la forme que DO donne à l'autre oraison sub unica de 1960, celle du pape (n. 449 ; `pr` l. 249-255 : « _ » et un titre avant l'oraison jointe) ; le texte des oraisons ne change pas. Recommandation : (a), forme de DO pour cette oraison même. (2) Couronnement réglé (papalCoronationAnniversary, option configured) un dimanche des Missions : deux oraisons à joindre sub unica (n. 449 et 453), n. 445 n'en admet qu'une. Second tour de la relecture de P13 (11 décembre 2026) : la question devient l'entrée coronationOnMissionSunday (point de décision, réglé sur do : oraison du pape jointe, Propagation dite en mémoire ; recommandation : coronation-only, Propagation omise). Le comportement du premier tour (trois oraisons sous la seule conclusion de celle du pape, contraire à n. 445) est retiré.
- Recommandation : valider `sub-unica` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`. Question liée (notes du registre, ci-dessus) ; recommandation du registre : (a), forme de DO pour cette oraison même.
- Réponse du propriétaire : à venir.

### `rogationsGreaterLitanies`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Grandes litanies (25 avril) quand la messe de S. Marc n'est pas dite : faut-il la mémoire des Rogations ?
- Règles citées : CR n. 80 ; CR n. 81 ; CR n. 108f ; CR n. 111a ; CR n. 111b.
- Comportement de DO : « Pro rogationibus » n'existe que dans le fichier de S. Marc : dit seulement quand Sancti/04-25 gagne la messe.
- Lecture des rubriques (explicite) : Mémoire privilégiée à la messe, même un dimanche ou quand S. Marc est empêché ; mardi de Pâques si les litanies sont transférées.
- Options :
  - `do` : Seulement si S. Marc est dit.
  - `privileged` : Mémoire privilégiée chaque fois (CR n. 108f).
- Réglage courant : `privileged` ; état : `provisional` ; lecture écrite proposée : `privileged`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Chaque 25 avril (mardi de Pâques si Pâques ou le lundi de Pâques tombe le 25).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 8 jours : 2021-04-25, 2025-04-25, 2027-04-25, 2030-04-25, 2032-04-25, 2038-04-27, 2041-04-25, 2049-04-25.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 46.
  - si `do` remplaçait le réglage courant : 8 jours (2021-04-25, 2025-04-25, 2027-04-25, 2030-04-25, 2032-04-25, 2038-04-27, 2041-04-25, 2049-04-25), 40 unités : missa.commemorations 8, missa.ordinary.text 8, missa.propers.Oratio 8, missa.propers.Postcommunio 8, missa.propers.Secreta 8.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : le rapport d’impact compte 40 unités (mémoires, trois oraisons et texte de la messe, 8 jours) ; les 6 autres écarts attribués (46) sont la préface et la `Prefatio` des dimanches 25 avril 2021, 2027 et 2032 (DO : `Apostolis` ; Vigilia : `Pasch`), attribuées aussi à `prefaceFromCommemoration` : l’attribution se fait par jour (« Lire les mesures » ; paires d’entrées : « Comment répondre ») (vérifié sur `differences.json`).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/rogationsGreaterLitanies.test.ts` ; avec la base, une fois par option : 2021-04-25.
- Notes du registre (recopiées) : 23 des 51 jours où Laudes et messe 1 diffèrent (messe seulement). Option `privileged` telle que codée au lot P11 : mémoire seule aux jours de IIe classe et plus (les 8 jours de désaccord sont tous de rang 5 à 7) ; aux jours de IIIe et IVe classe, en tête des autres mémoires (ordre supposé, CR n. 113, aucun cas en 2020-2050 : les 23 autres jours, S. Marc gagne et sa messe inclut la mémoire). À valider avec la décision.
- Recommandation : valider `privileged` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`. Réserves du registre, à valider avec la lecture (« supposé », « À valider avec la décision ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `papalCoronationAnniversary`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Oraison pour l’anniversaire du couronnement du pape : chaque 18 mai, sans regarder le jour (DO), ou selon n. 449-450 (date de l’anniversaire du pape régnant ; empêchement et renvoi) ? Et le jour du renvoi : premier jour suivant qui n’est pas aux n° 1, 2, 3 ou 8 (n. 450 à la lettre), ou premier jour suivant qui n’est pas de Ire classe (n. 363b, auquel n. 450 renvoie) ?
- Règles citées : CR n. 449 ; CR n. 450 ; CR n. 91 ; CR n. 363 ; CR n. 364.
- Comportement de DO : Chaque 18 mai (date écrite dans check_coronatio), sans aucun test du jour ; oraison sub unica avant les commémoraisons, hors setcc. Dite aussi les 18 mai qui sont l’Ascension (2023, 2034, 2045 ; vérifié par l’oracle). Nom du pape : réglage « Pope » de DO ($pope ; missa.setup l. 2, défaut « Leone,Leo », chargé par missa.pl l. 102-111), décliné par replaceNpb (pr l. 814-831) : « Leonem » dans l’oraison, « Leone » au canon (pr l. 49) ; « N. » seulement si le réglage est vide. L’oracle tourne sans ce réglage ($pope vide) : il rend « N. », qui n’est donc pas le rendu par défaut de DO (relecture de P12, second tour).
- Lecture des rubriques (explicite) : Le jour du couronnement du pape régnant et son anniversaire (date et nom variables), à toutes les messes sauf celles des défunts, sub unica (n. 449). Omise si le jour est un des n° 1, 2, 3 ou 8 du tableau (n. 91 ; n. 449 renvoie à n. 363) ; renvoyée alors (n. 450). Jour du renvoi, deux lectures : (a) le premier jour suivant qui n’est pas « ainsi empêché » (n. 450 à la lettre : ni n° 1, 2, 3 ou 8) ; (b) le premier jour suivant qui n’est pas de Ire classe, comme la messe votive conventuelle (n. 450 : « de la même manière » ; n. 364 : l’oraison suit le renvoi de cette messe ; n. 363b). Elles diffèrent dès qu’un jour qui suit l’empêchement est de Ire classe sans être aux n° 1, 2, 3 ou 8 : l’oraison va à ce jour sous (a), au premier jour suivant hors de la Ire classe sous (b) (Triduum et Pâques : lundi de Pâques ou lundi après le dimanche in Albis ; Pentecôte : lundi de Pentecôte ou lundi après la Trinité ; Christ-Roi un 31 octobre : 1er ou 3 novembre). Empêchement perpétuel (n. 363a) : nouvelle date fixe, que donne le réglage. En 2020-2050, le 18 mai tombe 3 fois à l’Ascension (n° 3) : 2023, 2034, 2045 ; renvoi au 19 mai sous les deux lectures. Pas d’autre empêchement un 18 mai.
- Options :
  - `do` : Chaque 18 mai, sans test du jour ; nom du réglage, « N. » sans lui.
  - `may-18-with-impediments` : 18 mai (date de DO) ; empêchement des n° 1, 2, 3, 8 et renvoi au premier jour suivant qui n’est pas aux n° 1, 2, 3 ou 8 (lecture a) ; nom du réglage, « N. » sans lui (CR n. 449 ; CR n. 450).
  - `configured` : Date et nom fournis par réglage, omise sans réglage ; empêchement et renvoi comme ci-dessus (CR n. 449 ; CR n. 450).
- Réglage courant : `configured` ; état : `provisional` ; lecture écrite proposée : `configured`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 34 jours. Consultée quand une option dit l’oraison : chaque 18 mai (DO), et le 19 mai 2023, 2034, 2045 (renvoi de n. 450 sous may-18-with-impediments).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 34 jours. Chaque 18 mai (option configured sans réglage : omise ; DO : dite) ; 19 mai 2023, 2034, 2045 (renvoi de n. 450 sous may-18-with-impediments).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 156.
  - si `do` remplaçait le réglage courant : 31 jours (du 2020-05-18 au 2050-05-18), 155 unités : missa.coronatio 31, missa.ordinary.text 31, missa.propers.Oratio 31, missa.propers.Postcommunio 31, missa.propers.Secreta 31.
  - si `may-18-with-impediments` remplaçait le réglage courant : 31 jours (du 2020-05-18 au 2050-05-18), 155 unités : missa.coronatio 31, missa.ordinary.text 31, missa.propers.Oratio 31, missa.propers.Postcommunio 31, missa.propers.Secreta 31.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : sous `configured` sans jour réglé, l’oraison n’est jamais dite : les deux autres options changent chacune 31 jours (18 mai, ou 19 mai quand le 18 est l’Ascension, sous `may-18-with-impediments`). L’écart attribué de plus (156) est la couleur de l’office du 18 mai 2024, attribuée aussi à `pentecostVigilOfficeColor`.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/papalCoronationAnniversary.test.ts` ; avec la base, une fois par option : 2020-05-18, 2023-05-19.
- Notes du registre (recopiées) : Tests dans les deux sens : 2023-05-18 (DO : oraison ; may-18-with-impediments : aucune) et 2023-05-19 (DO : aucune ; may-18-with-impediments : oraison). Ligne morte C05-18=Votive/Coronatio de Generale.txt sans rapport (clé jamais lue). Question au propriétaire (relecture de P12, 11 décembre 2026) : jour du renvoi, lecture (a) ou (b) (voir la lecture des rubriques) ? Recommandation : (b). N. 449 renvoie à n. 363 pour l’empêchement, n. 450 au renvoi de la messe conventuelle (n. 364), et n. 364 lie le renvoi de l’oraison à celui de cette messe ; n. 363b est la seule règle du Code qui nomme le jour d’un renvoi accidentel. « Ainsi empêché » (n. 450) se lirait alors comme un raccourci. À relire sur l’édition latine (Q-E1). Le réglage provisoire (configured) suit la lecture (a), codée au lot P12 ; la lecture (b) n’est pas codée : elle deviendra une option si elle est retenue. Sous (b), le renvoi peut aller jusqu’à 13 jours après l’anniversaire empêché, mesuré sur tout le domaine du moteur (1583-4099, politiques current et divinum-officium ; second tour de la relecture de P12) : Jeudi saint 22 mars 2035 ou 2046 (Pâques le 25 mars), renvoi au 4 avril, l’Annonciation et S. Joseph étant renvoyées aux lundi et mardi après le dimanche in Albis (n° 11) ; plus longue suite de jours de Ire classe : 17 (du dimanche des Rameaux au mardi après le dimanche in Albis, par exemple en 1595). La lecture (b) se coderait par une recherche vers l’avant sans fenêtre fixe, ou avec une fenêtre d’au moins 13 jours. readingIsExplicit reste vrai pour la question posée face à DO (date et nom du pape régnant, empêchement, existence du renvoi : explicites) ; seul le jour du renvoi ne l’est pas, et il est posé ici. Aucun jour de 2020-2050 ne sépare (a) et (b) sous les réglages par défaut : configured n’a pas de date, et le 18 mai à l’Ascension donne le 19 mai sous les deux. Exemples (mesurés par la relecture de P12) : avec une date réglée au 20 avril, Pâques le 20 avril (2025, 2087, 2098) renvoie l’oraison au lundi de Pâques sous (a), après le dimanche in Albis sous (b) ; sous may-18-with-impediments, la Pentecôte un 18 mai (36 fois de 1583 à 2600, aucune en 2020-2050) la renvoie au lundi de Pentecôte sous (a), après la Trinité sous (b). Autres jours qui les séparent, avec une date réglée, en 2020-2050 (mesurés sur la base publique, second tour de la relecture de P12) : Christ-Roi le 31 octobre 2021, 2027 et 2032 : (a) 1er novembre (Toussaint, n° 11), (b) 3 novembre (Défunts le 2, n° 8) ; Sacré-Cœur le 23 juin 2028 : (a) 24 juin (S. Jean-Baptiste, n° 11), (b) 25 juin ; Sacré-Cœur le 28 juin 2030 : (a) 29 juin (S. Pierre et S. Paul, n° 11), (b) 30 juin. Nom du pape (second tour de la relecture de P12, puis relecture de P13) : sous chaque option, celui du réglage popeName, comme le réglage « Pope » de DO (quelle que soit la date) ; « N. » sans réglage, comme l’oracle. Le défaut de DO (réglage « Pope » à « Leone,Leo », d’où « Leonem » dans l’oraison) n’est pas repris : le nom du pape régnant est un réglage, pas une donnée du moteur. Écart au rendu par défaut de DO noté (docs/messe.md, « Couronnement ») ; la clé comparée coronatio ne porte que « dite » ou « omise ». Depuis le lot P13, les clés des propres Oratio, Secreta et Postcommunio comparent aussi le « N. » de l’oraison jointe ; le moteur le rend sans popeName, comme l’oracle : la passe de fidélité ne voit donc pas cet écart (tools/reference/README.md, « Réglages de DO absents de l’oracle »). Relecture de P13 (11 décembre 2026) : le nom du pape se donne sous deux formes (accusatif pour l'oraison du couronnement, ablatif pour le canon), mises telles quelles ; le moteur ne décline aucun nom (décision technique, ADR 0008, section 6.4 ; docs/messe.md, « Noms du pape et de l'évêque »). Second tour : le nom est un réglage à part (popeName, comme bishopName pour l'évêque), sans date, car le canon le dit chaque jour ; sous configured, le réglage papalCoronation ne donne que le jour (mois, jour). Le propriétaire saisira le jour et les deux formes de chaque nom. Couronnement réglé un dimanche des Missions sous l'option sub-unica de missionSundayCollect : entrée coronationOnMissionSunday (CR n. 444, 445, 449, 453). Anniversaire un 29 février (relecture de P12, écrit ici le 23 décembre 2026 ; question ouverte, rien n'est tranché) : n. 449 demande l'oraison au jour anniversaire et ne dit pas où il tombe les années communes. Réponses possibles : le 28 février, le 1er mars, ou les seules années bissextiles. Indice, pas une règle : les années bissextiles, les fêtes d'après le 23 février sont dites un jour plus tard (S. Matthias le 25, S. Gabriel le 28), et le 29 février prend la clé 02-28 du sanctoral, vide en 1960 (leapYearFeasts ; CAL, février ; TAB). En attendant, le réglage papalCoronation refuse cette date (erreur, jamais une oraison omise sans le dire). Recommandation : garder ce refus tant qu'aucun pape régnant n'a été couronné un 29 février. Sans effet sur 2020-2050 : aucune date n'est réglée.
- Recommandation : valider `configured` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : retenir une autre option (`do`, `may-18-with-impediments`). Deux questions liées (notes du registre, ci-dessus) : jour du renvoi, recommandation du registre : (b) ; anniversaire un 29 février, recommandation du registre : garder le refus du réglage.
- Réponse du propriétaire : à venir.

### `commemorationOrder`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Dans quel ordre dire plusieurs commémoraisons ?
- Règles citées : CR n. 113 ; CR n. 114.
- Comportement de DO : Messe : clés de setcc (dimanche 10, saint 30 + 8 − rang, octave 40, férie majeure 50, vigile 60, simple 80, Propagation 99 ; Comkey=), tri en chaînes. Laudes : 10000 − rang × 1000 + indice.
- Lecture des rubriques (explicite) : Mémoire du temps d'abord, puis l'ordre du tableau des préséances ; l'excédent est omis (n. 113-114).
- Options :
  - `do` : Clés de DO.
  - `precedence-table` : Mémoire du temps, puis ordre de n. 91 ; à égalité, clés de DO du domaine (CR n. 113).
- Réglage courant : `precedence-table` ; état : `provisional` ; lecture écrite proposée : `precedence-table`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 207 jours (mesuré). Mesuré au lot P11 : 203 jours (Laudes 198, messe 1 203), ceux où deux mémoires candidates au moins sont à ordonner. 207 depuis le lot P13 : le 20 octobre un dimanche (2024, 2030, 2041, 2047), Commune/Propaganda admise à la messe à côté de Tempora/10-DUP, comme chez DO.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour (mesuré). Mesuré au lot P11 : 0 jour (Laudes et messe 1) ; l'ordre de DO et celui de n. 113 coïncident en 2020-2050.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : aucune divergence, même le 14 avril 2079 (trois mémoires au-delà du plafond), sous les deux politiques. La question au propriétaire porte sur le départage de l’égalité (notes du registre).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/commemorationOrder.test.ts` ; avec la base, une fois par option : 2020-12-04.
- Notes du registre (recopiées) : Correction : la règle est n. 113-114, pas n. 109 (absent de la traduction). Égalité de n. 91 (relecture de P11, second tour) : sous precedence-table, deux mémoires de même numéro gardent l'ordre des clés de DO, qui diffère d'un domaine à l'autre ; avec le plafond two de commemorationCountLowerClasses, Laudes et la messe omettent alors des mémoires différentes. Mesuré sur 1900-2300 (politique current, Laudes et messe 1) : 6 jours, tous des 14 avril, vendredi de la Passion (1905, 1916, 2000, 2079, 2152, 2220), aucun en 2020-2050. Laudes gardent Sancti/04-14 et Sancti/04-14t (clés 7002, 8903), la messe Sancti/04-14 et les Sept Douleurs, Tempora/Quad5-5Feria#Commemoratio (clés 3600, 5002) ; sous la politique de fidélité, les trois sont dites aux deux. Question au propriétaire : (1) clés de DO de chaque domaine (réglage courant) ou (2) un même départage aux deux domaines (l'ordre de l'office, par exemple). Recommandation : (1) ; aucune règle citée ici ne règle l'égalité (à vérifier), et la politique A garde DO là où le Code n'est pas explicite. Réglage inchangé en attendant. Test avec base : commemoration-days.test.ts (14 avril 2079, deux politiques).
- Recommandation : valider `precedence-table` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`. Question liée (notes du registre, ci-dessus) ; recommandation du registre : (1) ; aucune règle citée ici ne règle l'égalité (à vérifier), et la politique A garde DO là où le Code n'est pas explicite. Réserves du registre, à valider avec la lecture (« à vérifier ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `commemorationCountLowerClasses`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Jours de IIIe et IVe classe : combien de commémoraisons au plus, deux ou trois ?
- Règles citées : CR n. 111d.
- Comportement de DO : Plafond de 3 à la messe ; pas de limite codée à l'office pour ces classes.
- Lecture des rubriques (explicite) : Deux au plus (n. 111d).
- Options :
  - `do` : Plafond 3.
  - `two` : Plafond 2 (CR n. 111d).
- Réglage courant : `two` ; état : `provisional` ; lecture écrite proposée : `two`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Jamais 3 observées en 2020-2050 (Laudes et messe 1).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour (mesuré). Jamais 3 mémoires observées (Laudes, messe 1) : 0 attendu.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : hors de 2020-2050, le 14 avril 2079 (exemple avec la base) : `do` garde les trois mémoires, comme l’oracle de DO ; `two` ôte la troisième.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/commemorationCountLowerClasses.test.ts` ; avec la base, une fois par option : 2079-04-14.
- Notes du registre (recopiées) : Hors de 2020-2050 (relecture de P11, second tour) : trois mémoires aux deux domaines les 14 avril, vendredi de la Passion (1905, 1916, 2000, 2079, 2152, 2220). Sous two, Laudes et la messe n'omettent pas la même : l'égalité de n. 91 est départagée par les clés de DO de chaque domaine (voir commemorationOrder, question au propriétaire). appliesOn et disagreesOn restent mesurés sur 2020-2050.
- Recommandation : valider `two` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `massCommemorationLimitChoice`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Jour de IIe classe à la messe, une seule mémoire admise : laquelle garder, et la limite vaut-elle aussi du 25 au 31 décembre ?
- Règles citées : CR n. 111b ; CR n. 111c ; CR n. 113.
- Comportement de DO : La première insérée reste ; du 25 au 31 décembre, aucune limite (nooctnat), trois mémoires au plus (pr l. 400).
- Lecture des rubriques (explicite) : La première selon l'ordre de n. 113 (comme l'office), du 25 au 31 décembre aussi : n. 111c n'excepte pas l'octave de Noël (n. 109 absent de la traduction, à vérifier).
- Options :
  - `do` : Première insérée ; pas de limite du 25 au 31 décembre.
  - `first-by-order` : Première selon n. 113, octave de Noël comprise (CR n. 111c ; CR n. 113).
- Réglage courant : `first-by-order` ; état : `provisional` ; lecture écrite proposée : `first-by-order`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 73 jours (mesuré). Mesuré au lot P11 : 69 jours (messe 1), ceux de IIe classe ou plus à deux candidates au moins ; 73 depuis le lot P13 (20 octobre un dimanche, Commune/Propaganda admise). Consultée aussi du 25 au 31 décembre depuis la relecture de P11 : aucun de ces jours n'a deux candidates en 2020-2050.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour (mesuré). Mesuré au lot P11 : 0 jour (messe 1) ; la première insérée est aussi la première selon l'ordre.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : aucun jour de 2020-2050 ne sépare les options (consultée 73 jours).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/massCommemorationLimitChoice.test.ts` ; avec la base, une fois par option : 2020-03-04.
- Notes du registre (recopiées) : Relecture de P11 (10 décembre 2026) : la dispense de l'octave de Noël (nooctnat) était codée sous les deux options sans être écrite ; elle n'est plus gardée que sous do. L'office ne l'a pas chez DO (or l. 591-601). Sans effet en 2020-2050 (aucun jour de l'octave n'a deux mémoires candidates à la messe ; 2020-2200 sous current, mesure de la relecture). À valider avec la décision.
- Recommandation : valider `first-by-order` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`. Réserves du registre, à valider avec la lecture (« À valider avec la décision ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 1.3 Messe

### `credoSecondClassFeasts`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Credo aux fêtes de IIe classe du sanctoral ?
- Règles citées : CR n. 475a ; CR n. 475c ; CR n. 475d ; CR n. 475e ; CR n. 476b.
- Comportement de DO : Credo à toute fête de IIe classe du sanctoral sans « CredoDA » ni « no Credo ».
- Lecture des rubriques (explicite) : Pas de Credo aux fêtes de IIe classe (n. 476b), sauf fêtes du Seigneur et de la Vierge (n. 475c), apôtres et évangélistes, Chaire de S. Pierre, S. Barnabé (n. 475e). Le Credo reste dû le dimanche (n. 475a) et pendant les octaves de Noël, de Pâques et de la Pentecôte, même aux fêtes qui y tombent (n. 475d) : S. Étienne (26 décembre) et les Saints Innocents (28 décembre) le gardent. Relu le 4 décembre 2026 ; n. 475a et 475d ajoutés le 9 décembre 2026.
- Options :
  - `do` : Credo.
  - `listed-feasts-only` : Credo seulement aux fêtes listées, le dimanche et dans les octaves de Noël, de Pâques et de la Pentecôte (CR n. 475a ; CR n. 475c ; CR n. 475d ; CR n. 475e ; CR n. 476b).
- Réglage courant : `listed-feasts-only` ; état : `provisional` ; lecture écrite proposée : `listed-feasts-only`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 772 jours (mesuré). Fêtes de IIe classe du sanctoral, hors vigiles, à chaque messe où elles sont dites ; exemple 2026-08-10.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 27 jours (mesuré). S. Laurent (10 août) en semaine, seule fête de IIe classe hors de n. 475c et 475e où DO dit le Credo en 2020-2050 (S. Anne et S. Joachim : pas de Credo chez DO) ; exemple 2026-08-10.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 81.
  - si `do` remplaçait le réglage courant : 27 jours (du 2020-08-10 au 2050-08-10), 81 unités : missa.credo 27, missa.ordinary.script 27, missa.ordinary.text 27.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/credoSecondClassFeasts.test.ts` ; avec la base, une fois par option : 2020-08-10.
- Notes du registre (recopiées) : Corrigé le 9 décembre 2026 (relecture de P00) : sans n. 475d, l'option écrite ôtait le Credo les 26 et 28 décembre, contre DO (Credo ces jours-là de 2020 à 2050, sortie des prototypes) et contre le Code. Test au lot P12 : Credo le 26 et le 28 décembre sous les deux options.
- Recommandation : valider `listed-feasts-only` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `credoThirdClassMarianFeasts`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Credo aux fêtes de la Vierge de IIIe classe (11 février, 12 septembre) ?
- Règles citées : CR n. 476d.
- Comportement de DO : Credo, par la règle Credo et le commun C11.
- Lecture des rubriques (explicite) : Pas de Credo aux fêtes de IIIe classe (n. 476d).
- Options :
  - `do` : Credo.
  - `no-credo` : Pas de Credo (CR n. 476d).
- Réglage courant : `no-credo` ; état : `provisional` ; lecture écrite proposée : `no-credo`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 50 jours (mesuré). Chaque 11 février et 12 septembre où la fête est dite.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 50 jours (mesuré). 11 février et 12 septembre quand la fête est dite.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 150.
  - si `do` remplaçait le réglage courant : 50 jours (du 2020-02-11 au 2050-09-12), 150 unités : missa.credo 50, missa.ordinary.script 50, missa.ordinary.text 50.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/credoThirdClassMarianFeasts.test.ts` ; avec la base, une fois par option : 2020-02-11.
- Notes du registre (recopiées) : —
- Recommandation : valider `no-credo` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `adventPreface`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Préface « de Adventu » à toutes les messes de l'Avent ?
- Règles citées : CR n. 482 ; CR n. 494b ; CR n. 498.
- Comportement de DO : [Adv] : commune, Trinité le dimanche, puis « (sed rubrica 196) @:Adv_ » : préface de l'Avent partout en 1960.
- Lecture des rubriques (explicite) : Le missel de 1962 n'a pas de préface de l'Avent : Trinité le dimanche, commune en semaine.
- Options :
  - `do` : Préface de l'Avent.
  - `trinity-or-common` : Trinité le dimanche, commune en semaine (CR n. 494b).
- Réglage courant : `trinity-or-common` ; état : `provisional` ; lecture écrite proposée : `trinity-or-common`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 708 jours (mesuré). Tous les jours de l'Avent sans préface propre.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 708 jours (mesuré). Jours de l’Avent sans préface propre.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 2267.
  - si `do` remplaçait le réglage courant : 708 jours (du 2020-11-29 au 2050-12-24), 2205 unités : missa.ordinary.text 735, missa.preface 735, missa.propers.Prefatio 735.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : le rapport d’impact compte 2 205 unités (préface, `Prefatio` et texte de la messe) ; les 62 autres écarts attribués (couleur de l’office et de la messe des dimanches Gaudete) viennent de `roseVestments` : l’attribution se fait par jour (« Lire les mesures » ; paires d’entrées : « Comment répondre »).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/adventPreface.test.ts` ; avec la base, une fois par option : 2020-11-29.
- Notes du registre (recopiées) : —
- Recommandation : valider `trinity-or-common` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `prefaceFromCommemoration`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Si le formulaire du jour n'a pas de préface propre, prend-on celle d'une commémoraison ?
- Règles citées : CR n. 483.
- Comportement de DO : Oui : préface de la première commémoraison qui en a une.
- Lecture des rubriques (explicite) : Aucune commémoraison n’apporte sa préface propre (n. 483). Relu le 4 décembre 2026.
- Options :
  - `do` : Préface de la commémoraison.
  - `never` : Jamais (CR n. 483).
- Réglage courant : `never` ; état : `provisional` ; lecture écrite proposée : `never`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 65 jours (mesuré). Jours où une mémoire a une préface propre et la messe aucune : 16 juillet, 24 septembre en férie… ; aussi la Toussaint et S. Michel un dimanche (mémoire du dimanche, Prefatio=Trinitate), où les options s’accordent.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 56 jours (mesuré). Exemples : 16 juillet, 24 septembre en férie.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 195.
  - si `do` remplaçait le réglage courant : 56 jours (du 2020-07-16 au 2050-09-24), 183 unités : missa.ordinary.text 61, missa.preface 61, missa.propers.Prefatio 61.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : le rapport d’impact compte 183 unités (préface, `Prefatio` et texte de la messe) ; les 12 autres écarts attribués (195) sont les mémoires de la messe et ses trois oraisons (`commemorations`, `Oratio`, `Secreta`, `Postcommunio`) des dimanches 25 avril 2021, 2027 et 2032, attribués aussi à `rogationsGreaterLitanies` : l’attribution se fait par jour (« Lire les mesures » ; paires d’entrées : « Comment répondre ») (vérifié sur `differences.json`).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/prefaceFromCommemoration.test.ts` ; avec la base, une fois par option : 2020-07-16.
- Notes du registre (recopiées) : —
- Recommandation : valider `never` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

## 1.4 Couleur

### `roseVestments`

- Sorte : `display` ; phase : `2` ; groupe : couleur.
- Question : Gaudete et Laetare : afficher rose, ou « violet ou rose » ?
- Règles citées : CR n. 131.
- Comportement de DO : deeppink les dimanches III de l'Avent et IV de Carême ; un commentaire dit le rose facultatif.
- Lecture des rubriques (explicite) : Le rose est permis (n. 131).
- Options :
  - `do` : Rose.
  - `violet-or-rose` : « Violet ou rose » (CR n. 131).
- Réglage courant : `violet-or-rose` ; état : `provisional` ; lecture écrite proposée : `violet-or-rose`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 62 jours (mesuré).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 62 jours. Gaudete et Laetare ; égal aux 62 jours deeppink de DO (vérifié).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 217.
  - si `do` remplaçait le réglage courant : 62 jours (du 2020-03-22 au 2050-12-11), 124 unités : horas.color 62, missa.color 62.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : le rapport d’impact compte 124 unités, la couleur seule ; les 93 autres écarts attribués (préface, `Prefatio` et texte de la messe des dimanches Gaudete) viennent d’`adventPreface` : l’attribution se fait par jour (« Lire les mesures » ; paires d’entrées : « Comment répondre »).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/roseVestments.test.ts` ; avec la base, une fois par option : 2020-03-22.
- Notes du registre (recopiées) : Correction : DO ne met pas violet, mais rose (deeppink) : l’option do est rose. Point de décision écrit au lot P14 (dimanches Adv3-0 et Quad4-0 gagnants, office et messe) : sous violet-or-rose, couleur violet, rose permis (valeur comparée violet-or-rose). Sous current, 186 écarts attribués depuis la fusion des pistes P13 et P14 (11 décembre 2026 ; 155 au lot P14, piste seule) : 124 de la couleur (office et messe), 31 préfaces de l’Avent des dimanches Gaudete (clé preface du plan, adventPreface) et 31 sections Prefatio des propres (lot P13), l’attribution se faisant par jour et par clé comparée. 217 depuis que l’ordinaire de la messe est comparé (23 décembre 2026) : 31 textes de l’ordinaire des mêmes dimanches, changés par la préface.
- Recommandation : valider `violet-or-rose` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `dayColorSource`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Office des Rogations, et parties des messes des Rameaux, du Vendredi saint et de la vigile pascale : couleur du titre (DO), ou selon les rubriques ?
- Règles citées : CR n. 88 ; CR n. 119b ; CR n. 122 ; CR n. 126 ; CR n. 128b ; CR n. 130a ; CR n. 130c ; CR n. 132a.
- Comportement de DO : Une couleur par page, tirée du titre du gagnant de ce domaine (liturgical_color). La couleur du jour de DO (ordo) est celle du gagnant de l’office. Rogations : violet à l’office comme à la messe (lundi Pasc5-1r, mardi Pasc5-2). Rameaux, Vendredi saint, vigile pascale : une couleur, jamais de parties. Après correspondance, office et messe de DO diffèrent 4 jours : 2049-03-09 (office violet, Tempora/Quad1-2 ; messe blanche, Sancti/03-09) ; 3 février 2020, 2025, 2031 (office vert ; messe blanche par la coquille « Epiiphaniam » de missa/Latin/Tempora/Epi4-1.txt l. 2).
- Lecture des rubriques (explicite) : Lecture littérale, office (Laudes) et messe chacun : office des Rogations blanc, leur messe violette (n. 88, 119b, 130a) ; Rameaux, Vendredi saint, vigile pascale : couleurs par partie (n. 119b, 122, 126, 128b, 130c, 132a).
- Options :
  - `do` : Couleur du titre, sans parties : office des Rogations violet ; Rameaux, Vendredi saint et vigile pascale d’une seule couleur.
  - `office-and-mass` : Selon les rubriques : office des Rogations blanc ; parties des messes des Rameaux, du Vendredi saint et de la vigile pascale (CR n. 119b ; CR n. 122 ; CR n. 126 ; CR n. 128b ; CR n. 130a ; CR n. 130c ; CR n. 132a).
- Réglage courant : `office-and-mass` ; état : `provisional` ; lecture écrite proposée : `office-and-mass`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 108 jours (mesuré). Consultée seulement quand ses options diffèrent : office des Rogations (lundi 8, mardi 7) ; parties de la messe des Rameaux, du Vendredi saint et du Samedi saint (31 chacun ; mesuré à la relecture de P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 108 jours (mesuré). Les jours consultés. Clé color : office des Rogations, 15 jours. Les 93 autres jours, la couleur de la messe ne change pas : ses parties changent (non comparées : DO n’en a pas) et, aux Rameaux et au Vendredi saint (62 jours), sa règle citée aussi (mesuré à la relecture de P15).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 46.
  - si `do` remplaçait le réglage courant : 15 jours (du 2022-05-23 au 2049-05-24), 15 unités : horas.color 15.
  - remarque sur la mesure (lot P15) : le rapport d’impact ne voit que la couleur de l’office des Rogations (15 jours). Les 93 autres jours (Rameaux, Vendredi saint, vigile pascale), la couleur de la messe ne change pas. Ses parties changent (aucune sous `do`) ; aux Rameaux et au Vendredi saint (62 jours), sa règle citée aussi (celle du Code, ou le titre de DO sous `do`). La comparaison ne compare ni les parties (DO n’en donne pas) ni la règle. Écarts attribués (46) : les 15 de la couleur de l’office des Rogations, et les 31 de la couleur de l’office du Vendredi saint (2020 à 2050), attribués aussi à `triduumOfficeColor` : la messe de ce jour consulte cette entrée, et l’attribution se fait par jour (« Lire les mesures » ; paires d’entrées : « Comment répondre ») (vérifié sur `differences.json`). Exemple avec la base des parties : 5 avril 2020.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/dayColorSource.test.ts` ; avec la base, une fois par option : 2020-04-05.
- Notes du registre (recopiées) : Clés comparées : color (horas, couleur de l’office) et mass.\<n>.color (missa). Les 3 février 2020, 2025, 2031, mass.1.color se classe divinum-officium-bug (coquille du titre). Point de décision écrit au lot P14 (docs/calendrier.md, « Couleur liturgique ») : consultée seulement quand ses options diffèrent pour cet office ou cette messe ; l’option do rend la couleur du titre de DO, sans parties. Relecture de P14 (11 décembre 2026) : l’entrée revient à son champ d’avant le lot (office des Rogations, parties des Rameaux et du Triduum). Les lectures que le lot y avait ajoutées ont leurs entrées, à valider une à une : office des Jeudi et Vendredi saints (triduumOfficeColor), office de la vigile de la Pentecôte (pentecostVigilOfficeColor), couleur principale de la vigile pascale (easterVigilMassColor). À la vigile pascale, dayColorSource décide des parties et easterVigilMassColor de la couleur principale ; l’étape porte cette dernière. Sous current, 46 écarts attribués : les 15 de l’office des Rogations et les 31 de l’office du Vendredi saint, attribués aussi à triduumOfficeColor (attribution par jour : la messe du même jour consulte dayColorSource). Processions des litanies : litaniesProcession (hors phase). Seconde relecture de P14 : question et libellés récrits à la mesure de ce champ. dayColorSource à do, seule, ne rend pas la couleur de DO partout : l’office des Jeudi et Vendredi saints suit triduumOfficeColor, celui de la vigile de la Pentecôte pentecostVigilOfficeColor (blanc, avec deux parties, sous son réglage courant), la couleur principale de la vigile pascale easterVigilMassColor. Une couleur par domaine, tirée du titre, sans parties : l’option do de ces quatre entrées (politique divinum-officium).
- Recommandation : valider `office-and-mass` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `triduumOfficeColor`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Office des Jeudi et Vendredi saints : blanc et noir, couleurs du titre (DO), ou violet ?
- Règles citées : CR n. 122 ; CR n. 128b ; CR n. 132a.
- Comportement de DO : Une couleur par page, tirée du titre : office du Jeudi saint blanc (titre « Cena »), du Vendredi saint noir (grey, titre « Parasceve »).
- Lecture des rubriques (explicite) : Violet de la Septuagésime à la vigile pascale (n. 128b), sauf les parties nommées : messes du Jeudi saint (n. 122), action liturgique du Vendredi saint jusqu’à la communion exclue (n. 132a). L’office n’en est pas : violet.
- Options :
  - `do` : Couleur du titre : blanc le Jeudi saint, noir le Vendredi saint.
  - `violet` : Violet (CR n. 128b).
- Réglage courant : `violet` ; état : `provisional` ; lecture écrite proposée : `violet`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 62 jours (mesuré). Office du Jeudi saint et du Vendredi saint (mesuré à la relecture de P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 62 jours (mesuré). Chaque jour consulté (clé color de l’office).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 62.
  - si `do` remplaçait le réglage courant : 62 jours (du 2020-04-09 au 2050-04-08), 62 unités : horas.color 62.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/triduumOfficeColor.test.ts` ; avec la base, une fois par option : 2020-04-09.
- Notes du registre (recopiées) : Ouverte à la relecture de P14 (11 décembre 2026) : lecture que le lot avait mise dans dayColorSource, séparée pour être validée seule. Sous current, 62 écarts attribués (clé color de l’office ; les 31 du Vendredi saint le sont aussi à dayColorSource, consultée par la messe du jour).
- Recommandation : valider `violet` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `pentecostVigilOfficeColor`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Office de la vigile de la Pentecôte : rouge, couleur du titre (DO), ou blanc avant la messe et rouge depuis ?
- Règles citées : CR n. 119b ; CR n. 123.
- Comportement de DO : Rouge (titre « Vigilia Pentecostes »), sans parties.
- Lecture des rubriques (explicite) : Le blanc du temps pascal va jusqu’à la messe de la vigile de la Pentecôte exclue (n. 119b) ; le rouge commence à cette messe (n. 123). Les heures dites avant la messe, dont Laudes, sont blanches ; les suivantes, rouges.
- Options :
  - `do` : Rouge, couleur du titre.
  - `white-until-mass` : Blanc avant la messe, rouge depuis ; office du jour (Laudes) blanc (CR n. 119b ; CR n. 123).
- Réglage courant : `white-until-mass` ; état : `provisional` ; lecture écrite proposée : `white-until-mass`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Office de la vigile de la Pentecôte (mesuré à la relecture de P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours (mesuré). Chaque jour consulté (clé color de l’office).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 36.
  - si `do` remplaçait le réglage courant : 31 jours (du 2020-05-30 au 2050-05-28), 31 unités : horas.color 31.
  - remarque sur la mesure (lot P15 ; nombres du 23 décembre 2026) : les 5 écarts attribués de plus (36) sont ceux du couronnement le 18 mai 2024 (vigile de la Pentecôte), attribués aussi à `papalCoronationAnniversary`.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/pentecostVigilOfficeColor.test.ts` ; avec la base, une fois par option : 2020-05-30.
- Notes du registre (recopiées) : Ouverte à la relecture de P14 (11 décembre 2026) : lecture que le lot avait mise dans dayColorSource, séparée pour être validée seule. L’office du jour est celui de Laudes (ADR 0008, section 1.1). La messe, rouge (n. 123), ne la consulte pas. Sous current, 35 écarts attribués depuis la fusion des pistes P13 et P14 (11 décembre 2026 ; 32 au lot P14, piste seule) : 31 de la couleur et 4 du couronnement du 18 mai 2024 (coronatio, Oratio, Secreta, Postcommunio ; attribution par jour et par clé comparée). 36 depuis que l’ordinaire de la messe est comparé (23 décembre 2026) : le texte de la messe du même jour, changé par le couronnement.
- Recommandation : valider `white-until-mass` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

### `dedicationFeasts`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Les dédicaces (commun C8, 9 et 18 novembre) sont-elles des fêtes du Seigneur ?
- Règles citées : VAR n. 60 ; CR n. 16a ; CR n. 112b ; CR n. 120a.
- Comportement de DO : 11-09 marquée Festum Domini ; 11-18r non marquée en 1960. Couleur blanche dans les deux cas.
- Lecture des rubriques (explicite) : VAR n. 60, en tête du commun de la Dédicace (C8) : la fête de la Dédicace est une fête du Seigneur. Le 9 et le 18 novembre prennent ce commun.
- Options :
  - `do` : Marques de DO.
  - `all-dedications` : Toutes les dédicaces fêtes du Seigneur (VAR n. 60).
- Réglage courant : `all-dedications` ; état : `provisional` ; lecture écrite proposée : `all-dedications`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 58 jours (mesuré). Commun C8 gagnant, office ou messe : 11-09 31 jours, 11-18r 27 (mesuré au lot P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 27 jours (mesuré). Les 27 jours où 11-18r gagne (non marquée) ; couleur blanche sous les deux options : seule la règle citée change (mesuré au lot P14).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : la couleur est blanche sous chaque option ; seule la règle citée change, et la comparaison ne compare pas la règle : le rapport d’impact ne voit donc aucun jour.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/dedicationFeasts.test.ts` ; avec la base, une fois par option : 2020-11-18.
- Notes du registre (recopiées) : Correction : désaccord, pas confirmation. Lié à lordsFeastsList. Point de décision écrit au lot P14, dans la couleur seulement (commun C8 gagnant) : l’issue décrit la classe de la fête (« fête du Seigneur » ou « autre fête ») ; blanc sous les deux options (n. 120a, ou couleur du titre de DO pour 11-18r sous do). La préséance garde la marque de DO (lordsFeastsList) : 11-18r, de IIIe classe, ne rencontre pas de dimanche qu’elle pourrait remplacer.
- Recommandation : valider `all-dedications` (lecture écrite explicite, déjà appliquée par la politique A), ou la refuser : le réglage reviendrait à `do`.
- Réponse du propriétaire : à venir.

## 1.5 Hors phase

### `sungMassCommemorations`

- Sorte : `disagreement` ; phase : `out-of-phase` ; groupe : hors phase.
- Question : Messe chantée : quelles commémoraisons ?
- Règles citées : CR n. 111a ; CR n. 434.
- Comportement de DO : Avec $solemn en 1960, toute commémoraison est ôtée (sauf dimanche particulier).
- Lecture des rubriques (explicite) : Seules les mémoires privilégiées restent.
- Options :
  - `do` : Toutes ôtées.
  - `privileged-only` : Seulement les privilégiées (CR n. 434).
- Réglage courant : `privileged-only` ; état : `provisional` ; lecture écrite proposée : `privileged-only`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : à mesurer. Messe basse seulement en phase 2.
- Tests : aucun point de décision avant la phase de l’entrée.
- Notes du registre (recopiées) : —
- Recommandation : valider `privileged-only` (lecture écrite explicite, retenue comme réglage par la politique A), ou la refuser : le réglage reviendrait à `do`. Rien ne l'applique encore : aucun point de décision tant que la messe chantée n'est pas modélisée (messe basse seulement en phase 2). Une réponse est possible dès maintenant, sans effet d'ici là.
- Réponse du propriétaire : à venir.

## 2. Lectures écrites identiques à DO (10)

Le Code y dit la même chose que DO : réglage `do`, état `provisional`. Réponse attendue : confirmer,
ou dire l'autre lecture. Toutes du calendrier ; une seule option, donc aucun jour de divergence.

### `saturdayOfOurLadyInChristmastide`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Les samedis du 2 au 11 janvier, l'office de la Vierge (C10b) se dit-il ?
- Règles citées : CR n. 78.
- Comportement de DO : Oui : C10b les samedis du 2 au 11 janvier.
- Lecture des rubriques (explicite) : Féries de IVe classe : le samedi de la Vierge est permis (n. 78).
- Options :
  - `do` : C10b.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : exemples : 2026-01-03, 2026-01-10. Samedis du 2 au 11 janvier, chaque année ; dates en exemple.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/saturdayOfOurLadyInChristmastide.test.ts`.
- Notes du registre (recopiées) : —
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `transferArrivalDayCommemorations`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Le jour où arrive une fête transférée, ses commémoraisons propres sont-elles effacées ?
- Règles citées : CR n. 108 ; CR n. 111a.
- Comportement de DO : La valeur du transfert remplace les commémoraisons du jour d'arrivée (S. François de Paule omis le 2 avril).
- Lecture des rubriques (explicite) : Sous une fête de Ire classe, seules les mémoires privilégiées restent (n. 111a) : même issue.
- Options :
  - `do` : Commémoraisons effacées.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 9 jours : 2022-06-25, 2027-04-05, 2032-04-05, 2033-06-25, 2035-04-02, 2038-05-03, 2038-06-25, 2044-06-25, 2046-04-02. Jours où une fête transférée (T11 à T16) arrive sur un jour dont le calendrier n'est pas vide. Corrigé le 10 décembre 2026 (lot P09) : les dates 2035-04-02 et 2046-04-02 ne comptaient que l'Annonciation et S. Joseph ; l'oracle confirme les 9 jours (aucune commémoraison).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/transferArrivalDayCommemorations.test.ts`.
- Notes du registre (recopiées) : —
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `holyNamePlacement`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Le Saint Nom de Jésus se place-t-il au dimanche du 2 au 5 janvier, sinon au 2 janvier (ligne 01-00 du calendrier) ?
- Règles citées : CR n. 17a ; CAL, janvier.
- Comportement de DO : Tempora/Nat2-0 placé au 2, 3, 4 ou 5 janvier selon la lettre dominicale ; la ligne 01-00 n'est pas lue en 1960.
- Lecture des rubriques (explicite) : Même règle (n. 17a).
- Options :
  - `do` : Dimanche du 2 au 5 janvier, sinon le 2.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Chaque année.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/holyNamePlacement.test.ts`.
- Notes du registre (recopiées) : Répond à la question déjà ouverte sur 01-00 (docs/calendrier.md).
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `leapYearFeasts`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Année bissextile : le 24 février est-il doublé, S. Matthias le 25 ?
- Règles citées : CAL, février ; TAB, bissextile.
- Comportement de DO : Clé du sanctoral par get_sday : 24 février doublé, S. Matthias le 25.
- Lecture des rubriques (explicite) : Même règle (calendrier de 1960).
- Options :
  - `do` : S. Matthias le 25 février.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 48 jours (mesuré). Du 24 au 29 février des années bissextiles, 6 jours par an : 2020, 2024, 2028, 2032, 2036, 2040, 2044, 2048. Corrigé le 10 décembre 2026 (relecture de P09) : 8 comptait des années.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/leapYearFeasts.test.ts`.
- Notes du registre (recopiées) : —
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `twentyThreeSundaysAfterPentecost`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Année à 23 dimanches après la Pentecôte : le XXIIIe est-il omis, le XXIVe dit en dernier ?
- Règles citées : CR n. 18.
- Comportement de DO : Le XXIIIe est omis ; le XXIVe est toujours le dernier.
- Lecture des rubriques (explicite) : Le XXIVe dimanche est toujours le dernier (n. 18).
- Options :
  - `do` : XXIIIe omis.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 7 jours (mesuré). Semaine du XXIVe dimanche de 2038, du 21 au 27 novembre. Corrigé le 10 décembre 2026 (relecture de P09) : 1 comptait des années.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/twentyThreeSundaysAfterPentecost.test.ts`.
- Notes du registre (recopiées) : —
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `holyFamilyJanuary13Sunday`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : 13 janvier un dimanche : Sainte Famille sans mémoire du Baptême ni du dimanche ?
- Règles citées : CR n. 17b ; CR n. 112a ; VAR n. 24.
- Comportement de DO : Règle « No Sunday commemoratio » : aucune mémoire.
- Lecture des rubriques (explicite) : Même issue (VAR n. 24).
- Options :
  - `do` : Sainte Famille sans mémoire.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours : 2030-01-13, 2036-01-13, 2041-01-13, 2047-01-13.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/holyFamilyJanuary13Sunday.test.ts`.
- Notes du registre (recopiées) : Seule rencontre réelle de deux numéros égaux de n. 91 (Sainte Famille mobile, Baptême fixe).
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `purificationOnPreLentSunday`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Purification un dimanche de Septuagésime à Quinquagésime : la fête est-elle gardée (variante 02-02-quadp) ?
- Règles citées : CR n. 16a.
- Comportement de DO : Fichier 02-02-quadp le jour même.
- Lecture des rubriques (explicite) : Fête du Seigneur de IIe classe : elle remplace le dimanche de IIe classe (n. 16a).
- Options :
  - `do` : Fête gardée (02-02-quadp).
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 2 jours : 2042-02-02, 2048-02-02.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/purificationOnPreLentSunday.test.ts`.
- Notes du registre (recopiées) : Transfert T10.
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `vigilsOmitted`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Vigile qui tombe un dimanche (hors Noël) : omise ?
- Règles citées : CR n. 33.
- Comportement de DO : Vigile omise. Les tables ôtent celles du 23 juin et du 14 août ; la branche c3 du code ôte celles du 28 juin et du 9 août (les tables n'ont pas tous les cas).
- Lecture des rubriques (explicite) : Même règle (n. 33).
- Options :
  - `do` : Vigile omise.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 19 jours. 10 jours par la branche c3 (28 juin, 9 août), 9 par les tables (23 juin : `f.txt` l. 11 ; 14 août : `b.txt` l. 27). Corrigé le 9 décembre 2026 : le nombre 10 ne comptait que la branche c3.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/vigilsOmitted.test.ts`.
- Notes du registre (recopiées) : —
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `allSoulsOnSunday`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Défunts un dimanche : le dimanche est-il gardé et les Défunts reportés au lundi 3 novembre (trois messes) ?
- Règles citées : CR n. 16b ; CR n. 91 ; CR n. 96b.
- Comportement de DO : 11-03=11-03sec ; la ligne 11-02=11-02oct est sans effet.
- Lecture des rubriques (explicite) : Même issue : le dimanche de IIe classe passe avant les Défunts (n. 16b), reportés au lundi (n. 96b).
- Options :
  - `do` : Dimanche gardé, Défunts le 3.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours : 2025-11-02, 2031-11-02, 2036-11-02, 2042-11-02.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/allSoulsOnSunday.test.ts`.
- Notes du registre (recopiées) : Transfert T9 ; inversion latente n° 6 réglée par lui.
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

### `immaculateOnAdventSunday`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : 8 décembre un dimanche : l'Immaculée Conception l'emporte-t-elle sur le IIe dimanche de l'Avent ?
- Règles citées : CR n. 15.
- Comportement de DO : Branche propre : sanctoral.
- Lecture des rubriques (explicite) : Exception écrite au n. 15 (second alinéa).
- Options :
  - `do` : Immaculée Conception.
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours : 2024-12-08, 2030-12-08, 2041-12-08, 2047-12-08.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/immaculateOnAdventSunday.test.ts`.
- Notes du registre (recopiées) : La mémoire du dimanche et les Vêpres relèvent de immaculateConceptionVespers (phase 5).
- Recommandation : confirmer DO : la lecture écrite est explicite et dit la même chose (politique A ; réglage `do`).
- Réponse du propriétaire : à venir.

## 3. Questions ouvertes de la phase 2 (21)

Lecture non explicite : réglage `do` en attendant. Chacune a sa recommandation dans les notes du
registre, recopiées ici en entier (avec, pour les cinq à une option, les deux réponses possibles) ; la
ligne « Recommandation » en reprend la première phrase. Une recommandation ne change ni le réglage ni
l'état.

## 3.1 À deux options (16) : calendrier

### `holyNameSundayJanuary5Commemoration`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Saint Nom de Jésus un dimanche 5 janvier : faut-il la mémoire de S. Télesphore ?
- Règles citées : CR n. 17 ; CR n. 111b ; CR n. 111c.
- Comportement de DO : Branche c5 : le saint est ôté un dimanche ; aucune mémoire.
- Lecture des rubriques (non explicite) : Deux lectures. (1) La fête prend la place du dimanche « avec tous ses droits et privilèges » (n. 17) ; un dimanche de IIe classe n’admet que la mémoire d’une fête de IIe classe (n. 111b) : pas de S. Télesphore, comme DO. (2) Le jour reste une fête de IIe classe : une mémoire ordinaire est admise (n. 111c). Le texte n’exclut aucune des deux.
- Options :
  - `do` : Aucune mémoire.
  - `commemorate` : Mémoire de Sancti/01-05cc (CR n. 111c).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 5 jours : 2020-01-05, 2025-01-05, 2031-01-05, 2042-01-05, 2048-01-05.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 5 jours : 2020-01-05, 2025-01-05, 2031-01-05, 2042-01-05, 2048-01-05.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `commemorate` remplaçait le réglage courant : 5 jours (2020-01-05, 2025-01-05, 2031-01-05, 2042-01-05, 2048-01-05), 30 unités : horas.laudesCommemorations 5, missa.commemorations 5, missa.ordinary.text 5, missa.propers.Oratio 5, missa.propers.Postcommunio 5, missa.propers.Secreta 5.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/holyNameSundayJanuary5Commemoration.test.ts` ; avec la base, une fois par option : 2020-01-05.
- Notes du registre (recopiées) : Question au propriétaire : do (aucune mémoire) ou commemorate (mémoire de Sancti/01-05cc). Recommandation : do, lecture (1), plus proche du texte de n. 17. Une des deux seules exceptions à l’accord entre l’échelle de DO et n. 91 (vérifié).
- Recommandation : do, lecture (1), plus proche du texte de n. 17. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `christmasOctaveSundayCommemoration`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Dimanche du 29 au 31 décembre : faut-il une mémoire (jour dans l'octave, saint du jour) ?
- Règles citées : CR n. 69 ; CR n. 108c ; CR n. 111b ; CR n. 112c.
- Comportement de DO : Le saint est remplacé par un fichier vide (NatXX sans .txt) : aucune mémoire. Côté messe, Nat1-0 porte des sections [Commemoratio …] (nisi rubrica 1960).
- Lecture des rubriques (non explicite) : Lecture à préciser : mémoire du jour dans l'octave, sans le saint (n. 112c pourrait l'exclure comme « mémoire du temps »).
- Options :
  - `do` : Aucune mémoire.
  - `octave-day` : Mémoire du jour dans l'octave (lecture à préciser) (CR n. 108c).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 12 jours : 2023-12-31, 2024-12-29, 2028-12-31, 2029-12-30, 2030-12-29, 2034-12-31, 2035-12-30, 2040-12-30, 2041-12-29, 2045-12-31, 2046-12-30, 2047-12-29.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 12 jours : 2023-12-31, 2024-12-29, 2028-12-31, 2029-12-30, 2030-12-29, 2034-12-31, 2035-12-30, 2040-12-30, 2041-12-29, 2045-12-31, 2046-12-30, 2047-12-29.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `octave-day` remplaçait le réglage courant : 12 jours (du 2023-12-31 au 2047-12-29), 72 unités : horas.laudesCommemorations 12, missa.commemorations 12, missa.ordinary.text 12, missa.propers.Oratio 12, missa.propers.Postcommunio 12, missa.propers.Secreta 12.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/christmasOctaveSundayCommemoration.test.ts` ; avec la base, une fois par option : 2023-12-31.
- Notes du registre (recopiées) : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (aucune mémoire) ou octave-day (mémoire du jour dans l'octave). Recommandation : do. N. 112c pourrait exclure cette mémoire comme « mémoire du temps », et la lecture octave-day reste à préciser ; la politique A garde DO là où le Code n'est pas explicite.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `annunciationAndJosephAfterEaster`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : S. Joseph et l'Annonciation tous deux reportés après Pâques : dans quel ordre ?
- Règles citées : CR n. 96a ; CR n. 97 ; CR n. 98.
- Comportement de DO : Annonciation le lundi 2 avril, S. Joseph le mardi 3.
- Lecture des rubriques (non explicite) : (1) Quand l'Annonciation est transférée après Pâques, sa place propre est le lundi après le dimanche in Albis (n. 96a) ; S. Joseph va alors au jour libre suivant (n. 96), le mardi. DO suit cette lecture. (2) Quand plusieurs fêtes de Ire classe qui tombent à des jours successifs doivent être transférées, elles suivent l'ordre du tableau de n. 91 ; à fêtes égales, l'office empêché le premier passe avant (n. 98). Ici, les deux fêtes tombent le 19 et le 25 mars : ces jours ne se suivent pas. N. 98 ne s'appliquerait donc que par extension. Étendu à ce cas, il ferait passer S. Joseph d'abord : les deux fêtes sont au même rang du tableau (n° 11, fêtes de Ire classe de l'Église universelle), et S. Joseph est empêché le premier (19 mars).
- Options :
  - `do` : Annonciation lundi, S. Joseph mardi (CR n. 96a).
  - `joseph-first` : S. Joseph lundi, Annonciation mardi (CR n. 98).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 8 jours : 2035-03-19, 2035-03-25, 2035-04-02, 2035-04-03, 2046-03-19, 2046-03-25, 2046-04-02, 2046-04-03.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 8 jours : 2035-03-19, 2035-03-25, 2035-04-02, 2035-04-03, 2046-03-19, 2046-03-25, 2046-04-02, 2046-04-03. Les 19 et 25 mars (jours empêchés), seul diffère le jour d'arrivée que le carnet note (transfer.transferred-away). Ajoutés le 10 décembre 2026 (relecture de P09).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `joseph-first` remplaçait le réglage courant : 4 jours (2035-04-02, 2035-04-03, 2046-04-02, 2046-04-03), 80 unités : horas.title 4, horas.winner 4, missa.commune 4, missa.ordinary.text 4, missa.preface 4, missa.propers.Communio 4, missa.propers.Evangelium 4, missa.propers.Graduale 4, missa.propers.Introitus 4, missa.propers.Lectio 4, missa.propers.Offertorium 4, missa.propers.Oratio 4, missa.propers.Postcommunio 4, missa.propers.Prefatio 4, missa.propers.Secreta 4, missa.rank 4, missa.rankLine 4, missa.rule 4, missa.title 4, missa.winner 4.
  - remarque sur la mesure (lot P15) : le rapport d’impact compte 4 jours (2 et 3 avril 2035 et 2046) : les 19 et 25 mars, seul le jour d’arrivée noté dans l’explication diffère.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/annunciationAndJosephAfterEaster.test.ts` ; avec la base, une fois par option : 2035-04-02.
- Notes du registre (recopiées) : Question au propriétaire : n. 96a (place propre de l'Annonciation, le lundi après in Albis ; option do, comme DO), ou n. 98 étendu à deux fêtes qui ne tombent pas à des jours successifs (office empêché le premier ; option joseph-first) ? Recommandation : do. N. 96a vise ce cas à la lettre ; n. 98 ne s'y appliquerait que par extension ; DO suit n. 96a. Une recommandation ne tranche rien : readingIsExplicit, writtenRubricsOption, réglage et état ne changent que sur sa réponse. Lecture complétée le 9 décembre 2026 (relecture de P00) : n. 96a était cité sans être rendu. Corrigé le même jour (seconde relecture) : n. 98 était rendu comme s'il visait toute fête transférée à des jours successifs ; il vise des fêtes qui tombent à des jours successifs.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `lordsFeastsList`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Quelles fêtes sont des « fêtes du Seigneur » ?
- Règles citées : CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112a ; CR n. 112b ; VAR n. 45a ; VAR n. 60.
- Comportement de DO : Marque « Festum Domini » dans [Rule], par domaine. Office : Sancti/01-00, 01-06, 01-13, 02-02, 07-01, 08-06, 09-14, 10-DU, 11-09, 11-18, dédicaces locales, Tempora/Epi1-0, Nat2-0, Nat2-0r, Pent02-5. La messe n'a que Sancti/02-02, 07-01, 08-06, 09-14, 10-DU et 11-09 : ni 01-00, 01-06, 01-13, 11-18, ni les dédicaces locales, ni le temporal (copie relue à la relecture de P10, 10 décembre 2026). Ni Trinité, ni Fête-Dieu, ni Ascension.
- Lecture des rubriques (non explicite) : Le Code ne donne pas de liste. Indices : n. 17 (fêtes placées le dimanche), VAR n. 45a (Purification), VAR n. 60 (Dédicace). La liste unique (celle de l’office) est une donnée de DO, pas une règle écrite.
- Options :
  - `do` : Marques de DO par domaine.
  - `single-list` : Liste unique (celle de l'office), dédicaces comprises (VAR n. 60).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Mesuré au lot P15 : jamais consultée en 2020-2050, ni de 1583 à 4099 (politique de fidélité, office et messe) ; aucun effet sur le gagnant.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour (mesuré). Mesuré au lot P15 : 0 jour en 2020-2050 (comparaison) ; jamais consultée (branche b2, exclusions de n. 112a-b) de 1583 à 4099.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `single-list` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : jamais consultée en 2020-2050, ni de 1583 à 4099 (politique de fidélité, office et messe) : aucune issue ne dépend d’elle aujourd’hui. Elle ne compte que par ses liens avec les entrées de la couleur (voir « Entrées liées »).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/lordsFeastsList.test.ts` ; avec la base, parcours de 2020 à 2050 : jamais consultée, sous ses deux options.
- Notes du registre (recopiées) : Question au propriétaire : do (marques de DO par domaine) ou single-list. Recommandation : do (le Code est muet ; aucun effet mesuré sur le gagnant). Lié à trois entrées de la couleur, dont l'option do suit aussi la marque de DO par domaine : dedicationFeasts (dédicaces), trinityAndCorpusChristiColor (Trinité et Fête-Dieu, relecture de P14) et sacredHeartColor (Sacré-Cœur, marqué à l'office seul ; seconde relecture de P14). Leurs réponses peuvent différer de celle-ci : la couleur ne change pas (blanc sous toutes les options), seule la règle citée change. Recommandations opposées (seconde relecture de P14) : celle-ci, do, laisse la Trinité, la Fête-Dieu et la messe du Sacré-Cœur hors des fêtes du Seigneur ; celles de trinityAndCorpusChristiColor et de sacredHeartColor, lords-feast, les y mettent pour la couleur. Si les trois sont suivies, ces fêtes sont fêtes du Seigneur pour la couleur (n. 120a), non pour la préséance : sans effet sur un gagnant (la couleur se calcule après la préséance, qui garde les marques de DO) ni sur une couleur (blanc sous toutes les options), mais l'explication les nommerait fêtes du Seigneur à l'étape de la couleur seulement. Pour accorder les deux, répondre do à trinityAndCorpusChristiColor et à sacredHeartColor, ou bien donner une liste écrite, que ni do ni single-list ne donnent (la liste de l'office n'a ni la Trinité ni la Fête-Dieu ; single-list ferait du Sacré-Cœur une fête du Seigneur à la messe aussi).
- Recommandation : do (le Code est muet ; aucun effet mesuré sur le gagnant). Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `seasonCommemoration`

- Sorte : `disagreement` ; phase : `2` ; groupe : calendrier.
- Question : Quelles mémoires sont « du temps » (à placer en tête, ou exclues par n. 112c) ?
- Règles citées : CR n. 81 ; CR n. 112c ; CR n. 113.
- Comportement de DO : La mémoire du temporal vient en tête quand elle est retenue ; DO ne définit pas la notion.
- Lecture des rubriques (non explicite) : Le Code ne la définit pas. Lecture probable : dimanche, féries de l'Avent, du Carême et de la Passion, Quatre-Temps, jours dans l'octave de Noël (supposé). Les grandes litanies n'en sont pas (n. 81).
- Options :
  - `do` : Comportement de DO.
  - `listed-season-days` : Liste lue ci-dessus, à valider (CR n. 113).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 207 jours (mesuré). Mesuré au lot P11 : 203 jours (Laudes 198, messe 1 203), ceux où deux mémoires candidates au moins sont à ordonner. 207 depuis le lot P13 : le 20 octobre un dimanche (2024, 2030, 2041, 2047), Commune/Propaganda admise à la messe à côté de Tempora/10-DUP, comme chez DO.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour (mesuré). Mesuré au lot P11 : 0 jour (Laudes et messe 1) ; les deux listes désignent les mêmes mémoires en 2020-2050.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `listed-season-days` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : les deux options désignent les mêmes mémoires chaque jour consulté (exemple avec la base : 4 décembre 2020, mémoire de la férie de l’Avent).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/seasonCommemoration.test.ts` ; avec la base, une fois par option : 2020-12-04.
- Notes du registre (recopiées) : Lié à commemorationOrder et christmasOctaveSundayCommemoration. Question au propriétaire : do (comportement de DO) ou listed-season-days (liste lue, supposée). Recommandation : do. Le Code ne définit pas la mémoire « du temps », la liste lue reste supposée, et la politique A garde DO là où le Code n'est pas explicite. Mesure du lot P11 (2020-2050) : 203 jours consultés, 0 de désaccord (voir appliesOn et disagreesOn) ; l'estimation du lot P00 (environ 26 jours) est remplacée.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 3.2 À deux options : commémoraisons

### `coronationOnMissionSunday`

- Sorte : `latent` ; phase : `2` ; groupe : commémoraisons.
- Question : Anniversaire du couronnement un dimanche des Missions, sous l'option sub-unica de missionSundayCollect : deux oraisons à joindre sub unica (n. 449 et 453). Laquelle garder, et que devient l'autre ?
- Règles citées : CR n. 444 ; CR n. 445 ; CR n. 449 ; CR n. 453.
- Comportement de DO : Oraison du pape jointe à celle du jour (« _ », $Papa, conclusions de l'oraison du jour ôtées) ; Propagation de la foi dite à part, en mémoire (code 10 de setcc), avec sa conclusion. DO n'a pas l'option sub-unica : c'est sa seule forme.
- Lecture des rubriques (non explicite) : Une seule oraison jointe sous la conclusion de celle de la messe (n. 445) ; s'il y en a plusieurs, une seule est gardée selon l'ordre de n. 444, les autres omises. Le c) de n. 444 cite n. 449 avant n. 453, sans dire si cet ordre départage (à vérifier).
- Options :
  - `do` : Oraison du pape jointe, Propagation dite en mémoire (forme de DO).
  - `coronation-only` : Oraison du pape jointe, Propagation omise (CR n. 444 ; CR n. 445).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Consultée seulement si l'oraison du couronnement est dite un dimanche des Missions sous sub-unica : un jour réglé du 18 au 24 octobre (option configured). Aucun cas en 2020-2050 : le 18 mai de DO n'est jamais un dimanche des Missions, et l'option configured omet l'oraison sans réglage.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour. Latente : aucun jour en 2020-2050.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `coronation-only` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : latente : sans jour réglé du couronnement, rien ne change. Exemple avec la base : 24 octobre 2021, dimanche des Missions, avec `papalCoronation` réglé au 24 octobre, `missionSundayCollect` à `sub-unica` et `papalCoronationAnniversary` à `configured` : `do` dit la Propagation en mémoire après l’oraison du pape, `coronation-only` l’omet (mémoires de la messe et empreinte de l’`Oratio` différentes). Un 18 octobre dimanche des Missions (2020, 2026, 2037, 2043, 2048), S. Luc prend la seule mémoire admise : la Propagation n’est dite sous aucune option, et les deux options donnent la même messe (mesuré : mêmes dix sections composées, 2026). La trace y note pourtant, sous `do`, « Propagation de la foi dite en mémoire », options divergentes : elle décrit la forme que le plan retient avant la limite des mémoires, pas le résultat (constat de la relecture de P15, hors du lot : `packages/liturgy-engine/src/mass/mission-sunday-coronation.ts`, écrit à la relecture de P13). Sans effet sur la comparaison : l’entrée n’y est jamais consultée (aucun jour réglé).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/coronationOnMissionSunday.test.ts` ; avec la base, une fois par option : 2021-10-24.
- Notes du registre (recopiées) : Relecture de P13, second tour (11 décembre 2026) : la question 2 des notes de missionSundayCollect devient cette entrée. Avant elle, la composition appliquait les deux options telles quelles : l'oraison du jour, la Propagation, puis l'oraison du pape, trois oraisons sous la seule conclusion de la dernière (contraire à n. 445, et ni DO ni une lecture). Le plan décide maintenant la forme de la Propagation (`PlannedMass.propagation`, étape mass.coronation-mission-sunday) avant les mémoires : option do, la Propagation entre dans la liste comme sous l'option do de missionSundayCollect ; option coronation-only, elle n'est pas dite. Le 20 octobre un dimanche, la ligne T17 (Commune/Propaganda) n'est pas reprise : la table des transferts reste celle de sub-unica. Question au propriétaire : do (forme de DO) ou coronation-only (n. 445 et ordre de n. 444c). Recommandation : coronation-only, si l'ordre de n. 444c départage ; DO joint aussi l'oraison du pape, et ne joint jamais la Propagation en 1960. Tests : coronationOnMissionSunday.test.ts (plan, deux options) et orations.test.ts (composition, deux options).
- Recommandation : coronation-only, si l'ordre de n. 444c départage ; DO joint aussi l'oraison du pape, et ne joint jamais la Propagation en 1960. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `secretPostcommunionCommemorations`

- Sorte : `disagreement` ; phase : `2` ; groupe : commémoraisons.
- Question : Secrète et postcommunion : quand une mémoire de la collecte n'a pas de texte pour cette oraison, faut-il dire une autre mémoire à sa place (DO), ou les mêmes mémoires qu'à la collecte ?
- Règles citées : CR n. 480 ; CR n. 505.
- Comportement de DO : La liste est refaite pour chaque oraison : getcommemoratio($commemo, $type) cherche le texte de cette oraison (propre, commun, avec le suffixe « p » au temps pascal pour un commun C<n>), setcc n'insère que si le texte existe, et la limite de 1960 (une mémoire au jour de IIe classe) se compte pour chaque oraison. Une mémoire sans secrète laisse donc la place à la suivante, ou n'est pas dite à la secrète. En 2020-2050 : aucune mémoire à la secrète ni à la postcommunion de la vigile de l'Ascension le 20 mai 2020 et les 17 mai 2023, 2034, 2045 (S. Bernardin, S. Pascal Baylon : commun C5p absent) ; hors de cette fenêtre, Ss. Gordien et Épimaque à la place de S. Antonin le 10 mai 1961, 1972, 2051, 2056.
- Lecture des rubriques (non explicite) : Autant de secrètes et de postcommunions que de collectes, dans le même ordre (n. 480, 505). Le Code ne prévoit pas une mémoire sans secrète ni postcommunion : le cas vient d'un texte que DO ne trouve pas (commun pascal Commune/C4p ou C5p, absent).
- Options :
  - `do` : Liste refaite pour chaque oraison : mémoire sans texte passée, une autre peut prendre sa place.
  - `same-as-collect` : Mêmes mémoires qu'à la collecte, texte absent marqué absent (CR n. 480 ; CR n. 505).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours (mesuré). Consultée quand la liste de la secrète ou de la postcommunion diffère de celle de la collecte (relecture de P13, second tour) : 4 jours en 2020-2050, messe 1, sous les trois politiques (mesuré, test avec base), ceux de disagreesOn. Hors de cette fenêtre, en plus : le 10 mai 1961, 1972, 2051 et 2056 (Pâques le 2 avril, vigile de l'Ascension), où une autre mémoire prend la place.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 4 jours : 2020-05-20, 2023-05-17, 2034-05-17, 2045-05-17. Mesuré (relecture de P13, second tour) : vigile de l'Ascension un 20 mai (S. Bernardin, Sancti/05-20) ou un 17 mai (S. Pascal Baylon, Sancti/05-17), communs C5 sans secrète ni postcommunion propres. DO ne dit aucune mémoire à la secrète ni à la postcommunion ; same-as-collect dit celle de la collecte, texte marqué absent.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `same-as-collect` remplaçait le réglage courant : 4 jours (2020-05-20, 2023-05-17, 2034-05-17, 2045-05-17), 12 unités : missa.ordinary.text 4, missa.propers.Postcommunio 4, missa.propers.Secreta 4.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/secretPostcommunionCommemorations.test.ts` ; avec la base, une fois par option : 2020-05-20.
- Notes du registre (recopiées) : Relecture de P13, second tour (11 décembre 2026). Les quatre jours hors de 2020-2050 relevés par la relecture (oracle de DO, 1960-1985 et 2051-2075) : S. Antonin (Sancti/05-10, vide C4) est la mémoire de la collecte ; il n'a ni secrète ni postcommunion propres, et DO les cherche dans Commune/C4p, qui n'existe pas (l'office n'ajoute « p » qu'aux communs C1 à C3). DO dit donc Ss. Gordien et Épimaque (Sancti/05-10o) à la secrète et à la postcommunion. Le même défaut de texte touche quatre jours de 2020-2050 (disagreesOn), sans autre mémoire pour prendre la place : DO n'y dit aucune mémoire à la secrète ni à la postcommunion, et l'ancien code de Vigilia, qui passait sans le dire une mémoire sans texte, rendait le même texte (d'où 0 écart avant cette entrée). L'entrée est donc un désaccord, pas une latente (correction faite pendant la relecture). Avant elle, Vigilia reprenait la liste de la collecte et passait S. Antonin sans le dire : ni DO, ni n. 480. Lecture tenue pour non explicite : n. 480 et 505 fixent le nombre et l'ordre, mais aucune des deux options codées ne dit la secrète de la mémoire (le texte que DO cherche manque) ; dire celle du commun non pascal est un choix de texte. Code : la composition refait la liste de chaque oraison avec les réglages du plan (mass/oration-commemorations.ts) ; si elle diffère de celle de la collecte, ce point de décision la choisit, tracé au carnet de la composition (étape commemorations.mass-oration-list). Question au propriétaire : do (forme de DO) ou same-as-collect (n. 480 et 505 ; la secrète absente s'affiche absente). Recommandation : same-as-collect. Troisième lecture possible, non codée : lire la secrète et la postcommunion de la mémoire dans le commun non pascal (Commune/C4, C5) quand le commun pascal manque ; c'est un choix de texte, à faire avec les relecteurs. Tests : secretPostcommunionCommemorations.test.ts (sans base, 10 mai 2051) et compose-mass.test.ts de liturgy-cli (avec base).
- Recommandation : same-as-collect. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 3.3 À deux options : messe

### `dataPrefaces`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Préfaces données par [Rule] (Sacramento, Baptista, Dedicatio) : à garder en 1960 ?
- Règles citées : CR n. 484-499.
- Comportement de DO : Prefatio= de [Rule] : Fête-Dieu (Sacramento), 24 juin (Baptista), 9 et 18 novembre (Dedicatio).
- Lecture des rubriques (non explicite) : Lecture à préciser : ces préfaces ne figurent pas au missel universel de 1962 (supposé).
- Options :
  - `do` : Préfaces des données.
  - `ignore-data-prefaces` : Prefatio= ignoré, ordre de DO sans lui (lecture à préciser) (CR n. 484-499).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 120 jours (mesuré). Fête-Dieu, 24 juin, 9 et 18 novembre.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 120 jours (mesuré). Fête-Dieu, 24 juin, 9 et 18 novembre quand la fête est dite.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `ignore-data-prefaces` remplaçait le réglage courant : 120 jours (du 2020-06-11 au 2050-11-18), 360 unités : missa.ordinary.text 120, missa.preface 120, missa.propers.Prefatio 120.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/dataPrefaces.test.ts` ; avec la base, une fois par option : 2020-06-11.
- Notes du registre (recopiées) : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (préfaces des données) ou ignore-data-prefaces. Recommandation : do jusqu'à la lecture du missel de référence. Que ces préfaces manquent au missel universel de 1962 reste supposé, et la politique A garde DO là où le Code n'est pas explicite.
- Recommandation : do jusqu'à la lecture du missel de référence. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `firstClassFeastOnSundayPreface`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Fête de Ire classe sans préface propre un dimanche : préface de la Trinité ou commune ?
- Règles citées : CR n. 482 ; CR n. 494b ; CR n. 498.
- Comportement de DO : Branche « dimanche » de prefatio : Trinité.
- Lecture des rubriques (non explicite) : Lecture à préciser : la préface du dimanche n'appartient qu'à la messe du dimanche.
- Options :
  - `do` : Trinité.
  - `common` : Commune (lecture à préciser) (CR n. 494b).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 9 jours (mesuré). Toussaint (5 jours) et S. Michel (4) un dimanche ; exemple 2026-11-01. Sous current, aussi la vigile de Noël un dimanche (4 jours : la préface de l’Avent ôtée, la branche du dimanche est atteinte).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 9 jours (mesuré). Mêmes jours ; exemple 2026-11-01.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `common` remplaçait le réglage courant : 13 jours (du 2020-11-01 au 2048-11-01), 39 unités : missa.ordinary.text 13, missa.preface 13, missa.propers.Prefatio 13.
  - remarque sur la mesure (lot P15) : le rapport d’impact compte 13 jours : les 9 de la passe de fidélité et les 4 vigiles de Noël un dimanche (2023, 2028, 2034, 2045), où le réglage courant d’`adventPreface` ôte la préface de l’Avent (avertissement de la comparaison ; voir « Entrées liées »).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/firstClassFeastOnSundayPreface.test.ts` ; avec la base, une fois par option : 2020-11-01.
- Notes du registre (recopiées) : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (Trinité) ou common (préface commune). Recommandation : do. N. 494b donne la préface de la Trinité comme préface du temps « aux dimanches » de IIe classe, sans dire si cela vaut pour le jour ou pour la seule messe du dimanche ; la lecture common reste à préciser, et la politique A garde DO là où le Code n'est pas explicite.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `saturdayOfOurLadyChristmastidePreface`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Messe de la Vierge le samedi du 2 au 11 janvier : préface de la Vierge, ou de Noël du 2 au 5 janvier ?
- Règles citées : CR n. 482 ; CR n. 484b ; CR n. 485b ; CR n. 495.
- Comportement de DO : Préface de la Vierge.
- Lecture des rubriques (non explicite) : Une messe à préface propre la garde (n. 482) ; la messe de la Vierge a la sienne (n. 495). Du 7 au 13 janvier, la préface de l’Épiphanie n’est que « du temps » (n. 485b) : elle ne prime pas sur une préface propre, comme DO. Du 2 au 5 janvier, n. 484b dit la préface de Noël « du temps » dans l’octave même aux messes à préface propre, « et du 2 au 5 janvier » : la portée de cette incise est ambiguë.
- Options :
  - `do` : Vierge.
  - `christmas-january-2-5` : Noël du 2 au 5 janvier, Vierge ensuite (lecture large de n. 484b) (CR n. 484b).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 41 jours (mesuré). Samedis du 2 au 12 janvier où la messe de la Vierge est dite (45 sous current).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 18 jours (mesuré). Samedis du 2 au 5 janvier où la messe de la Vierge est dite.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `christmas-january-2-5` remplaçait le réglage courant : 18 jours (du 2020-01-04 au 2049-01-02), 54 unités : missa.ordinary.text 18, missa.preface 18, missa.propers.Prefatio 18.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/saturdayOfOurLadyChristmastidePreface.test.ts` ; avec la base, une fois par option : 2020-01-04.
- Notes du registre (recopiées) : Corrigé le 4 décembre 2026 : l’ancienne option « Noël ou Épiphanie » lisait mal n. 485b pour le 7 au 12 janvier. Question au propriétaire : do (préface de la Vierge) ou christmas-january-2-5. Recommandation : do. N. 482 garde la préface propre d'une messe ; l'exception de n. 484b n'est sûre que dans l'octave, la portée de l'incise « du 2 au 5 janvier » restant ambiguë ; la politique A garde DO là où le Code n'est pas explicite.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `palmSundayLastGospel`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Dimanche des Rameaux : dernier Évangile ?
- Règles citées : CR n. 509 ; CR n. 510c.
- Comportement de DO : Pas de dernier Évangile (Quad6-0r : « no Ultima Evangelium »), procession supposée.
- Lecture des rubriques (non explicite) : Les deux cas sont écrits : messe après la bénédiction et la procession, pas de dernier Évangile (n. 510c, comme DO) ; messe sans procession, dernier Évangile propre (n. 509). Le moteur ne sait pas lequel : le choix du cas montré revient au propriétaire.
- Options :
  - `do` : Aucun.
  - `proper-without-procession` : Dernier Évangile propre (messe sans procession) (CR n. 509).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Chaque dimanche des Rameaux.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `proper-without-procession` remplaçait le réglage courant : 31 jours (du 2020-04-05 au 2050-04-03), 124 unités : missa.lastGospel 31, missa.ordinary.calls 31, missa.ordinary.script 31, missa.ordinary.text 31.
  - remarque sur la mesure (23 décembre 2026) : sous `proper-without-procession`, l’ordinaire de la messe met une marque de texte manquant au dernier Évangile : le gagnant des Rameaux n’a pas de section pour lui, et le moteur ne choisit pas un texte à sa place. Retenir cette option demande de désigner ce texte.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/palmSundayLastGospel.test.ts` ; avec la base, une fois par option : 2020-04-05.
- Notes du registre (recopiées) : Question au propriétaire : do (aucun, messe après la procession, n. 510c) ou proper-without-procession (n. 509). Recommandation : do, le cas de la messe principale. Corrigé le 4 décembre 2026 : l’option propre citait n. 510c au lieu de n. 509.
- Recommandation : do, le cas de la messe principale. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `pentecostVigilHancIgitur`

- Sorte : `disagreement` ; phase : `2` ; groupe : messe.
- Question : Hanc igitur propre de la Pentecôte dès la vigile ?
- Règles citées : CR n. 501.
- Comportement de DO : hancigitur ne joue que pour Pasc[07] : pas de Hanc igitur propre à la vigile. Le titre de [H-Pent] dit pourtant « à partir de la vigile ».
- Lecture des rubriques (non explicite) : Le Code renvoie au propre de chaque messe pour les changements du Hanc igitur (n. 501) ; il ne dit pas la vigile. Le titre de la section de DO indique la vigile. Lecture à faire sur le missel de référence (question de la spécification).
- Options :
  - `do` : Pas à la vigile.
  - `from-vigil` : Dès la vigile (CR n. 501).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Chaque vigile de la Pentecôte.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `from-vigil` remplaçait le réglage courant : 31 jours (du 2020-05-30 au 2050-05-28), 93 unités : missa.hancIgitur 31, missa.ordinary.calls 31, missa.ordinary.text 31.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/pentecostVigilHancIgitur.test.ts` ; avec la base, une fois par option : 2020-05-30.
- Notes du registre (recopiées) : Question au propriétaire : do (pas à la vigile) ou from-vigil. Recommandation : do jusqu’à la lecture du missel de référence. Corrigé le 4 décembre 2026 : la règle citée était « VAR Hanc igitur », absente des Variationes ; n. 501 est la règle du Code.
- Recommandation : do jusqu’à la lecture du missel de référence. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `massNumbersShown`

- Sorte : `display` ; phase : `2` ; groupe : messe.
- Question : Jours à plusieurs messes : laquelle montrer par défaut ?
- Règles citées : —.
- Comportement de DO : Messe 1 par défaut ($missanumber) ; toutes calculées.
- Lecture des rubriques (non explicite) : Choix d'affichage.
- Options :
  - `do` : Messe 1 montrée, toutes calculées.
  - `choose-per-day` : Choix par jour (Noël, Défunts, Jeudi saint, Quatre-Temps).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 207 jours (mesuré). Noël, 2 (ou 3) novembre, Jeudi saint, samedis des Quatre-Temps.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 207 jours (mesuré). Noël, Défunts (2 ou 3 novembre), Jeudi saint, samedis des Quatre-Temps.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `choose-per-day` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : l’option ne change que la messe montrée d’abord (`shownMassNumber` du plan), que la comparaison ne compare pas (elle compare chaque messe du jour) : le rapport d’impact ne voit aucun jour. Exemple avec la base : 2 novembre 2020 (sans valeur d’oracle).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/massNumbersShown.test.ts` ; avec la base, une fois par option : 2020-11-02.
- Notes du registre (recopiées) : Question au propriétaire : do (messe 1 montrée, toutes calculées) ou choose-per-day. Recommandation : do pour la phase 2. Aucune règle ne désigne la messe à montrer, et toutes restent calculées ; le choix d'une autre messe par jour pourra se poser avec l'écran de l'app (phase 3).
- Recommandation : do pour la phase 2. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 3.4 À deux options : couleur

### `easterVigilMassColor`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Messe de la vigile pascale : quelle couleur principale, violet (DO) ou blanc ?
- Règles citées : CR n. 119b ; CR n. 122 ; CR n. 128b.
- Comportement de DO : Violet (titre « Sabbato Sancto »), sans parties.
- Lecture des rubriques (non explicite) : Le Code donne une couleur par partie : violet aux rites d’avant la messe (n. 128b), blanc à l’Exsultet et aux promesses du baptême (n. 122), blanc depuis la messe (n. 119b). Il ne donne pas de couleur unique à l’ensemble : la couleur principale est une lecture. Les parties relèvent de dayColorSource.
- Options :
  - `do` : Violet, couleur du titre.
  - `paschal-white` : Blanc, couleur de la messe (CR n. 119b).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Messe du Samedi saint (mesuré à la relecture de P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours (mesuré). Chaque jour consulté (clé mass.1.color).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `paschal-white` remplaçait le réglage courant : 31 jours (du 2020-04-11 au 2050-04-09), 31 unités : missa.color 31.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/easterVigilMassColor.test.ts` ; avec la base, une fois par option : 2020-04-11.
- Notes du registre (recopiées) : Ouverte à la relecture de P14 (11 décembre 2026) : le lot avait réglé la couleur principale sur blanc, dans dayColorSource. Sous current, la messe est violette avec les quatre parties de dayColorSource ; aucun écart attribué. Question au propriétaire : do ou paschal-white. Recommandation : do. La célébration commence en violet (n. 128b), DO et son ordo disent violet, et les parties montrent le blanc de l’Exsultet, des promesses et de la messe ; aucune règle ne désigne une couleur unique.
- Recommandation : do. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `sacredHeartColor`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Sacré-Cœur : son blanc vient-il de n. 120a (fêtes du Seigneur) à la messe comme à l’office, ou de la marque de DO, que seul l’office porte ?
- Règles citées : CR n. 120a ; CR n. 124a.
- Comportement de DO : Blanc à l’office et à la messe. L’office est marqué « Festum Domini » ([Rule] de horas/Latin/Tempora/Pent02-5.txt) ; la messe ne l’est pas ([Rule] de missa/Latin/Tempora/Pent02-5.txt : Gloria, Credo, préface, sans mémoire), et aucun motif de liturgical_color ne vise son titre : blanc par défaut.
- Lecture des rubriques (non explicite) : Blanc aux fêtes du Seigneur, sauf celles de la Passion (n. 120a) ; pas rouge (n. 124a ne vise pas cette fête). Le Code ne donne pas la liste des fêtes du Seigneur (lordsFeastsList) : y ranger le Sacré-Cœur est une lecture. Blanc sous les deux options.
- Options :
  - `do` : Marques de DO par domaine : fête du Seigneur à l’office, couleur du titre à la messe.
  - `lords-feast` : Fête du Seigneur à l’office et à la messe (CR n. 120a).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Tempora/Pent02-5 gagnant, office et messe (mesuré au lot P14 ; les options ne divergent qu’à la messe).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours (mesuré). Chaque jour consulté, à la messe : blanc sous les deux options, seule la règle citée change (mesuré à la seconde relecture de P14).
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `lords-feast` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : la couleur est blanche sous chaque option ; seule la règle citée change, et la comparaison ne compare pas la règle : le rapport d’impact ne voit donc aucun jour.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/sacredHeartColor.test.ts` ; avec la base, une fois par option : 2020-06-19.
- Notes du registre (recopiées) : Confirmation au lot P14 (blanc, n. 120a, à l’office et à la messe). Désaccord depuis la seconde relecture de P14 (11 décembre 2026) : la messe citait n. 120a sans passer par une décision, alors que DO ne la marque pas et que lordsFeastsList est ouverte ; la Trinité et la Fête-Dieu, non marquées, citent la règle du titre de DO sous do (trinityAndCorpusChristiColor). L’option do suit la marque « Festum Domini » de la [Rule] du domaine, comme dedicationFeasts et trinityAndCorpusChristiColor : fête du Seigneur à l’office, couleur du titre de DO à la messe. La couleur ne change pas. Liée à lordsFeastsList (sous single-list, la messe aussi serait fête du Seigneur pour la préséance). Question au propriétaire : do ou lords-feast. Recommandation : lords-feast. DO lui-même tient la fête pour fête du Seigneur à l’office ; n. 120a est la seule règle écrite qui donne son blanc ; même raison que trinityAndCorpusChristiColor. Cette recommandation s’oppose à celle de lordsFeastsList (do) : voir ses notes.
- Recommandation : lords-feast. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `trinityAndCorpusChristiColor`

- Sorte : `disagreement` ; phase : `2` ; groupe : couleur.
- Question : Sainte Trinité et Fête-Dieu : leur blanc vient-il de n. 120a (fêtes du Seigneur) ?
- Règles citées : CR n. 120a.
- Comportement de DO : Blanc, couleur par défaut de liturgical_color : aucun motif ne vise leur titre. Ni l’une ni l’autre n’est marquée « Festum Domini », ni à l’office ni à la messe (lordsFeastsList).
- Lecture des rubriques (non explicite) : Blanc aux fêtes du Seigneur, sauf celles de la Passion (n. 120a). Le Code ne donne pas la liste de ces fêtes (lordsFeastsList). Aucune autre règle du Code ne donne la couleur de ces deux jours. Blanc sous les deux options.
- Options :
  - `do` : Marques de DO (aucune) : couleur du titre.
  - `lords-feast` : Fêtes du Seigneur (CR n. 120a).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 62 jours (mesuré). Tempora/Pent01-0r et Pent01-4 gagnants, office ou messe (mesuré à la relecture de P14).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 62 jours (mesuré). Chaque jour consulté : blanc sous les deux options, seule la règle citée change.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `lords-feast` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot P15) : la couleur est blanche sous chaque option ; seule la règle citée change, et la comparaison ne compare pas la règle : le rapport d’impact ne voit donc aucun jour.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/trinityAndCorpusChristiColor.test.ts` ; avec la base, une fois par option : 2020-06-07.
- Notes du registre (recopiées) : Ouverte à la relecture de P14 (11 décembre 2026) : la couleur citait n. 120a pour ces deux fêtes sans passer par une décision, alors que lordsFeastsList est ouverte. Liée à lordsFeastsList. L’option do suit la marque « Festum Domini » de la [Rule], comme dedicationFeasts. Question au propriétaire : do ou lords-feast ; la réponse peut différer pour les deux fêtes (une option de plus, alors). Recommandation : lords-feast. Seul n. 120a donne une règle écrite à leur blanc ; la Fête-Dieu célèbre un mystère du Seigneur ; ranger la Sainte Trinité parmi les fêtes du Seigneur est la lecture courante, « à vérifier ». Cette recommandation s’oppose à celle de lordsFeastsList (do), qui laisse ces deux fêtes hors des fêtes du Seigneur, comme single-list d’ailleurs (seconde relecture de P14). Suivies toutes deux, elles en font des fêtes du Seigneur pour la couleur seulement : sans effet sur un gagnant ni sur une couleur, mais l’explication le dirait à l’étape de la couleur et non à la préséance (notes de lordsFeastsList). Même question pour le Sacré-Cœur : sacredHeartColor.
- Recommandation : lords-feast. Raisons : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 3.5 À une option (5) : confirmer DO, ou l'autre lecture

### `septemberEmberDays`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Quatre-Temps de septembre : semaine après le IIIe dimanche de septembre (mercredi du 18 au 24) ?
- Règles citées : YP, p. LV ; CR n. 19.
- Comportement de DO : Semaine 093 de monthday.
- Lecture des rubriques (non explicite) : Même date (YP, missel anglais). À confirmer sur le missel de référence.
- Options :
  - `do` : Semaine 093.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 93 jours (mesuré). Mercredi, vendredi et samedi des Quatre-Temps, chaque année ; exemple 2026-09-23. Corrigé le 10 décembre 2026 (relecture de P09) : 31 comptait des années.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/septemberEmberDays.test.ts`.
- Notes du registre (recopiées) : Réponses possibles : confirmer DO (option do : mercredi du 18 au 24 septembre) ; ou une autre date, si le missel de référence en donne une (aucune n'est relevée à ce jour). Recommandation : confirmer DO. YP donne la même date, et DO compte en 1960 le premier dimanche de septembre comme n. 19 (du 1er au 7 : `Date` l. 210-211, style moderne pour « 196 », `SS` l. 885). À revoir avec le missel de référence (question de la spécification).
- Recommandation : confirmer DO. Raisons et autre réponse possible (« Réponses possibles ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `lordsFeastOnSundayCommemoration`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : Fête du Seigneur de IIe classe un dimanche (6 août, 9 novembre) : la commémoraison de IIIe classe tombe-t-elle ?
- Règles citées : CR n. 16a ; CR n. 111b.
- Comportement de DO : Oui : la table remet le fichier du jour sans sa commémoraison.
- Lecture des rubriques (non explicite) : La fête prend les droits du dimanche (n. 16a) ; un dimanche n'admet pas cette mémoire (n. 111b). Lecture supposée.
- Options :
  - `do` : Commémoraison ôtée.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 8 jours : 2023-08-06, 2028-08-06, 2034-08-06, 2045-08-06, 2025-11-09, 2031-11-09, 2036-11-09, 2042-11-09.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/lordsFeastOnSundayCommemoration.test.ts`.
- Notes du registre (recopiées) : Transfert T7. Réponses possibles : confirmer DO (option do : la mémoire de IIIe classe tombe) ; ou la garder, en traitant le jour comme une autre fête de IIe classe (n. 111c), comme la lecture (2) de holyNameSundayJanuary5Commemoration. Recommandation : confirmer DO. La fête prend la place du dimanche avec ses droits (n. 16a), et un dimanche de IIe classe n'admet que la mémoire d'une fête de IIe classe (n. 111b) ; même sens que la recommandation de holyNameSundayJanuary5Commemoration. La lecture reste « supposée » : aucun texte ne nomme ce cas.
- Recommandation : confirmer DO. Raisons et autre réponse possible (« Réponses possibles ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `carmelOnSaturday`

- Sorte : `confirmation` ; phase : `2` ; groupe : calendrier.
- Question : 16 juillet un samedi : office de la Vierge le samedi avec l'oraison de la fête (07-16sab) ? Et quelle messe ?
- Règles citées : CR n. 78 ; CR n. 112d.
- Comportement de DO : 07-16sab à l'office ; ce fichier n'existe que dans horas : la messe retombe sur le fichier de l'office (repli).
- Lecture des rubriques (non explicite) : Règle non trouvée dans le Code (peut-être n. 91, n° 27). À confirmer.
- Options :
  - `do` : 07-16sab, messe par repli.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 5 jours : 2022-07-16, 2033-07-16, 2039-07-16, 2044-07-16, 2050-07-16.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/carmelOnSaturday.test.ts`.
- Notes du registre (recopiées) : Transfert T8. Réponses possibles : confirmer DO (option do : 07-16sab, office de la Vierge le samedi avec l'oraison du 16 juillet, messe par repli) ; ou l'office de la Vierge le samedi sans l'oraison du 16 juillet, que n. 112d semble exclure (même Vierge implorée), avec la messe de la Vierge le samedi. Recommandation : confirmer DO jusqu'à la lecture du bréviaire et du missel de référence : aucune règle du Code n'est trouvée pour ce cas, et la politique A garde DO là où le Code n'est pas explicite. La messe par repli devait être relue à la composition des propres (P13) : ces 5 jours, ses dix sections sont celles de l'oracle sous les deux politiques (0 écart ; mesuré à la relecture de la fusion des pistes P13 et P14, 11 décembre 2026). À Matines de ces 5 jours, DO dit l'absolution et les bénédictions du jour de la semaine, et non celles de la Vierge (CR n. 209) : question liée, à répondre ensemble (ADR 0010, section 10, point 33). La question de rubriques reste ouverte.
- Recommandation : confirmer DO jusqu'à la lecture du bréviaire et du missel de référence : aucune règle du Code n'est trouvée pour ce cas, et la politique A garde DO là où le Code n'est pas explicite. Raisons et autre réponse possible (« Réponses possibles ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `saturdayOfficeClass`

- Sorte : `display` ; phase : `2` ; groupe : calendrier.
- Question : Quelle classe afficher pour l'office de la Vierge le samedi (n. 91, n° 27) ?
- Règles citées : CR n. 91.
- Comportement de DO : Rang 1.3 (1.4 pour `07-16sab`), libellé de IVe classe : branche du commun C10 de `rankname`.
- Lecture des rubriques (non explicite) : Le Code ne la dit pas (n° 27 sous l'en-tête de la IIIe classe dans le tableau). Sans effet sur le nombre de mémoires (n. 111d).
- Options :
  - `do` : IVe classe (libellé de DO).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 364 jours (mesuré). 359 offices posés par l'occurrence (Commune/C10x) et les 5 samedis 16 juillet (Sancti/07-16sab, T8, ex C10), 2020-2050, politique de fidélité. Les 16 juillet ajoutés le 10 décembre 2026 (relecture de P10, second tour) : même branche de rankname (hc l. 2095-2096), même libellé.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/saturdayOfficeClass.test.ts`.
- Notes du registre (recopiées) : Affichage seulement. La question couvre aussi le 16 juillet un samedi : T8 y place l'office de la Vierge le samedi (`07-16sab`, `ex C10`, avec l'oraison de la fête), et DO lui donne le même libellé, par la même branche de `rankname` ; le moteur lui donne le même numéro du tableau (n° 27). Que cet office soit dit ce jour-là relève de `carmelOnSaturday` ; sa classe, d'ici. Réponses possibles : confirmer le libellé de DO (option do : IVe classe) ; ou afficher la IIIe classe, d'après la place du n° 27 sous l'en-tête de la IIIe classe du tableau de n. 91. Recommandation : confirmer DO jusqu'à la lecture du bréviaire de référence : aucun numéro du Code ne nomme la classe de cet office, seul l'affichage change, et la politique A garde DO là où le Code n'est pas explicite.
- Recommandation : confirmer DO jusqu'à la lecture du bréviaire de référence : aucun numéro du Code ne nomme la classe de cet office, seul l'affichage change, et la politique A garde DO là où le Code n'est pas explicite. Raisons et autre réponse possible (« Réponses possibles ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

### `nonRubrica1960Condition`

- Sorte : `confirmation` ; phase : `2` ; groupe : textes.
- Question : Condition « non rubrica 1960 » : toujours fausse en 1960 ?
- Règles citées : —.
- Comportement de DO : Toujours fausse en 1960.
- Lecture des rubriques (non explicite) : Sens d'une condition de DO, pas une rubrique. Avec le contexte complet du jour, evaluateCondition rend faux, comme DO.
- Options :
  - `do` : Fausse.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). 10 clés de textes (missa Tempora/Pasc5-3 et Pasc5-3t). Mesuré (relecture de P13) : 31 jours en 2020-2050, chaque vigile de l'Ascension : la liste des mémoires de la messe lit [Commemoratio Oratio] du gagnant (Tempora/Pasc5-3) et trace la décision au plan de la messe. La composition ne lit aucune des 10 clés (0 jour).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/nonRubrica1960Condition.test.ts`.
- Notes du registre (recopiées) : Question déjà ouverte (CLAUDE.md) ; proposer de la clore. Point de décision : lot P13 (conditions des textes). Réponses possibles : confirmer DO et clore (option do : condition toujours fausse en 1960) ; ou la garder ouverte, en lisant la condition selon le jour (ancienne lecture de notre moteur, sans le contexte complet du jour). Recommandation : confirmer DO et clore : avec le contexte complet du jour, notre moteur rend aussi faux.
- Recommandation : confirmer DO et clore : avec le contexte complet du jour, notre moteur rend aussi faux. Raisons et autre réponse possible (« Réponses possibles ») : notes du registre, ci-dessus.
- Réponse du propriétaire : à venir.

## 4. Entrées hors de la phase 2 (35)

Point de décision écrit : `lowMassIncensation` (phase 3), que l'ordinaire de la messe consulte, et vingt-deux entrées de la
phase 5, que seules les heures de l'office consultent : treize de la concurrence, de la semaine du mois et des mémoires du
soir (lot L7), sept que les textes d'une heure consultent (de `january12Scripture` à `aprilRogationLitanies`), et deux que
seul le Petit Office consulte (lot L16). Les autres n'en ont pas avant leur lot : leur réglage (`do`) n'a pas d'effet aujourd'hui ; elles figurent ici
pour que le dossier couvre tout le registre. Les huit autres questions de l'ordinaire suivent DO et attendent une
réponse avant d'avoir une seconde option. Les deux questions du Petit Office attendent aussi une
seconde option : leur point est écrit, sous le seul réglage `do` ([ADR 0010](decisions/0010-moteur-de-l-office-divin.md),
section 9 ; jours mesurés : [office.md](office.md), section 12).

Mesures des heures (refaites à la réunion des huit heures, 25 décembre 2026) : 2020-2050, huit heures par jour, toutes les
clés actives `hours.<heure>.<clé>`, textes compris. `script` et `text` disent l'heure entière : ils changent avec chacune de
ses parties. Leurs écarts avec DO ne sont pas dans la colonne « Écarts », qui vient de la comparaison du calendrier et de la
messe : voir [office.md](office.md), « Preuves ».

## 4.1 Office (phase 5)

### `septemberEmberUnderMatthew`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Quatre-Temps de septembre sous S. Matthieu : mémoire à Laudes seulement, ou aussi aux Vêpres ?
- Règles citées : CR n. 106 ; CR n. 108d ; OCC n. 3 ; VAR n. 37.
- Comportement de DO : En-tête « ad Laudes tantum ». Aux Vêpres, un filtre ôte cette mémoire, avec celles des féries sans Vêpres quand elles sont empêchées. Ses fichiers portent pourtant l’antienne des Vêpres de 1960 (`Tempora/093-3` et `093-5`, `[Ant 3]`).
- Lecture des rubriques (non explicite) : Le tableau d’occurrence (code 3) met la mémoire des Quatre-Temps à Laudes et aux Vêpres. Les règles des mémoires valent aussi en concurrence (n. 106), et celle des Quatre-Temps de septembre est privilégiée (n. 108d). VAR n. 37 donne leur antienne de Magnificat aux Vêpres du mercredi et du vendredi. À relire : la transcription du tableau ; le n. 109, qui doit dire où une mémoire se fait, manque à la traduction de l’aide de DO.
- Options :
  - `do` : Laudes seulement.
  - `laudes-and-vespers` : Laudes et Vêpres (OCC n. 3 ; CR n. 106 ; CR n. 108d ; VAR n. 37).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 9 jours : 2022-09-21, 2029-09-21, 2033-09-21, 2035-09-21, 2039-09-21, 2040-09-21, 2044-09-21, 2046-09-21, 2050-09-21.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 9 jours : 2022-09-21, 2029-09-21, 2033-09-21, 2035-09-21, 2039-09-21, 2040-09-21, 2044-09-21, 2046-09-21, 2050-09-21.
  - si `laudes-and-vespers` remplaçait le réglage courant : 9 jours (du 2022-09-21 au 2050-09-21), 45 unités : hours.vespers.commemorationTexts 9, hours.vespers.commemorations 9, hours.vespers.commonConclusion 9, hours.vespers.script 9, hours.vespers.text 9.
  - remarque sur la mesure (lot L7) : la règle joue aux Vêpres ; Laudes ne changent pas.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/septemberEmberUnderMatthew.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026). Les 21 septembre de 2020-2050 qui tombent un mercredi ou un vendredi des Quatre-Temps. Les quatre samedis (2024, 2030, 2041, 2047) ne sont pas une question : l’office d’un samedi finit après None (n. 27). Laudes gardent la mémoire sous les deux options. Relecture humaine de la transcription du tableau : à faire (réponse R3). Recommandation : `laudes-and-vespers`, une fois la transcription relue et le n. 109 lu dans l’édition latine.
- Recommandation : `laudes-and-vespers`, une fois la transcription relue et le n. 109 lu dans l’édition latine.
- Réponse du propriétaire : à venir.

### `sameClassConcurrence`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Concurrence de deux jours de même classe : qui a les Vêpres ?
- Règles citées : CR n. 105 ; CR n. 112a ; CR n. 112b.
- Comportement de DO : Il compare ses nombres de rang. À égalité, le jour qui précède a les Vêpres. Un nombre plus haut dans la même classe, ou « Festum Domini » des deux côtés, donne celles du suivant, sans mémoire du jour. Une fête de saint de Ire classe garde les siennes devant un dimanche.
- Lecture des rubriques (explicite) : À classe égale, les secondes Vêpres du jour sont dites entières, avec la mémoire du suivant (n. 105). Entre deux fêtes de la même Personne divine, ou entre une fête du Seigneur et un dimanche, cette mémoire est exclue (n. 112a, 112b).
- Options :
  - `do` : Nombres de rang de DO.
  - `preceding-day` : Toujours le jour qui précède (CR n. 105 ; CR n. 112a ; CR n. 112b).
- Réglage courant : `preceding-day` ; état : `provisional` ; lecture écrite proposée : `preceding-day`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 153 jours (mesuré). Soirs entre deux jours de Ire classe, ou de IIe classe, dont un saint au moins.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 1 jour : 2038-07-01.
  - si `do` remplaçait le réglage courant : 1 jour (2038-07-01), 14 unités : hours.compline.color 1, hours.compline.side 1, hours.compline.winner 1, hours.vespers.canticle 1, hours.vespers.chapter 1, hours.vespers.collect 1, hours.vespers.color 1, hours.vespers.hymn 1, hours.vespers.psalmody 1, hours.vespers.script 1, hours.vespers.side 1, hours.vespers.text 1, hours.vespers.versicle 1, hours.vespers.winner 1.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/sameClassConcurrence.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026). Un seul soir diverge en 2020-2050 : le 1er juillet 2038, Précieux Sang (Ire classe), puis Sacré-Cœur. DO dit les Vêpres du Sacré-Cœur, rien du Précieux Sang ; l’option écrite dit celles du Précieux Sang, sans mémoire du Sacré-Cœur (n. 112a). Hors de la plage, vu dans DO : 1er mai 2391 et 1er juillet 3784. Les classes sont lues dans les nombres de DO (6 et plus : Ire ; de 5 à 6 : IIe). La vigile de Noël n’entre pas ici : son office finit quand la fête commence (n. 34). Deux jours du temps sont comparés à part (`firstClassOctaveDaysConcurrence`). La classe seule ne suffit pas à une fête de IIIe classe : elle n’a pas de premières Vêpres (n. 37b). Recommandation : `preceding-day`.
- Recommandation : `preceding-day`.
- Réponse du propriétaire : à venir.

### `laurenceVigilSecondVespers`

- Sorte : `confirmation` ; phase : `5` ; groupe : office (phase 5).
- Question : Vigile de S. Laurent : ses IIes Vêpres sont-elles gardées (les autres vigiles les perdent) ?
- Règles citées : CR n. 34 ; CR n. 37b.
- Comportement de DO : Les vigiles perdent les IIes Vêpres, sauf S. Laurent (08-09) en 1960.
- Lecture des rubriques (non explicite) : L’office d’une vigile finit quand celui de la fête commence (n. 34) ; S. Laurent, de IIe classe, commence à Matines (n. 37b). La vigile garde donc ses Vêpres et ses Complies. Lecture de deux numéros réunis, à relire.
- Options :
  - `do` : Gardées (CR n. 34 ; CR n. 37b).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 22 jours (mesuré). Chaque 9 août, hors samedi (Vêpres du dimanche) et dimanche (vigile omise).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/laurenceVigilSecondVespers.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les deux numéros. Les autres vigiles précèdent une fête de Ire classe, qui a ses premières Vêpres (n. 37a). Recommandation : `do`.
- Recommandation : `do`.
- Réponse du propriétaire : à venir.

### `lordsFeastReplacingSundayConcurrence`

- Sorte : `confirmation` ; phase : `5` ; groupe : office (phase 5).
- Question : Fête du Seigneur de IIe classe qui remplace un dimanche, en concurrence : traitée comme le dimanche ?
- Règles citées : CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112b ; TAB, note 3.
- Comportement de DO : Le samedi, une fête du Seigneur de IIe classe a des premières Vêpres, comme un dimanche ; le dimanche empêché n’a pas de mémoire.
- Lecture des rubriques (explicite) : La fête prend la place du dimanche « avec tous ses droits et privilèges », sans mémoire du dimanche (n. 16a, 17), et elle acquiert ses premières Vêpres (n. 37c).
- Options :
  - `do` : Comme le dimanche, sans mémoire de lui (CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112b).
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 58 jours (mesuré). Samedis au soir, devant une fête du Seigneur de IIe classe le dimanche.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/lordsFeastReplacingSundayConcurrence.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les règles écrites. Recommandation : `do`.
- Recommandation : `do`.
- Réponse du propriétaire : à venir.

### `firstClassOctaveDaysConcurrence`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Jours dans les octaves de Ire classe en concurrence (samedi in Albis, samedi de Pentecôte) ?
- Règles citées : CR n. 13 ; CR n. 27 ; CR n. 76c ; CR n. 77 ; CR n. 105.
- Comportement de DO : Les deux samedis, premières Vêpres du dimanche, rien du jour qui finit : entre deux jours du temps, le rang le plus haut l’emporte. La [Rule] du samedi in Albis dit aussi « No secunda Vespera ».
- Lecture des rubriques (non explicite) : Samedi de la Pentecôte : le temps pascal finit après None (n. 76c), et le temps « durant l’année » commence aux premières Vêpres de la Trinité (n. 77). Samedi in Albis : aucun texte lu ne nomme ce soir. Le dimanche commence le samedi au soir (n. 13) et l’office d’un samedi finit après None (n. 27), mais ce numéro parle des féries. Les deux jours étant de Ire classe, n. 105 donnerait les secondes Vêpres du samedi. Pas de ligne pour eux dans CONC.
- Options :
  - `do` : Premières Vêpres du dimanche (CR n. 13 ; CR n. 27).
  - `preceding-day` : Samedi in Albis : secondes Vêpres du jour, mémoire du dimanche (CR n. 105).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 62 jours (mesuré). Les deux samedis de chaque année.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours (mesuré). Chaque samedi in Albis.
  - si `preceding-day` remplaçait le réglage courant : 31 jours (du 2020-04-18 au 2050-04-16), 961 unités : hours.compline.canticle 31, hours.compline.chapter 31, hours.compline.commune 31, hours.compline.concurrent 31, hours.compline.hymn 31, hours.compline.psalmody 31, hours.compline.rank 31, hours.compline.script 31, hours.compline.shortResponsory 31, hours.compline.side 31, hours.compline.text 31, hours.compline.week 31, hours.compline.winner 31, hours.vespers.canticle 31, hours.vespers.chapter 31, hours.vespers.collect 31, hours.vespers.commemorationTexts 31, hours.vespers.commemorations 31, hours.vespers.commonConclusion 31, hours.vespers.commune 31, hours.vespers.concurrent 31, hours.vespers.hymn 31, hours.vespers.psalmody 31, hours.vespers.rank 31, hours.vespers.script 31, hours.vespers.side 31, hours.vespers.text 31, hours.vespers.versicle 31, hours.vespers.versicleInPlaceOfChapter 31, hours.vespers.week 31, hours.vespers.winner 31.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/firstClassOctaveDaysConcurrence.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026). Le samedi de la Pentecôte, les deux options disent les Vêpres de la Trinité. Recommandation : `do`, jusqu’à la lecture des rubriques du samedi in Albis dans le bréviaire de référence.
- Recommandation : `do`, jusqu’à la lecture des rubriques du samedi in Albis dans le bréviaire de référence.
- Réponse du propriétaire : à venir.

### `allSoulsFirstVespers`

- Sorte : `confirmation` ; phase : `5` ; groupe : office (phase 5).
- Question : Défunts : l'office commence-t-il à Matines (sans Ires Vêpres) ?
- Règles citées : VAR n. 58.
- Comportement de DO : En 1960, les Défunts commencent à Matines ; le code le marque d’un doute (« ??? »).
- Lecture des rubriques (explicite) : Les Vêpres et les Complies des défunts passent du 1er novembre au jour même des Défunts (VAR n. 58, à vérifier) : l’office commence à Matines.
- Options :
  - `do` : À Matines (VAR n. 58).
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). La veille des Défunts, chaque année : le 1er novembre, ou le 2 quand il est un dimanche.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/allSoulsFirstVespers.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit la règle écrite. Le même numéro fait finir l’office après None devant un dimanche ou une fête de Ire classe : DO le fait le samedi (`hc` l. 348-355). Recommandation : `do`.
- Recommandation : `do`.
- Réponse du propriétaire : à venir.

### `immaculateConceptionVespers`

- Sorte : `confirmation` ; phase : `5` ; groupe : office (phase 5).
- Question : Immaculée Conception et IIe dimanche de l'Avent : concurrence et mémoire aux Vêpres ?
- Règles citées : CR n. 15 ; CR n. 104 ; CR n. 105 ; CR n. 108a ; CR n. 108b.
- Comportement de DO : L’un après l’autre, le jour qui précède a ses Vêpres, avec la mémoire du suivant. Le même jour, un dimanche 8 décembre, la fête a ses premières Vêpres le samedi, avec la mémoire du dimanche.
- Lecture des rubriques (explicite) : Les deux jours sont de Ire classe : le premier a ses Vêpres entières, le second sa mémoire (n. 105), qui est privilégiée (n. 108a, 108b). La préférence du n. 15 vaut pour l’occurrence.
- Options :
  - `do` : Jour qui précède, avec la mémoire du suivant (CR n. 15 ; CR n. 105 ; CR n. 108a ; CR n. 108b).
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 12 jours : 2024-12-07, 2025-12-07, 2029-12-08, 2030-12-07, 2031-12-07, 2035-12-08, 2036-12-07, 2040-12-08, 2041-12-07, 2042-12-07, 2046-12-08, 2047-12-07.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/immaculateConceptionVespers.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les règles écrites. Trois cas : dimanche 7 décembre, samedi 8 décembre, samedi 7 décembre (fête le dimanche 8). Mémoires vérifiées dans DO pour ces douze soirs. Recommandation : `do`.
- Recommandation : `do`.
- Réponse du propriétaire : à venir.

### `monthWeeksOctoberNovember`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Octobre et novembre : quelles semaines de l'Écriture occurrente sont omises quand le mois n'a pas place pour toutes ?
- Règles citées : CR n. 19 ; CR n. 225 ; VAR n. 38 ; VAR n. 39.
- Comportement de DO : En 1960, octobre perd sa IIIe semaine quand son premier dimanche tombe du 4 au 7. Novembre se compte à rebours depuis l’Avent : il perd sa IIe semaine, et aussi sa Ire quand il n’a que trois dimanches avant l’Avent (le premier dimanche de novembre 2022 est celui de la IIIe semaine).
- Lecture des rubriques (explicite) : Une rubrique particulière nomme les semaines omises : en octobre, la IIIe quand le premier dimanche tombe du 4 au 7 (VAR n. 38) ; en novembre, la IIe, et aussi la Ire quand il tombe le 6 ou le 7 (VAR n. 39). Elle précise n. 19 et 225, qui, lus seuls, feraient omettre les dernières semaines.
- Options :
  - `do` : Semaines de DO (octobre sans IIIe semaine, novembre compté depuis l'Avent) (VAR n. 38 ; VAR n. 39).
  - `last-weeks-omitted` : Semaines comptées depuis le premier dimanche, dernières omises (CR n. 19 ; CR n. 225).
- Réglage courant : `do` ; état : `provisional` ; lecture écrite proposée : `do`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 889 jours (mesuré). Jours de 2020-2050 où les deux options donnent une autre semaine, chaque année (238 du mois liturgique d’octobre, 651 de novembre). Aux Vêpres, la semaine du lendemain compte aussi.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 889 jours (mesuré). Les mêmes jours.
  - si `last-weeks-omitted` remplaçait le réglage courant : 929 jours (du 2020-10-17 au 2050-11-26), 8944 unités : hours.compline.monthWeek 910, hours.vespers.monthWeek 910, hours.lauds.monthWeek 889, hours.matins.monthWeek 889, hours.none.monthWeek 889, hours.prime.monthWeek 889, hours.sext.monthWeek 889, hours.terce.monthWeek 889, hours.matins.lessons 742, hours.matins.text 742, hours.vespers.script 102, hours.vespers.text 102, hours.vespers.canticle 98, hours.vespers.commemorationTexts 4.
  - remarque sur la mesure (réunion des huit heures, 25 décembre 2026) : les jours de l’impact comptent aussi les soirs où la semaine du lendemain diffère, et quinze samedis où seule l’antienne du Magníficat change ; le titre de l’office n’est pas une clé comparée.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/monthWeeksOctoberNovember.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la relecture adverse du lot P07 (10 décembre 2026) ; `pending` jusqu’au lot L7 (25 décembre 2026), qui a lu VAR n. 38 et 39 dans la copie de l’aide de DO. Les deux options sont calculées par `computeMonthWeek` (`packages/liturgy-engine/src/dates/month-week.ts`). Le point de décision est écrit pour les heures de l’office : semaine du mois, titre de l’office et textes. `last-weeks-omitted` change les leçons de Matines de 742 jours de 2020-2050, et l’antienne du Magníficat de 102 samedis soir : 98 aux premières Vêpres du dimanche, quatre dans la mémoire du dimanche (18 octobre 2025, 2031, 2036 et 2042). Le titre du calendrier et celui de la messe gardent l’option `do` (clés horas.title et missa.title ; 276 jours chacune, ceux dont le titre porte la semaine) : avec `last-weeks-omitted`, ils différeraient de celui de l’heure. Les textes de la messe ne sont pas touchés (`missa/Latin/Tempora` n’a que `093-3`, `093-5` et `093-6`). Novembre n’a que trois dimanches avant l’Avent en 2021, 2022, 2027, 2032, 2033, 2038, 2039, 2044, 2049 et 2050. Recommandation : `do`.
- Recommandation : `do`.
- Réponse du propriétaire : à venir.

### `newYearsEveConcurrence`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : 31 décembre au soir : les Ires Vêpres du 1er janvier font-elles mémoire du jour qui finit (octave de Noël, ou dimanche) ?
- Règles citées : CR n. 104 ; CR n. 108c ; CR n. 112a ; CR n. 175d ; CONC n. 2.
- Comportement de DO : Vêpres du 1er janvier, rien du jour qui précède : une branche nomme la veille de Noël et le 31 décembre. La [Rule] du 1er janvier dit aussi « no commemoratio ».
- Lecture des rubriques (non explicite) : La case du tableau de concurrence (jour d'octave de IIe classe, puis fête de Ire classe) porte le code 2 : Vêpres du suivant, mémoire de celui qui précède. Le n. 112a (même Personne divine) pourrait ôter cette mémoire. Aucune règle lue ne nomme ce soir-là. À relire.
- Options :
  - `do` : Rien du jour qui finit.
  - `commemorate-day` : Mémoire du jour qui finit (CR n. 108c ; CONC n. 2).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). Chaque 31 décembre ; un dimanche en 2023, 2028, 2034 et 2045.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 31 jours (mesuré). Les mêmes soirs.
  - si `commemorate-day` remplaçait le réglage courant : 31 jours (du 2020-12-31 au 2050-12-31), 217 unités : hours.compline.concurrent 31, hours.vespers.commemorationTexts 31, hours.vespers.commemorations 31, hours.vespers.commonConclusion 31, hours.vespers.concurrent 31, hours.vespers.script 31, hours.vespers.text 31.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/newYearsEveConcurrence.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026) ; point de décision écrit au lot L7. Avec `commemorate-day`, la mémoire se dit malgré « no commemoratio ». La même case du tableau sert aussi à une fête particulière de Ire classe dans l’octave (n. 68f). Transcription du tableau à relire à la main. Recommandation : `do`, jusqu’à la lecture des rubriques du 31 décembre dans le bréviaire de référence.
- Recommandation : `do`, jusqu’à la lecture des rubriques du 31 décembre dans le bréviaire de référence.
- Réponse du propriétaire : à venir.

### `concurrentUnderHighestRank`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : IIes Vêpres d'un jour du rang le plus haut (Fête-Dieu), suivi d'une fête de Ire classe : la mémoire de cette fête est-elle dite ?
- Règles citées : CR n. 105 ; CR n. 108b ; CR n. 111a.
- Comportement de DO : Le choix des Vêpres retient la mémoire du jour suivant ; l’oraison n’en dit aucune quand le rang vaut 7. La mémoire se perd.
- Lecture des rubriques (non explicite) : À classe égale, le jour qui précède a ses Vêpres et le suivant sa mémoire (n. 105). Celle d'un jour de Ire classe est privilégiée (n. 108b), donc admise un jour de Ire classe (n. 111a). À confirmer.
- Options :
  - `do` : Aucune mémoire.
  - `commemorate-following-day` : Mémoire du jour qui suit (CR n. 105 ; CR n. 108b ; CR n. 111a).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 1 jour : 2038-06-24.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 1 jour : 2038-06-24.
  - si `commemorate-following-day` remplaçait le réglage courant : 1 jour (2038-06-24), 5 unités : hours.vespers.commemorationTexts 1, hours.vespers.commemorations 1, hours.vespers.commonConclusion 1, hours.vespers.script 1, hours.vespers.text 1.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/concurrentUnderHighestRank.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026) ; point de décision écrit au lot L7. Un seul jour en 2020-2050 : Fête-Dieu, puis S. Jean-Baptiste dit le 25. Le 1er juillet 2038 (Précieux Sang, puis Sacré-Cœur) est un autre cas, celui de `sameClassConcurrence`. Recommandation : `commemorate-following-day`.
- Recommandation : `commemorate-following-day`.
- Réponse du propriétaire : à venir.

### `secondClassFeastBeforeFirstClass`

- Sorte : `latent` ; phase : `5` ; groupe : office (phase 5).
- Question : Fête de IIe classe, puis fête de Ire classe : le soir, fait-on mémoire de la fête du jour ?
- Règles citées : CR n. 106 ; CR n. 108 ; CR n. 111a ; CONC n. 3.
- Comportement de DO : La concurrence retient la fête du jour comme mémoire, son rang passant 4,2 ; l’oraison ne la dit pas : aucune mémoire quand le rang vaut 7, et le refus d’une mémoire non privilégiée sous une fête de Ire classe. Le titre du jour l’annonce donc, sans qu’elle soit dite.
- Lecture des rubriques (explicite) : Un jour de Ire classe n’admet qu’une mémoire privilégiée (n. 111a), aussi en concurrence (n. 106), et une fête de IIe classe n’en est pas une (n. 108). Le tableau de concurrence dit de même : Vêpres du suivant, rien du jour (code 3).
- Options :
  - `do` : Mémoire du jour annoncée, sans être dite.
  - `nothing-of-day` : Rien du jour (CR n. 106 ; CR n. 108 ; CR n. 111a ; CONC n. 3).
- Réglage courant : `nothing-of-day` ; état : `provisional` ; lecture écrite proposée : `nothing-of-day`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Avant la plage : 31 mai 1961, 1972 et 2000 ; 11 mai 1983, 1988 et 1994. Après : 31 mai 2051 et 2056.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour. Latente : aucun jour en 2020-2050.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot L7) : aucun cas en 2020-2050 ; vu dans DO aux dates citées ci-dessus.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/secondClassFeastBeforeFirstClass.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée au lot L6 (point 23 de l’ADR 0010), écrite au lot L7 (25 décembre 2026). Aucune mémoire n’est dite, sous les deux options : seul change ce que l’heure annonce (office de la concurrence et texte de la mémoire). Recommandation : `nothing-of-day`.
- Recommandation : `nothing-of-day`.
- Réponse du propriétaire : à venir.

### `holyWeekAntiphonAlleluia`

- Sorte : `latent` ; phase : `5` ; groupe : office (phase 5).
- Question : Semaine sainte : l’« Allelúja » d’une antienne est-il ôté ?
- Règles citées : CR n. 195.
- Comportement de DO : Il ôte « Allelúja » de la Septuagésime au samedi de la Passion, dans tous les textes. Pendant la Semaine sainte, son motif attend un nom de semaine avec le jour, qui n’existe pas : rien n’est ôté.
- Lecture des rubriques (explicite) : L’« Allelúja » des antiennes est omis de la Septuagésime au Samedi saint (n. 195).
- Options :
  - `do` : Gardé.
  - `omitted` : Ôté des antiennes, jusqu’au Vendredi saint (CR n. 195).
- Réglage courant : `omitted` ; état : `provisional` ; lecture écrite proposée : `omitted`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 0 jour (mesuré). Aucun texte de la Semaine sainte n’a ce mot : la question ne se pose jamais (relevé sur les textes de la base).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 0 jour. Latente : aucun jour en 2020-2050.
  - si `do` remplaçait le réglage courant : aucun jour changé.
  - remarque sur la mesure (lot L7) : aucun texte de la Semaine sainte n’a ce mot (relevé sur les textes de la base) ; de Laudes à Complies, aucune heure ne consulte la décision (mesuré à la réunion des sept heures).
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/holyWeekAntiphonAlleluia.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Demandée par le lot L5 (point 19 de l’ADR 0010), écrite au lot L7 (25 décembre 2026). Deux précisions à donner : le Samedi saint est-il compris ? Et les textes qui ne sont pas des antiennes ? DO suivi dans les deux cas. Recommandation : `omitted`.
- Recommandation : `omitted`.
- Réponse du propriétaire : à venir.

### `eveningMonthWeek`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Du mois d’août au samedi avant l’Avent, au soir : la semaine du mois est-elle celle de l’office dit, ou celle que laisse la dernière lecture de DO ?
- Règles citées : —.
- Comportement de DO : Il n’a pas de semaine propre à l’heure : il garde celle du dernier fichier lu, qui peut être l’autre office du soir, ou une mémoire.
- Lecture des rubriques (non explicite) : Aucune règle lue ne parle de cette valeur : c’est un repère de calcul. Le n. 13 fait commencer le dimanche, donc sa semaine, au samedi soir.
- Options :
  - `do` : Semaine du dernier fichier que lit DO.
  - `office-week` : Semaine de l’office dit.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 322 jours (mesuré). Soirs où les deux semaines diffèrent.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 322 jours (mesuré). Les mêmes soirs.
  - si `office-week` remplaçait le réglage courant : 322 jours (du 2020-08-01 au 2050-11-26), 644 unités : hours.compline.monthWeek 322, hours.vespers.monthWeek 322.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/eveningMonthWeek.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée au lot L6, écrite au lot L7 (25 décembre 2026). Sans effet sur un texte latin : la seule condition qui lise cette semaine (« hieme ») n’est dans aucun texte des Vêpres ni de Complies. Le titre de l’office, lui, porte toujours la semaine de l’office dit. Recommandation : `office-week`.
- Recommandation : `office-week`.
- Réponse du propriétaire : à venir.

### `january12Scripture`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : 12 janvier, quand le 13 est un dimanche : quelles leçons de l'Écriture à Matines ?
- Règles citées : CR n. 213 ; VAR n. 24.
- Comportement de DO : Le fichier du 12 janvier donne déjà les leçons du dimanche. Une table de transferts les applique une seconde fois : les versets 1 à 3 sont dits deux fois, les versets 10 à 13 sont perdus.
- Lecture des rubriques (non explicite) : Le début de la Ire épître aux Corinthiens se lit le samedi quand le Ier dimanche après l'Épiphanie tombe le 13 janvier (n. 213 ; VAR n. 24) : une fois, dans l'ordre.
- Options :
  - `do` : Leçons de DO, avec la répétition.
  - `each-verse-once` : Début de l'épître dit une fois, dans l'ordre (CR n. 213 ; VAR n. 24).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 4 jours : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 4 jours : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12.
  - si `each-verse-once` remplaçait le réglage courant : aucun jour changé.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/january12Scripture.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Vu dans DO en 2030 et 2036 ; 2041 et 2047 aussi, à la réunion des huit heures (25 décembre 2026). Sans effet tant que `saturdayJanuary12Office` vaut `saturday-office` : la 3e leçon est alors celle du mois. Le texte dit sous l'autre option est celui du fichier `Tempora/Nat12`, inchangé. VAR n. 24 dit la même règle que n. 213, à propos de la Sainte Famille célébrée ce dimanche 13 (relecture du lot L1). Recommandation : `each-verse-once` ; l'écart serait classé comme un défaut de DO.
- Recommandation : `each-verse-once` ; l'écart serait classé comme un défaut de DO.
- Réponse du propriétaire : à venir.

### `saintJamesEpistleBeginning`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : IVe dimanche après Pâques tombant un 2 mai : le début de l'épître de S. Jacques se lit-il ce dimanche ?
- Règles citées : CR n. 212 ; CR n. 220.
- Comportement de DO : Si la veille a déjà lu ce début, le dimanche prend les 1re et 2e leçons du lundi ; la 2e est suivie de la 3e du dimanche. L'ordre de l'épître est rompu. DO regarde le 1er mai d'avant 1955 (Ss. Philippe et Jacques), pas S. Joseph artisan : le début de l'épître n'est jamais lu, et le lundi répète des versets du dimanche.
- Lecture des rubriques (non explicite) : Le dimanche lit l'Écriture du jour, distribuée dans un ordre établi (n. 212, 220a) : le début de l'épître, comme les autres années.
- Options :
  - `do` : 1re et 2e leçons du lundi, la 2e suivie de la 3e du dimanche.
  - `epistle-beginning` : Début de l'épître, comme les autres années (CR n. 212 ; CR n. 220a).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 1 jour : 2021-05-02.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 1 jour : 2021-05-02.
  - si `epistle-beginning` remplaçait le réglage courant : 1 jour (2021-05-02), 2 unités : hours.matins.lessons 1, hours.matins.text 1.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/saintJamesEpistleBeginning.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Seul cas en 2020-2050 : Pâques le 4 avril. La même règle vise le dimanche après l'Ascension un 7 mai : aucun cas dans la plage. Recommandation : `epistle-beginning` ; l'écart serait classé comme un défaut de DO.
- Recommandation : `epistle-beginning` ; l'écart serait classé comme un défaut de DO.
- Réponse du propriétaire : à venir.

### `conversionOfSaintPaulLesson`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : 25 janvier (Conversion de S. Paul) : quelle est la IIIe leçon de Matines ?
- Règles citées : CR n. 221b.
- Comportement de DO : Suite du récit des Actes (ancienne IIIe leçon) : le fichier de 1960 la met à la place de la leçon de la fête.
- Lecture des rubriques (non explicite) : Sans leçon abrégée, les leçons propres de l'ancien second nocturne se réunissent en une (n. 221b) : ici un sermon de S. Augustin. À relire : le bréviaire peut porter la leçon que donne DO.
- Options :
  - `do` : Suite du récit des Actes.
  - `former-second-nocturn` : Leçons de l'ancien second nocturne, réunies (CR n. 221b).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 27 jours (mesuré). Chaque 25 janvier hors dimanche.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 27 jours (mesuré). Les mêmes jours.
  - si `former-second-nocturn` remplaçait le réglage courant : 27 jours (du 2020-01-25 au 2050-01-25), 54 unités : hours.matins.lessons 27, hours.matins.text 27.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/conversionOfSaintPaulLesson.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Recommandation : `do`, jusqu'à la lecture du bréviaire de référence.
- Recommandation : `do`, jusqu'à la lecture du bréviaire de référence.
- Réponse du propriétaire : à venir.

### `singleNocturnSundayVersicle`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Dimanche à un seul nocturne : quel verset suit les neuf psaumes ?
- Règles citées : CR n. 166c ; CR n. 204.
- Comportement de DO : Verset du Ier nocturne les dimanches qui ont des versets du temps (Avent, Carême, Noël, temps pascal) ; du IIIe nocturne les autres dimanches.
- Lecture des rubriques (non explicite) : Le verset du nocturne unique est celui du psautier pour le dimanche (n. 166c), après l'antienne du dernier psaume (n. 204). Le Code ne dit pas lequel des trois anciens versets.
- Options :
  - `do` : Ier nocturne aux temps qui ont leurs versets, IIIe ailleurs.
  - `first-nocturn` : Ier nocturne, tous les dimanches (CR n. 166c).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 1167 jours (mesuré). Dimanches dont le verset vient du psautier, hors du temps pascal et du 24 décembre.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 865 jours (mesuré). Dimanches hors des temps qui ont leurs versets.
  - si `first-nocturn` remplaçait le réglage courant : 865 jours (du 2020-01-19 au 2050-11-20), 2595 unités : hours.matins.nocturns 865, hours.matins.script 865, hours.matins.text 865.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/singleNocturnSundayVersicle.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Vu dans DO le 18 janvier 2026 (IIIe nocturne). Les deux options ne divergent que les dimanches sans verset du temps. Recommandation : `do`, jusqu'à la lecture du psautier d'un bréviaire de 1961 ou 1962.
- Recommandation : `do`, jusqu'à la lecture du psautier d'un bréviaire de 1961 ou 1962.
- Réponse du propriétaire : à venir.

### `fridayBeforePentecostMagnificat`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Vendredis entre l'Ascension et la Pentecôte : quelle antienne au Magnificat ?
- Règles citées : CR n. 194 ; CR n. 76a ; VAR n. 26 ; VAR n. 29a.
- Comportement de DO : Antienne des IIes Vêpres de l'Ascension, dont les fichiers de ces deux vendredis prennent le commun. Avant l'Ascension, les vendredis reprennent celle du dimanche.
- Lecture des rubriques (non explicite) : Les vendredis du temps pascal, l'antienne du Magnificat des IIes Vêpres du dimanche qui précède est reprise (n. 194), et le temps pascal va jusqu'à la Pentecôte (n. 76). Mais VAR n. 26 donne cette règle au temps de Pâques : au sens strict, il finit avant l'Ascension (n. 76a). Et VAR n. 29a donne aux féries d'après l'Ascension, hors psaumes, antiennes des psaumes, verset du nocturne et leçons, tout ce que dit la fête. Sens des mots à relire sur le latin.
- Options :
  - `do` : Antienne de l'Ascension.
  - `preceding-sunday` : Antienne des IIes Vêpres du dimanche qui précède (CR n. 194 ; VAR n. 26).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 22 jours (mesuré). Soirs des deux vendredis, quand aucune fête ne les occupe.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 22 jours (mesuré). Les mêmes soirs.
  - si `preceding-sunday` remplaçait le réglage courant : 22 jours (du 2020-05-22 au 2048-05-22), 66 unités : hours.vespers.canticle 22, hours.vespers.script 22, hours.vespers.text 22.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/fridayBeforePentecostMagnificat.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Deux vendredis par an au plus, quand aucune fête ne les occupe : le lendemain de l'Ascension et celui d'avant la Pentecôte (vus dans DO en 2025 et 2026 ; l'identifiant ne nomme que le second). VAR n. 26 et 29a ajoutées à la relecture du lot L1 : la seconde est le seul texte écrit qui appuie DO. Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.
- Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.
- Réponse du propriétaire : à venir.

### `easterOctaveNuncDimittis`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Octave de Pâques, Complies : le Nunc dimittis a-t-il une antienne ?
- Règles citées : CR n. 190.
- Comportement de DO : Des alléluias avant le cantique, et l'antienne « Hæc dies » après.
- Lecture des rubriques (non explicite) : Les antiennes sont omises aux petites heures et à Complies le jour de Pâques et toute l'octave (n. 190). À relire : la rubrique peut viser les psaumes seuls, et « Hæc dies » tenir une autre place au bréviaire.
- Options :
  - `do` : Alléluias avant, « Hæc dies » après.
  - `no-antiphon` : Aucune antienne (CR n. 190).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 186 jours (mesuré). Complies du dimanche de Pâques au vendredi.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 186 jours (mesuré). Les mêmes soirs.
  - si `no-antiphon` remplaçait le réglage courant : 186 jours (du 2020-04-12 au 2050-04-15), 558 unités : hours.compline.canticle 186, hours.compline.script 186, hours.compline.text 186.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/easterOctaveNuncDimittis.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.
- Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.
- Réponse du propriétaire : à venir.

### `littleOfficeTeDeum`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Petit Office de la Sainte Vierge, quand son formulaire omet le Te Deum (Avent, de la Septuagésime à Pâques, Annonciation) : se dit-il si l'office du jour est une fête de la Vierge ?
- Règles citées : —.
- Comportement de DO : Omis sous les formulaires du Carême et de l'Avent (celui-ci sert aussi à l'Annonciation), et sous celui de Noël dès la Septuagésime. Dit pourtant si l'office du jour prend le commun de la Vierge : 2 février après la Septuagésime, 11 février, Annonciation (même transférée après Pâques), 8 décembre.
- Lecture des rubriques (non explicite) : Aucune règle écrite lue sur le Petit Office. Le choix de DO dépend de l'office du jour, que le Petit Office ne célèbre pas.
- Options :
  - `do` : Dit si l'office du jour prend le commun de la Vierge.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 90 jours (mesuré). 2 février après la Septuagésime 13, 11 février 15, Annonciation 31 (dont 8 transférées après Pâques), 8 décembre 31.
- Tests : une seule option, celle de DO : sans base, `packages/liturgy-engine/test/rubric-decisions/littleOfficeTeDeum.test.ts` ; avec la base, `packages/liturgy-cli/test-content/little-office.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Sorte `disagreement` provisoire : aucune règle écrite n'a été trouvée dans les copies du Code ni des *Variationes*. Une seule option est admise d'ici là (conventions, « Sortes ») ; la seconde dépend du livre que le propriétaire désigne. Point de décision écrit au lot L16 (28 décembre 2026). Question, comportement de DO et jours refaits à sa relecture (29 décembre 2026) : la question ne nommait que la Septuagésime à Pâques, et 39 des 90 jours n'y sont pas (8 décembre, Annonciations après Pâques). Recommandation : `do`, ou la règle du livre que le propriétaire désigne.
- Recommandation : `do`, ou la règle du livre que le propriétaire désigne.
- Réponse du propriétaire : à venir.

### `littleOfficeChristmasVespersPrayer`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Petit Office de la Sainte Vierge, Vêpres au temps de Noël : quelle oraison ?
- Règles citées : —.
- Comportement de DO : Deux oraisons, selon que l'office du jour en est à ses Ires ou à ses IIes Vêpres : le formulaire de Noël n'a que les deux premières des trois sections.
- Lecture des rubriques (non explicite) : Aucune règle écrite lue sur le Petit Office. Un même formulaire change donc d'oraison selon la fête du jour, ce qui paraît une suite du code plus qu'une règle.
- Options :
  - `do` : Oraison selon les Vêpres de l'office du jour.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 1271 jours (mesuré). Soirs du 24 décembre au 2 février : premières Vêpres de l'office du jour 227, secondes 1 044.
- Tests : une seule option, celle de DO : sans base, `packages/liturgy-engine/test/rubric-decisions/littleOfficeChristmasVespersPrayer.test.ts` ; avec la base, `packages/liturgy-cli/test-content/little-office.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Sorte `disagreement` provisoire : aucune règle écrite n'a été trouvée dans les copies du Code ni des *Variationes*. Une seule option est admise d'ici là (conventions, « Sortes ») ; la seconde dépend du livre que le propriétaire désigne. Point de décision écrit au lot L16 (28 décembre 2026) ; jours mesurés et lignes de DO complétées à sa relecture (29 décembre 2026). Recommandation : `do`, ou l'oraison du livre que le propriétaire désigne.
- Recommandation : `do`, ou l'oraison du livre que le propriétaire désigne.
- Réponse du propriétaire : à venir.

### `aprilRogationLitanies`

- Sorte : `disagreement` ; phase : `5` ; groupe : office (phase 5).
- Question : Rogations tombant en avril : les litanies des saints à la fin de Laudes ?
- Règles citées : CR n. 88 ; CR n. 90 ; VAR n. 27.
- Comportement de DO : Litanies à la fin de Laudes quand les Rogations tombent en avril ; rien en mai. Le code de 1960 ne regarde que le mois, prévu pour S. Marc.
- Lecture des rubriques (non explicite) : Les litanies mineures n'ont rien dans l'office (n. 88 ; VAR n. 27) ; qui ne prend pas part à la procession n'est pas tenu de les dire (n. 90 ; VAR n. 27).
- Options :
  - `do` : Litanies à la fin de Laudes en avril.
  - `none-in-office` : Rien dans l'office, avril ou mai (CR n. 88 ; CR n. 90 ; VAR n. 27).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 2 jours : 2035-04-30, 2046-04-30.
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 2 jours : 2035-04-30, 2046-04-30.
  - si `none-in-office` remplaçait le réglage courant : 2 jours (2035-04-30, 2046-04-30), 6 unités : hours.lauds.litany 2, hours.lauds.script 2, hours.lauds.text 2.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/aprilRogationLitanies.test.ts` ; avec la base, `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
- Notes du registre (recopiées) : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Pâques le 25 mars. Le 25 avril (litanies majeures) est un autre cas : le Code les demande à qui est tenu à l'office (n. 84). VAR n. 27, ajoutée à la relecture du lot L1, dit la même chose dans la rubrique même du bréviaire. Hors de 2020-2050, d'autres jours que le lundi : le mardi aussi si Pâques tombe du 22 au 24 mars, et le mercredi, à l'office du jour seul, si elle tombe le 22 ou le 23 (DO relu en avril 1818, 1940 et 2008 ; la question ne nommait que le lundi jusqu'au 29 décembre 2026). Depuis le lot L16, le Petit Office consulte la même décision, aux Laudes des deux mêmes jours de 2020-2050 : le tableau d'impact ne compte que l'office du jour. Recommandation : `none-in-office`.
- Recommandation : `none-in-office`.
- Réponse du propriétaire : à venir.

## 4.2 Affichage (phase 3), hors phase, propres locaux

### `laudesOnlyCommemorationsDisplay`

- Sorte : `display` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Comment montrer une mémoire « ad Laudes tantum » à l'écran ?
- Règles citées : —.
- Comportement de DO : En-tête « Commemoratio ad Laudes tantum ».
- Lecture des rubriques (non explicite) : Choix d'affichage.
- Options :
  - `do` : En-tête de DO.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 13 jours (mesuré).
- Tests : aucun point de décision avant la phase de l’entrée.
- Notes du registre (recopiées) : —
- Recommandation : aucun point de décision avant la phase 3 : le réglage `do` n'a aucun effet d'ici là. Aucune réponse n'est attendue maintenant : options et recommandation viendront dans la phase 3 (règle des entrées hors de la phase 2).
- Réponse du propriétaire : à venir.

### `footOfTheAltarAfterProcession`

- Sorte : `disagreement` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Prières au bas de l'autel : les omettre le 2 février, aux Cendres, aux Rameaux et à la messe des Rogations, quand rien ne dit si la messe suit la bénédiction ou la procession ?
- Règles citées : CR n. 424.
- Comportement de DO : Omises toujours le 2 février, aux Cendres et aux Rameaux (règle « omit incipit » du formulaire). Dites toujours à la messe des Rogations, dont le formulaire n'a pas cette règle.
- Lecture des rubriques (non explicite) : Le n. 424 les fait dire à toute messe, sauf six cas : la messe qui suit la bénédiction et la procession des cierges (a) ou des rameaux (c), celle qui suit la bénédiction et l'imposition des cendres (b), celle de la Vigile pascale (d), la messe des Rogations qui suit la procession des litanies majeures ou mineures (e), et certaines messes après certaines consécrations (f). Quelle messe montrer ces jours-là, il ne le dit pas.
- Options :
  - `do` : Omises le 2 février, aux Cendres et aux Rameaux ; dites à la messe des Rogations.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 108 jours (mesuré). 2 février, Cendres et Rameaux : 93. Messe des Rogations, quand elle est celle du jour (lundi et mardi avant l'Ascension) : 15.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026) ; messe des Rogations (n. 424e) ajoutée à sa relecture, le même jour. Une seule option codée. Même question que palmSundayLastGospel (n. 509 et 510c) : à répondre ensemble. La procession des Rogations n'est pas modélisée (litaniesProcession). L'autre réponse : un choix de l'utilisateur, la messe après la bénédiction ou la procession (prières omises) ou sans elle (prières dites). Recommandation : confirmer DO, et dire à l'écran que la messe du 2 février, des Cendres ou des Rameaux suit la bénédiction, et que celle des Rogations est montrée sans la procession.
- Recommandation : confirmer DO, et dire à l'écran que la messe du 2 février, des Cendres ou des Rameaux suit la bénédiction, et que celle des Rogations est montrée sans la procession. À répondre avec `palmSundayLastGospel`.
- Réponse du propriétaire : à venir.

### `lowMassIncensation`

- Sorte : `disagreement` ; phase : `3` ; groupe : affichage (phase 3).
- Question : 2 février, Cendres et Rameaux : montrer l'encensement d'avant l'introït dans une messe basse ?
- Règles citées : CR n. 426.
- Comportement de DO : Montré ces trois jours, à la messe basse. La règle « omit incipit » saute au titre suivant, celui de l'encensement, et avale la ligne « !*S » qui le réserve à la messe solennelle. Les autres jours, cette ligne le cache.
- Lecture des rubriques (non explicite) : L'encensement se fait à la messe solennelle, et peut se faire à toute messe chantée (n. 426). Le Code ne dit pas quelle messe montrer ces jours-là.
- Options :
  - `do` : Montré ces trois jours.
  - `solemn-mass-only` : Réservé à la messe solennelle, comme les autres jours (CR n. 426).
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 93 jours (mesuré).
  - jours où les options divergent (`disagreesOn`, passe de fidélité) : 93 jours (mesuré). Chaque jour consulté.
  - écarts avec DO sous le réglage courant, attribués à cette entrée (jour × clé) : 0.
  - si `solemn-mass-only` remplaçait le réglage courant : 93 jours (du 2020-02-02 au 2050-04-03), 186 unités : missa.ordinary.script 93, missa.ordinary.text 93.
- Tests : sans base, `packages/liturgy-engine/test/rubric-decisions/lowMassIncensation.test.ts` ; avec la base, `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Seule entrée de la phase 3 à point de décision : l'ordinaire la consulte (composeOrdinary), pas le plan ni les propres. Une lecture du code de DO : cet encensement y paraît par un saut de ligne, sans règle qui le demande (supposé). Recommandation : solemn-mass-only.
- Recommandation : `solemn-mass-only`. L'encensement paraît chez DO par un saut de ligne, pas par une règle (supposé).
- Réponse du propriétaire : à venir.

### `holyThursdaySolemnMass`

- Sorte : `display` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Jeudi saint : montrer les parties de la messe solennelle (encens, diacre, paix) ?
- Règles citées : CR n. 271 ; CR n. 426.
- Comportement de DO : Montrées aux deux messes, même quand une messe basse est demandée : deux encensements, Évangile avec diacre, baiser de paix à la messe chrismale. Les prières de Léon XIII sont ôtées.
- Lecture des rubriques (non explicite) : Choix d'affichage. Le Code distingue messe solennelle, messe chantée et messe basse (n. 271) ; il ne dit pas laquelle montrer.
- Options :
  - `do` : Parties de la messe solennelle.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré).
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : la forme de la messe basse, comme les autres jours. Recommandation : confirmer DO.
- Recommandation : confirmer DO.
- Réponse du propriétaire : à venir.

### `communionOfTheFaithful`

- Sorte : `display` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Communion des fidèles pendant la messe : quels textes montrer ?
- Règles citées : CR n. 502 ; CR n. 503.
- Comportement de DO : Un lien vers une page à part (Ordo/Communio), la même sous toutes les rubriques : Confiteor et absolution, puis Ecce Agnus Dei et Domine, non sum dignus.
- Lecture des rubriques (non explicite) : À la communion pendant la messe, le Confiteor et l'absolution sont omis ; restent Ecce Agnus Dei et, trois fois, Domine, non sum dignus (n. 503). Le Code ne dit pas ce que l'app doit montrer à cette place.
- Options :
  - `do` : Un renvoi, sans texte dans la messe.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 11261 jours (mesuré). Toute messe, sauf les vendredi et samedi saints.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée : le moteur note à cette place une omission, sans texte. L'autre réponse : montrer le texte de Ordo/Communio sans le Confiteor ni l'absolution. Recommandation : cette autre réponse, à coder après l'accord du propriétaire sur les lignes à garder.
- Recommandation : montrer le texte de `Ordo/Communio` sans le Confiteor ni l'absolution (n. 503). À coder après l'accord du propriétaire sur les lignes à garder.
- Réponse du propriétaire : à venir.

### `leoninePrayers`

- Sorte : `display` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Prières de Léon XIII après la messe : quels jours les montrer ?
- Règles citées : —.
- Comportement de DO : Montrées après toute messe, dimanches, Noël et messes des défunts compris ; ôtées aux deux messes du Jeudi saint (forme solennelle).
- Lecture des rubriques (non explicite) : Le Code n'en parle pas (cherché dans la traduction de l'aide de DO). Aucune source dans le dépôt.
- Options :
  - `do` : Après toute messe non solennelle.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 11230 jours (mesuré). Toute messe, sauf du jeudi au samedi saints.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. Il manque une source écrite : à fournir par le propriétaire, rien n'est inventé. Recommandation : confirmer DO en attendant, dans une partie que l'on peut replier.
- Recommandation : confirmer DO en attendant une source écrite, dans une partie que l'on peut replier.
- Réponse du propriétaire : à venir.

### `kissOfPeaceInLowMass`

- Sorte : `display` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Baiser de paix : le montrer à la messe basse ?
- Règles citées : —.
- Comportement de DO : Ôté de toute messe non solennelle, des messes des défunts et de la messe du soir du Jeudi saint (« no Pax »). Montré à la seule messe chrismale.
- Lecture des rubriques (non explicite) : Le Code n'en parle pas (cherché dans la traduction de l'aide de DO). La rubrique de l'Ordo le réserve au cas où la paix est donnée, sans dire quand.
- Options :
  - `do` : Montré à la messe solennelle seulement.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 11199 jours (mesuré). Toute messe basse, hors des messes des défunts.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : montrer le paragraphe avec sa rubrique. Recommandation : confirmer DO.
- Recommandation : confirmer DO.
- Réponse du propriétaire : à venir.

### `lavaboGloriaPatriInPassiontide`

- Sorte : `disagreement` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Temps de la Passion : omettre aussi le Gloria Patri du psaume du Lavabo ?
- Règles citées : CR n. 428.
- Comportement de DO : Omis aux messes du temps, du dimanche de la Passion au Jeudi saint, comme à l’introït.
- Lecture des rubriques (non explicite) : Le n. 428 omet le Gloria Patri de l'introït aux messes du temps de la Passion et aux messes des défunts. Il ne parle pas du Lavabo.
- Options :
  - `do` : Omis, comme à l'introït.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 361 jours (mesuré).
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'Ordo du missel de 1962 a peut-être une rubrique à cette place (supposé) : à lire dans le missel de référence, encore à désigner. L'autre réponse : le dire. Recommandation : confirmer DO.
- Recommandation : confirmer DO, puis relire la rubrique du Lavabo dans le missel de référence.
- Réponse du propriétaire : à venir.

### `requiemLastGospelBeforeAbsolution`

- Sorte : `disagreement` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Messe des défunts suivie de l'absoute : omettre le dernier Évangile ?
- Règles citées : CR n. 510e.
- Comportement de DO : Toujours montré. Le code prévoit l'omission quand l'absoute suit (variable $absolutio), mais rien ne pose cette variable. La rubrique de l'Ordo, montrée juste avant à la messe des défunts, dit elle-même l'exception et cite le n. 510e.
- Lecture des rubriques (non explicite) : Omis aux messes des défunts suivies de l'absoute, sur le corps ou au catafalque (n. 510e). Le plan de la messe ne sait pas si une absoute suit.
- Options :
  - `do` : Montré.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). 2 novembre (3 en cas de dimanche). Les messes votives des défunts ne sont pas modélisées.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : un choix de l'utilisateur, avec ou sans absoute. Recommandation : confirmer DO : la rubrique de l'Ordo, que l'écran montre déjà en latin, dit l'exception ; la dire aussi en français.
- Recommandation : confirmer DO : la rubrique de l'Ordo, que l'écran montre déjà en latin, dit l'exception ; la dire aussi en français.
- Réponse du propriétaire : à venir.

### `requiemPrayerAfterGospel`

- Sorte : `disagreement` ; phase : `3` ; groupe : affichage (phase 3).
- Question : Messe des défunts : après l’Évangile, le prêtre dit-il la prière qui suit la réponse du ministre ?
- Règles citées : OM, Évangile des messes des défunts.
- Comportement de DO : La même fin qu'aux autres messes : la réponse du ministre, puis la prière du prêtre (« Per evangélica dicta »). Un seul appel, $Laus tibi, porte les deux ; il n'est ôté que pour la Passion.
- Lecture des rubriques (non explicite) : Aux messes ordinaires, la rubrique de l'Ordo joint cette prière au baiser du livre. Aux messes des défunts, le célébrant ne baise pas le livre, et la rubrique s'arrête à la réponse du ministre. Elle ne dit pas en toutes lettres que la prière est omise.
- Options :
  - `do` : Prière montrée, comme aux autres messes.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : 31 jours (mesuré). 2 novembre (3 en cas de dimanche), aux trois messes. Les messes votives des défunts ne sont pas modélisées.
- Tests : une seule option, celle de DO : `packages/liturgy-engine/test/mass/ordinary-*.test.ts` et `packages/liturgy-cli/test-content/ordinary.test.ts`.
- Notes du registre (recopiées) : Ouverte à la relecture de l'ordinaire de la messe (24 décembre 2026). Une seule option codée. L'autre réponse : omettre la prière et garder la réponse du ministre. Recommandation : omettre cette prière aux messes des défunts, une fois la rubrique relue dans le missel de référence, encore à désigner ; suivre DO en attendant.
- Recommandation : omettre cette prière aux messes des défunts, une fois la rubrique relue dans le missel de référence, encore à désigner ; suivre DO en attendant.
- Réponse du propriétaire : à venir.

### `litaniesProcession`

- Sorte : `disagreement` ; phase : `out-of-phase` ; groupe : hors phase.
- Question : Litanies majeures et mineures : montrer la procession et la messe des Rogations qui la suit, violettes, quand une autre messe est celle du jour ?
- Règles citées : CR n. 81 ; CR n. 82 ; CR n. 86 ; CR n. 88 ; CR n. 89 ; CR n. 130a.
- Comportement de DO : Une page par messe du jour, sans procession. La messe des Rogations n’est rendue que quand la férie des Rogations la donne (violette par son titre) ; le 25 avril, la messe de S. Marc, rouge, avec la mémoire des Rogations (rogationsGreaterLitanies).
- Lecture des rubriques (non explicite) : La procession et la messe des litanies sont violettes (n. 130a). La procession se tient selon les lieux, au jugement de l’Ordinaire (n. 82, 89) ; la messe des Rogations se dit après elle (n. 86, 89). Rien des litanies à l’office (n. 81, 88). Lecture à établir quand processions et messes de plus seront modélisées.
- Options :
  - `do` : Messes du jour seulement, sans procession.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : à mesurer. 25 avril (mardi de Pâques si les litanies sont transférées, n. 80) ; lundi, mardi et mercredi des Rogations.
- Tests : aucun point de décision avant la phase de l’entrée.
- Notes du registre (recopiées) : Ouverte à la relecture de P14 (11 décembre 2026) : le lot l’avait laissée dans l’ADR (« non modélisée »). Hors phase : le plan de la messe ne compte que les messes du jour, sans procession ; la couleur n’a donc pas de partie pour elle. Options et recommandation quand processions et messes de plus seront modélisées. Liée à rogationsGreaterLitanies (mémoire des Rogations à la messe du 25 avril) et à footOfTheAltarAfterProcession (prières au bas de l'autel de la messe des Rogations, n. 424e).
- Recommandation : aucun point de décision avant la phase où elle entrera : le réglage `do` n'a aucun effet d'ici là. Aucune réponse n'est attendue maintenant : options et recommandation viendront dans la phase où elle entrera (règle des entrées hors de la phase 2).
- Réponse du propriétaire : à venir.

### `condition196WithoutSubject`

- Sorte : `disagreement` ; phase : `local` ; groupe : propres locaux.
- Question : Sens de la condition « (196) » sans sujet (horas/Sancti/Brasilia/07-09-ReginaPacis) ?
- Règles citées : —.
- Comportement de DO : Évaluée par SetupString ; écart classé vigilia-bug sur [Rank] en phase 1.
- Lecture des rubriques (non explicite) : Sens d'une condition de DO, pas une rubrique.
- Options :
  - `do` : Comme DO.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : à mesurer. Propre local, hors calendrier général.
- Tests : aucun point de décision avant la phase de l’entrée.
- Notes du registre (recopiées) : Question déjà ouverte (CLAUDE.md).
- Recommandation : aucun point de décision avant le travail sur les propres locaux : le réglage `do` n'a aucun effet d'ici là. Aucune réponse n'est attendue maintenant : options et recommandation viendront dans le travail sur les propres locaux (règle des entrées hors de la phase 2).
- Réponse du propriétaire : à venir.

### `passauCommemorations1960`

- Sorte : `disagreement` ; phase : `local` ; groupe : propres locaux.
- Question : Les commémoraisons de Tempora/Bavaria/Passaviensis (Nat1-0, Nat29 à Nat31) s'appliquent-elles en 1960 ?
- Règles citées : —.
- Comportement de DO : Gardées.
- Lecture des rubriques (non explicite) : Propre local : au propriétaire.
- Options :
  - `do` : Gardées.
- Réglage courant : `do` ; état : `pending`.
- Jours touchés (2020-2050) :
  - jours où la règle joue (`appliesOn`) : à mesurer. Propre local, hors calendrier général.
- Tests : aucun point de décision avant la phase de l’entrée.
- Notes du registre (recopiées) : Question déjà ouverte (CLAUDE.md).
- Recommandation : aucun point de décision avant le travail sur les propres locaux : le réglage `do` n'a aucun effet d'ici là. Aucune réponse n'est attendue maintenant : options et recommandation viendront dans le travail sur les propres locaux (règle des entrées hors de la phase 2).
- Réponse du propriétaire : à venir.

## Autres questions au propriétaire, sans entrée au registre

Rappel (ADR 0008, « Points laissés au propriétaire ») ; elles ne se règlent pas par ce dossier.

- Couleur de sept commémoraisons à commun de martyrs, jamais gagnantes en 2020-2050 (`01-18r`,
  `02-15`, `05-03r`, `07-20o`, `09-01cc`, `10-21cc`, `11-04cc`) : rouge chez Vigilia (CR n. 124e,
  explicite) ; le titre de DO donnerait blanc à la messe. Sans effet tant qu'elles ne gagnent pas.
- `credoSecondClassFeasts` : identification mécanique des fêtes listées (notes du registre).
- Réglages à saisir : jour du couronnement (`papalCoronation`, sous `configured`), noms du pape
  (`popeName`) et de l'évêque (`bishopName`), chacun sous deux formes latines (accusatif, ablatif).
- Q-E1 : édition latine du Code des rubriques (numéros « à vérifier », n. 109 absent).
- Jeûne et abstinence : source des normes (rien dans le dépôt, rien à télécharger sans accord).
- Relecture humaine de la transcription du tableau d'occurrence (OCC, « à vérifier »).

## Refaire les mesures

```
npm run contenu:construire
npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary   # repris du cache
npm run liturgie:comparer -- --check                         # nombres attendus, attributions
npm run liturgie:comparer -- --decision <id>=<option>        # un rapport d'impact par option
npm run liturgie:comparer -- --policy written-rubrics        # politique des rubriques écrites
npm run liturgie:comparer -- --check                         # à relancer en dernier
```

Un mode `--decision` ou `--policy` réécrit aussi `summary.json` et `report.md` de
`.cache/reference/liturgy/` : relancer `--check` après pour retrouver la mesure officielle. Au lot
P15, `written-rubrics`, puis les 35 options autres que le réglage courant des 34 entrées à point de
décision et à deux options ou plus, ont été mesurées ainsi, l'une après l'autre (de 20 s à 4 min
chacune sous Windows, d'autres calculs tournant en même temps). Le 23 décembre 2026, l'ordinaire de la
messe étant comparé, l'impact des 36 options a été recalculé par un script jetable (hors Git) : le moteur
face à lui-même, les seuls jours où la décision est consultée, écrit par la même fonction que `--decision`.
Contrôle : les 35 lignes déjà mesurées retrouvées pour les 39 autres clés ; rapport identique à l'octet à
celui de la commande pour `lowMassIncensation` et pour `palmSundayLastGospel`. Les années hors de
2020-2050 des exemples (2079) viennent d'un oracle calculé à part (`npm run liturgie:oracle -- --from 2079 --to 2079 --propers --output <dossier>`).
