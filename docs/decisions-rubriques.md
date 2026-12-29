# Registre des décisions de rubriques

Registre complet des questions de rubriques du moteur (calendrier de 1960, messe, puis office).
**Ce document fait foi.** Le code le transcrit
(`packages/liturgy-engine/src/rubric-decisions/decision-register.ts`, lot P08), et un test vérifie
que les deux disent la même chose. Contrat :
[ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md), section 7. Résumé en tableaux :
[calendrier.md](calendrier.md), section « Décisions de rubriques ». Dossier de validation pour le
propriétaire, point par point, avec les jours touchés par chaque option (lot P15) :
[validation-des-rubriques.md](validation-des-rubriques.md). Il recopie ce registre, qui fait foi, et se
tient à la main : tout changement d'ici s'y reporte (« Modifier ce registre »).

- 85 entrées : 54 préparées à la conception de la phase 2 (2026-12-04), révisées le même jour après
  une relecture adverse, versionnées au lot P00 ; une ajoutée au lot P07
  (`monthWeeksOctoberNovember`, 2026-12-10) ; deux ajoutées à la relecture de P13
  (`coronationOnMissionSunday`, `secretPostcommunionCommemorations`, 2026-12-11) ; cinq à la relecture
  du lot P14 (2026-12-11 : `triduumOfficeColor`, `easterVigilMassColor`, `pentecostVigilOfficeColor`,
  `trinityAndCorpusChristiColor`, `litaniesProcession`). Tenu à la main depuis. À la seconde relecture
  du lot P14 (2026-12-11), `sacredHeartColor`, confirmation, devient un désaccord (question ouverte).
  Les deux lots ont été faits en pistes parallèles, réunies le 11 décembre 2026. Huit ajoutées avec
  l'ordinaire de la messe au fil (phase 3, 2026-12-23) : `footOfTheAltarAfterProcession`,
  `lowMassIncensation`, `holyThursdaySolemnMass`, `communionOfTheFaithful`, `leoninePrayers`,
  `kissOfPeaceInLowMass`, `lavaboGloriaPatriInPassiontide`, `requiemLastGospelBeforeAbsolution` ; une neuvième à
sa relecture (2026-12-24) : `requiemPrayerAfterGospel`. Onze ajoutées à la conception de l'office divin
  (phase 5, lot L1, 2026-12-24) : `newYearsEveConcurrence`, `concurrentUnderHighestRank`,
  `january12Scripture`, `saintJamesEpistleBeginning`, `conversionOfSaintPaulLesson`,
  `singleNocturnSundayVersicle`, `fridayBeforePentecostMagnificat`, `easterOctaveNuncDimittis`,
  `littleOfficeTeDeum`, `littleOfficeChristmasVespersPrayer`, `aprilRogationLitanies`. Trois au lot L7
  (2026-12-25) : `secondClassFeastBeforeFirstClass`, `holyWeekAntiphonAlleluia`, `eveningMonthWeek`. Le même lot établit les
  lectures des dix entrées de la concurrence et de la semaine du mois : cinq passent à `provisional`.
- Copie de Divinum Officium (DO) lue : commit `12159e7156102b5c1aad29c612beab281ea96ec5`.
- Aucun texte liturgique ici : questions, règles et lectures sont paraphrasées en français, sans
  recopie. Quelques mots du Code entre guillemets sont notre traduction de la traduction anglaise,
  pas une citation de l'édition latine.
- Le moteur ne tranche aucune question. Il applique le réglage courant de chaque entrée, et dit
  dans son explication quand ce réglage change l'issue.

## Politique (décision du propriétaire, 4 décembre 2026)

Question posée : que fait le moteur quand DO et les rubriques écrites divergent ?

- **A (retenue)** : les rubriques écrites (Code des rubriques) priment là où elles sont explicites, DO
  ailleurs ; chaque écart est classé et soumis.
- B (écartée) : DO partout ; les écarts sont listés.

Application à chaque entrée :

| Lecture | Réglage courant | État |
|---|---|---|
| Explicite sur le principe (`readingIsExplicit` vrai, `writtenRubricsOption` non nulle) | `writtenRubricsOption` | `provisional` : provisoire, **à valider par le propriétaire** |
| Non explicite (autre lecture possible, Code muet, ou « à relire ») | `do` | `pending` : **question ouverte**, posée avec une recommandation (voir « Questions ouvertes » ci-dessous) |
| Réponse du propriétaire sur cette entrée | l'option choisie | `decided`, avec la date et sa note |

Aujourd'hui : 36 entrées `provisional` (22 réglées sur une autre option que `do`, 14 sur `do`
parce que le Code y dit la même chose que DO), 49 `pending`, aucune `decided`. Parmi les 22, sept
ne changent aucun jour de 2020-2050 (impact mesuré aux lots P15 et L7) :
`ascensionVigilMassRank`, `secondClassFeastBeforeFirstClass` et `holyWeekAntiphonAlleluia` (latentes), `commemorationCountLowerClasses` (jamais consultée, 0 jour),
`sungMassCommemorations` (hors phase : messe basse seulement), `commemorationOrder` et
`massCommemorationLimitChoice` (consultées, options aux mêmes issues : 0 jour de divergence) ;
`dedicationFeasts` ne change que la règle citée, pas la couleur (27 jours, mesuré au lot P14).

Questions ouvertes (`pending`) : chacune des 21 de la phase 2 a une recommandation, écrite dans ses
notes (« Recommandation : … »). 16 ont deux options. Les 5 autres n'en ont qu'une (quatre confirmations
et un affichage : `septemberEmberDays`, `lordsFeastOnSundayCommemoration`, `carmelOnSaturday`,
`saturdayOfficeClass`, `nonRubrica1960Condition`) : leurs notes décrivent les deux réponses possibles
(confirmer DO, ou l'autre lecture). Les 28 entrées `pending` hors de la phase 2 (phases 3 et 5, hors phase,
propres locaux) reçoivent options et recommandation dans leur phase. Les ont déjà : les six que le lot L7
laisse ouvertes (concurrence, semaine du mois, mémoires du soir), comme les neuf de l'ordinaire de la messe (phase 3 :
une seule, `lowMassIncensation`, a deux options) et les onze du lot L1 (phase 5 : deux options, sauf
celles du Petit Office). Une recommandation ne tranche rien : le réglage reste `do`
et l'état `pending` jusqu'à la réponse du propriétaire.

Le propriétaire valide **point par point**, jamais en bloc : une entrée ne passe à `decided` que sur
une réponse qui la nomme.

Politiques du moteur :

- `current` (par défaut) : le réglage courant de chaque entrée ;
- `divinum-officium` : l'option `do` partout. Elle mesure la fidélité du port ;
- `written-rubrics` : `writtenRubricsOption` partout où elle existe, `do` ailleurs.

Chaque écart avec DO qui vient d'un réglage est attribué à sa décision par la comparaison, et compté
(`decisionDisagreements`, ADR 0008, sections 7.5 et 8.7). Il n'est jamais caché.

## Conventions

### Sources des règles

| Sigle | Source |
|---|---|
| CR | Code des rubriques de 1960, numérotation continue : 1-137 rubriques générales, 138-268 bréviaire, 269-530 missel. Numéros de la traduction anglaise de l'aide de DO (`web/www/horas/Help/Rubrics/`), **à vérifier** jusqu'à ce que le propriétaire désigne l'édition latine (Q-E1). Le n. 109 manque dans cette traduction |
| TAB | `web/www/horas/Help/Rubrics/Tables 1960.txt` |
| OCC | `web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` (tableau d'occurrence ; « OCC n. 3 » désigne le code 3 d'une case) |
| CONC | `web/www/horas/Help/Rubrics/Concurrence table 1960.jpg` |
| VAR | `web/www/horas/Help/Rubrics/Variationes1960.html` |
| CAL | `web/www/horas/Help/Rubrics/1960calendarium.pdf` |
| YP | `web/www/horas/Help/Rubrics/yearparts.pdf` |
| OM | Rubriques de l'ordinaire de la messe, telles que la base les donne (`web/www/missa/Latin/Ordo/Ordo.txt`). À relire sur le missel de référence, encore à désigner |

« CR n. 91 » : numéro du Code. « TAB, note 3 », « CAL, janvier » : autre repère dans la source.

### Fichiers de DO

| Sigle | Fichier |
|---|---|
| `hc` | `web/cgi-bin/horas/horascommon.pl` |
| `pr` | `web/cgi-bin/missa/propers.pl` |
| `or` | `web/cgi-bin/horas/specials/orationes.pl` |
| `SS` | `web/cgi-bin/DivinumOfficium/SetupString.pl` |
| `Date` | `web/cgi-bin/DivinumOfficium/Date.pm` |
| `Dir` | `web/cgi-bin/DivinumOfficium/Directorium.pm` |
| `Main` | `web/cgi-bin/DivinumOfficium/Main.pm` |
| `Transfer` | `web/www/Tabulae/Transfer/` |

Après le fichier : « l. » et des numéros de ligne (lus le 4 décembre 2026, à relire avant chaque
port) ; sinon une section, une clé ou une description.

### Sortes

- `disagreement` : DO et une lecture des rubriques divergent : au moins deux options, testées dans les deux sens.
- `confirmation` : DO semble suivre la règle : le propriétaire confirme ; une option, testée.
- `display` : choix d'affichage.
- `latent` : désaccord possible, sans cas en 2020-2050.

Nombre d'options (ADR 0008, section 7.1) : au moins deux pour `disagreement` et `latent` de la phase 2.
Hors de la phase 2 (phases 3 et 5, hors phase, propres locaux), l'option `do` seule est admise jusqu'à
la phase de l'entrée : la lecture n'y est pas encore établie. La sorte `disagreement` d'une telle entrée
est alors provisoire : elle se confirme dans sa phase, quand DO et la lecture sont relevés.

### Champs de chaque entrée

Chaque entrée est une section `### <id>` avec la même liste de champs, dans le même ordre. Un test
la lit (ADR 0008, section 7.4) : ne pas changer cette forme sans changer le test.

- Sorte, Phase, Groupe : classement de l'entrée. Une entrée hors de la phase 2 n'a pas de point de
  décision avant le lot qui l'écrit : son réglage n'a pas encore d'effet. Points écrits : ceux que nomme
  `decision-points-pending.ts` (« Renvois au code »).
- Question, Règles citées, Comportement de DO, Lignes de DO, Lecture des rubriques.
- `readingIsExplicit` : vrai si la règle écrite tranche seule la question posée face à DO : explicite
  sur le principe, sans autre lecture possible de ce principe ni « à relire ». Un détail
  d'application peut rester ouvert : il est alors posé dans les notes, avec une recommandation, et
  l'option suit une des lectures à titre provisoire. C'est le cas de `papalCoronationAnniversary` (jour du
  renvoi ; anniversaire un 29 février), de `missionSundayCollect` (forme de l'oraison jointe) et de
  `commemorationOrder` (égalité au tableau n. 91). Valider une telle entrée ne répond pas à son
  détail : il demande sa propre réponse. Précisé le 23 décembre 2026 ; aucun réglage ni état changé.
- Options : identifiant, libellé, règles. L'option `do` (comportement de DO) existe toujours.
- `writtenRubricsOption` : lecture proposée des rubriques écrites. Non nulle si et seulement si
  `readingIsExplicit` est vrai.
- Réglage courant, État : voir « Politique ». État écrit `pending`, `provisional`, ou
  `decided` (AAAA-MM-JJ : note), avec la date et la note de la réponse du propriétaire.
- `appliesOn` : jours de 2020-2050 où la règle joue (informatif). `dates` : liste complète ;
  `examples` : échantillon ; `measured` : nombre attendu, ou « à mesurer ».
- `disagreesOn` : jours de 2020-2050 où les options divergent. `dates` : la comparaison doit trouver
  exactement ces jours ; `measured` : elle note le nombre ; `null` : une seule option, ou point de
  décision pas encore écrit. Décisions des heures : jours contrôlés par un test avec la base, pas par la
  comparaison (« Renvois au code »).
- Notes.

### Renvois au code

- `packages/liturgy-engine/src/rubric-decisions/decision-register.ts` : les entrées, transcrites
  (tous les champs, sauf « Comportement de DO » et les notes). Réglage courant : `describeCurrentOption`
  (`policies.ts`).
- `packages/liturgy-engine/src/rubric-decisions/decision-points-pending.ts` : entrées de la phase 2
  dont le point de décision (`applyDecision`) n'est pas encore écrit. Tant qu'une entrée y figure, son
  réglage n'a pas d'effet ; si son `disagreesOn` n'est pas nul, la comparaison la dit « non mesurée »
  (27 des 43 au lot P08 ; les 16 autres, confirmations et entrées à une option, n'apparaissent pas au
  rapport). Le même fichier nomme les points écrits hors de la phase 2 : l'ordinaire de la messe
  (`DECISION_POINTS_OUTSIDE_PHASE_2`), les heures de l'office (`DECISION_POINTS_OF_THE_HOURS`, vingt entrées), et les deux
  du Petit Office, à une seule option, donc sans impact à mesurer (`DECISION_POINTS_NOT_MEASURED`).
- Méta-tests : `packages/liturgy-engine/test/rubric-decisions/decision-register.test.ts` (règles de
  forme, nombres de la section « Politique ») et
  `tools/reference/test/liturgy/decision-register-files.test.ts` (ce document et
  `decision-register.ts`, champ par champ, vue d'ensemble comprise ; depuis le lot P15 : un exemple
  avec la base de chaque entrée de la phase 2 à deux options ou plus, chaque nombre de jours égal à la
  comparaison) ; `tools/reference/test/liturgy/validation-dossier-files.test.ts` (dossier de
  validation face à ce document et à la comparaison ; une ligne par option au tableau « Impact
  mesuré »).
- Exemples sur de vraies dates, une fois par option, valeur de `do` lue dans l'oracle :
  `packages/liturgy-cli/test-content/rubric-decisions.test.ts` (lot P15).
- Décisions des heures : jours de `appliesOn` et de `disagreesOn`, et exemples, vérifiés par
  `packages/liturgy-cli/test-content/hour-decision-days.test.ts` (lot L7) ; ceux du Petit Office, par
  `little-office.test.ts`, à côté (lot L16).
- Comparaison : `tools/reference/src/liturgy/decision-checks.ts` (attribution, catégorie,
  `decisionDisagreements`, jours de `disagreesOn`).

### Modifier ce registre

**Réponse du propriétaire sur une entrée.** Tout dans le même commit. Les tests signalent un oubli dans
ce registre, le moteur, le dossier (ligne attendue citée) ou les nombres attendus ; rien ne contrôle
`calendrier.md` ni l'ADR. Des tests échouent aussi sans oubli, parce qu'ils disent l'ancien réglage :
l'étape 3 les donne. Ceux de `liturgy-cli` (ligne de commande, cas limites, plan de la messe,
commémoraisons) ne figent ni l'état ni le réglage courant d'une entrée : rien à y changer.

1. Ici : « Réglage courant » et « État », écrit « `decided` (AAAA-MM-JJ : note) » ; la ligne de la vue
   d'ensemble ; les nombres de la section « Politique ».
2. `decision-register.ts` : `status` de l'entrée (`state`, `option`, `decidedOn`, `note`). Tests du
   moteur, dans `packages/liturgy-engine/test/rubric-decisions/` : nombres d'états
   (`decision-register.test.ts`) et, si l'option change, réglages autres que `do`
   (`policies.test.ts`).
3. Si l'option change : tests qui calculent sous `policy: 'current'` et disent l'issue de l'ancien
   réglage. `npm test` les nomme : le plus souvent `<id>.test.ts` ; selon l'entrée aussi, dans le
   moteur, `apply-decision`, `commemorationOrder`, `coronationOnMissionSunday`, `dayColorSource`,
   `easterVigilMassColor` (`rubric-decisions/`), `color/liturgical-color`,
   `commemorations/mass-branches`, `mass/coronation`, et dans `tools/reference/test/liturgy/`,
   `vigilia-side` et `engine-vigilia-side`. Y poser la politique `written-rubrics` ou l'option
   (`overrides`) au lieu de `current`, sans changer l'issue attendue ; là où le test porte sur
   `current` lui-même (`apply-decision`), prendre une autre entrée du même état. Si la **lecture
   écrite** change (`writtenRubricsOption`, option nouvelle), ou si une entrée nouvelle en a une : aussi
   les lignes `written` et `decisions` de `edge-cases.test.ts` et les en-têtes de
   `command-line.test.ts` (`packages/liturgy-cli/test-content/`).
4. [calendrier.md](calendrier.md) : ligne et nombres ; ADR 0008, section 7.6 : nombres d'états et
   tableau des réglages.
5. Dossier de validation ([validation-des-rubriques.md](validation-des-rubriques.md)), à la main :
   section de l'entrée (ligne du réglage et de l'état ; « Réponse du propriétaire (AAAA-MM-JJ) :
   note. » à la place de « à venir ») ; sa ligne de la vue d'ensemble (réglage, état) ; nombres de
   « État du registre ».
6. Si l'option change : `npm run liturgie:comparer -- --decision <id>=<option>` pour chaque option
   autre que le nouveau réglage. Reporter la mesure au tableau « Impact mesuré de chaque option »
   (ci-dessous) et à la ligne « si … remplaçait le réglage courant » du dossier. Remesurer aussi les
   entrées liées (dossier, « Entrées liées »).
7. `npm run liturgie:comparer -- --update-expected-counts` ; relire le diff, le justifier au commit.
   Reporter au dossier (ligne des écarts attribués et colonne « Écarts ») chaque nombre qui bouge,
   **pour toute entrée** : un écart compte pour chacune de celles qui divergent ce jour-là.
8. `npm test`, puis `npm run test:contenu`.
9. Si l'option change et qu'une heure de l'office la consulte : le nombre d'heures que les réglages courants éloignent de
   DO (25 le 25 décembre 2026) a pu changer. `compute-hour.test.ts` (`packages/liturgy-cli/test-content/`) le mesure sur des
   options écrites dans le test : il n'échoue pas. Y mettre la nouvelle option, puis reporter le nombre
   (`HOURS_CHANGED_BY_SETTINGS`) ; `npm test` nomme alors chaque document à changer.

Essayé au second tour de la relecture de P15 (22 décembre 2026), sans rien garder : une lecture validée,
option inchangée (`massPrecedenceRanks` : aucun nombre de la comparaison ne bouge) ; une question
ouverte réglée sur l'autre option (`palmSundayLastGospel` : ses écarts attribués passent de 0 à 31,
et ceux de `dayColorSource`, consultée les mêmes dimanches des Rameaux, de 46 à 77 ; avant que
l'ordinaire de la messe soit comparé : l'option change depuis 124 unités, et non 31).

Essayé de nouveau sur les pistes P15 et P16 réunies (23 décembre 2026), dans une copie jetable :
`massPrecedenceRanks` validée, option inchangée, étapes 1, 2, 5 et 7 : nombres attendus inchangés ;
aucun échec aux tests du moteur, de `liturgy-cli` (sans et avec la base) et de `tools/reference`.
Puis, en ne changeant que `status` : toutes les entrées décidées, et chacune des 35 options autres que
le réglage courant. Aucun échec reproductible dans `liturgy-cli` ; ailleurs, les fichiers de l'étape 3,
et les contrôles qui signalent ce que les étapes 1, 2 et 5 n'avaient pas encore changé. Un échec
passager (`roseVestments` sur `do`, parcours de 2026) n'est pas revenu en 19 relances ; son message n'a
pas été gardé, sa cause est inconnue.

**Question nouvelle.** Ajouter une section avec tous les champs et sa ligne de la vue d'ensemble.
Lecture explicite : `provisional`, réglée sur sa lecture écrite ; sinon `pending`, réglée sur `do`,
avec une recommandation dans ses notes (dans sa phase pour une entrée hors de la phase 2). Reporter
l'entrée dans `decision-register.ts`, [calendrier.md](calendrier.md), l'ADR 0008 (section 7.6) et le
dossier de validation (une section de la même forme que les autres, une ligne de la vue d'ensemble,
les nombres) ; tests d'une lecture écrite nouvelle : étape 3 ci-dessus. Point de décision à deux
options ou plus : aussi le tableau d'impact et un exemple avec la base. La signaler au propriétaire.

**Une clé des heures activée, ou une décision que d'autres textes suivent.** Les lignes `hours.…` du tableau d'impact
changent : `npm run test:oracle` (`hour-decision-impact.test.ts`) échoue et donne les nombres. Les reporter ici et au
dossier, et relire la note de l'entrée.

**Toute autre correction** (question, règles, lecture, jours, notes…) : ici, dans
`decision-register.ts` (sauf « Comportement de DO » et notes), et dans la section du dossier.

Ne jamais recopier ici un texte liturgique ni un passage du Code.

## Impact mesuré de chaque option (lot P15)

Mesuré le 11 décembre 2026 sur 2020-2050 (base publique `836bc43e…`, oracle repris du cache), et de
nouveau le 23 décembre 2026, les clés `horas.rank`, `horas.title`, `missa.rank`, `missa.title`,
`missa.propers.Prelude` et `missa.propers.PostMissam` étant actives (trois lignes ont changé), par
`npm run liturgie:comparer -- --decision <id>=<option>` : réglages courants, cette option imposée,
face au réglage courant. Une ligne par option autre que le réglage courant, pour chaque entrée à
point de décision et à deux options ou plus (51 entrées, 52 options : `lowMassIncensation` ajoutée avec
l’ordinaire de la messe, neuf entrées des heures au lot L7, sept à la réunion des huit heures). Refait le même jour quand les clés `missa.ordinary.*` sont devenues actives :
19 lignes changent, par ces trois clés seulement, aucun nombre de jours ; calcul par un script jetable qui
retrouve les nombres précédents, et à l’octet le rapport de la commande pour `lowMassIncensation` et
`palmSundayLastGospel`. « Unités » : jour × lieu × clé comparée (une messe compte une fois par messe du jour) ; « Clés » : unités par clé. Rapports,
hors Git : `.cache/reference/liturgy/impact/impact-<id>-<option>.json`. Détail, entrée par entrée :
[validation-des-rubriques.md](validation-des-rubriques.md).

Politique `written-rubrics` : 0 jour changé face à `current` (elles se confondent tant
qu’aucune entrée n’est décidée : les lectures écrites sont déjà les réglages courants, `do` ailleurs).
14 des 52 options ne changent aucun jour de 2020-2050 : sept ne sont jamais en cause
(`ascensionVigilMassRank`, `coronationOnMissionSunday`, `secondClassFeastBeforeFirstClass`,
`holyWeekAntiphonAlleluia`, latentes ; `commemorationCountLowerClasses`,
`lordsFeastsList`, jamais consultées ; `january12Scripture`, tant que ces samedis sont à la Vierge), trois ont des options aux mêmes issues les jours consultés
(`seasonCommemoration`, `commemorationOrder`, `massCommemorationLimitChoice`), quatre changent
ce que la comparaison ne voit pas (règle citée : `sacredHeartColor`, `dedicationFeasts`,
`trinityAndCorpusChristiColor` ; messe montrée d’abord : `massNumbersShown`) ; remarque de chaque
entrée au dossier. Les parties de la couleur échappent aussi à la comparaison : `dayColorSource`
(`do`) change 15 jours vus, et 93 où la couleur reste la même : les parties changent et, aux Rameaux et
au Vendredi saint (62 jours), la règle citée de la couleur de la messe. L’impact isole une option ; les
écarts attribués, comptés par jour, en diffèrent (aucun pour une entrée réglée sur `do` ;
`decisionDisagreements` de `tools/reference/liturgy-expected-counts.json`, repris au dossier) :
quatre paires d’entrées partagent des écarts le même jour (`adventPreface` et `roseVestments`,
`papalCoronationAnniversary` et `pentecostVigilOfficeColor`, `dayColorSource` et
`triduumOfficeColor`, `prefaceFromCommemoration` et `rogationsGreaterLitanies` ; vérifié sur
`differences.json`, relecture de P15).

Les seize entrées des heures (lignes `hours.…`) sont mesurées le 25 décembre 2026, à la réunion des huit heures. Mêmes
règles : réglages courants, cette option imposée, 2020-2050, les huit heures, les 156 clés actives
(`hours.<heure>.<clé>`), textes compris. Le titre de l’office n’est pas une clé comparée. Une option n’est essayée qu’à une
heure qui consulte sa décision. La commande ne sait pas imposer une option avec `--hours` ;
`hour-decision-impact.test.ts` (`npm run test:oracle`) refait la mesure et échoue si une de ces seize lignes n’est
plus juste. À refaire quand des clés s’ajoutent. `holyWeekAntiphonAlleluia` et `secondClassFeastBeforeFirstClass` ne sont
consultées aucun jour. Les autres entrées ne sont pas mesurées sur les heures : une au moins y change des textes
(`saturdayJanuary12Office`, de Matines à None, quatre jours).

| Entrée | Réglage courant | Option essayée | Jours | Unités | Clés |
|---|---|---|---|---|---|
| `massPrecedenceRanks` | `office-ranks` | `do` | 1 | 20 | `missa.color` 1, `missa.commemorations` 1, `missa.commune` 1, `missa.gloria` 1, `missa.ordinary.script` 1, `missa.ordinary.text` 1, `missa.propers.Communio` 1, `missa.propers.Evangelium` 1, `missa.propers.Graduale` 1, `missa.propers.Introitus` 1, `missa.propers.Lectio` 1, `missa.propers.Offertorium` 1, `missa.propers.Oratio` 1, `missa.propers.Postcommunio` 1, `missa.propers.Secreta` 1, `missa.rank` 1, `missa.rankLine` 1, `missa.rule` 1, `missa.title` 1, `missa.winner` 1 |
| `holyNameSundayJanuary5Commemoration` | `do` | `commemorate` | 5 | 30 | `horas.laudesCommemorations` 5, `missa.commemorations` 5, `missa.ordinary.text` 5, `missa.propers.Oratio` 5, `missa.propers.Postcommunio` 5, `missa.propers.Secreta` 5 |
| `saturdayJanuary12Office` | `saturday-office` | `do` | 4 | 84 | `horas.rank` 4, `horas.title` 4, `horas.winner` 4, `missa.commune` 4, `missa.ordinary.text` 4, `missa.preface` 4, `missa.propers.Communio` 4, `missa.propers.Evangelium` 4, `missa.propers.Graduale` 4, `missa.propers.Introitus` 4, `missa.propers.Lectio` 4, `missa.propers.Offertorium` 4, `missa.propers.Oratio` 4, `missa.propers.Postcommunio` 4, `missa.propers.Prefatio` 4, `missa.propers.Secreta` 4, `missa.rank` 4, `missa.rankLine` 4, `missa.rule` 4, `missa.title` 4, `missa.winner` 4 |
| `christmasOctaveSundayCommemoration` | `do` | `octave-day` | 12 | 72 | `horas.laudesCommemorations` 12, `missa.commemorations` 12, `missa.ordinary.text` 12, `missa.propers.Oratio` 12, `missa.propers.Postcommunio` 12, `missa.propers.Secreta` 12 |
| `annunciationAndJosephAfterEaster` | `do` | `joseph-first` | 4 | 80 | `horas.title` 4, `horas.winner` 4, `missa.commune` 4, `missa.ordinary.text` 4, `missa.preface` 4, `missa.propers.Communio` 4, `missa.propers.Evangelium` 4, `missa.propers.Graduale` 4, `missa.propers.Introitus` 4, `missa.propers.Lectio` 4, `missa.propers.Offertorium` 4, `missa.propers.Oratio` 4, `missa.propers.Postcommunio` 4, `missa.propers.Prefatio` 4, `missa.propers.Secreta` 4, `missa.rank` 4, `missa.rankLine` 4, `missa.rule` 4, `missa.title` 4, `missa.winner` 4 |
| `lordsFeastsList` | `do` | `single-list` | 0 | 0 | — |
| `ascensionVigilMassRank` | `feast` | `do` | 0 | 0 | — |
| `seasonCommemoration` | `do` | `listed-season-days` | 0 | 0 | — |
| `missionSundayCollect` | `sub-unica` | `do` | 31 | 128 | `missa.ordinary.text` 31, `missa.propers.Oratio` 31, `missa.propers.Postcommunio` 31, `missa.commemorations` 26, `missa.propers.Secreta` 9 |
| `rogationsGreaterLitanies` | `privileged` | `do` | 8 | 40 | `missa.commemorations` 8, `missa.ordinary.text` 8, `missa.propers.Oratio` 8, `missa.propers.Postcommunio` 8, `missa.propers.Secreta` 8 |
| `papalCoronationAnniversary` | `configured` | `do` | 31 | 155 | `missa.coronatio` 31, `missa.ordinary.text` 31, `missa.propers.Oratio` 31, `missa.propers.Postcommunio` 31, `missa.propers.Secreta` 31 |
| `papalCoronationAnniversary` | `configured` | `may-18-with-impediments` | 31 | 155 | `missa.coronatio` 31, `missa.ordinary.text` 31, `missa.propers.Oratio` 31, `missa.propers.Postcommunio` 31, `missa.propers.Secreta` 31 |
| `coronationOnMissionSunday` | `do` | `coronation-only` | 0 | 0 | — |
| `commemorationOrder` | `precedence-table` | `do` | 0 | 0 | — |
| `commemorationCountLowerClasses` | `two` | `do` | 0 | 0 | — |
| `massCommemorationLimitChoice` | `first-by-order` | `do` | 0 | 0 | — |
| `secretPostcommunionCommemorations` | `do` | `same-as-collect` | 4 | 12 | `missa.ordinary.text` 4, `missa.propers.Postcommunio` 4, `missa.propers.Secreta` 4 |
| `credoSecondClassFeasts` | `listed-feasts-only` | `do` | 27 | 81 | `missa.credo` 27, `missa.ordinary.script` 27, `missa.ordinary.text` 27 |
| `credoThirdClassMarianFeasts` | `no-credo` | `do` | 50 | 150 | `missa.credo` 50, `missa.ordinary.script` 50, `missa.ordinary.text` 50 |
| `adventPreface` | `trinity-or-common` | `do` | 708 | 2205 | `missa.ordinary.text` 735, `missa.preface` 735, `missa.propers.Prefatio` 735 |
| `dataPrefaces` | `do` | `ignore-data-prefaces` | 120 | 360 | `missa.ordinary.text` 120, `missa.preface` 120, `missa.propers.Prefatio` 120 |
| `prefaceFromCommemoration` | `never` | `do` | 56 | 183 | `missa.ordinary.text` 61, `missa.preface` 61, `missa.propers.Prefatio` 61 |
| `firstClassFeastOnSundayPreface` | `do` | `common` | 13 | 39 | `missa.ordinary.text` 13, `missa.preface` 13, `missa.propers.Prefatio` 13 |
| `saturdayOfOurLadyChristmastidePreface` | `do` | `christmas-january-2-5` | 18 | 54 | `missa.ordinary.text` 18, `missa.preface` 18, `missa.propers.Prefatio` 18 |
| `palmSundayLastGospel` | `do` | `proper-without-procession` | 31 | 124 | `missa.lastGospel` 31, `missa.ordinary.calls` 31, `missa.ordinary.script` 31, `missa.ordinary.text` 31 |
| `pentecostVigilHancIgitur` | `do` | `from-vigil` | 31 | 93 | `missa.hancIgitur` 31, `missa.ordinary.calls` 31, `missa.ordinary.text` 31 |
| `massNumbersShown` | `do` | `choose-per-day` | 0 | 0 | — |
| `roseVestments` | `violet-or-rose` | `do` | 62 | 124 | `horas.color` 62, `missa.color` 62 |
| `dayColorSource` | `office-and-mass` | `do` | 15 | 15 | `horas.color` 15 |
| `triduumOfficeColor` | `violet` | `do` | 62 | 62 | `horas.color` 62 |
| `easterVigilMassColor` | `do` | `paschal-white` | 31 | 31 | `missa.color` 31 |
| `pentecostVigilOfficeColor` | `white-until-mass` | `do` | 31 | 31 | `horas.color` 31 |
| `sacredHeartColor` | `do` | `lords-feast` | 0 | 0 | — |
| `dedicationFeasts` | `all-dedications` | `do` | 0 | 0 | — |
| `trinityAndCorpusChristiColor` | `do` | `lords-feast` | 0 | 0 | — |
| `lowMassIncensation` | `do` | `solemn-mass-only` | 93 | 186 | `missa.ordinary.script` 93, `missa.ordinary.text` 93 |
| `septemberEmberUnderMatthew` | `do` | `laudes-and-vespers` | 9 | 45 | `hours.vespers.commemorationTexts` 9, `hours.vespers.commemorations` 9, `hours.vespers.commonConclusion` 9, `hours.vespers.script` 9, `hours.vespers.text` 9 |
| `sameClassConcurrence` | `preceding-day` | `do` | 1 | 14 | `hours.compline.color` 1, `hours.compline.side` 1, `hours.compline.winner` 1, `hours.vespers.canticle` 1, `hours.vespers.chapter` 1, `hours.vespers.collect` 1, `hours.vespers.color` 1, `hours.vespers.hymn` 1, `hours.vespers.psalmody` 1, `hours.vespers.script` 1, `hours.vespers.side` 1, `hours.vespers.text` 1, `hours.vespers.versicle` 1, `hours.vespers.winner` 1 |
| `firstClassOctaveDaysConcurrence` | `do` | `preceding-day` | 31 | 961 | `hours.compline.canticle` 31, `hours.compline.chapter` 31, `hours.compline.commune` 31, `hours.compline.concurrent` 31, `hours.compline.hymn` 31, `hours.compline.psalmody` 31, `hours.compline.rank` 31, `hours.compline.script` 31, `hours.compline.shortResponsory` 31, `hours.compline.side` 31, `hours.compline.text` 31, `hours.compline.week` 31, `hours.compline.winner` 31, `hours.vespers.canticle` 31, `hours.vespers.chapter` 31, `hours.vespers.collect` 31, `hours.vespers.commemorationTexts` 31, `hours.vespers.commemorations` 31, `hours.vespers.commonConclusion` 31, `hours.vespers.commune` 31, `hours.vespers.concurrent` 31, `hours.vespers.hymn` 31, `hours.vespers.psalmody` 31, `hours.vespers.rank` 31, `hours.vespers.script` 31, `hours.vespers.side` 31, `hours.vespers.text` 31, `hours.vespers.versicle` 31, `hours.vespers.versicleInPlaceOfChapter` 31, `hours.vespers.week` 31, `hours.vespers.winner` 31 |
| `monthWeeksOctoberNovember` | `do` | `last-weeks-omitted` | 929 | 8944 | `hours.compline.monthWeek` 910, `hours.vespers.monthWeek` 910, `hours.lauds.monthWeek` 889, `hours.matins.monthWeek` 889, `hours.none.monthWeek` 889, `hours.prime.monthWeek` 889, `hours.sext.monthWeek` 889, `hours.terce.monthWeek` 889, `hours.matins.lessons` 742, `hours.matins.text` 742, `hours.vespers.script` 102, `hours.vespers.text` 102, `hours.vespers.canticle` 98, `hours.vespers.commemorationTexts` 4 |
| `newYearsEveConcurrence` | `do` | `commemorate-day` | 31 | 217 | `hours.compline.concurrent` 31, `hours.vespers.commemorationTexts` 31, `hours.vespers.commemorations` 31, `hours.vespers.commonConclusion` 31, `hours.vespers.concurrent` 31, `hours.vespers.script` 31, `hours.vespers.text` 31 |
| `concurrentUnderHighestRank` | `do` | `commemorate-following-day` | 1 | 5 | `hours.vespers.commemorationTexts` 1, `hours.vespers.commemorations` 1, `hours.vespers.commonConclusion` 1, `hours.vespers.script` 1, `hours.vespers.text` 1 |
| `secondClassFeastBeforeFirstClass` | `nothing-of-day` | `do` | 0 | 0 | — |
| `holyWeekAntiphonAlleluia` | `omitted` | `do` | 0 | 0 | — |
| `eveningMonthWeek` | `do` | `office-week` | 322 | 644 | `hours.compline.monthWeek` 322, `hours.vespers.monthWeek` 322 |
| `january12Scripture` | `do` | `each-verse-once` | 0 | 0 | — |
| `saintJamesEpistleBeginning` | `do` | `epistle-beginning` | 1 | 2 | `hours.matins.lessons` 1, `hours.matins.text` 1 |
| `conversionOfSaintPaulLesson` | `do` | `former-second-nocturn` | 27 | 54 | `hours.matins.lessons` 27, `hours.matins.text` 27 |
| `singleNocturnSundayVersicle` | `do` | `first-nocturn` | 865 | 2595 | `hours.matins.nocturns` 865, `hours.matins.script` 865, `hours.matins.text` 865 |
| `fridayBeforePentecostMagnificat` | `do` | `preceding-sunday` | 22 | 66 | `hours.vespers.canticle` 22, `hours.vespers.script` 22, `hours.vespers.text` 22 |
| `easterOctaveNuncDimittis` | `do` | `no-antiphon` | 186 | 558 | `hours.compline.canticle` 186, `hours.compline.script` 186, `hours.compline.text` 186 |
| `aprilRogationLitanies` | `do` | `none-in-office` | 2 | 6 | `hours.lauds.litany` 2, `hours.lauds.script` 2, `hours.lauds.text` 2 |

## Vue d'ensemble

| Entrée | Sorte | Phase | Réglage courant | État | Jours où les options divergent |
|---|---|---|---|---|---|
| [`massPrecedenceRanks`](#massprecedenceranks) | `disagreement` | `2` | `office-ranks` | `provisional` | 1 |
| [`holyNameSundayJanuary5Commemoration`](#holynamesundayjanuary5commemoration) | `disagreement` | `2` | `do` | `pending` | 5 |
| [`saturdayJanuary12Office`](#saturdayjanuary12office) | `disagreement` | `2` | `saturday-office` | `provisional` | 4 |
| [`saturdayOfOurLadyInChristmastide`](#saturdayofourladyinchristmastide) | `confirmation` | `2` | `do` | `provisional` | — |
| [`christmasOctaveSundayCommemoration`](#christmasoctavesundaycommemoration) | `disagreement` | `2` | `do` | `pending` | 12 |
| [`transferArrivalDayCommemorations`](#transferarrivaldaycommemorations) | `confirmation` | `2` | `do` | `provisional` | — |
| [`annunciationAndJosephAfterEaster`](#annunciationandjosephaftereaster) | `disagreement` | `2` | `do` | `pending` | 8 |
| [`holyNamePlacement`](#holynameplacement) | `confirmation` | `2` | `do` | `provisional` | — |
| [`leapYearFeasts`](#leapyearfeasts) | `confirmation` | `2` | `do` | `provisional` | — |
| [`twentyThreeSundaysAfterPentecost`](#twentythreesundaysafterpentecost) | `confirmation` | `2` | `do` | `provisional` | — |
| [`septemberEmberDays`](#septemberemberdays) | `confirmation` | `2` | `do` | `pending` | — |
| [`holyFamilyJanuary13Sunday`](#holyfamilyjanuary13sunday) | `confirmation` | `2` | `do` | `provisional` | — |
| [`lordsFeastsList`](#lordsfeastslist) | `disagreement` | `2` | `do` | `pending` | 0 |
| [`lordsFeastOnSundayCommemoration`](#lordsfeastonsundaycommemoration) | `confirmation` | `2` | `do` | `pending` | — |
| [`carmelOnSaturday`](#carmelonsaturday) | `confirmation` | `2` | `do` | `pending` | — |
| [`purificationOnPreLentSunday`](#purificationonprelentsunday) | `confirmation` | `2` | `do` | `provisional` | — |
| [`vigilsOmitted`](#vigilsomitted) | `confirmation` | `2` | `do` | `provisional` | — |
| [`allSoulsOnSunday`](#allsoulsonsunday) | `confirmation` | `2` | `do` | `provisional` | — |
| [`immaculateOnAdventSunday`](#immaculateonadventsunday) | `confirmation` | `2` | `do` | `provisional` | — |
| [`ascensionVigilMassRank`](#ascensionvigilmassrank) | `latent` | `2` | `feast` | `provisional` | 0 |
| [`saturdayOfficeClass`](#saturdayofficeclass) | `display` | `2` | `do` | `pending` | — |
| [`seasonCommemoration`](#seasoncommemoration) | `disagreement` | `2` | `do` | `pending` | 0 |
| [`missionSundayCollect`](#missionsundaycollect) | `disagreement` | `2` | `sub-unica` | `provisional` | 31 |
| [`rogationsGreaterLitanies`](#rogationsgreaterlitanies) | `disagreement` | `2` | `privileged` | `provisional` | 8 |
| [`papalCoronationAnniversary`](#papalcoronationanniversary) | `disagreement` | `2` | `configured` | `provisional` | 34 |
| [`coronationOnMissionSunday`](#coronationonmissionsunday) | `latent` | `2` | `do` | `pending` | 0 |
| [`commemorationOrder`](#commemorationorder) | `disagreement` | `2` | `precedence-table` | `provisional` | 0 |
| [`commemorationCountLowerClasses`](#commemorationcountlowerclasses) | `disagreement` | `2` | `two` | `provisional` | 0 |
| [`massCommemorationLimitChoice`](#masscommemorationlimitchoice) | `disagreement` | `2` | `first-by-order` | `provisional` | 0 |
| [`secretPostcommunionCommemorations`](#secretpostcommunioncommemorations) | `disagreement` | `2` | `do` | `pending` | 4 |
| [`credoSecondClassFeasts`](#credosecondclassfeasts) | `disagreement` | `2` | `listed-feasts-only` | `provisional` | 27 |
| [`credoThirdClassMarianFeasts`](#credothirdclassmarianfeasts) | `disagreement` | `2` | `no-credo` | `provisional` | 50 |
| [`adventPreface`](#adventpreface) | `disagreement` | `2` | `trinity-or-common` | `provisional` | 708 |
| [`dataPrefaces`](#dataprefaces) | `disagreement` | `2` | `do` | `pending` | 120 |
| [`prefaceFromCommemoration`](#prefacefromcommemoration) | `disagreement` | `2` | `never` | `provisional` | 56 |
| [`firstClassFeastOnSundayPreface`](#firstclassfeastonsundaypreface) | `disagreement` | `2` | `do` | `pending` | 9 |
| [`saturdayOfOurLadyChristmastidePreface`](#saturdayofourladychristmastidepreface) | `disagreement` | `2` | `do` | `pending` | 18 |
| [`palmSundayLastGospel`](#palmsundaylastgospel) | `disagreement` | `2` | `do` | `pending` | 31 |
| [`pentecostVigilHancIgitur`](#pentecostvigilhancigitur) | `disagreement` | `2` | `do` | `pending` | 31 |
| [`massNumbersShown`](#massnumbersshown) | `display` | `2` | `do` | `pending` | 207 |
| [`roseVestments`](#rosevestments) | `display` | `2` | `violet-or-rose` | `provisional` | 62 |
| [`dayColorSource`](#daycolorsource) | `disagreement` | `2` | `office-and-mass` | `provisional` | 108 |
| [`triduumOfficeColor`](#triduumofficecolor) | `disagreement` | `2` | `violet` | `provisional` | 62 |
| [`easterVigilMassColor`](#eastervigilmasscolor) | `disagreement` | `2` | `do` | `pending` | 31 |
| [`pentecostVigilOfficeColor`](#pentecostvigilofficecolor) | `disagreement` | `2` | `white-until-mass` | `provisional` | 31 |
| [`sacredHeartColor`](#sacredheartcolor) | `disagreement` | `2` | `do` | `pending` | 31 |
| [`dedicationFeasts`](#dedicationfeasts) | `disagreement` | `2` | `all-dedications` | `provisional` | 27 |
| [`trinityAndCorpusChristiColor`](#trinityandcorpuschristicolor) | `disagreement` | `2` | `do` | `pending` | 62 |
| [`nonRubrica1960Condition`](#nonrubrica1960condition) | `confirmation` | `2` | `do` | `pending` | — |
| [`septemberEmberUnderMatthew`](#septemberemberundermatthew) | `disagreement` | `5` | `do` | `pending` | 9 |
| [`sameClassConcurrence`](#sameclassconcurrence) | `disagreement` | `5` | `preceding-day` | `provisional` | 1 |
| [`laurenceVigilSecondVespers`](#laurencevigilsecondvespers) | `confirmation` | `5` | `do` | `pending` | — |
| [`lordsFeastReplacingSundayConcurrence`](#lordsfeastreplacingsundayconcurrence) | `confirmation` | `5` | `do` | `provisional` | — |
| [`firstClassOctaveDaysConcurrence`](#firstclassoctavedaysconcurrence) | `disagreement` | `5` | `do` | `pending` | 31 |
| [`allSoulsFirstVespers`](#allsoulsfirstvespers) | `confirmation` | `5` | `do` | `provisional` | — |
| [`immaculateConceptionVespers`](#immaculateconceptionvespers) | `confirmation` | `5` | `do` | `provisional` | — |
| [`monthWeeksOctoberNovember`](#monthweeksoctobernovember) | `disagreement` | `5` | `do` | `provisional` | 889 |
| [`newYearsEveConcurrence`](#newyearseveconcurrence) | `disagreement` | `5` | `do` | `pending` | 31 |
| [`concurrentUnderHighestRank`](#concurrentunderhighestrank) | `disagreement` | `5` | `do` | `pending` | 1 |
| [`secondClassFeastBeforeFirstClass`](#secondclassfeastbeforefirstclass) | `latent` | `5` | `nothing-of-day` | `provisional` | 0 |
| [`holyWeekAntiphonAlleluia`](#holyweekantiphonalleluia) | `latent` | `5` | `omitted` | `provisional` | 0 |
| [`eveningMonthWeek`](#eveningmonthweek) | `disagreement` | `5` | `do` | `pending` | 322 |
| [`january12Scripture`](#january12scripture) | `disagreement` | `5` | `do` | `pending` | 4 |
| [`saintJamesEpistleBeginning`](#saintjamesepistlebeginning) | `disagreement` | `5` | `do` | `pending` | 1 |
| [`conversionOfSaintPaulLesson`](#conversionofsaintpaullesson) | `disagreement` | `5` | `do` | `pending` | 27 |
| [`singleNocturnSundayVersicle`](#singlenocturnsundayversicle) | `disagreement` | `5` | `do` | `pending` | 865 |
| [`fridayBeforePentecostMagnificat`](#fridaybeforepentecostmagnificat) | `disagreement` | `5` | `do` | `pending` | 22 |
| [`easterOctaveNuncDimittis`](#easteroctavenuncdimittis) | `disagreement` | `5` | `do` | `pending` | 186 |
| [`littleOfficeTeDeum`](#littleofficetedeum) | `disagreement` | `5` | `do` | `pending` | — |
| [`littleOfficeChristmasVespersPrayer`](#littleofficechristmasvespersprayer) | `disagreement` | `5` | `do` | `pending` | — |
| [`aprilRogationLitanies`](#aprilrogationlitanies) | `disagreement` | `5` | `do` | `pending` | 2 |
| [`laudesOnlyCommemorationsDisplay`](#laudesonlycommemorationsdisplay) | `display` | `3` | `do` | `pending` | — |
| [`footOfTheAltarAfterProcession`](#footofthealtarafterprocession) | `disagreement` | `3` | `do` | `pending` | — |
| [`lowMassIncensation`](#lowmassincensation) | `disagreement` | `3` | `do` | `pending` | 93 |
| [`holyThursdaySolemnMass`](#holythursdaysolemnmass) | `display` | `3` | `do` | `pending` | — |
| [`communionOfTheFaithful`](#communionofthefaithful) | `display` | `3` | `do` | `pending` | — |
| [`leoninePrayers`](#leonineprayers) | `display` | `3` | `do` | `pending` | — |
| [`kissOfPeaceInLowMass`](#kissofpeaceinlowmass) | `display` | `3` | `do` | `pending` | — |
| [`lavaboGloriaPatriInPassiontide`](#lavabogloriapatriinpassiontide) | `disagreement` | `3` | `do` | `pending` | — |
| [`requiemLastGospelBeforeAbsolution`](#requiemlastgospelbeforeabsolution) | `disagreement` | `3` | `do` | `pending` | — |
| [`requiemPrayerAfterGospel`](#requiemprayeraftergospel) | `disagreement` | `3` | `do` | `pending` | — |
| [`sungMassCommemorations`](#sungmasscommemorations) | `disagreement` | `out-of-phase` | `privileged-only` | `provisional` | — |
| [`litaniesProcession`](#litaniesprocession) | `disagreement` | `out-of-phase` | `do` | `pending` | — |
| [`condition196WithoutSubject`](#condition196withoutsubject) | `disagreement` | `local` | `do` | `pending` | — |
| [`passauCommemorations1960`](#passaucommemorations1960) | `disagreement` | `local` | `do` | `pending` | — |

## Calendrier (phase 2)

### massPrecedenceRanks

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Quand les rangs de la messe et de l'office diffèrent, lesquels décident du gagnant de la messe ?
- Règles citées : CR n. 91
- Comportement de DO : Rangs du domaine missa pour la messe (repli horas). missa/Latin/Tempora/Quad1-2.txt est à 2.1 (Feria major) sans variante 1960 : Ste Françoise Romaine (IIIe classe) gagne la messe, la férie de Carême gagne l'office. Relevé à la relecture de P09 : missa/Tempora/Adv3-6 (samedi des Quatre-Temps de l'Avent, toujours du 17 au 23 décembre) reste à 2.1, car officestring ne relève pas son titre (SS l. 877-879) ; l'office est à 4.9 (IIe classe, CR n. 24). En 2020-2050, DO rend ces 31 jours le même gagnant, la même classe et les mêmes commémoraisons aux deux domaines (oracle) : aucun gagnant différent de plus. Le rang de la messe compte sous l'option do ; effet sur `disagreesOn` à revoir au lot P10, avec le point de décision.
- Lignes de DO : `web/www/missa/Latin/Tempora/Quad1-2.txt` l. 4-5
- Lecture des rubriques : Une férie de Carême (IIIe classe) passe avant une fête de IIIe classe (n. 91, n° 22 avant n° 24) : la messe suit l'office.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Rangs missa pour la messe
  - `office-ranks` : Rangs horas pour le jour et la messe
    - Règles : CR n. 91
- `writtenRubricsOption` : `office-ranks`
- Réglage courant : `office-ranks`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (1)
  - Dates : 2049-03-09
- `disagreesOn` : `dates` (1)
  - Dates : 2049-03-09
- Notes : Seul gagnant différent entre domaines sur 342 fichiers aux rangs différents (vérifié).

### holyNameSundayJanuary5Commemoration

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Saint Nom de Jésus un dimanche 5 janvier : faut-il la mémoire de S. Télesphore ?
- Règles citées : CR n. 17 ; CR n. 111b ; CR n. 111c
- Comportement de DO : Branche c5 : le saint est ôté un dimanche ; aucune mémoire.
- Lignes de DO : `hc` l. 379-381
- Lecture des rubriques : Deux lectures. (1) La fête prend la place du dimanche « avec tous ses droits et privilèges » (n. 17) ; un dimanche de IIe classe n’admet que la mémoire d’une fête de IIe classe (n. 111b) : pas de S. Télesphore, comme DO. (2) Le jour reste une fête de IIe classe : une mémoire ordinaire est admise (n. 111c). Le texte n’exclut aucune des deux.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Aucune mémoire
  - `commemorate` : Mémoire de Sancti/01-05cc
    - Règles : CR n. 111c
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (5)
  - Dates : 2020-01-05, 2025-01-05, 2031-01-05, 2042-01-05, 2048-01-05
- `disagreesOn` : `dates` (5)
  - Dates : 2020-01-05, 2025-01-05, 2031-01-05, 2042-01-05, 2048-01-05
- Notes : Question au propriétaire : do (aucune mémoire) ou commemorate (mémoire de Sancti/01-05cc). Recommandation : do, lecture (1), plus proche du texte de n. 17. Une des deux seules exceptions à l’accord entre l’échelle de DO et n. 91 (vérifié).

### saturdayJanuary12Office

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Samedi 12 janvier quand le 13 est un dimanche : office de la Vierge le samedi, ou férie du 12 ?
- Règles citées : CR n. 78 ; VAR n. 24 ; CR n. 169 ; CR n. 213 ; CR n. 221a
- Comportement de DO : La férie Sancti/01-12 (rang 1.8) empêche le samedi de la Vierge (seuil 1.4).
- Lignes de DO : `hc` l. 423-443 ; `web/www/Tabulae/Kalendaria`, 01-12
- Lecture des rubriques : Le samedi de la Vierge se dit quand la férie est de IVe classe (n. 78) ; la férie du 12 janvier en est une.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Férie Sancti/01-12
  - `saturday-office` : Office de la Vierge le samedi
    - Règles : CR n. 78
- `writtenRubricsOption` : `saturday-office`
- Réglage courant : `saturday-office`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (4)
  - Dates : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12
- `disagreesOn` : `dates` (4)
  - Dates : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12
- Notes : VAR n. 24 et CR n. 213 : quand le Ier dimanche après l’Épiphanie tombe le 13 janvier, le début de la Ire épître aux Corinthiens (Écriture occurrente) se lit le samedi qui précède. L’office de la Vierge le samedi est un office ordinaire (CR n. 169) ; ses deux premières leçons sont de l’Écriture occurrente (CR n. 221a) : il lit donc ce début. Les trois règles s’accordent avec n. 78. Lecture proposée, à valider par le propriétaire comme toute writtenRubricsOption.

### saturdayOfOurLadyInChristmastide

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Les samedis du 2 au 11 janvier, l'office de la Vierge (C10b) se dit-il ?
- Règles citées : CR n. 78
- Comportement de DO : Oui : C10b les samedis du 2 au 11 janvier.
- Lignes de DO : `hc` l. 1722-1729
- Lecture des rubriques : Féries de IVe classe : le samedi de la Vierge est permis (n. 78).
- `readingIsExplicit` : `true`
- Options :
  - `do` : C10b
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `examples` (2)
  - Dates : 2026-01-03, 2026-01-10
  - Note : Samedis du 2 au 11 janvier, chaque année ; dates en exemple.
- `disagreesOn` : `null`
- Notes : —

### christmasOctaveSundayCommemoration

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Dimanche du 29 au 31 décembre : faut-il une mémoire (jour dans l'octave, saint du jour) ?
- Règles citées : CR n. 69 ; CR n. 108c ; CR n. 111b ; CR n. 112c
- Comportement de DO : Le saint est remplacé par un fichier vide (NatXX sans .txt) : aucune mémoire. Côté messe, Nat1-0 porte des sections [Commemoratio …] (nisi rubrica 1960).
- Lignes de DO : `hc` l. 457-463 ; `web/www/missa/Latin/Tempora/Nat1-0.txt` l. 30, 59, 71
- Lecture des rubriques : Lecture à préciser : mémoire du jour dans l'octave, sans le saint (n. 112c pourrait l'exclure comme « mémoire du temps »).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Aucune mémoire
  - `octave-day` : Mémoire du jour dans l'octave (lecture à préciser)
    - Règles : CR n. 108c
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (12)
  - Dates : 2023-12-31, 2024-12-29, 2028-12-31, 2029-12-30, 2030-12-29, 2034-12-31, 2035-12-30, 2040-12-30,
    2041-12-29, 2045-12-31, 2046-12-30, 2047-12-29
- `disagreesOn` : `dates` (12)
  - Dates : 2023-12-31, 2024-12-29, 2028-12-31, 2029-12-30, 2030-12-29, 2034-12-31, 2035-12-30, 2040-12-30,
    2041-12-29, 2045-12-31, 2046-12-30, 2047-12-29
- Notes : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (aucune mémoire) ou octave-day (mémoire du jour dans l'octave). Recommandation : do. N. 112c pourrait exclure cette mémoire comme « mémoire du temps », et la lecture octave-day reste à préciser ; la politique A garde DO là où le Code n'est pas explicite.

### transferArrivalDayCommemorations

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Le jour où arrive une fête transférée, ses commémoraisons propres sont-elles effacées ?
- Règles citées : CR n. 108 ; CR n. 111a
- Comportement de DO : La valeur du transfert remplace les commémoraisons du jour d'arrivée (S. François de Paule omis le 2 avril).
- Lignes de DO : `hc` l. 201-421
- Lecture des rubriques : Sous une fête de Ire classe, seules les mémoires privilégiées restent (n. 111a) : même issue.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Commémoraisons effacées
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (9)
  - Dates : 2022-06-25, 2027-04-05, 2032-04-05, 2033-06-25, 2035-04-02, 2038-05-03, 2038-06-25, 2044-06-25,
    2046-04-02
  - Note : Jours où une fête transférée (T11 à T16) arrive sur un jour dont le calendrier n'est pas vide. Corrigé le 10 décembre 2026 (lot P09) : les dates 2035-04-02 et 2046-04-02 ne comptaient que l'Annonciation et S. Joseph ; l'oracle confirme les 9 jours (aucune commémoraison).
- `disagreesOn` : `null`
- Notes : —

### annunciationAndJosephAfterEaster

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : S. Joseph et l'Annonciation tous deux reportés après Pâques : dans quel ordre ?
- Règles citées : CR n. 96a ; CR n. 97 ; CR n. 98
- Comportement de DO : Annonciation le lundi 2 avril, S. Joseph le mardi 3.
- Lignes de DO : `Transfer/325.txt` l. 7-9
- Lecture des rubriques : (1) Quand l'Annonciation est transférée après Pâques, sa place propre est le lundi après le dimanche in Albis (n. 96a) ; S. Joseph va alors au jour libre suivant (n. 96), le mardi. DO suit cette lecture. (2) Quand plusieurs fêtes de Ire classe qui tombent à des jours successifs doivent être transférées, elles suivent l'ordre du tableau de n. 91 ; à fêtes égales, l'office empêché le premier passe avant (n. 98). Ici, les deux fêtes tombent le 19 et le 25 mars : ces jours ne se suivent pas. N. 98 ne s'appliquerait donc que par extension. Étendu à ce cas, il ferait passer S. Joseph d'abord : les deux fêtes sont au même rang du tableau (n° 11, fêtes de Ire classe de l'Église universelle), et S. Joseph est empêché le premier (19 mars).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Annonciation lundi, S. Joseph mardi
    - Règles : CR n. 96a
  - `joseph-first` : S. Joseph lundi, Annonciation mardi
    - Règles : CR n. 98
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (8)
  - Dates : 2035-03-19, 2035-03-25, 2035-04-02, 2035-04-03, 2046-03-19, 2046-03-25, 2046-04-02,
    2046-04-03
- `disagreesOn` : `dates` (8)
  - Dates : 2035-03-19, 2035-03-25, 2035-04-02, 2035-04-03, 2046-03-19, 2046-03-25, 2046-04-02,
    2046-04-03
  - Note : Les 19 et 25 mars (jours empêchés), seul diffère le jour d'arrivée que le carnet note (transfer.transferred-away). Ajoutés le 10 décembre 2026 (relecture de P09).
- Notes : Question au propriétaire : n. 96a (place propre de l'Annonciation, le lundi après in Albis ; option do, comme DO), ou n. 98 étendu à deux fêtes qui ne tombent pas à des jours successifs (office empêché le premier ; option joseph-first) ? Recommandation : do. N. 96a vise ce cas à la lettre ; n. 98 ne s'y appliquerait que par extension ; DO suit n. 96a. Une recommandation ne tranche rien : readingIsExplicit, writtenRubricsOption, réglage et état ne changent que sur sa réponse. Lecture complétée le 9 décembre 2026 (relecture de P00) : n. 96a était cité sans être rendu. Corrigé le même jour (seconde relecture) : n. 98 était rendu comme s'il visait toute fête transférée à des jours successifs ; il vise des fêtes qui tombent à des jours successifs.

### holyNamePlacement

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Le Saint Nom de Jésus se place-t-il au dimanche du 2 au 5 janvier, sinon au 2 janvier (ligne 01-00 du calendrier) ?
- Règles citées : CR n. 17a ; CAL, janvier
- Comportement de DO : Tempora/Nat2-0 placé au 2, 3, 4 ou 5 janvier selon la lettre dominicale ; la ligne 01-00 n'est pas lue en 1960.
- Lignes de DO : `Transfer/a.txt à g.txt` l. 2
- Lecture des rubriques : Même règle (n. 17a).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Dimanche du 2 au 5 janvier, sinon le 2
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Chaque année.
- `disagreesOn` : `null`
- Notes : Répond à la question déjà ouverte sur 01-00 (docs/calendrier.md).

### leapYearFeasts

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Année bissextile : le 24 février est-il doublé, S. Matthias le 25 ?
- Règles citées : CAL, février ; TAB, bissextile
- Comportement de DO : Clé du sanctoral par get_sday : 24 février doublé, S. Matthias le 25.
- Lignes de DO : `Date` l. 254-271
- Lecture des rubriques : Même règle (calendrier de 1960).
- `readingIsExplicit` : `true`
- Options :
  - `do` : S. Matthias le 25 février
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (48)
  - Note : Du 24 au 29 février des années bissextiles, 6 jours par an : 2020, 2024, 2028, 2032, 2036, 2040, 2044, 2048. Corrigé le 10 décembre 2026 (relecture de P09) : 8 comptait des années.
- `disagreesOn` : `null`
- Notes : —

### twentyThreeSundaysAfterPentecost

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Année à 23 dimanches après la Pentecôte : le XXIIIe est-il omis, le XXIVe dit en dernier ?
- Règles citées : CR n. 18
- Comportement de DO : Le XXIIIe est omis ; le XXIVe est toujours le dernier.
- Lignes de DO : `Date` l. 69-71
- Lecture des rubriques : Le XXIVe dimanche est toujours le dernier (n. 18).
- `readingIsExplicit` : `true`
- Options :
  - `do` : XXIIIe omis
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (7)
  - Note : Semaine du XXIVe dimanche de 2038, du 21 au 27 novembre. Corrigé le 10 décembre 2026 (relecture de P09) : 1 comptait des années.
- `disagreesOn` : `null`
- Notes : —

### septemberEmberDays

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Quatre-Temps de septembre : semaine après le IIIe dimanche de septembre (mercredi du 18 au 24) ?
- Règles citées : YP, p. LV ; CR n. 19
- Comportement de DO : Semaine 093 de monthday.
- Lignes de DO : `Date` l. 195-250
- Lecture des rubriques : Même date (YP, missel anglais). À confirmer sur le missel de référence.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Semaine 093
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (93)
  - Note : Mercredi, vendredi et samedi des Quatre-Temps, chaque année ; exemple 2026-09-23. Corrigé le 10 décembre 2026 (relecture de P09) : 31 comptait des années.
- `disagreesOn` : `null`
- Notes : Réponses possibles : confirmer DO (option do : mercredi du 18 au 24 septembre) ; ou une autre date, si le missel de référence en donne une (aucune n'est relevée à ce jour). Recommandation : confirmer DO. YP donne la même date, et DO compte en 1960 le premier dimanche de septembre comme n. 19 (du 1er au 7 : `Date` l. 210-211, style moderne pour « 196 », `SS` l. 885). À revoir avec le missel de référence (question de la spécification).

### holyFamilyJanuary13Sunday

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : 13 janvier un dimanche : Sainte Famille sans mémoire du Baptême ni du dimanche ?
- Règles citées : CR n. 17b ; CR n. 112a ; VAR n. 24
- Comportement de DO : Règle « No Sunday commemoratio » : aucune mémoire.
- Lignes de DO : `hc` l. 1799-1802
- Lecture des rubriques : Même issue (VAR n. 24).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Sainte Famille sans mémoire
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (4)
  - Dates : 2030-01-13, 2036-01-13, 2041-01-13, 2047-01-13
- `disagreesOn` : `null`
- Notes : Seule rencontre réelle de deux numéros égaux de n. 91 (Sainte Famille mobile, Baptême fixe).

### lordsFeastsList

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Quelles fêtes sont des « fêtes du Seigneur » ?
- Règles citées : CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112a ; CR n. 112b ; VAR n. 45a ; VAR n. 60
- Comportement de DO : Marque « Festum Domini » dans [Rule], par domaine. Office : Sancti/01-00, 01-06, 01-13, 02-02, 07-01, 08-06, 09-14, 10-DU, 11-09, 11-18, dédicaces locales, Tempora/Epi1-0, Nat2-0, Nat2-0r, Pent02-5. La messe n'a que Sancti/02-02, 07-01, 08-06, 09-14, 10-DU et 11-09 : ni 01-00, 01-06, 01-13, 11-18, ni les dédicaces locales, ni le temporal (copie relue à la relecture de P10, 10 décembre 2026). Ni Trinité, ni Fête-Dieu, ni Ascension.
- Lignes de DO : `web/www/horas/Latin et web/www/missa/Latin`, [Rule], recherche de « Festum Domini »
- Lecture des rubriques : Le Code ne donne pas de liste. Indices : n. 17 (fêtes placées le dimanche), VAR n. 45a (Purification), VAR n. 60 (Dédicace). La liste unique (celle de l’office) est une donnée de DO, pas une règle écrite.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Marques de DO par domaine
  - `single-list` : Liste unique (celle de l'office), dédicaces comprises
    - Règles : VAR n. 60
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Mesuré au lot P15 : jamais consultée en 2020-2050, ni de 1583 à 4099 (politique de fidélité, office et messe) ; aucun effet sur le gagnant.
- `disagreesOn` : `measured` (0)
  - Note : Mesuré au lot P15 : 0 jour en 2020-2050 (comparaison) ; jamais consultée (branche b2, exclusions de n. 112a-b) de 1583 à 4099.
- Notes : Question au propriétaire : do (marques de DO par domaine) ou single-list. Recommandation : do (le Code est muet ; aucun effet mesuré sur le gagnant). Lié à trois entrées de la couleur, dont l'option do suit aussi la marque de DO par domaine : dedicationFeasts (dédicaces), trinityAndCorpusChristiColor (Trinité et Fête-Dieu, relecture de P14) et sacredHeartColor (Sacré-Cœur, marqué à l'office seul ; seconde relecture de P14). Leurs réponses peuvent différer de celle-ci : la couleur ne change pas (blanc sous toutes les options), seule la règle citée change. Recommandations opposées (seconde relecture de P14) : celle-ci, do, laisse la Trinité, la Fête-Dieu et la messe du Sacré-Cœur hors des fêtes du Seigneur ; celles de trinityAndCorpusChristiColor et de sacredHeartColor, lords-feast, les y mettent pour la couleur. Si les trois sont suivies, ces fêtes sont fêtes du Seigneur pour la couleur (n. 120a), non pour la préséance : sans effet sur un gagnant (la couleur se calcule après la préséance, qui garde les marques de DO) ni sur une couleur (blanc sous toutes les options), mais l'explication les nommerait fêtes du Seigneur à l'étape de la couleur seulement. Pour accorder les deux, répondre do à trinityAndCorpusChristiColor et à sacredHeartColor, ou bien donner une liste écrite, que ni do ni single-list ne donnent (la liste de l'office n'a ni la Trinité ni la Fête-Dieu ; single-list ferait du Sacré-Cœur une fête du Seigneur à la messe aussi).

### lordsFeastOnSundayCommemoration

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Fête du Seigneur de IIe classe un dimanche (6 août, 9 novembre) : la commémoraison de IIIe classe tombe-t-elle ?
- Règles citées : CR n. 16a ; CR n. 111b
- Comportement de DO : Oui : la table remet le fichier du jour sans sa commémoraison.
- Lignes de DO : `Transfer/a.txt` l. 20 ; `Transfer/e.txt` l. 42
- Lecture des rubriques : La fête prend les droits du dimanche (n. 16a) ; un dimanche n'admet pas cette mémoire (n. 111b). Lecture supposée.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Commémoraison ôtée
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (8)
  - Dates : 2023-08-06, 2028-08-06, 2034-08-06, 2045-08-06, 2025-11-09, 2031-11-09, 2036-11-09, 2042-11-09
- `disagreesOn` : `null`
- Notes : Transfert T7. Réponses possibles : confirmer DO (option do : la mémoire de IIIe classe tombe) ; ou la garder, en traitant le jour comme une autre fête de IIe classe (n. 111c), comme la lecture (2) de holyNameSundayJanuary5Commemoration. Recommandation : confirmer DO. La fête prend la place du dimanche avec ses droits (n. 16a), et un dimanche de IIe classe n'admet que la mémoire d'une fête de IIe classe (n. 111b) ; même sens que la recommandation de holyNameSundayJanuary5Commemoration. La lecture reste « supposée » : aucun texte ne nomme ce cas.

### carmelOnSaturday

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : 16 juillet un samedi : office de la Vierge le samedi avec l'oraison de la fête (07-16sab) ? Et quelle messe ?
- Règles citées : CR n. 78 ; CR n. 112d
- Comportement de DO : 07-16sab à l'office ; ce fichier n'existe que dans horas : la messe retombe sur le fichier de l'office (repli).
- Lignes de DO : `Transfer/b.txt` l. 19 ; `hc` l. 2003
- Lecture des rubriques : Règle non trouvée dans le Code (peut-être n. 91, n° 27). À confirmer.
- `readingIsExplicit` : `false`
- Options :
  - `do` : 07-16sab, messe par repli
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (5)
  - Dates : 2022-07-16, 2033-07-16, 2039-07-16, 2044-07-16, 2050-07-16
- `disagreesOn` : `null`
- Notes : Transfert T8. Réponses possibles : confirmer DO (option do : 07-16sab, office de la Vierge le samedi avec l'oraison du 16 juillet, messe par repli) ; ou l'office de la Vierge le samedi sans l'oraison du 16 juillet, que n. 112d semble exclure (même Vierge implorée), avec la messe de la Vierge le samedi. Recommandation : confirmer DO jusqu'à la lecture du bréviaire et du missel de référence : aucune règle du Code n'est trouvée pour ce cas, et la politique A garde DO là où le Code n'est pas explicite. La messe par repli devait être relue à la composition des propres (P13) : ces 5 jours, ses dix sections sont celles de l'oracle sous les deux politiques (0 écart ; mesuré à la relecture de la fusion des pistes P13 et P14, 11 décembre 2026). À Matines de ces 5 jours, DO dit l'absolution et les bénédictions du jour de la semaine, et non celles de la Vierge (CR n. 209) : question liée, à répondre ensemble (ADR 0010, section 10, point 33). La question de rubriques reste ouverte.

### purificationOnPreLentSunday

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Purification un dimanche de Septuagésime à Quinquagésime : la fête est-elle gardée (variante 02-02-quadp) ?
- Règles citées : CR n. 16a
- Comportement de DO : Fichier 02-02-quadp le jour même.
- Lignes de DO : `Transfer/323.txt` l. 10 ; `Transfer/330.txt` l. 5 ; `Transfer/406.txt` l. 5
- Lecture des rubriques : Fête du Seigneur de IIe classe : elle remplace le dimanche de IIe classe (n. 16a).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Fête gardée (02-02-quadp)
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (2)
  - Dates : 2042-02-02, 2048-02-02
- `disagreesOn` : `null`
- Notes : Transfert T10.

### vigilsOmitted

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Vigile qui tombe un dimanche (hors Noël) : omise ?
- Règles citées : CR n. 33
- Comportement de DO : Vigile omise. Les tables ôtent celles du 23 juin et du 14 août ; la branche c3 du code ôte celles du 28 juin et du 9 août (les tables n'ont pas tous les cas).
- Lignes de DO : `hc` l. 373-375 ; `Transfer/f.txt` l. 11 ; `Transfer/b.txt` l. 27
- Lecture des rubriques : Même règle (n. 33).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Vigile omise
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (19)
  - Dates : 2020-06-28, 2020-08-09, 2022-08-14, 2024-06-23, 2026-06-28, 2026-08-09, 2030-06-23, 2033-08-14,
    2037-06-28, 2037-08-09, 2039-08-14, 2041-06-23, 2043-06-28, 2043-08-09, 2044-08-14, 2047-06-23,
    2048-06-28, 2048-08-09, 2050-08-14
  - Note : 10 jours par la branche c3 (28 juin, 9 août), 9 par les tables (23 juin : `f.txt` l. 11 ; 14 août : `b.txt` l. 27). Corrigé le 9 décembre 2026 : le nombre 10 ne comptait que la branche c3.
- `disagreesOn` : `null`
- Notes : —

### allSoulsOnSunday

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : Défunts un dimanche : le dimanche est-il gardé et les Défunts reportés au lundi 3 novembre (trois messes) ?
- Règles citées : CR n. 16b ; CR n. 91 ; CR n. 96b
- Comportement de DO : 11-03=11-03sec ; la ligne 11-02=11-02oct est sans effet.
- Lignes de DO : `Transfer/e.txt` l. 34, 38
- Lecture des rubriques : Même issue : le dimanche de IIe classe passe avant les Défunts (n. 16b), reportés au lundi (n. 96b).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Dimanche gardé, Défunts le 3
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (4)
  - Dates : 2025-11-02, 2031-11-02, 2036-11-02, 2042-11-02
- `disagreesOn` : `null`
- Notes : Transfert T9 ; inversion latente n° 6 réglée par lui.

### immaculateOnAdventSunday

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `calendar`
- Question : 8 décembre un dimanche : l'Immaculée Conception l'emporte-t-elle sur le IIe dimanche de l'Avent ?
- Règles citées : CR n. 15
- Comportement de DO : Branche propre : sanctoral.
- Lignes de DO : `hc` l. 494-496
- Lecture des rubriques : Exception écrite au n. 15 (second alinéa).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Immaculée Conception
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (4)
  - Dates : 2024-12-08, 2030-12-08, 2041-12-08, 2047-12-08
- `disagreesOn` : `null`
- Notes : La mémoire du dimanche et les Vêpres relèvent de immaculateConceptionVespers (phase 5).

### ascensionVigilMassRank

- Sorte : `latent`
- Phase : `2`
- Groupe : `calendar`
- Question : Messe : la vigile de l'Ascension (rang 5 dans missa) contre une fête de IIe classe un 11 ou 31 mai, qui l'emporte ?
- Règles citées : CR n. 91
- Comportement de DO : Égalité de rang 5 : le temporal (la vigile) gagne.
- Lignes de DO : `web/www/missa/Latin/Tempora/Pasc5-3.txt`, [Rank]
- Lecture des rubriques : Une fête de IIe classe de l'Église universelle (n° 16) passe avant une vigile de IIe classe (n° 21).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Vigile (temporal à égalité)
  - `feast` : Fête de IIe classe
    - Règles : CR n. 91
- `writtenRubricsOption` : `feast`
- Réglage courant : `feast`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Aucun cas en 2020-2050. De 1583 à 4099 : 109 années (Pâques le 3 avril, vigile le 11 mai : 81 ; le 23 avril, vigile le 31 mai : 28), dont 2067, 2078, 2079, 2089 (test des inversions latentes, lot P10).
- `disagreesOn` : `dates` (0)
  - Dates : aucune
  - Note : Latente : aucun jour en 2020-2050.
- Notes : Inversion latente n° 7.

### saturdayOfficeClass

- Sorte : `display`
- Phase : `2`
- Groupe : `calendar`
- Question : Quelle classe afficher pour l'office de la Vierge le samedi (n. 91, n° 27) ?
- Règles citées : CR n. 91
- Comportement de DO : Rang 1.3 (1.4 pour `07-16sab`), libellé de IVe classe : branche du commun C10 de `rankname`.
- Lignes de DO : `hc` l. 423-443, 2039, 2095-2096
- Lecture des rubriques : Le Code ne la dit pas (n° 27 sous l'en-tête de la IIIe classe dans le tableau). Sans effet sur le nombre de mémoires (n. 111d).
- `readingIsExplicit` : `false`
- Options :
  - `do` : IVe classe (libellé de DO)
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (364)
  - Note : 359 offices posés par l'occurrence (Commune/C10x) et les 5 samedis 16 juillet (Sancti/07-16sab, T8, ex C10), 2020-2050, politique de fidélité. Les 16 juillet ajoutés le 10 décembre 2026 (relecture de P10, second tour) : même branche de rankname (hc l. 2095-2096), même libellé.
- `disagreesOn` : `null`
- Notes : Affichage seulement. La question couvre aussi le 16 juillet un samedi : T8 y place l'office de la Vierge le samedi (`07-16sab`, `ex C10`, avec l'oraison de la fête), et DO lui donne le même libellé, par la même branche de `rankname` ; le moteur lui donne le même numéro du tableau (n° 27). Que cet office soit dit ce jour-là relève de `carmelOnSaturday` ; sa classe, d'ici. Réponses possibles : confirmer le libellé de DO (option do : IVe classe) ; ou afficher la IIIe classe, d'après la place du n° 27 sous l'en-tête de la IIIe classe du tableau de n. 91. Recommandation : confirmer DO jusqu'à la lecture du bréviaire de référence : aucun numéro du Code ne nomme la classe de cet office, seul l'affichage change, et la politique A garde DO là où le Code n'est pas explicite.

### seasonCommemoration

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `calendar`
- Question : Quelles mémoires sont « du temps » (à placer en tête, ou exclues par n. 112c) ?
- Règles citées : CR n. 81 ; CR n. 112c ; CR n. 113
- Comportement de DO : La mémoire du temporal vient en tête quand elle est retenue ; DO ne définit pas la notion.
- Lignes de DO : `hc` l. 516-548
- Lecture des rubriques : Le Code ne la définit pas. Lecture probable : dimanche, féries de l'Avent, du Carême et de la Passion, Quatre-Temps, jours dans l'octave de Noël (supposé). Les grandes litanies n'en sont pas (n. 81).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Comportement de DO
  - `listed-season-days` : Liste lue ci-dessus, à valider
    - Règles : CR n. 113
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (207)
  - Note : Mesuré au lot P11 : 203 jours (Laudes 198, messe 1 203), ceux où deux mémoires candidates au moins sont à ordonner. 207 depuis le lot P13 : le 20 octobre un dimanche (2024, 2030, 2041, 2047), Commune/Propaganda admise à la messe à côté de Tempora/10-DUP, comme chez DO.
- `disagreesOn` : `measured` (0)
  - Note : Mesuré au lot P11 : 0 jour (Laudes et messe 1) ; les deux listes désignent les mêmes mémoires en 2020-2050.
- Notes : Lié à commemorationOrder et christmasOctaveSundayCommemoration. Question au propriétaire : do (comportement de DO) ou listed-season-days (liste lue, supposée). Recommandation : do. Le Code ne définit pas la mémoire « du temps », la liste lue reste supposée, et la politique A garde DO là où le Code n'est pas explicite. Mesure du lot P11 (2020-2050) : 203 jours consultés, 0 de désaccord (voir appliesOn et disagreesOn) ; l'estimation du lot P00 (environ 26 jours) est remplacée.

## Commémoraisons (phase 2)

### missionSundayCollect

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Dimanche des Missions (avant-dernier d'octobre) : comment dire l'oraison pour la Propagation de la foi ?
- Règles citées : CR n. 111b ; CR n. 444 ; CR n. 445 ; CR n. 446 ; CR n. 453
- Comportement de DO : Messe seulement. Mémoire de la Propagation (Tempora/10-DUP) les dimanches du 18 au 24 octobre, sans conclusion propre ; perdue le 18 quand S. Luc est inséré d’abord (limite de setcc). Quand le 20 octobre est un dimanche, Transfer/f.txt l. 22 met Commune/Propaganda à la place du sanctoral du 20 : messe du dimanche, mémoire de Commune/Propaganda (vérifié : 2024, 2030, 2041, 2047 ; jamais gagnant).
- Lignes de DO : `pr` l. 324, 445-457 ; `Transfer/f.txt` l. 22
- Lecture des rubriques : Oraison pour la Propagation de la foi jointe sous une seule conclusion à celle de la messe, chaque avant-dernier dimanche d’octobre (n. 453), comptée avec elle (n. 446) : une mémoire reste admise (n. 111b). L’exception des n° 1, 2, 3 et 8 de n. 91 ne joue jamais ce dimanche.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Comportement de DO
  - `sub-unica` : Oraison jointe sub unica chaque dimanche des Missions
    - Règles : CR n. 453
- `writtenRubricsOption` : `sub-unica`
- Réglage courant : `sub-unica`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (31)
  - Dates : 2020-10-18, 2021-10-24, 2022-10-23, 2023-10-22, 2024-10-20, 2025-10-19, 2026-10-18, 2027-10-24,
    2028-10-22, 2029-10-21, 2030-10-20, 2031-10-19, 2032-10-24, 2033-10-23, 2034-10-22, 2035-10-21,
    2036-10-19, 2037-10-18, 2038-10-24, 2039-10-23, 2040-10-21, 2041-10-20, 2042-10-19, 2043-10-18,
    2044-10-23, 2045-10-22, 2046-10-21, 2047-10-20, 2048-10-18, 2049-10-24, 2050-10-23
- `disagreesOn` : `dates` (31)
  - Dates : 2020-10-18, 2021-10-24, 2022-10-23, 2023-10-22, 2024-10-20, 2025-10-19, 2026-10-18, 2027-10-24,
    2028-10-22, 2029-10-21, 2030-10-20, 2031-10-19, 2032-10-24, 2033-10-23, 2034-10-22, 2035-10-21,
    2036-10-19, 2037-10-18, 2038-10-24, 2039-10-23, 2040-10-21, 2041-10-20, 2042-10-19, 2043-10-18,
    2044-10-23, 2045-10-22, 2046-10-21, 2047-10-20, 2048-10-18, 2049-10-24, 2050-10-23
  - Note : Chaque dimanche du 18 au 24 octobre (avant-dernier dimanche d’octobre).
- Notes : Jours notables : oraison perdue le 18 (2020, 2026, 2037, 2043, 2048) ; mémoire de Commune/Propaganda le 20 (2024, 2030, 2041, 2047). Transfert T17. Incohérence des données de DO (f.txt seul). Deux questions ouvertes sur l'option sub-unica (relecture de P13, 11 décembre 2026 ; ADR 0008, « Points laissés au propriétaire » ; docs/messe.md, règle 7). (1) Forme : la composition joint l'oraison de la Propagation (Tempora/10-DUP, [Commemoratio <type>]) juste après l'oraison du jour, sans « _ » ni $Oremus, titre « !Pro fidei propagatione » gardé ; la conclusion de la Propagation conclut les deux (chemin sub unica de DO d'avant 1960, `pr` l. 218-238, 263-264 et 765-791). Les n. 444 à 446 disent « sous une seule conclusion » sans décrire la forme. Réponses possibles : (a) garder la forme codée ; (b) prendre la forme que DO donne à l'autre oraison sub unica de 1960, celle du pape (n. 449 ; `pr` l. 249-255 : « _ » et un titre avant l'oraison jointe) ; le texte des oraisons ne change pas. Recommandation : (a), forme de DO pour cette oraison même. (2) Couronnement réglé (papalCoronationAnniversary, option configured) un dimanche des Missions : deux oraisons à joindre sub unica (n. 449 et 453), n. 445 n'en admet qu'une. Second tour de la relecture de P13 (11 décembre 2026) : la question devient l'entrée coronationOnMissionSunday (point de décision, réglé sur do : oraison du pape jointe, Propagation dite en mémoire ; recommandation : coronation-only, Propagation omise). Le comportement du premier tour (trois oraisons sous la seule conclusion de celle du pape, contraire à n. 445) est retiré.

### rogationsGreaterLitanies

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Grandes litanies (25 avril) quand la messe de S. Marc n'est pas dite : faut-il la mémoire des Rogations ?
- Règles citées : CR n. 80 ; CR n. 81 ; CR n. 108f ; CR n. 111a ; CR n. 111b
- Comportement de DO : « Pro rogationibus » n'existe que dans le fichier de S. Marc : dit seulement quand Sancti/04-25 gagne la messe.
- Lignes de DO : `web/www/missa/Latin/Sancti/04-25.txt` l. 28, 56, 68 ; `pr` l. 323
- Lecture des rubriques : Mémoire privilégiée à la messe, même un dimanche ou quand S. Marc est empêché ; mardi de Pâques si les litanies sont transférées.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Seulement si S. Marc est dit
  - `privileged` : Mémoire privilégiée chaque fois
    - Règles : CR n. 108f
- `writtenRubricsOption` : `privileged`
- Réglage courant : `privileged`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Chaque 25 avril (mardi de Pâques si Pâques ou le lundi de Pâques tombe le 25).
- `disagreesOn` : `dates` (8)
  - Dates : 2021-04-25, 2025-04-25, 2027-04-25, 2030-04-25, 2032-04-25, 2038-04-27, 2041-04-25, 2049-04-25
- Notes : 23 des 51 jours où Laudes et messe 1 diffèrent (messe seulement). Option `privileged` telle que codée au lot P11 : mémoire seule aux jours de IIe classe et plus (les 8 jours de désaccord sont tous de rang 5 à 7) ; aux jours de IIIe et IVe classe, en tête des autres mémoires (ordre supposé, CR n. 113, aucun cas en 2020-2050 : les 23 autres jours, S. Marc gagne et sa messe inclut la mémoire). À valider avec la décision.

### papalCoronationAnniversary

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Oraison pour l’anniversaire du couronnement du pape : chaque 18 mai, sans regarder le jour (DO), ou selon n. 449-450 (date de l’anniversaire du pape régnant ; empêchement et renvoi) ? Et le jour du renvoi : premier jour suivant qui n’est pas aux n° 1, 2, 3 ou 8 (n. 450 à la lettre), ou premier jour suivant qui n’est pas de Ire classe (n. 363b, auquel n. 450 renvoie) ?
- Règles citées : CR n. 449 ; CR n. 450 ; CR n. 91 ; CR n. 363 ; CR n. 364
- Comportement de DO : Chaque 18 mai (date écrite dans check_coronatio), sans aucun test du jour ; oraison sub unica avant les commémoraisons, hors setcc. Dite aussi les 18 mai qui sont l’Ascension (2023, 2034, 2045 ; vérifié par l’oracle). Nom du pape : réglage « Pope » de DO ($pope ; missa.setup l. 2, défaut « Leone,Leo », chargé par missa.pl l. 102-111), décliné par replaceNpb (pr l. 814-831) : « Leonem » dans l’oraison, « Leone » au canon (pr l. 49) ; « N. » seulement si le réglage est vide. L’oracle tourne sans ce réglage ($pope vide) : il rend « N. », qui n’est donc pas le rendu par défaut de DO (relecture de P12, second tour).
- Lignes de DO : `Dir` l. 295-299 ; `pr` l. 249-255, 814-831 ; `Mi` l. 102-111
- Lecture des rubriques : Le jour du couronnement du pape régnant et son anniversaire (date et nom variables), à toutes les messes sauf celles des défunts, sub unica (n. 449). Omise si le jour est un des n° 1, 2, 3 ou 8 du tableau (n. 91 ; n. 449 renvoie à n. 363) ; renvoyée alors (n. 450). Jour du renvoi, deux lectures : (a) le premier jour suivant qui n’est pas « ainsi empêché » (n. 450 à la lettre : ni n° 1, 2, 3 ou 8) ; (b) le premier jour suivant qui n’est pas de Ire classe, comme la messe votive conventuelle (n. 450 : « de la même manière » ; n. 364 : l’oraison suit le renvoi de cette messe ; n. 363b). Elles diffèrent dès qu’un jour qui suit l’empêchement est de Ire classe sans être aux n° 1, 2, 3 ou 8 : l’oraison va à ce jour sous (a), au premier jour suivant hors de la Ire classe sous (b) (Triduum et Pâques : lundi de Pâques ou lundi après le dimanche in Albis ; Pentecôte : lundi de Pentecôte ou lundi après la Trinité ; Christ-Roi un 31 octobre : 1er ou 3 novembre). Empêchement perpétuel (n. 363a) : nouvelle date fixe, que donne le réglage. En 2020-2050, le 18 mai tombe 3 fois à l’Ascension (n° 3) : 2023, 2034, 2045 ; renvoi au 19 mai sous les deux lectures. Pas d’autre empêchement un 18 mai.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Chaque 18 mai, sans test du jour ; nom du réglage, « N. » sans lui
  - `may-18-with-impediments` : 18 mai (date de DO) ; empêchement des n° 1, 2, 3, 8 et renvoi au premier jour suivant qui n’est pas aux n° 1, 2, 3 ou 8 (lecture a) ; nom du réglage, « N. » sans lui
    - Règles : CR n. 449 ; CR n. 450
  - `configured` : Date et nom fournis par réglage, omise sans réglage ; empêchement et renvoi comme ci-dessus
    - Règles : CR n. 449 ; CR n. 450
- `writtenRubricsOption` : `configured`
- Réglage courant : `configured`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (34)
  - Dates : 2020-05-18, 2021-05-18, 2022-05-18, 2023-05-18, 2023-05-19, 2024-05-18, 2025-05-18, 2026-05-18,
    2027-05-18, 2028-05-18, 2029-05-18, 2030-05-18, 2031-05-18, 2032-05-18, 2033-05-18, 2034-05-18,
    2034-05-19, 2035-05-18, 2036-05-18, 2037-05-18, 2038-05-18, 2039-05-18, 2040-05-18, 2041-05-18,
    2042-05-18, 2043-05-18, 2044-05-18, 2045-05-18, 2045-05-19, 2046-05-18, 2047-05-18, 2048-05-18,
    2049-05-18, 2050-05-18
  - Note : Consultée quand une option dit l’oraison : chaque 18 mai (DO), et le 19 mai 2023, 2034, 2045 (renvoi de n. 450 sous may-18-with-impediments).
- `disagreesOn` : `dates` (34)
  - Dates : 2020-05-18, 2021-05-18, 2022-05-18, 2023-05-18, 2023-05-19, 2024-05-18, 2025-05-18, 2026-05-18,
    2027-05-18, 2028-05-18, 2029-05-18, 2030-05-18, 2031-05-18, 2032-05-18, 2033-05-18, 2034-05-18,
    2034-05-19, 2035-05-18, 2036-05-18, 2037-05-18, 2038-05-18, 2039-05-18, 2040-05-18, 2041-05-18,
    2042-05-18, 2043-05-18, 2044-05-18, 2045-05-18, 2045-05-19, 2046-05-18, 2047-05-18, 2048-05-18,
    2049-05-18, 2050-05-18
  - Note : Chaque 18 mai (option configured sans réglage : omise ; DO : dite) ; 19 mai 2023, 2034, 2045 (renvoi de n. 450 sous may-18-with-impediments).
- Notes : Tests dans les deux sens : 2023-05-18 (DO : oraison ; may-18-with-impediments : aucune) et 2023-05-19 (DO : aucune ; may-18-with-impediments : oraison). Ligne morte C05-18=Votive/Coronatio de Generale.txt sans rapport (clé jamais lue). Question au propriétaire (relecture de P12, 11 décembre 2026) : jour du renvoi, lecture (a) ou (b) (voir la lecture des rubriques) ? Recommandation : (b). N. 449 renvoie à n. 363 pour l’empêchement, n. 450 au renvoi de la messe conventuelle (n. 364), et n. 364 lie le renvoi de l’oraison à celui de cette messe ; n. 363b est la seule règle du Code qui nomme le jour d’un renvoi accidentel. « Ainsi empêché » (n. 450) se lirait alors comme un raccourci. À relire sur l’édition latine (Q-E1). Le réglage provisoire (configured) suit la lecture (a), codée au lot P12 ; la lecture (b) n’est pas codée : elle deviendra une option si elle est retenue. Sous (b), le renvoi peut aller jusqu’à 13 jours après l’anniversaire empêché, mesuré sur tout le domaine du moteur (1583-4099, politiques current et divinum-officium ; second tour de la relecture de P12) : Jeudi saint 22 mars 2035 ou 2046 (Pâques le 25 mars), renvoi au 4 avril, l’Annonciation et S. Joseph étant renvoyées aux lundi et mardi après le dimanche in Albis (n° 11) ; plus longue suite de jours de Ire classe : 17 (du dimanche des Rameaux au mardi après le dimanche in Albis, par exemple en 1595). La lecture (b) se coderait par une recherche vers l’avant sans fenêtre fixe, ou avec une fenêtre d’au moins 13 jours. readingIsExplicit reste vrai pour la question posée face à DO (date et nom du pape régnant, empêchement, existence du renvoi : explicites) ; seul le jour du renvoi ne l’est pas, et il est posé ici. Aucun jour de 2020-2050 ne sépare (a) et (b) sous les réglages par défaut : configured n’a pas de date, et le 18 mai à l’Ascension donne le 19 mai sous les deux. Exemples (mesurés par la relecture de P12) : avec une date réglée au 20 avril, Pâques le 20 avril (2025, 2087, 2098) renvoie l’oraison au lundi de Pâques sous (a), après le dimanche in Albis sous (b) ; sous may-18-with-impediments, la Pentecôte un 18 mai (36 fois de 1583 à 2600, aucune en 2020-2050) la renvoie au lundi de Pentecôte sous (a), après la Trinité sous (b). Autres jours qui les séparent, avec une date réglée, en 2020-2050 (mesurés sur la base publique, second tour de la relecture de P12) : Christ-Roi le 31 octobre 2021, 2027 et 2032 : (a) 1er novembre (Toussaint, n° 11), (b) 3 novembre (Défunts le 2, n° 8) ; Sacré-Cœur le 23 juin 2028 : (a) 24 juin (S. Jean-Baptiste, n° 11), (b) 25 juin ; Sacré-Cœur le 28 juin 2030 : (a) 29 juin (S. Pierre et S. Paul, n° 11), (b) 30 juin. Nom du pape (second tour de la relecture de P12, puis relecture de P13) : sous chaque option, celui du réglage popeName, comme le réglage « Pope » de DO (quelle que soit la date) ; « N. » sans réglage, comme l’oracle. Le défaut de DO (réglage « Pope » à « Leone,Leo », d’où « Leonem » dans l’oraison) n’est pas repris : le nom du pape régnant est un réglage, pas une donnée du moteur. Écart au rendu par défaut de DO noté (docs/messe.md, « Couronnement ») ; la clé comparée coronatio ne porte que « dite » ou « omise ». Depuis le lot P13, les clés des propres Oratio, Secreta et Postcommunio comparent aussi le « N. » de l’oraison jointe ; le moteur le rend sans popeName, comme l’oracle : la passe de fidélité ne voit donc pas cet écart (tools/reference/README.md, « Réglages de DO absents de l’oracle »). Relecture de P13 (11 décembre 2026) : le nom du pape se donne sous deux formes (accusatif pour l'oraison du couronnement, ablatif pour le canon), mises telles quelles ; le moteur ne décline aucun nom (décision technique, ADR 0008, section 6.4 ; docs/messe.md, « Noms du pape et de l'évêque »). Second tour : le nom est un réglage à part (popeName, comme bishopName pour l'évêque), sans date, car le canon le dit chaque jour ; sous configured, le réglage papalCoronation ne donne que le jour (mois, jour). Le propriétaire saisira le jour et les deux formes de chaque nom. Couronnement réglé un dimanche des Missions sous l'option sub-unica de missionSundayCollect : entrée coronationOnMissionSunday (CR n. 444, 445, 449, 453). Anniversaire un 29 février (relecture de P12, écrit ici le 23 décembre 2026 ; question ouverte, rien n'est tranché) : n. 449 demande l'oraison au jour anniversaire et ne dit pas où il tombe les années communes. Réponses possibles : le 28 février, le 1er mars, ou les seules années bissextiles. Indice, pas une règle : les années bissextiles, les fêtes d'après le 23 février sont dites un jour plus tard (S. Matthias le 25, S. Gabriel le 28), et le 29 février prend la clé 02-28 du sanctoral, vide en 1960 (leapYearFeasts ; CAL, février ; TAB). En attendant, le réglage papalCoronation refuse cette date (erreur, jamais une oraison omise sans le dire). Recommandation : garder ce refus tant qu'aucun pape régnant n'a été couronné un 29 février. Sans effet sur 2020-2050 : aucune date n'est réglée.

### coronationOnMissionSunday

- Sorte : `latent`
- Phase : `2`
- Groupe : `commemorations`
- Question : Anniversaire du couronnement un dimanche des Missions, sous l'option sub-unica de missionSundayCollect : deux oraisons à joindre sub unica (n. 449 et 453). Laquelle garder, et que devient l'autre ?
- Règles citées : CR n. 444 ; CR n. 445 ; CR n. 449 ; CR n. 453
- Comportement de DO : Oraison du pape jointe à celle du jour (« _ », $Papa, conclusions de l'oraison du jour ôtées) ; Propagation de la foi dite à part, en mémoire (code 10 de setcc), avec sa conclusion. DO n'a pas l'option sub-unica : c'est sa seule forme.
- Lignes de DO : `pr` l. 236-255, 311-324
- Lecture des rubriques : Une seule oraison jointe sous la conclusion de celle de la messe (n. 445) ; s'il y en a plusieurs, une seule est gardée selon l'ordre de n. 444, les autres omises. Le c) de n. 444 cite n. 449 avant n. 453, sans dire si cet ordre départage (à vérifier).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Oraison du pape jointe, Propagation dite en mémoire (forme de DO)
  - `coronation-only` : Oraison du pape jointe, Propagation omise
    - Règles : CR n. 444 ; CR n. 445
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Consultée seulement si l'oraison du couronnement est dite un dimanche des Missions sous sub-unica : un jour réglé du 18 au 24 octobre (option configured). Aucun cas en 2020-2050 : le 18 mai de DO n'est jamais un dimanche des Missions, et l'option configured omet l'oraison sans réglage.
- `disagreesOn` : `dates` (0)
  - Dates : aucune
  - Note : Latente : aucun jour en 2020-2050.
- Notes : Relecture de P13, second tour (11 décembre 2026) : la question 2 des notes de missionSundayCollect devient cette entrée. Avant elle, la composition appliquait les deux options telles quelles : l'oraison du jour, la Propagation, puis l'oraison du pape, trois oraisons sous la seule conclusion de la dernière (contraire à n. 445, et ni DO ni une lecture). Le plan décide maintenant la forme de la Propagation (`PlannedMass.propagation`, étape mass.coronation-mission-sunday) avant les mémoires : option do, la Propagation entre dans la liste comme sous l'option do de missionSundayCollect ; option coronation-only, elle n'est pas dite. Le 20 octobre un dimanche, la ligne T17 (Commune/Propaganda) n'est pas reprise : la table des transferts reste celle de sub-unica. Question au propriétaire : do (forme de DO) ou coronation-only (n. 445 et ordre de n. 444c). Recommandation : coronation-only, si l'ordre de n. 444c départage ; DO joint aussi l'oraison du pape, et ne joint jamais la Propagation en 1960. Tests : coronationOnMissionSunday.test.ts (plan, deux options) et orations.test.ts (composition, deux options).

### commemorationOrder

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Dans quel ordre dire plusieurs commémoraisons ?
- Règles citées : CR n. 113 ; CR n. 114
- Comportement de DO : Messe : clés de setcc (dimanche 10, saint 30 + 8 − rang, octave 40, férie majeure 50, vigile 60, simple 80, Propagation 99 ; Comkey=), tri en chaînes. Laudes : 10000 − rang × 1000 + indice.
- Lignes de DO : `pr` l. 379-431 ; `or` l. 591-601
- Lecture des rubriques : Mémoire du temps d'abord, puis l'ordre du tableau des préséances ; l'excédent est omis (n. 113-114).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Clés de DO
  - `precedence-table` : Mémoire du temps, puis ordre de n. 91 ; à égalité, clés de DO du domaine
    - Règles : CR n. 113
- `writtenRubricsOption` : `precedence-table`
- Réglage courant : `precedence-table`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (207)
  - Note : Mesuré au lot P11 : 203 jours (Laudes 198, messe 1 203), ceux où deux mémoires candidates au moins sont à ordonner. 207 depuis le lot P13 : le 20 octobre un dimanche (2024, 2030, 2041, 2047), Commune/Propaganda admise à la messe à côté de Tempora/10-DUP, comme chez DO.
- `disagreesOn` : `measured` (0)
  - Note : Mesuré au lot P11 : 0 jour (Laudes et messe 1) ; l'ordre de DO et celui de n. 113 coïncident en 2020-2050.
- Notes : Correction : la règle est n. 113-114, pas n. 109 (absent de la traduction). Égalité de n. 91 (relecture de P11, second tour) : sous precedence-table, deux mémoires de même numéro gardent l'ordre des clés de DO, qui diffère d'un domaine à l'autre ; avec le plafond two de commemorationCountLowerClasses, Laudes et la messe omettent alors des mémoires différentes. Mesuré sur 1900-2300 (politique current, Laudes et messe 1) : 6 jours, tous des 14 avril, vendredi de la Passion (1905, 1916, 2000, 2079, 2152, 2220), aucun en 2020-2050. Laudes gardent Sancti/04-14 et Sancti/04-14t (clés 7002, 8903), la messe Sancti/04-14 et les Sept Douleurs, Tempora/Quad5-5Feria#Commemoratio (clés 3600, 5002) ; sous la politique de fidélité, les trois sont dites aux deux. Question au propriétaire : (1) clés de DO de chaque domaine (réglage courant) ou (2) un même départage aux deux domaines (l'ordre de l'office, par exemple). Recommandation : (1) ; aucune règle citée ici ne règle l'égalité (à vérifier), et la politique A garde DO là où le Code n'est pas explicite. Réglage inchangé en attendant. Test avec base : commemoration-days.test.ts (14 avril 2079, deux politiques).

### commemorationCountLowerClasses

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Jours de IIIe et IVe classe : combien de commémoraisons au plus, deux ou trois ?
- Règles citées : CR n. 111d
- Comportement de DO : Plafond de 3 à la messe ; pas de limite codée à l'office pour ces classes.
- Lignes de DO : `pr` l. 400
- Lecture des rubriques : Deux au plus (n. 111d).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Plafond 3
  - `two` : Plafond 2
    - Règles : CR n. 111d
- `writtenRubricsOption` : `two`
- Réglage courant : `two`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Jamais 3 observées en 2020-2050 (Laudes et messe 1).
- `disagreesOn` : `measured` (0)
  - Note : Jamais 3 mémoires observées (Laudes, messe 1) : 0 attendu.
- Notes : Hors de 2020-2050 (relecture de P11, second tour) : trois mémoires aux deux domaines les 14 avril, vendredi de la Passion (1905, 1916, 2000, 2079, 2152, 2220). Sous two, Laudes et la messe n'omettent pas la même : l'égalité de n. 91 est départagée par les clés de DO de chaque domaine (voir commemorationOrder, question au propriétaire). appliesOn et disagreesOn restent mesurés sur 2020-2050.

### massCommemorationLimitChoice

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Jour de IIe classe à la messe, une seule mémoire admise : laquelle garder, et la limite vaut-elle aussi du 25 au 31 décembre ?
- Règles citées : CR n. 111b ; CR n. 111c ; CR n. 113
- Comportement de DO : La première insérée reste ; du 25 au 31 décembre, aucune limite (nooctnat), trois mémoires au plus (pr l. 400).
- Lignes de DO : `pr` l. 391-399 ; `hc` l. 2295-2297
- Lecture des rubriques : La première selon l'ordre de n. 113 (comme l'office), du 25 au 31 décembre aussi : n. 111c n'excepte pas l'octave de Noël (n. 109 absent de la traduction, à vérifier).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Première insérée ; pas de limite du 25 au 31 décembre
  - `first-by-order` : Première selon n. 113, octave de Noël comprise
    - Règles : CR n. 111c ; CR n. 113
- `writtenRubricsOption` : `first-by-order`
- Réglage courant : `first-by-order`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (73)
  - Note : Mesuré au lot P11 : 69 jours (messe 1), ceux de IIe classe ou plus à deux candidates au moins ; 73 depuis le lot P13 (20 octobre un dimanche, Commune/Propaganda admise). Consultée aussi du 25 au 31 décembre depuis la relecture de P11 : aucun de ces jours n'a deux candidates en 2020-2050.
- `disagreesOn` : `measured` (0)
  - Note : Mesuré au lot P11 : 0 jour (messe 1) ; la première insérée est aussi la première selon l'ordre.
- Notes : Relecture de P11 (10 décembre 2026) : la dispense de l'octave de Noël (nooctnat) était codée sous les deux options sans être écrite ; elle n'est plus gardée que sous do. L'office ne l'a pas chez DO (or l. 591-601). Sans effet en 2020-2050 (aucun jour de l'octave n'a deux mémoires candidates à la messe ; 2020-2200 sous current, mesure de la relecture). À valider avec la décision.

### secretPostcommunionCommemorations

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `commemorations`
- Question : Secrète et postcommunion : quand une mémoire de la collecte n'a pas de texte pour cette oraison, faut-il dire une autre mémoire à sa place (DO), ou les mêmes mémoires qu'à la collecte ?
- Règles citées : CR n. 480 ; CR n. 505
- Comportement de DO : La liste est refaite pour chaque oraison : getcommemoratio($commemo, $type) cherche le texte de cette oraison (propre, commun, avec le suffixe « p » au temps pascal pour un commun C<n>), setcc n'insère que si le texte existe, et la limite de 1960 (une mémoire au jour de IIe classe) se compte pour chaque oraison. Une mémoire sans secrète laisse donc la place à la suivante, ou n'est pas dite à la secrète. En 2020-2050 : aucune mémoire à la secrète ni à la postcommunion de la vigile de l'Ascension le 20 mai 2020 et les 17 mai 2023, 2034, 2045 (S. Bernardin, S. Pascal Baylon : commun C5p absent) ; hors de cette fenêtre, Ss. Gordien et Épimaque à la place de S. Antonin le 10 mai 1961, 1972, 2051, 2056.
- Lignes de DO : `pr` l. 286-344, 379-410, 511-565
- Lecture des rubriques : Autant de secrètes et de postcommunions que de collectes, dans le même ordre (n. 480, 505). Le Code ne prévoit pas une mémoire sans secrète ni postcommunion : le cas vient d'un texte que DO ne trouve pas (commun pascal Commune/C4p ou C5p, absent).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Liste refaite pour chaque oraison : mémoire sans texte passée, une autre peut prendre sa place
  - `same-as-collect` : Mêmes mémoires qu'à la collecte, texte absent marqué absent
    - Règles : CR n. 480 ; CR n. 505
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (4)
  - Note : Consultée quand la liste de la secrète ou de la postcommunion diffère de celle de la collecte (relecture de P13, second tour) : 4 jours en 2020-2050, messe 1, sous les trois politiques (mesuré, test avec base), ceux de disagreesOn. Hors de cette fenêtre, en plus : le 10 mai 1961, 1972, 2051 et 2056 (Pâques le 2 avril, vigile de l'Ascension), où une autre mémoire prend la place.
- `disagreesOn` : `dates` (4)
  - Dates : 2020-05-20, 2023-05-17, 2034-05-17, 2045-05-17
  - Note : Mesuré (relecture de P13, second tour) : vigile de l'Ascension un 20 mai (S. Bernardin, Sancti/05-20) ou un 17 mai (S. Pascal Baylon, Sancti/05-17), communs C5 sans secrète ni postcommunion propres. DO ne dit aucune mémoire à la secrète ni à la postcommunion ; same-as-collect dit celle de la collecte, texte marqué absent.
- Notes : Relecture de P13, second tour (11 décembre 2026). Les quatre jours hors de 2020-2050 relevés par la relecture (oracle de DO, 1960-1985 et 2051-2075) : S. Antonin (Sancti/05-10, vide C4) est la mémoire de la collecte ; il n'a ni secrète ni postcommunion propres, et DO les cherche dans Commune/C4p, qui n'existe pas (l'office n'ajoute « p » qu'aux communs C1 à C3). DO dit donc Ss. Gordien et Épimaque (Sancti/05-10o) à la secrète et à la postcommunion. Le même défaut de texte touche quatre jours de 2020-2050 (disagreesOn), sans autre mémoire pour prendre la place : DO n'y dit aucune mémoire à la secrète ni à la postcommunion, et l'ancien code de Vigilia, qui passait sans le dire une mémoire sans texte, rendait le même texte (d'où 0 écart avant cette entrée). L'entrée est donc un désaccord, pas une latente (correction faite pendant la relecture). Avant elle, Vigilia reprenait la liste de la collecte et passait S. Antonin sans le dire : ni DO, ni n. 480. Lecture tenue pour non explicite : n. 480 et 505 fixent le nombre et l'ordre, mais aucune des deux options codées ne dit la secrète de la mémoire (le texte que DO cherche manque) ; dire celle du commun non pascal est un choix de texte. Code : la composition refait la liste de chaque oraison avec les réglages du plan (mass/oration-commemorations.ts) ; si elle diffère de celle de la collecte, ce point de décision la choisit, tracé au carnet de la composition (étape commemorations.mass-oration-list). Question au propriétaire : do (forme de DO) ou same-as-collect (n. 480 et 505 ; la secrète absente s'affiche absente). Recommandation : same-as-collect. Troisième lecture possible, non codée : lire la secrète et la postcommunion de la mémoire dans le commun non pascal (Commune/C4, C5) quand le commun pascal manque ; c'est un choix de texte, à faire avec les relecteurs. Tests : secretPostcommunionCommemorations.test.ts (sans base, 10 mai 2051) et compose-mass.test.ts de liturgy-cli (avec base).

## Messe (phase 2)

### credoSecondClassFeasts

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Credo aux fêtes de IIe classe du sanctoral ?
- Règles citées : CR n. 475a ; CR n. 475c ; CR n. 475d ; CR n. 475e ; CR n. 476b
- Comportement de DO : Credo à toute fête de IIe classe du sanctoral sans « CredoDA » ni « no Credo ».
- Lignes de DO : `pr` l. 983-1021
- Lecture des rubriques : Pas de Credo aux fêtes de IIe classe (n. 476b), sauf fêtes du Seigneur et de la Vierge (n. 475c), apôtres et évangélistes, Chaire de S. Pierre, S. Barnabé (n. 475e). Le Credo reste dû le dimanche (n. 475a) et pendant les octaves de Noël, de Pâques et de la Pentecôte, même aux fêtes qui y tombent (n. 475d) : S. Étienne (26 décembre) et les Saints Innocents (28 décembre) le gardent. Relu le 4 décembre 2026 ; n. 475a et 475d ajoutés le 9 décembre 2026.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Credo
  - `listed-feasts-only` : Credo seulement aux fêtes listées, le dimanche et dans les octaves de Noël, de Pâques et de la Pentecôte
    - Règles : CR n. 475a ; CR n. 475c ; CR n. 475d ; CR n. 475e ; CR n. 476b
- `writtenRubricsOption` : `listed-feasts-only`
- Réglage courant : `listed-feasts-only`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (772)
  - Note : Fêtes de IIe classe du sanctoral, hors vigiles, à chaque messe où elles sont dites ; exemple 2026-08-10.
- `disagreesOn` : `measured` (27)
  - Note : S. Laurent (10 août) en semaine, seule fête de IIe classe hors de n. 475c et 475e où DO dit le Credo en 2020-2050 (S. Anne et S. Joachim : pas de Credo chez DO) ; exemple 2026-08-10.
- Notes : Corrigé le 9 décembre 2026 (relecture de P00) : sans n. 475d, l'option écrite ôtait le Credo les 26 et 28 décembre, contre DO (Credo ces jours-là de 2020 à 2050, sortie des prototypes) et contre le Code. Test au lot P12 : Credo le 26 et le 28 décembre sous les deux options.

### credoThirdClassMarianFeasts

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Credo aux fêtes de la Vierge de IIIe classe (11 février, 12 septembre) ?
- Règles citées : CR n. 476d
- Comportement de DO : Credo, par la règle Credo et le commun C11.
- Lignes de DO : `pr` l. 983-1021
- Lecture des rubriques : Pas de Credo aux fêtes de IIIe classe (n. 476d).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Credo
  - `no-credo` : Pas de Credo
    - Règles : CR n. 476d
- `writtenRubricsOption` : `no-credo`
- Réglage courant : `no-credo`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (50)
  - Note : Chaque 11 février et 12 septembre où la fête est dite.
- `disagreesOn` : `measured` (50)
  - Note : 11 février et 12 septembre quand la fête est dite.
- Notes : —

### adventPreface

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Préface « de Adventu » à toutes les messes de l'Avent ?
- Règles citées : CR n. 482 ; CR n. 494b ; CR n. 498
- Comportement de DO : [Adv] : commune, Trinité le dimanche, puis « (sed rubrica 196) @:Adv_ » : préface de l'Avent partout en 1960.
- Lignes de DO : `web/www/missa/Latin/Ordo/Prefationes.txt` l. 1-10
- Lecture des rubriques : Le missel de 1962 n'a pas de préface de l'Avent : Trinité le dimanche, commune en semaine.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Préface de l'Avent
  - `trinity-or-common` : Trinité le dimanche, commune en semaine
    - Règles : CR n. 494b
- `writtenRubricsOption` : `trinity-or-common`
- Réglage courant : `trinity-or-common`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (708)
  - Note : Tous les jours de l'Avent sans préface propre.
- `disagreesOn` : `measured` (708)
  - Note : Jours de l’Avent sans préface propre.
- Notes : —

### dataPrefaces

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Préfaces données par [Rule] (Sacramento, Baptista, Dedicatio) : à garder en 1960 ?
- Règles citées : CR n. 484-499
- Comportement de DO : Prefatio= de [Rule] : Fête-Dieu (Sacramento), 24 juin (Baptista), 9 et 18 novembre (Dedicatio).
- Lignes de DO : `pr` l. 1088-1135
- Lecture des rubriques : Lecture à préciser : ces préfaces ne figurent pas au missel universel de 1962 (supposé).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Préfaces des données
  - `ignore-data-prefaces` : Prefatio= ignoré, ordre de DO sans lui (lecture à préciser)
    - Règles : CR n. 484-499
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (120)
  - Note : Fête-Dieu, 24 juin, 9 et 18 novembre.
- `disagreesOn` : `measured` (120)
  - Note : Fête-Dieu, 24 juin, 9 et 18 novembre quand la fête est dite.
- Notes : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (préfaces des données) ou ignore-data-prefaces. Recommandation : do jusqu'à la lecture du missel de référence. Que ces préfaces manquent au missel universel de 1962 reste supposé, et la politique A garde DO là où le Code n'est pas explicite.

### prefaceFromCommemoration

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Si le formulaire du jour n'a pas de préface propre, prend-on celle d'une commémoraison ?
- Règles citées : CR n. 483
- Comportement de DO : Oui : préface de la première commémoraison qui en a une.
- Lignes de DO : `pr` l. 1094-1105
- Lecture des rubriques : Aucune commémoraison n’apporte sa préface propre (n. 483). Relu le 4 décembre 2026.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Préface de la commémoraison
  - `never` : Jamais
    - Règles : CR n. 483
- `writtenRubricsOption` : `never`
- Réglage courant : `never`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (65)
  - Note : Jours où une mémoire a une préface propre et la messe aucune : 16 juillet, 24 septembre en férie… ; aussi la Toussaint et S. Michel un dimanche (mémoire du dimanche, Prefatio=Trinitate), où les options s’accordent.
- `disagreesOn` : `measured` (56)
  - Note : Exemples : 16 juillet, 24 septembre en férie.
- Notes : —

### firstClassFeastOnSundayPreface

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Fête de Ire classe sans préface propre un dimanche : préface de la Trinité ou commune ?
- Règles citées : CR n. 482 ; CR n. 494b ; CR n. 498
- Comportement de DO : Branche « dimanche » de prefatio : Trinité.
- Lignes de DO : `pr` l. 1088-1135
- Lecture des rubriques : Lecture à préciser : la préface du dimanche n'appartient qu'à la messe du dimanche.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Trinité
  - `common` : Commune (lecture à préciser)
    - Règles : CR n. 494b
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (9)
  - Note : Toussaint (5 jours) et S. Michel (4) un dimanche ; exemple 2026-11-01. Sous current, aussi la vigile de Noël un dimanche (4 jours : la préface de l’Avent ôtée, la branche du dimanche est atteinte).
- `disagreesOn` : `measured` (9)
  - Note : Mêmes jours ; exemple 2026-11-01.
- Notes : Autre option = lecture mécanique, marquée à préciser. Question au propriétaire : do (Trinité) ou common (préface commune). Recommandation : do. N. 494b donne la préface de la Trinité comme préface du temps « aux dimanches » de IIe classe, sans dire si cela vaut pour le jour ou pour la seule messe du dimanche ; la lecture common reste à préciser, et la politique A garde DO là où le Code n'est pas explicite.

### saturdayOfOurLadyChristmastidePreface

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Messe de la Vierge le samedi du 2 au 11 janvier : préface de la Vierge, ou de Noël du 2 au 5 janvier ?
- Règles citées : CR n. 482 ; CR n. 484b ; CR n. 485b ; CR n. 495
- Comportement de DO : Préface de la Vierge.
- Lignes de DO : `pr` l. 1088-1135
- Lecture des rubriques : Une messe à préface propre la garde (n. 482) ; la messe de la Vierge a la sienne (n. 495). Du 7 au 13 janvier, la préface de l’Épiphanie n’est que « du temps » (n. 485b) : elle ne prime pas sur une préface propre, comme DO. Du 2 au 5 janvier, n. 484b dit la préface de Noël « du temps » dans l’octave même aux messes à préface propre, « et du 2 au 5 janvier » : la portée de cette incise est ambiguë.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Vierge
  - `christmas-january-2-5` : Noël du 2 au 5 janvier, Vierge ensuite (lecture large de n. 484b)
    - Règles : CR n. 484b
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (41)
  - Note : Samedis du 2 au 12 janvier où la messe de la Vierge est dite (45 sous current).
- `disagreesOn` : `measured` (18)
  - Note : Samedis du 2 au 5 janvier où la messe de la Vierge est dite.
- Notes : Corrigé le 4 décembre 2026 : l’ancienne option « Noël ou Épiphanie » lisait mal n. 485b pour le 7 au 12 janvier. Question au propriétaire : do (préface de la Vierge) ou christmas-january-2-5. Recommandation : do. N. 482 garde la préface propre d'une messe ; l'exception de n. 484b n'est sûre que dans l'octave, la portée de l'incise « du 2 au 5 janvier » restant ambiguë ; la politique A garde DO là où le Code n'est pas explicite.

### palmSundayLastGospel

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Dimanche des Rameaux : dernier Évangile ?
- Règles citées : CR n. 509 ; CR n. 510c
- Comportement de DO : Pas de dernier Évangile (Quad6-0r : « no Ultima Evangelium »), procession supposée.
- Lignes de DO : `pr` l. 1212-1213
- Lecture des rubriques : Les deux cas sont écrits : messe après la bénédiction et la procession, pas de dernier Évangile (n. 510c, comme DO) ; messe sans procession, dernier Évangile propre (n. 509). Le moteur ne sait pas lequel : le choix du cas montré revient au propriétaire.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Aucun
  - `proper-without-procession` : Dernier Évangile propre (messe sans procession)
    - Règles : CR n. 509
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Chaque dimanche des Rameaux.
- `disagreesOn` : `dates` (31)
  - Dates : 2020-04-05, 2021-03-28, 2022-04-10, 2023-04-02, 2024-03-24, 2025-04-13, 2026-03-29, 2027-03-21,
    2028-04-09, 2029-03-25, 2030-04-14, 2031-04-06, 2032-03-21, 2033-04-10, 2034-04-02, 2035-03-18,
    2036-04-06, 2037-03-29, 2038-04-18, 2039-04-03, 2040-03-25, 2041-04-14, 2042-03-30, 2043-03-22,
    2044-04-10, 2045-04-02, 2046-03-18, 2047-04-07, 2048-03-29, 2049-04-11, 2050-04-03
- Notes : Question au propriétaire : do (aucun, messe après la procession, n. 510c) ou proper-without-procession (n. 509). Recommandation : do, le cas de la messe principale. Corrigé le 4 décembre 2026 : l’option propre citait n. 510c au lieu de n. 509.

### pentecostVigilHancIgitur

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `mass`
- Question : Hanc igitur propre de la Pentecôte dès la vigile ?
- Règles citées : CR n. 501
- Comportement de DO : hancigitur ne joue que pour Pasc[07] : pas de Hanc igitur propre à la vigile. Le titre de [H-Pent] dit pourtant « à partir de la vigile ».
- Lignes de DO : `pr` l. 1186-1190 ; `web/www/missa/Latin/Ordo/Prefationes.txt` l. 133-134
- Lecture des rubriques : Le Code renvoie au propre de chaque messe pour les changements du Hanc igitur (n. 501) ; il ne dit pas la vigile. Le titre de la section de DO indique la vigile. Lecture à faire sur le missel de référence (question de la spécification).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Pas à la vigile
  - `from-vigil` : Dès la vigile
    - Règles : CR n. 501
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Chaque vigile de la Pentecôte.
- `disagreesOn` : `dates` (31)
  - Dates : 2020-05-30, 2021-05-22, 2022-06-04, 2023-05-27, 2024-05-18, 2025-06-07, 2026-05-23, 2027-05-15,
    2028-06-03, 2029-05-19, 2030-06-08, 2031-05-31, 2032-05-15, 2033-06-04, 2034-05-27, 2035-05-12,
    2036-05-31, 2037-05-23, 2038-06-12, 2039-05-28, 2040-05-19, 2041-06-08, 2042-05-24, 2043-05-16,
    2044-06-04, 2045-05-27, 2046-05-12, 2047-06-01, 2048-05-23, 2049-06-05, 2050-05-28
- Notes : Question au propriétaire : do (pas à la vigile) ou from-vigil. Recommandation : do jusqu’à la lecture du missel de référence. Corrigé le 4 décembre 2026 : la règle citée était « VAR Hanc igitur », absente des Variationes ; n. 501 est la règle du Code.

### massNumbersShown

- Sorte : `display`
- Phase : `2`
- Groupe : `mass`
- Question : Jours à plusieurs messes : laquelle montrer par défaut ?
- Règles citées : —
- Comportement de DO : Messe 1 par défaut ($missanumber) ; toutes calculées.
- Lignes de DO : `hc` l. 1757-1760
- Lecture des rubriques : Choix d'affichage.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Messe 1 montrée, toutes calculées
  - `choose-per-day` : Choix par jour (Noël, Défunts, Jeudi saint, Quatre-Temps)
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (207)
  - Note : Noël, 2 (ou 3) novembre, Jeudi saint, samedis des Quatre-Temps.
- `disagreesOn` : `measured` (207)
  - Note : Noël, Défunts (2 ou 3 novembre), Jeudi saint, samedis des Quatre-Temps.
- Notes : Question au propriétaire : do (messe 1 montrée, toutes calculées) ou choose-per-day. Recommandation : do pour la phase 2. Aucune règle ne désigne la messe à montrer, et toutes restent calculées ; le choix d'une autre messe par jour pourra se poser avec l'écran de l'app (phase 3).

## Couleur (phase 2)

### roseVestments

- Sorte : `display`
- Phase : `2`
- Groupe : `color`
- Question : Gaudete et Laetare : afficher rose, ou « violet ou rose » ?
- Règles citées : CR n. 131
- Comportement de DO : deeppink les dimanches III de l'Avent et IV de Carême ; un commentaire dit le rose facultatif.
- Lignes de DO : `Main` l. 44-48
- Lecture des rubriques : Le rose est permis (n. 131).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Rose
  - `violet-or-rose` : « Violet ou rose »
    - Règles : CR n. 131
- `writtenRubricsOption` : `violet-or-rose`
- Réglage courant : `violet-or-rose`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (62)
- `disagreesOn` : `dates` (62)
  - Dates : 2020-03-22, 2020-12-13, 2021-03-14, 2021-12-12, 2022-03-27, 2022-12-11, 2023-03-19, 2023-12-17,
    2024-03-10, 2024-12-15, 2025-03-30, 2025-12-14, 2026-03-15, 2026-12-13, 2027-03-07, 2027-12-12,
    2028-03-26, 2028-12-17, 2029-03-11, 2029-12-16, 2030-03-31, 2030-12-15, 2031-03-23, 2031-12-14,
    2032-03-07, 2032-12-12, 2033-03-27, 2033-12-11, 2034-03-19, 2034-12-17, 2035-03-04, 2035-12-16,
    2036-03-23, 2036-12-14, 2037-03-15, 2037-12-13, 2038-04-04, 2038-12-12, 2039-03-20, 2039-12-11,
    2040-03-11, 2040-12-16, 2041-03-31, 2041-12-15, 2042-03-16, 2042-12-14, 2043-03-08, 2043-12-13,
    2044-03-27, 2044-12-11, 2045-03-19, 2045-12-17, 2046-03-04, 2046-12-16, 2047-03-24, 2047-12-15,
    2048-03-15, 2048-12-13, 2049-03-28, 2049-12-12, 2050-03-20, 2050-12-11
  - Note : Gaudete et Laetare ; égal aux 62 jours deeppink de DO (vérifié).
- Notes : Correction : DO ne met pas violet, mais rose (deeppink) : l’option do est rose. Point de décision écrit au lot P14 (dimanches Adv3-0 et Quad4-0 gagnants, office et messe) : sous violet-or-rose, couleur violet, rose permis (valeur comparée violet-or-rose). Sous current, 186 écarts attribués depuis la fusion des pistes P13 et P14 (11 décembre 2026 ; 155 au lot P14, piste seule) : 124 de la couleur (office et messe), 31 préfaces de l’Avent des dimanches Gaudete (clé preface du plan, adventPreface) et 31 sections Prefatio des propres (lot P13), l’attribution se faisant par jour et par clé comparée. 217 depuis que l’ordinaire de la messe est comparé (23 décembre 2026) : 31 textes de l’ordinaire des mêmes dimanches, changés par la préface.

### dayColorSource

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Office des Rogations, et parties des messes des Rameaux, du Vendredi saint et de la vigile pascale : couleur du titre (DO), ou selon les rubriques ?
- Règles citées : CR n. 88 ; CR n. 119b ; CR n. 122 ; CR n. 126 ; CR n. 128b ; CR n. 130a ; CR n. 130c ; CR n. 132a
- Comportement de DO : Une couleur par page, tirée du titre du gagnant de ce domaine (liturgical_color). La couleur du jour de DO (ordo) est celle du gagnant de l’office. Rogations : violet à l’office comme à la messe (lundi Pasc5-1r, mardi Pasc5-2). Rameaux, Vendredi saint, vigile pascale : une couleur, jamais de parties. Après correspondance, office et messe de DO diffèrent 4 jours : 2049-03-09 (office violet, Tempora/Quad1-2 ; messe blanche, Sancti/03-09) ; 3 février 2020, 2025, 2031 (office vert ; messe blanche par la coquille « Epiiphaniam » de missa/Latin/Tempora/Epi4-1.txt l. 2).
- Lignes de DO : `Main` l. 26-58 ; `web/cgi-bin/horas/kalendar/ordo.pl` l. 22-31
- Lecture des rubriques : Lecture littérale, office (Laudes) et messe chacun : office des Rogations blanc, leur messe violette (n. 88, 119b, 130a) ; Rameaux, Vendredi saint, vigile pascale : couleurs par partie (n. 119b, 122, 126, 128b, 130c, 132a).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Couleur du titre, sans parties : office des Rogations violet ; Rameaux, Vendredi saint et vigile pascale d’une seule couleur
  - `office-and-mass` : Selon les rubriques : office des Rogations blanc ; parties des messes des Rameaux, du Vendredi saint et de la vigile pascale
    - Règles : CR n. 119b ; CR n. 122 ; CR n. 126 ; CR n. 128b ; CR n. 130a ; CR n. 130c ; CR n. 132a
- `writtenRubricsOption` : `office-and-mass`
- Réglage courant : `office-and-mass`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (108)
  - Note : Consultée seulement quand ses options diffèrent : office des Rogations (lundi 8, mardi 7) ; parties de la messe des Rameaux, du Vendredi saint et du Samedi saint (31 chacun ; mesuré à la relecture de P14).
- `disagreesOn` : `measured` (108)
  - Note : Les jours consultés. Clé color : office des Rogations, 15 jours. Les 93 autres jours, la couleur de la messe ne change pas : ses parties changent (non comparées : DO n’en a pas) et, aux Rameaux et au Vendredi saint (62 jours), sa règle citée aussi (mesuré à la relecture de P15).
- Notes : Clés comparées : color (horas, couleur de l’office) et mass.\<n>.color (missa). Les 3 février 2020, 2025, 2031, mass.1.color se classe divinum-officium-bug (coquille du titre). Point de décision écrit au lot P14 (docs/calendrier.md, « Couleur liturgique ») : consultée seulement quand ses options diffèrent pour cet office ou cette messe ; l’option do rend la couleur du titre de DO, sans parties. Relecture de P14 (11 décembre 2026) : l’entrée revient à son champ d’avant le lot (office des Rogations, parties des Rameaux et du Triduum). Les lectures que le lot y avait ajoutées ont leurs entrées, à valider une à une : office des Jeudi et Vendredi saints (triduumOfficeColor), office de la vigile de la Pentecôte (pentecostVigilOfficeColor), couleur principale de la vigile pascale (easterVigilMassColor). À la vigile pascale, dayColorSource décide des parties et easterVigilMassColor de la couleur principale ; l’étape porte cette dernière. Sous current, 46 écarts attribués : les 15 de l’office des Rogations et les 31 de l’office du Vendredi saint, attribués aussi à triduumOfficeColor (attribution par jour : la messe du même jour consulte dayColorSource). Processions des litanies : litaniesProcession (hors phase). Seconde relecture de P14 : question et libellés récrits à la mesure de ce champ. dayColorSource à do, seule, ne rend pas la couleur de DO partout : l’office des Jeudi et Vendredi saints suit triduumOfficeColor, celui de la vigile de la Pentecôte pentecostVigilOfficeColor (blanc, avec deux parties, sous son réglage courant), la couleur principale de la vigile pascale easterVigilMassColor. Une couleur par domaine, tirée du titre, sans parties : l’option do de ces quatre entrées (politique divinum-officium).

### triduumOfficeColor

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Office des Jeudi et Vendredi saints : blanc et noir, couleurs du titre (DO), ou violet ?
- Règles citées : CR n. 122 ; CR n. 128b ; CR n. 132a
- Comportement de DO : Une couleur par page, tirée du titre : office du Jeudi saint blanc (titre « Cena »), du Vendredi saint noir (grey, titre « Parasceve »).
- Lignes de DO : `Main` l. 26-58
- Lecture des rubriques : Violet de la Septuagésime à la vigile pascale (n. 128b), sauf les parties nommées : messes du Jeudi saint (n. 122), action liturgique du Vendredi saint jusqu’à la communion exclue (n. 132a). L’office n’en est pas : violet.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Couleur du titre : blanc le Jeudi saint, noir le Vendredi saint
  - `violet` : Violet
    - Règles : CR n. 128b
- `writtenRubricsOption` : `violet`
- Réglage courant : `violet`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (62)
  - Note : Office du Jeudi saint et du Vendredi saint (mesuré à la relecture de P14).
- `disagreesOn` : `measured` (62)
  - Note : Chaque jour consulté (clé color de l’office).
- Notes : Ouverte à la relecture de P14 (11 décembre 2026) : lecture que le lot avait mise dans dayColorSource, séparée pour être validée seule. Sous current, 62 écarts attribués (clé color de l’office ; les 31 du Vendredi saint le sont aussi à dayColorSource, consultée par la messe du jour).

### easterVigilMassColor

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Messe de la vigile pascale : quelle couleur principale, violet (DO) ou blanc ?
- Règles citées : CR n. 119b ; CR n. 122 ; CR n. 128b
- Comportement de DO : Violet (titre « Sabbato Sancto »), sans parties.
- Lignes de DO : `Main` l. 26-58
- Lecture des rubriques : Le Code donne une couleur par partie : violet aux rites d’avant la messe (n. 128b), blanc à l’Exsultet et aux promesses du baptême (n. 122), blanc depuis la messe (n. 119b). Il ne donne pas de couleur unique à l’ensemble : la couleur principale est une lecture. Les parties relèvent de dayColorSource.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Violet, couleur du titre
  - `paschal-white` : Blanc, couleur de la messe
    - Règles : CR n. 119b
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Messe du Samedi saint (mesuré à la relecture de P14).
- `disagreesOn` : `measured` (31)
  - Note : Chaque jour consulté (clé mass.1.color).
- Notes : Ouverte à la relecture de P14 (11 décembre 2026) : le lot avait réglé la couleur principale sur blanc, dans dayColorSource. Sous current, la messe est violette avec les quatre parties de dayColorSource ; aucun écart attribué. Question au propriétaire : do ou paschal-white. Recommandation : do. La célébration commence en violet (n. 128b), DO et son ordo disent violet, et les parties montrent le blanc de l’Exsultet, des promesses et de la messe ; aucune règle ne désigne une couleur unique.

### pentecostVigilOfficeColor

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Office de la vigile de la Pentecôte : rouge, couleur du titre (DO), ou blanc avant la messe et rouge depuis ?
- Règles citées : CR n. 119b ; CR n. 123
- Comportement de DO : Rouge (titre « Vigilia Pentecostes »), sans parties.
- Lignes de DO : `Main` l. 26-58
- Lecture des rubriques : Le blanc du temps pascal va jusqu’à la messe de la vigile de la Pentecôte exclue (n. 119b) ; le rouge commence à cette messe (n. 123). Les heures dites avant la messe, dont Laudes, sont blanches ; les suivantes, rouges.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Rouge, couleur du titre
  - `white-until-mass` : Blanc avant la messe, rouge depuis ; office du jour (Laudes) blanc
    - Règles : CR n. 119b ; CR n. 123
- `writtenRubricsOption` : `white-until-mass`
- Réglage courant : `white-until-mass`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Office de la vigile de la Pentecôte (mesuré à la relecture de P14).
- `disagreesOn` : `measured` (31)
  - Note : Chaque jour consulté (clé color de l’office).
- Notes : Ouverte à la relecture de P14 (11 décembre 2026) : lecture que le lot avait mise dans dayColorSource, séparée pour être validée seule. L’office du jour est celui de Laudes (ADR 0008, section 1.1). La messe, rouge (n. 123), ne la consulte pas. Sous current, 35 écarts attribués depuis la fusion des pistes P13 et P14 (11 décembre 2026 ; 32 au lot P14, piste seule) : 31 de la couleur et 4 du couronnement du 18 mai 2024 (coronatio, Oratio, Secreta, Postcommunio ; attribution par jour et par clé comparée). 36 depuis que l’ordinaire de la messe est comparé (23 décembre 2026) : le texte de la messe du même jour, changé par le couronnement.

### sacredHeartColor

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Sacré-Cœur : son blanc vient-il de n. 120a (fêtes du Seigneur) à la messe comme à l’office, ou de la marque de DO, que seul l’office porte ?
- Règles citées : CR n. 120a ; CR n. 124a
- Comportement de DO : Blanc à l’office et à la messe. L’office est marqué « Festum Domini » ([Rule] de horas/Latin/Tempora/Pent02-5.txt) ; la messe ne l’est pas ([Rule] de missa/Latin/Tempora/Pent02-5.txt : Gloria, Credo, préface, sans mémoire), et aucun motif de liturgical_color ne vise son titre : blanc par défaut.
- Lignes de DO : `Main` l. 26-58 ; `web/www/horas/Latin/Tempora/Pent02-5.txt`, [Rule] ; `web/www/missa/Latin/Tempora/Pent02-5.txt`, [Rule]
- Lecture des rubriques : Blanc aux fêtes du Seigneur, sauf celles de la Passion (n. 120a) ; pas rouge (n. 124a ne vise pas cette fête). Le Code ne donne pas la liste des fêtes du Seigneur (lordsFeastsList) : y ranger le Sacré-Cœur est une lecture. Blanc sous les deux options.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Marques de DO par domaine : fête du Seigneur à l’office, couleur du titre à la messe
  - `lords-feast` : Fête du Seigneur à l’office et à la messe
    - Règles : CR n. 120a
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Tempora/Pent02-5 gagnant, office et messe (mesuré au lot P14 ; les options ne divergent qu’à la messe).
- `disagreesOn` : `measured` (31)
  - Note : Chaque jour consulté, à la messe : blanc sous les deux options, seule la règle citée change (mesuré à la seconde relecture de P14).
- Notes : Confirmation au lot P14 (blanc, n. 120a, à l’office et à la messe). Désaccord depuis la seconde relecture de P14 (11 décembre 2026) : la messe citait n. 120a sans passer par une décision, alors que DO ne la marque pas et que lordsFeastsList est ouverte ; la Trinité et la Fête-Dieu, non marquées, citent la règle du titre de DO sous do (trinityAndCorpusChristiColor). L’option do suit la marque « Festum Domini » de la [Rule] du domaine, comme dedicationFeasts et trinityAndCorpusChristiColor : fête du Seigneur à l’office, couleur du titre de DO à la messe. La couleur ne change pas. Liée à lordsFeastsList (sous single-list, la messe aussi serait fête du Seigneur pour la préséance). Question au propriétaire : do ou lords-feast. Recommandation : lords-feast. DO lui-même tient la fête pour fête du Seigneur à l’office ; n. 120a est la seule règle écrite qui donne son blanc ; même raison que trinityAndCorpusChristiColor. Cette recommandation s’oppose à celle de lordsFeastsList (do) : voir ses notes.

### dedicationFeasts

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Les dédicaces (commun C8, 9 et 18 novembre) sont-elles des fêtes du Seigneur ?
- Règles citées : VAR n. 60 ; CR n. 16a ; CR n. 112b ; CR n. 120a
- Comportement de DO : 11-09 marquée Festum Domini ; 11-18r non marquée en 1960. Couleur blanche dans les deux cas.
- Lignes de DO : `web/www/horas/Latin/Sancti/11-18r.txt`, [Rule]
- Lecture des rubriques : VAR n. 60, en tête du commun de la Dédicace (C8) : la fête de la Dédicace est une fête du Seigneur. Le 9 et le 18 novembre prennent ce commun.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Marques de DO
  - `all-dedications` : Toutes les dédicaces fêtes du Seigneur
    - Règles : VAR n. 60
- `writtenRubricsOption` : `all-dedications`
- Réglage courant : `all-dedications`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (58)
  - Note : Commun C8 gagnant, office ou messe : 11-09 31 jours, 11-18r 27 (mesuré au lot P14).
- `disagreesOn` : `measured` (27)
  - Note : Les 27 jours où 11-18r gagne (non marquée) ; couleur blanche sous les deux options : seule la règle citée change (mesuré au lot P14).
- Notes : Correction : désaccord, pas confirmation. Lié à lordsFeastsList. Point de décision écrit au lot P14, dans la couleur seulement (commun C8 gagnant) : l’issue décrit la classe de la fête (« fête du Seigneur » ou « autre fête ») ; blanc sous les deux options (n. 120a, ou couleur du titre de DO pour 11-18r sous do). La préséance garde la marque de DO (lordsFeastsList) : 11-18r, de IIIe classe, ne rencontre pas de dimanche qu’elle pourrait remplacer.

### trinityAndCorpusChristiColor

- Sorte : `disagreement`
- Phase : `2`
- Groupe : `color`
- Question : Sainte Trinité et Fête-Dieu : leur blanc vient-il de n. 120a (fêtes du Seigneur) ?
- Règles citées : CR n. 120a
- Comportement de DO : Blanc, couleur par défaut de liturgical_color : aucun motif ne vise leur titre. Ni l’une ni l’autre n’est marquée « Festum Domini », ni à l’office ni à la messe (lordsFeastsList).
- Lignes de DO : `Main` l. 26-58
- Lecture des rubriques : Blanc aux fêtes du Seigneur, sauf celles de la Passion (n. 120a). Le Code ne donne pas la liste de ces fêtes (lordsFeastsList). Aucune autre règle du Code ne donne la couleur de ces deux jours. Blanc sous les deux options.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Marques de DO (aucune) : couleur du titre
  - `lords-feast` : Fêtes du Seigneur
    - Règles : CR n. 120a
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (62)
  - Note : Tempora/Pent01-0r et Pent01-4 gagnants, office ou messe (mesuré à la relecture de P14).
- `disagreesOn` : `measured` (62)
  - Note : Chaque jour consulté : blanc sous les deux options, seule la règle citée change.
- Notes : Ouverte à la relecture de P14 (11 décembre 2026) : la couleur citait n. 120a pour ces deux fêtes sans passer par une décision, alors que lordsFeastsList est ouverte. Liée à lordsFeastsList. L’option do suit la marque « Festum Domini » de la [Rule], comme dedicationFeasts. Question au propriétaire : do ou lords-feast ; la réponse peut différer pour les deux fêtes (une option de plus, alors). Recommandation : lords-feast. Seul n. 120a donne une règle écrite à leur blanc ; la Fête-Dieu célèbre un mystère du Seigneur ; ranger la Sainte Trinité parmi les fêtes du Seigneur est la lecture courante, « à vérifier ». Cette recommandation s’oppose à celle de lordsFeastsList (do), qui laisse ces deux fêtes hors des fêtes du Seigneur, comme single-list d’ailleurs (seconde relecture de P14). Suivies toutes deux, elles en font des fêtes du Seigneur pour la couleur seulement : sans effet sur un gagnant ni sur une couleur, mais l’explication le dirait à l’étape de la couleur et non à la préséance (notes de lordsFeastsList). Même question pour le Sacré-Cœur : sacredHeartColor.

## Textes (phase 2)

### nonRubrica1960Condition

- Sorte : `confirmation`
- Phase : `2`
- Groupe : `text`
- Question : Condition « non rubrica 1960 » : toujours fausse en 1960 ?
- Règles citées : —
- Comportement de DO : Toujours fausse en 1960.
- Lignes de DO : `SS`, conditions (vero, sequitur)
- Lecture des rubriques : Sens d'une condition de DO, pas une rubrique. Avec le contexte complet du jour, evaluateCondition rend faux, comme DO.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Fausse
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : 10 clés de textes (missa Tempora/Pasc5-3 et Pasc5-3t). Mesuré (relecture de P13) : 31 jours en 2020-2050, chaque vigile de l'Ascension : la liste des mémoires de la messe lit [Commemoratio Oratio] du gagnant (Tempora/Pasc5-3) et trace la décision au plan de la messe. La composition ne lit aucune des 10 clés (0 jour).
- `disagreesOn` : `null`
- Notes : Question déjà ouverte (CLAUDE.md) ; proposer de la clore. Point de décision : lot P13 (conditions des textes). Réponses possibles : confirmer DO et clore (option do : condition toujours fausse en 1960) ; ou la garder ouverte, en lisant la condition selon le jour (ancienne lecture de notre moteur, sans le contexte complet du jour). Recommandation : confirmer DO et clore : avec le contexte complet du jour, notre moteur rend aussi faux.

## Office (phase 5)

### septemberEmberUnderMatthew

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Quatre-Temps de septembre sous S. Matthieu : mémoire à Laudes seulement, ou aussi aux Vêpres ?
- Règles citées : CR n. 106 ; CR n. 108d ; OCC n. 3 ; VAR n. 37
- Comportement de DO : En-tête « ad Laudes tantum ». Aux Vêpres, un filtre ôte cette mémoire, avec celles des féries sans Vêpres quand elles sont empêchées. Ses fichiers portent pourtant l’antienne des Vêpres de 1960 (`Tempora/093-3` et `093-5`, `[Ant 3]`).
- Lignes de DO : `hc` l. 547-548, 1485, 1521
- Lecture des rubriques : Le tableau d’occurrence (code 3) met la mémoire des Quatre-Temps à Laudes et aux Vêpres. Les règles des mémoires valent aussi en concurrence (n. 106), et celle des Quatre-Temps de septembre est privilégiée (n. 108d). VAR n. 37 donne leur antienne de Magnificat aux Vêpres du mercredi et du vendredi. À relire : la transcription du tableau ; le n. 109, qui doit dire où une mémoire se fait, manque à la traduction de l’aide de DO.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Laudes seulement
  - `laudes-and-vespers` : Laudes et Vêpres
    - Règles : OCC n. 3 ; CR n. 106 ; CR n. 108d ; VAR n. 37
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (9)
  - Dates : 2022-09-21, 2029-09-21, 2033-09-21, 2035-09-21, 2039-09-21, 2040-09-21, 2044-09-21, 2046-09-21, 2050-09-21
- `disagreesOn` : `dates` (9)
  - Dates : 2022-09-21, 2029-09-21, 2033-09-21, 2035-09-21, 2039-09-21, 2040-09-21, 2044-09-21, 2046-09-21, 2050-09-21
- Notes : Point de décision écrit au lot L7 (25 décembre 2026). Les 21 septembre de 2020-2050 qui tombent un mercredi ou un vendredi des Quatre-Temps. Les quatre samedis (2024, 2030, 2041, 2047) ne sont pas une question : l’office d’un samedi finit après None (n. 27). Laudes gardent la mémoire sous les deux options. Relecture humaine de la transcription du tableau : à faire (réponse R3). Recommandation : `laudes-and-vespers`, une fois la transcription relue et le n. 109 lu dans l’édition latine.

### sameClassConcurrence

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Concurrence de deux jours de même classe : qui a les Vêpres ?
- Règles citées : CR n. 105 ; CR n. 112a ; CR n. 112b
- Comportement de DO : Il compare ses nombres de rang. À égalité, le jour qui précède a les Vêpres. Un nombre plus haut dans la même classe, ou « Festum Domini » des deux côtés, donne celles du suivant, sans mémoire du jour. Une fête de saint de Ire classe garde les siennes devant un dimanche.
- Lignes de DO : `hc` l. 1213-1254, 1270-1274, 1345-1353
- Lecture des rubriques : À classe égale, les secondes Vêpres du jour sont dites entières, avec la mémoire du suivant (n. 105). Entre deux fêtes de la même Personne divine, ou entre une fête du Seigneur et un dimanche, cette mémoire est exclue (n. 112a, 112b).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Nombres de rang de DO
  - `preceding-day` : Toujours le jour qui précède
    - Règles : CR n. 105 ; CR n. 112a ; CR n. 112b
- `writtenRubricsOption` : `preceding-day`
- Réglage courant : `preceding-day`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (153)
  - Note : Soirs entre deux jours de Ire classe, ou de IIe classe, dont un saint au moins.
- `disagreesOn` : `dates` (1)
  - Dates : 2038-07-01
- Notes : Point de décision écrit au lot L7 (25 décembre 2026). Un seul soir diverge en 2020-2050 : le 1er juillet 2038, Précieux Sang (Ire classe), puis Sacré-Cœur. DO dit les Vêpres du Sacré-Cœur, rien du Précieux Sang ; l’option écrite dit celles du Précieux Sang, sans mémoire du Sacré-Cœur (n. 112a). Hors de la plage, vu dans DO : 1er mai 2391 et 1er juillet 3784. Les classes sont lues dans les nombres de DO (6 et plus : Ire ; de 5 à 6 : IIe). La vigile de Noël n’entre pas ici : son office finit quand la fête commence (n. 34). Deux jours du temps sont comparés à part (`firstClassOctaveDaysConcurrence`). La classe seule ne suffit pas à une fête de IIIe classe : elle n’a pas de premières Vêpres (n. 37b). Recommandation : `preceding-day`.

### laurenceVigilSecondVespers

- Sorte : `confirmation`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Vigile de S. Laurent : ses IIes Vêpres sont-elles gardées (les autres vigiles les perdent) ?
- Règles citées : CR n. 34 ; CR n. 37b
- Comportement de DO : Les vigiles perdent les IIes Vêpres, sauf S. Laurent (08-09) en 1960.
- Lignes de DO : `hc` l. 328-330
- Lecture des rubriques : L’office d’une vigile finit quand celui de la fête commence (n. 34) ; S. Laurent, de IIe classe, commence à Matines (n. 37b). La vigile garde donc ses Vêpres et ses Complies. Lecture de deux numéros réunis, à relire.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Gardées
    - Règles : CR n. 34 ; CR n. 37b
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (22)
  - Note : Chaque 9 août, hors samedi (Vêpres du dimanche) et dimanche (vigile omise).
- `disagreesOn` : `null`
- Notes : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les deux numéros. Les autres vigiles précèdent une fête de Ire classe, qui a ses premières Vêpres (n. 37a). Recommandation : `do`.

### lordsFeastReplacingSundayConcurrence

- Sorte : `confirmation`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Fête du Seigneur de IIe classe qui remplace un dimanche, en concurrence : traitée comme le dimanche ?
- Règles citées : CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112b ; TAB, note 3
- Comportement de DO : Le samedi, une fête du Seigneur de IIe classe a des premières Vêpres, comme un dimanche ; le dimanche empêché n’a pas de mémoire.
- Lignes de DO : `hc` l. 1050-1053, 1270-1274
- Lecture des rubriques : La fête prend la place du dimanche « avec tous ses droits et privilèges », sans mémoire du dimanche (n. 16a, 17), et elle acquiert ses premières Vêpres (n. 37c).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Comme le dimanche, sans mémoire de lui
    - Règles : CR n. 16a ; CR n. 17 ; CR n. 37c ; CR n. 112b
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (58)
  - Note : Samedis au soir, devant une fête du Seigneur de IIe classe le dimanche.
- `disagreesOn` : `null`
- Notes : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les règles écrites. Recommandation : `do`.

### firstClassOctaveDaysConcurrence

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Jours dans les octaves de Ire classe en concurrence (samedi in Albis, samedi de Pentecôte) ?
- Règles citées : CR n. 13 ; CR n. 27 ; CR n. 76c ; CR n. 77 ; CR n. 105
- Comportement de DO : Les deux samedis, premières Vêpres du dimanche, rien du jour qui finit : entre deux jours du temps, le rang le plus haut l’emporte. La [Rule] du samedi in Albis dit aussi « No secunda Vespera ».
- Lignes de DO : `hc` l. 1140-1164
- Lecture des rubriques : Samedi de la Pentecôte : le temps pascal finit après None (n. 76c), et le temps « durant l’année » commence aux premières Vêpres de la Trinité (n. 77). Samedi in Albis : aucun texte lu ne nomme ce soir. Le dimanche commence le samedi au soir (n. 13) et l’office d’un samedi finit après None (n. 27), mais ce numéro parle des féries. Les deux jours étant de Ire classe, n. 105 donnerait les secondes Vêpres du samedi. Pas de ligne pour eux dans CONC.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Premières Vêpres du dimanche
    - Règles : CR n. 13 ; CR n. 27
  - `preceding-day` : Samedi in Albis : secondes Vêpres du jour, mémoire du dimanche
    - Règles : CR n. 105
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (62)
  - Note : Les deux samedis de chaque année.
- `disagreesOn` : `measured` (31)
  - Note : Chaque samedi in Albis.
- Notes : Point de décision écrit au lot L7 (25 décembre 2026). Le samedi de la Pentecôte, les deux options disent les Vêpres de la Trinité. Recommandation : `do`, jusqu’à la lecture des rubriques du samedi in Albis dans le bréviaire de référence.

### allSoulsFirstVespers

- Sorte : `confirmation`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Défunts : l'office commence-t-il à Matines (sans Ires Vêpres) ?
- Règles citées : VAR n. 58
- Comportement de DO : En 1960, les Défunts commencent à Matines ; le code le marque d’un doute (« ??? »).
- Lignes de DO : `hc` l. 307-311, 1043
- Lecture des rubriques : Les Vêpres et les Complies des défunts passent du 1er novembre au jour même des Défunts (VAR n. 58, à vérifier) : l’office commence à Matines.
- `readingIsExplicit` : `true`
- Options :
  - `do` : À Matines
    - Règles : VAR n. 58
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (31)
  - Note : La veille des Défunts, chaque année : le 1er novembre, ou le 2 quand il est un dimanche.
- `disagreesOn` : `null`
- Notes : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit la règle écrite. Le même numéro fait finir l’office après None devant un dimanche ou une fête de Ire classe : DO le fait le samedi (`hc` l. 348-355). Recommandation : `do`.

### immaculateConceptionVespers

- Sorte : `confirmation`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Immaculée Conception et IIe dimanche de l'Avent : concurrence et mémoire aux Vêpres ?
- Règles citées : CR n. 15 ; CR n. 104 ; CR n. 105 ; CR n. 108a ; CR n. 108b
- Comportement de DO : L’un après l’autre, le jour qui précède a ses Vêpres, avec la mémoire du suivant. Le même jour, un dimanche 8 décembre, la fête a ses premières Vêpres le samedi, avec la mémoire du dimanche.
- Lignes de DO : `hc` l. 495, 1213-1230, 1345-1353
- Lecture des rubriques : Les deux jours sont de Ire classe : le premier a ses Vêpres entières, le second sa mémoire (n. 105), qui est privilégiée (n. 108a, 108b). La préférence du n. 15 vaut pour l’occurrence.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Jour qui précède, avec la mémoire du suivant
    - Règles : CR n. 15 ; CR n. 105 ; CR n. 108a ; CR n. 108b
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `dates` (12)
  - Dates : 2024-12-07, 2025-12-07, 2029-12-08, 2030-12-07, 2031-12-07, 2035-12-08, 2036-12-07, 2040-12-08, 2041-12-07, 2042-12-07, 2046-12-08, 2047-12-07
- `disagreesOn` : `null`
- Notes : Point de décision écrit au lot L7 (25 décembre 2026) : DO suit les règles écrites. Trois cas : dimanche 7 décembre, samedi 8 décembre, samedi 7 décembre (fête le dimanche 8). Mémoires vérifiées dans DO pour ces douze soirs. Recommandation : `do`.

### monthWeeksOctoberNovember

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Octobre et novembre : quelles semaines de l'Écriture occurrente sont omises quand le mois n'a pas place pour toutes ?
- Règles citées : CR n. 19 ; CR n. 225 ; VAR n. 38 ; VAR n. 39
- Comportement de DO : En 1960, octobre perd sa IIIe semaine quand son premier dimanche tombe du 4 au 7. Novembre se compte à rebours depuis l’Avent : il perd sa IIe semaine, et aussi sa Ire quand il n’a que trois dimanches avant l’Avent (le premier dimanche de novembre 2022 est celui de la IIIe semaine).
- Lignes de DO : `Date` l. 230-244
- Lecture des rubriques : Une rubrique particulière nomme les semaines omises : en octobre, la IIIe quand le premier dimanche tombe du 4 au 7 (VAR n. 38) ; en novembre, la IIe, et aussi la Ire quand il tombe le 6 ou le 7 (VAR n. 39). Elle précise n. 19 et 225, qui, lus seuls, feraient omettre les dernières semaines.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Semaines de DO (octobre sans IIIe semaine, novembre compté depuis l'Avent)
    - Règles : VAR n. 38 ; VAR n. 39
  - `last-weeks-omitted` : Semaines comptées depuis le premier dimanche, dernières omises
    - Règles : CR n. 19 ; CR n. 225
- `writtenRubricsOption` : `do`
- Réglage courant : `do`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (889)
  - Note : Jours de 2020-2050 où les deux options donnent une autre semaine, chaque année (238 du mois liturgique d’octobre, 651 de novembre). Aux Vêpres, la semaine du lendemain compte aussi.
- `disagreesOn` : `measured` (889)
  - Note : Les mêmes jours.
- Notes : Relevée à la relecture adverse du lot P07 (10 décembre 2026) ; `pending` jusqu’au lot L7 (25 décembre 2026), qui a lu VAR n. 38 et 39 dans la copie de l’aide de DO. Les deux options sont calculées par `computeMonthWeek` (`packages/liturgy-engine/src/dates/month-week.ts`). Le point de décision est écrit pour les heures de l’office : semaine du mois, titre de l’office et textes. `last-weeks-omitted` change les leçons de Matines de 742 jours de 2020-2050, et l’antienne du Magníficat de 102 samedis soir : 98 aux premières Vêpres du dimanche, quatre dans la mémoire du dimanche (18 octobre 2025, 2031, 2036 et 2042). Le titre du calendrier et celui de la messe gardent l’option `do` (clés horas.title et missa.title ; 276 jours chacune, ceux dont le titre porte la semaine) : avec `last-weeks-omitted`, ils différeraient de celui de l’heure. Les textes de la messe ne sont pas touchés (`missa/Latin/Tempora` n’a que `093-3`, `093-5` et `093-6`). Novembre n’a que trois dimanches avant l’Avent en 2021, 2022, 2027, 2032, 2033, 2038, 2039, 2044, 2049 et 2050. Recommandation : `do`.

### newYearsEveConcurrence

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : 31 décembre au soir : les Ires Vêpres du 1er janvier font-elles mémoire du jour qui finit (octave de Noël, ou dimanche) ?
- Règles citées : CR n. 104 ; CR n. 108c ; CR n. 112a ; CR n. 175d ; CONC n. 2
- Comportement de DO : Vêpres du 1er janvier, rien du jour qui précède : une branche nomme la veille de Noël et le 31 décembre. La [Rule] du 1er janvier dit aussi « no commemoratio ».
- Lignes de DO : `hc` l. 1283
- Lecture des rubriques : La case du tableau de concurrence (jour d'octave de IIe classe, puis fête de Ire classe) porte le code 2 : Vêpres du suivant, mémoire de celui qui précède. Le n. 112a (même Personne divine) pourrait ôter cette mémoire. Aucune règle lue ne nomme ce soir-là. À relire.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Rien du jour qui finit
  - `commemorate-day` : Mémoire du jour qui finit
    - Règles : CR n. 108c ; CONC n. 2
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : Chaque 31 décembre ; un dimanche en 2023, 2028, 2034 et 2045.
- `disagreesOn` : `measured` (31)
  - Note : Les mêmes soirs.
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026) ; point de décision écrit au lot L7. Avec `commemorate-day`, la mémoire se dit malgré « no commemoratio ». La même case du tableau sert aussi à une fête particulière de Ire classe dans l’octave (n. 68f). Transcription du tableau à relire à la main. Recommandation : `do`, jusqu’à la lecture des rubriques du 31 décembre dans le bréviaire de référence.

### concurrentUnderHighestRank

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : IIes Vêpres d'un jour du rang le plus haut (Fête-Dieu), suivi d'une fête de Ire classe : la mémoire de cette fête est-elle dite ?
- Règles citées : CR n. 105 ; CR n. 108b ; CR n. 111a
- Comportement de DO : Le choix des Vêpres retient la mémoire du jour suivant ; l’oraison n’en dit aucune quand le rang vaut 7. La mémoire se perd.
- Lignes de DO : `hc` l. 1346-1353 ; `or` l. 259
- Lecture des rubriques : À classe égale, le jour qui précède a ses Vêpres et le suivant sa mémoire (n. 105). Celle d'un jour de Ire classe est privilégiée (n. 108b), donc admise un jour de Ire classe (n. 111a). À confirmer.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Aucune mémoire
  - `commemorate-following-day` : Mémoire du jour qui suit
    - Règles : CR n. 105 ; CR n. 108b ; CR n. 111a
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (1)
  - Dates : 2038-06-24
- `disagreesOn` : `dates` (1)
  - Dates : 2038-06-24
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026) ; point de décision écrit au lot L7. Un seul jour en 2020-2050 : Fête-Dieu, puis S. Jean-Baptiste dit le 25. Le 1er juillet 2038 (Précieux Sang, puis Sacré-Cœur) est un autre cas, celui de `sameClassConcurrence`. Recommandation : `commemorate-following-day`.

### secondClassFeastBeforeFirstClass

- Sorte : `latent`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Fête de IIe classe, puis fête de Ire classe : le soir, fait-on mémoire de la fête du jour ?
- Règles citées : CR n. 106 ; CR n. 108 ; CR n. 111a ; CONC n. 3
- Comportement de DO : La concurrence retient la fête du jour comme mémoire, son rang passant 4,2 ; l’oraison ne la dit pas : aucune mémoire quand le rang vaut 7, et le refus d’une mémoire non privilégiée sous une fête de Ire classe. Le titre du jour l’annonce donc, sans qu’elle soit dite.
- Lignes de DO : `hc` l. 1276-1280, 1400-1411 ; `or` l. 259, 670-677
- Lecture des rubriques : Un jour de Ire classe n’admet qu’une mémoire privilégiée (n. 111a), aussi en concurrence (n. 106), et une fête de IIe classe n’en est pas une (n. 108). Le tableau de concurrence dit de même : Vêpres du suivant, rien du jour (code 3).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Mémoire du jour annoncée, sans être dite
  - `nothing-of-day` : Rien du jour
    - Règles : CR n. 106 ; CR n. 108 ; CR n. 111a ; CONC n. 3
- `writtenRubricsOption` : `nothing-of-day`
- Réglage courant : `nothing-of-day`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Avant la plage : 31 mai 1961, 1972 et 2000 ; 11 mai 1983, 1988 et 1994. Après : 31 mai 2051 et 2056.
- `disagreesOn` : `dates` (0)
  - Dates : aucune
  - Note : Latente : aucun jour en 2020-2050.
- Notes : Relevée au lot L6 (point 23 de l’ADR 0010), écrite au lot L7 (25 décembre 2026). Aucune mémoire n’est dite, sous les deux options : seul change ce que l’heure annonce (office de la concurrence et texte de la mémoire). Recommandation : `nothing-of-day`.

### holyWeekAntiphonAlleluia

- Sorte : `latent`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Semaine sainte : l’« Allelúja » d’une antienne est-il ôté ?
- Règles citées : CR n. 195
- Comportement de DO : Il ôte « Allelúja » de la Septuagésime au samedi de la Passion, dans tous les textes. Pendant la Semaine sainte, son motif attend un nom de semaine avec le jour, qui n’existe pas : rien n’est ôté.
- Lignes de DO : `web/cgi-bin/horas/webdia.pl` l. 683-684
- Lecture des rubriques : L’« Allelúja » des antiennes est omis de la Septuagésime au Samedi saint (n. 195).
- `readingIsExplicit` : `true`
- Options :
  - `do` : Gardé
  - `omitted` : Ôté des antiennes, jusqu’au Vendredi saint
    - Règles : CR n. 195
- `writtenRubricsOption` : `omitted`
- Réglage courant : `omitted`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (0)
  - Note : Aucun texte de la Semaine sainte n’a ce mot : la question ne se pose jamais (relevé sur les textes de la base).
- `disagreesOn` : `dates` (0)
  - Dates : aucune
  - Note : Latente : aucun jour en 2020-2050.
- Notes : Demandée par le lot L5 (point 19 de l’ADR 0010), écrite au lot L7 (25 décembre 2026). Deux précisions à donner : le Samedi saint est-il compris ? Et les textes qui ne sont pas des antiennes ? DO suivi dans les deux cas. Recommandation : `omitted`.

### eveningMonthWeek

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Du mois d’août au samedi avant l’Avent, au soir : la semaine du mois est-elle celle de l’office dit, ou celle que laisse la dernière lecture de DO ?
- Règles citées : —
- Comportement de DO : Il n’a pas de semaine propre à l’heure : il garde celle du dernier fichier lu, qui peut être l’autre office du soir, ou une mémoire.
- Lignes de DO : `SS` l. 885 ; `hc` l. 1660-1678, 1804-1875
- Lecture des rubriques : Aucune règle lue ne parle de cette valeur : c’est un repère de calcul. Le n. 13 fait commencer le dimanche, donc sa semaine, au samedi soir.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Semaine du dernier fichier que lit DO
  - `office-week` : Semaine de l’office dit
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (322)
  - Note : Soirs où les deux semaines diffèrent.
- `disagreesOn` : `measured` (322)
  - Note : Les mêmes soirs.
- Notes : Relevée au lot L6, écrite au lot L7 (25 décembre 2026). Sans effet sur un texte latin : la seule condition qui lise cette semaine (« hieme ») n’est dans aucun texte des Vêpres ni de Complies. Le titre de l’office, lui, porte toujours la semaine de l’office dit. Recommandation : `office-week`.

### january12Scripture

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : 12 janvier, quand le 13 est un dimanche : quelles leçons de l'Écriture à Matines ?
- Règles citées : CR n. 213 ; VAR n. 24
- Comportement de DO : Le fichier du 12 janvier donne déjà les leçons du dimanche. Une table de transferts les applique une seconde fois : les versets 1 à 3 sont dits deux fois, les versets 10 à 13 sont perdus.
- Lignes de DO : `web/www/Tabulae/Stransfer/f.txt` l. 2 ; `web/cgi-bin/horas/specmatins.pl` l. 1745-1888
- Lecture des rubriques : Le début de la Ire épître aux Corinthiens se lit le samedi quand le Ier dimanche après l'Épiphanie tombe le 13 janvier (n. 213 ; VAR n. 24) : une fois, dans l'ordre.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Leçons de DO, avec la répétition
  - `each-verse-once` : Début de l'épître dit une fois, dans l'ordre
    - Règles : CR n. 213 ; VAR n. 24
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (4)
  - Dates : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12
- `disagreesOn` : `dates` (4)
  - Dates : 2030-01-12, 2036-01-12, 2041-01-12, 2047-01-12
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Vu dans DO en 2030 et 2036 ; 2041 et 2047 aussi, à la réunion des huit heures (25 décembre 2026). Sans effet tant que `saturdayJanuary12Office` vaut `saturday-office` : la 3e leçon est alors celle du mois. Le texte dit sous l'autre option est celui du fichier `Tempora/Nat12`, inchangé. VAR n. 24 dit la même règle que n. 213, à propos de la Sainte Famille célébrée ce dimanche 13 (relecture du lot L1). Recommandation : `each-verse-once` ; l'écart serait classé comme un défaut de DO.

### saintJamesEpistleBeginning

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : IVe dimanche après Pâques tombant un 2 mai : le début de l'épître de S. Jacques se lit-il ce dimanche ?
- Règles citées : CR n. 212 ; CR n. 220
- Comportement de DO : Si la veille a déjà lu ce début, le dimanche prend les 1re et 2e leçons du lundi ; la 2e est suivie de la 3e du dimanche. L'ordre de l'épître est rompu. DO regarde le 1er mai d'avant 1955 (Ss. Philippe et Jacques), pas S. Joseph artisan : le début de l'épître n'est jamais lu, et le lundi répète des versets du dimanche.
- Lignes de DO : `web/www/horas/Latin/Tempora/Pasc4-0.txt` l. 10 ; `web/cgi-bin/horas/specmatins.pl` l. 905, 1892-1942
- Lecture des rubriques : Le dimanche lit l'Écriture du jour, distribuée dans un ordre établi (n. 212, 220a) : le début de l'épître, comme les autres années.
- `readingIsExplicit` : `false`
- Options :
  - `do` : 1re et 2e leçons du lundi, la 2e suivie de la 3e du dimanche
  - `epistle-beginning` : Début de l'épître, comme les autres années
    - Règles : CR n. 212 ; CR n. 220a
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (1)
  - Dates : 2021-05-02
- `disagreesOn` : `dates` (1)
  - Dates : 2021-05-02
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Seul cas en 2020-2050 : Pâques le 4 avril. La même règle vise le dimanche après l'Ascension un 7 mai : aucun cas dans la plage. Recommandation : `epistle-beginning` ; l'écart serait classé comme un défaut de DO.

### conversionOfSaintPaulLesson

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : 25 janvier (Conversion de S. Paul) : quelle est la IIIe leçon de Matines ?
- Règles citées : CR n. 221b
- Comportement de DO : Suite du récit des Actes (ancienne IIIe leçon) : le fichier de 1960 la met à la place de la leçon de la fête.
- Lignes de DO : `web/www/horas/Latin/Sancti/01-25r.txt`, [Lectio4] ; `web/cgi-bin/horas/specmatins.pl` l. 1152-1306
- Lecture des rubriques : Sans leçon abrégée, les leçons propres de l'ancien second nocturne se réunissent en une (n. 221b) : ici un sermon de S. Augustin. À relire : le bréviaire peut porter la leçon que donne DO.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Suite du récit des Actes
  - `former-second-nocturn` : Leçons de l'ancien second nocturne, réunies
    - Règles : CR n. 221b
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (27)
  - Note : Chaque 25 janvier hors dimanche.
- `disagreesOn` : `measured` (27)
  - Note : Les mêmes jours.
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Recommandation : `do`, jusqu'à la lecture du bréviaire de référence.

### singleNocturnSundayVersicle

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Dimanche à un seul nocturne : quel verset suit les neuf psaumes ?
- Règles citées : CR n. 166c ; CR n. 204
- Comportement de DO : Verset du Ier nocturne les dimanches qui ont des versets du temps (Avent, Carême, Noël, temps pascal) ; du IIIe nocturne les autres dimanches.
- Lignes de DO : `web/cgi-bin/horas/specmatins.pl` l. 266-283, 372-452
- Lecture des rubriques : Le verset du nocturne unique est celui du psautier pour le dimanche (n. 166c), après l'antienne du dernier psaume (n. 204). Le Code ne dit pas lequel des trois anciens versets.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Ier nocturne aux temps qui ont leurs versets, IIIe ailleurs
  - `first-nocturn` : Ier nocturne, tous les dimanches
    - Règles : CR n. 166c
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (1167)
  - Note : Dimanches dont le verset vient du psautier, hors du temps pascal et du 24 décembre.
- `disagreesOn` : `measured` (865)
  - Note : Dimanches hors des temps qui ont leurs versets.
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Vu dans DO le 18 janvier 2026 (IIIe nocturne). Les deux options ne divergent que les dimanches sans verset du temps. Recommandation : `do`, jusqu'à la lecture du psautier d'un bréviaire de 1961 ou 1962.

### fridayBeforePentecostMagnificat

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Vendredis entre l'Ascension et la Pentecôte : quelle antienne au Magnificat ?
- Règles citées : CR n. 194 ; CR n. 76a ; VAR n. 26 ; VAR n. 29a
- Comportement de DO : Antienne des IIes Vêpres de l'Ascension, dont les fichiers de ces deux vendredis prennent le commun. Avant l'Ascension, les vendredis reprennent celle du dimanche.
- Lignes de DO : `web/www/horas/Latin/Tempora/Pasc5-5.txt`, [Rank] ; `web/www/horas/Latin/Tempora/Pasc6-5.txt`, [Rank]
- Lecture des rubriques : Les vendredis du temps pascal, l'antienne du Magnificat des IIes Vêpres du dimanche qui précède est reprise (n. 194), et le temps pascal va jusqu'à la Pentecôte (n. 76). Mais VAR n. 26 donne cette règle au temps de Pâques : au sens strict, il finit avant l'Ascension (n. 76a). Et VAR n. 29a donne aux féries d'après l'Ascension, hors psaumes, antiennes des psaumes, verset du nocturne et leçons, tout ce que dit la fête. Sens des mots à relire sur le latin.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Antienne de l'Ascension
  - `preceding-sunday` : Antienne des IIes Vêpres du dimanche qui précède
    - Règles : CR n. 194 ; VAR n. 26
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (22)
  - Note : Soirs des deux vendredis, quand aucune fête ne les occupe.
- `disagreesOn` : `measured` (22)
  - Note : Les mêmes soirs.
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Deux vendredis par an au plus, quand aucune fête ne les occupe : le lendemain de l'Ascension et celui d'avant la Pentecôte (vus dans DO en 2025 et 2026 ; l'identifiant ne nomme que le second). VAR n. 26 et 29a ajoutées à la relecture du lot L1 : la seconde est le seul texte écrit qui appuie DO. Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.

### easterOctaveNuncDimittis

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Octave de Pâques, Complies : le Nunc dimittis a-t-il une antienne ?
- Règles citées : CR n. 190
- Comportement de DO : Des alléluias avant le cantique, et l'antienne « Hæc dies » après.
- Lignes de DO : `web/cgi-bin/horas/horas.pl` l. 532-536, 576 ; `web/www/horas/Latin/Tempora/Pasc0-0.txt`, [Ant 43]
- Lecture des rubriques : Les antiennes sont omises aux petites heures et à Complies le jour de Pâques et toute l'octave (n. 190). À relire : la rubrique peut viser les psaumes seuls, et « Hæc dies » tenir une autre place au bréviaire.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Alléluias avant, « Hæc dies » après
  - `no-antiphon` : Aucune antienne
    - Règles : CR n. 190
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (186)
  - Note : Complies du dimanche de Pâques au vendredi.
- `disagreesOn` : `measured` (186)
  - Note : Les mêmes soirs.
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Recommandation : `do`, jusqu'à la lecture du propre du temps dans le bréviaire de référence.

### littleOfficeTeDeum

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Petit Office de la Sainte Vierge, quand son formulaire omet le Te Deum (Avent, de la Septuagésime à Pâques, Annonciation) : se dit-il si l'office du jour est une fête de la Vierge ?
- Règles citées : —
- Comportement de DO : Omis sous les formulaires du Carême et de l'Avent (celui-ci sert aussi à l'Annonciation), et sous celui de Noël dès la Septuagésime. Dit pourtant si l'office du jour prend le commun de la Vierge : 2 février après la Septuagésime, 11 février, Annonciation (même transférée après Pâques), 8 décembre.
- Lignes de DO : `hc` l. 1922
- Lecture des rubriques : Aucune règle écrite lue sur le Petit Office. Le choix de DO dépend de l'office du jour, que le Petit Office ne célèbre pas.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Dit si l'office du jour prend le commun de la Vierge
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (90)
  - Note : 2 février après la Septuagésime 13, 11 février 15, Annonciation 31 (dont 8 transférées après Pâques), 8 décembre 31.
- `disagreesOn` : `null`
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Sorte `disagreement` provisoire : aucune règle écrite n'a été trouvée dans les copies du Code ni des *Variationes*. Une seule option est admise d'ici là (conventions, « Sortes ») ; la seconde dépend du livre que le propriétaire désigne. Point de décision écrit au lot L16 (28 décembre 2026). Question, comportement de DO et jours refaits à sa relecture (29 décembre 2026) : la question ne nommait que la Septuagésime à Pâques, et 39 des 90 jours n'y sont pas (8 décembre, Annonciations après Pâques). Recommandation : `do`, ou la règle du livre que le propriétaire désigne.

### littleOfficeChristmasVespersPrayer

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Petit Office de la Sainte Vierge, Vêpres au temps de Noël : quelle oraison ?
- Règles citées : —
- Comportement de DO : Deux oraisons, selon que l'office du jour en est à ses Ires ou à ses IIes Vêpres : le formulaire de Noël n'a que les deux premières des trois sections.
- Lignes de DO : `hc` l. 1879-1935 ; `or` l. 34, 74-86
- Lecture des rubriques : Aucune règle écrite lue sur le Petit Office. Un même formulaire change donc d'oraison selon la fête du jour, ce qui paraît une suite du code plus qu'une règle.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Oraison selon les Vêpres de l'office du jour
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (1271)
  - Note : Soirs du 24 décembre au 2 février : premières Vêpres de l'office du jour 227, secondes 1 044.
- `disagreesOn` : `null`
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Sorte `disagreement` provisoire : aucune règle écrite n'a été trouvée dans les copies du Code ni des *Variationes*. Une seule option est admise d'ici là (conventions, « Sortes ») ; la seconde dépend du livre que le propriétaire désigne. Point de décision écrit au lot L16 (28 décembre 2026) ; jours mesurés et lignes de DO complétées à sa relecture (29 décembre 2026). Recommandation : `do`, ou l'oraison du livre que le propriétaire désigne.

### aprilRogationLitanies

- Sorte : `disagreement`
- Phase : `5`
- Groupe : `office-phase-5`
- Question : Rogations tombant en avril : les litanies des saints à la fin de Laudes ?
- Règles citées : CR n. 88 ; CR n. 90 ; VAR n. 27
- Comportement de DO : Litanies à la fin de Laudes quand les Rogations tombent en avril ; rien en mai. Le code de 1960 ne regarde que le mois, prévu pour S. Marc.
- Lignes de DO : `web/cgi-bin/horas/specials.pl` l. 351, 361-365
- Lecture des rubriques : Les litanies mineures n'ont rien dans l'office (n. 88 ; VAR n. 27) ; qui ne prend pas part à la procession n'est pas tenu de les dire (n. 90 ; VAR n. 27).
- `readingIsExplicit` : `false`
- Options :
  - `do` : Litanies à la fin de Laudes en avril
  - `none-in-office` : Rien dans l'office, avril ou mai
    - Règles : CR n. 88 ; CR n. 90 ; VAR n. 27
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `dates` (2)
  - Dates : 2035-04-30, 2046-04-30
- `disagreesOn` : `dates` (2)
  - Dates : 2035-04-30, 2046-04-30
- Notes : Relevée à la conception de la phase 5 (lot L1, 24 décembre 2026). Pâques le 25 mars. Le 25 avril (litanies majeures) est un autre cas : le Code les demande à qui est tenu à l'office (n. 84). VAR n. 27, ajoutée à la relecture du lot L1, dit la même chose dans la rubrique même du bréviaire. Hors de 2020-2050, d'autres jours que le lundi : le mardi aussi si Pâques tombe du 22 au 24 mars, et le mercredi, à l'office du jour seul, si elle tombe le 22 ou le 23 (DO relu en avril 1818, 1940 et 2008 ; la question ne nommait que le lundi jusqu'au 29 décembre 2026). Depuis le lot L16, le Petit Office consulte la même décision, aux Laudes des deux mêmes jours de 2020-2050 : le tableau d'impact ne compte que l'office du jour. Recommandation : `none-in-office`.

## Affichage (phase 3)

### laudesOnlyCommemorationsDisplay

- Sorte : `display`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Comment montrer une mémoire « ad Laudes tantum » à l'écran ?
- Règles citées : —
- Comportement de DO : En-tête « Commemoratio ad Laudes tantum ».
- Lignes de DO : `hc` l. 547-548
- Lecture des rubriques : Choix d'affichage.
- `readingIsExplicit` : `false`
- Options :
  - `do` : En-tête de DO
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (13)
- `disagreesOn` : `null`
- Notes : —

### footOfTheAltarAfterProcession

- Sorte : `disagreement`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Prières au bas de l'autel : les omettre le 2 février, aux Cendres, aux Rameaux et à la messe des Rogations, quand rien ne dit si la messe suit la bénédiction ou la procession ?
- Règles citées : CR n. 424
- Comportement de DO : Omises toujours le 2 février, aux Cendres et aux Rameaux (règle « omit incipit » du formulaire). Dites toujours à la messe des Rogations, dont le formulaire n'a pas cette règle.
- Lignes de DO : `pr` l. 89-94
- Lecture des rubriques : Le n. 424 les fait dire à toute messe, sauf six cas : la messe qui suit la bénédiction et la procession des cierges (a) ou des rameaux (c), celle qui suit la bénédiction et l'imposition des cendres (b), celle de la Vigile pascale (d), la messe des Rogations qui suit la procession des litanies majeures ou mineures (e), et certaines messes après certaines consécrations (f). Quelle messe montrer ces jours-là, il ne le dit pas.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Omises le 2 février, aux Cendres et aux Rameaux ; dites à la messe des Rogations
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (108)
  - Note : 2 février, Cendres et Rameaux : 93. Messe des Rogations, quand elle est celle du jour (lundi et mardi avant l'Ascension) : 15.
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026) ; messe des Rogations (n. 424e) ajoutée à sa relecture, le même jour. Une seule option codée. Même question que palmSundayLastGospel (n. 509 et 510c) : à répondre ensemble. La procession des Rogations n'est pas modélisée (litaniesProcession). L'autre réponse : un choix de l'utilisateur, la messe après la bénédiction ou la procession (prières omises) ou sans elle (prières dites). Recommandation : confirmer DO, et dire à l'écran que la messe du 2 février, des Cendres ou des Rameaux suit la bénédiction, et que celle des Rogations est montrée sans la procession.

### lowMassIncensation

- Sorte : `disagreement`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : 2 février, Cendres et Rameaux : montrer l'encensement d'avant l'introït dans une messe basse ?
- Règles citées : CR n. 426
- Comportement de DO : Montré ces trois jours, à la messe basse. La règle « omit incipit » saute au titre suivant, celui de l'encensement, et avale la ligne « !*S » qui le réserve à la messe solennelle. Les autres jours, cette ligne le cache.
- Lignes de DO : `pr` l. 89-94 ; `web/www/missa/Latin/Ordo/Ordo.txt` l. 60-61
- Lecture des rubriques : L'encensement se fait à la messe solennelle, et peut se faire à toute messe chantée (n. 426). Le Code ne dit pas quelle messe montrer ces jours-là.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Montré ces trois jours
  - `solemn-mass-only` : Réservé à la messe solennelle, comme les autres jours
    - Règles : CR n. 426
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (93)
- `disagreesOn` : `measured` (93)
  - Note : Chaque jour consulté.
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Seule entrée de la phase 3 à point de décision : l'ordinaire la consulte (composeOrdinary), pas le plan ni les propres. Une lecture du code de DO : cet encensement y paraît par un saut de ligne, sans règle qui le demande (supposé). Recommandation : solemn-mass-only.

### holyThursdaySolemnMass

- Sorte : `display`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Jeudi saint : montrer les parties de la messe solennelle (encens, diacre, paix) ?
- Règles citées : CR n. 271 ; CR n. 426
- Comportement de DO : Montrées aux deux messes, même quand une messe basse est demandée : deux encensements, Évangile avec diacre, baiser de paix à la messe chrismale. Les prières de Léon XIII sont ôtées.
- Lignes de DO : `ordo` l. 18-19
- Lecture des rubriques : Choix d'affichage. Le Code distingue messe solennelle, messe chantée et messe basse (n. 271) ; il ne dit pas laquelle montrer.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Parties de la messe solennelle
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : la forme de la messe basse, comme les autres jours. Recommandation : confirmer DO.

### communionOfTheFaithful

- Sorte : `display`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Communion des fidèles pendant la messe : quels textes montrer ?
- Règles citées : CR n. 502 ; CR n. 503
- Comportement de DO : Un lien vers une page à part (Ordo/Communio), la même sous toutes les rubriques : Confiteor et absolution, puis Ecce Agnus Dei et Domine, non sum dignus.
- Lignes de DO : `pr` l. 1268-1273
- Lecture des rubriques : À la communion pendant la messe, le Confiteor et l'absolution sont omis ; restent Ecce Agnus Dei et, trois fois, Domine, non sum dignus (n. 503). Le Code ne dit pas ce que l'app doit montrer à cette place.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Un renvoi, sans texte dans la messe
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (11261)
  - Note : Toute messe, sauf les vendredi et samedi saints.
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée : le moteur note à cette place une omission, sans texte. L'autre réponse : montrer le texte de Ordo/Communio sans le Confiteor ni l'absolution. Recommandation : cette autre réponse, à coder après l'accord du propriétaire sur les lignes à garder.

### leoninePrayers

- Sorte : `display`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Prières de Léon XIII après la messe : quels jours les montrer ?
- Règles citées : —
- Comportement de DO : Montrées après toute messe, dimanches, Noël et messes des défunts compris ; ôtées aux deux messes du Jeudi saint (forme solennelle).
- Lignes de DO : `pr` l. 69 ; `web/www/missa/Latin/Ordo/Ordo.txt` l. 393-415
- Lecture des rubriques : Le Code n'en parle pas (cherché dans la traduction de l'aide de DO). Aucune source dans le dépôt.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Après toute messe non solennelle
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (11230)
  - Note : Toute messe, sauf du jeudi au samedi saints.
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. Il manque une source écrite : à fournir par le propriétaire, rien n'est inventé. Recommandation : confirmer DO en attendant, dans une partie que l'on peut replier.

### kissOfPeaceInLowMass

- Sorte : `display`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Baiser de paix : le montrer à la messe basse ?
- Règles citées : —
- Comportement de DO : Ôté de toute messe non solennelle, des messes des défunts et de la messe du soir du Jeudi saint (« no Pax »). Montré à la seule messe chrismale.
- Lignes de DO : `pr` l. 1208 ; `web/www/missa/Latin/Ordo/Ordo.txt` l. 314-317
- Lecture des rubriques : Le Code n'en parle pas (cherché dans la traduction de l'aide de DO). La rubrique de l'Ordo le réserve au cas où la paix est donnée, sans dire quand.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Montré à la messe solennelle seulement
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (11199)
  - Note : Toute messe basse, hors des messes des défunts.
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : montrer le paragraphe avec sa rubrique. Recommandation : confirmer DO.

### lavaboGloriaPatriInPassiontide

- Sorte : `disagreement`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Temps de la Passion : omettre aussi le Gloria Patri du psaume du Lavabo ?
- Règles citées : CR n. 428
- Comportement de DO : Omis aux messes du temps, du dimanche de la Passion au Jeudi saint, comme à l’introït.
- Lignes de DO : `pr` l. 836-855, 1336-1346
- Lecture des rubriques : Le n. 428 omet le Gloria Patri de l'introït aux messes du temps de la Passion et aux messes des défunts. Il ne parle pas du Lavabo.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Omis, comme à l'introït
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (361)
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'Ordo du missel de 1962 a peut-être une rubrique à cette place (supposé) : à lire dans le missel de référence, encore à désigner. L'autre réponse : le dire. Recommandation : confirmer DO.

### requiemLastGospelBeforeAbsolution

- Sorte : `disagreement`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Messe des défunts suivie de l'absoute : omettre le dernier Évangile ?
- Règles citées : CR n. 510e
- Comportement de DO : Toujours montré. Le code prévoit l'omission quand l'absoute suit (variable $absolutio), mais rien ne pose cette variable. La rubrique de l'Ordo, montrée juste avant à la messe des défunts, dit elle-même l'exception et cite le n. 510e.
- Lignes de DO : `pr` l. 1275-1285 ; `web/www/missa/Latin/Ordo/Ordo.txt` l. 382-383
- Lecture des rubriques : Omis aux messes des défunts suivies de l'absoute, sur le corps ou au catafalque (n. 510e). Le plan de la messe ne sait pas si une absoute suit.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Montré
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : 2 novembre (3 en cas de dimanche). Les messes votives des défunts ne sont pas modélisées.
- `disagreesOn` : `null`
- Notes : Ouverte avec l'ordinaire de la messe au fil (23 décembre 2026). Une seule option codée. L'autre réponse : un choix de l'utilisateur, avec ou sans absoute. Recommandation : confirmer DO : la rubrique de l'Ordo, que l'écran montre déjà en latin, dit l'exception ; la dire aussi en français.

### requiemPrayerAfterGospel

- Sorte : `disagreement`
- Phase : `3`
- Groupe : `display-phase-3`
- Question : Messe des défunts : après l’Évangile, le prêtre dit-il la prière qui suit la réponse du ministre ?
- Règles citées : OM, Évangile des messes des défunts
- Comportement de DO : La même fin qu'aux autres messes : la réponse du ministre, puis la prière du prêtre (« Per evangélica dicta »). Un seul appel, $Laus tibi, porte les deux ; il n'est ôté que pour la Passion.
- Lignes de DO : `pr` l. 1067 ; `web/www/missa/Latin/Ordo/Ordo.txt` l. 126, 131, 136 ; `web/www/missa/Latin/Ordo/Prayers.txt` l. 87-89
- Lecture des rubriques : Aux messes ordinaires, la rubrique de l'Ordo joint cette prière au baiser du livre. Aux messes des défunts, le célébrant ne baise pas le livre, et la rubrique s'arrête à la réponse du ministre. Elle ne dit pas en toutes lettres que la prière est omise.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Prière montrée, comme aux autres messes
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (31)
  - Note : 2 novembre (3 en cas de dimanche), aux trois messes. Les messes votives des défunts ne sont pas modélisées.
- `disagreesOn` : `null`
- Notes : Ouverte à la relecture de l'ordinaire de la messe (24 décembre 2026). Une seule option codée. L'autre réponse : omettre la prière et garder la réponse du ministre. Recommandation : omettre cette prière aux messes des défunts, une fois la rubrique relue dans le missel de référence, encore à désigner ; suivre DO en attendant.

## Hors phase

### sungMassCommemorations

- Sorte : `disagreement`
- Phase : `out-of-phase`
- Groupe : `out-of-phase`
- Question : Messe chantée : quelles commémoraisons ?
- Règles citées : CR n. 111a ; CR n. 434
- Comportement de DO : Avec $solemn en 1960, toute commémoraison est ôtée (sauf dimanche particulier).
- Lignes de DO : `pr` l. 257-258
- Lecture des rubriques : Seules les mémoires privilégiées restent.
- `readingIsExplicit` : `true`
- Options :
  - `do` : Toutes ôtées
  - `privileged-only` : Seulement les privilégiées
    - Règles : CR n. 434
- `writtenRubricsOption` : `privileged-only`
- Réglage courant : `privileged-only`
- État : `provisional` (provisoire, à valider par le propriétaire)
- `appliesOn` : `measured` (à mesurer)
  - Note : Messe basse seulement en phase 2.
- `disagreesOn` : `null`
- Notes : —

### litaniesProcession

- Sorte : `disagreement`
- Phase : `out-of-phase`
- Groupe : `out-of-phase`
- Question : Litanies majeures et mineures : montrer la procession et la messe des Rogations qui la suit, violettes, quand une autre messe est celle du jour ?
- Règles citées : CR n. 81 ; CR n. 82 ; CR n. 86 ; CR n. 88 ; CR n. 89 ; CR n. 130a
- Comportement de DO : Une page par messe du jour, sans procession. La messe des Rogations n’est rendue que quand la férie des Rogations la donne (violette par son titre) ; le 25 avril, la messe de S. Marc, rouge, avec la mémoire des Rogations (rogationsGreaterLitanies).
- Lignes de DO : `Main` l. 26-58
- Lecture des rubriques : La procession et la messe des litanies sont violettes (n. 130a). La procession se tient selon les lieux, au jugement de l’Ordinaire (n. 82, 89) ; la messe des Rogations se dit après elle (n. 86, 89). Rien des litanies à l’office (n. 81, 88). Lecture à établir quand processions et messes de plus seront modélisées.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Messes du jour seulement, sans procession
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (à mesurer)
  - Note : 25 avril (mardi de Pâques si les litanies sont transférées, n. 80) ; lundi, mardi et mercredi des Rogations.
- `disagreesOn` : `null`
- Notes : Ouverte à la relecture de P14 (11 décembre 2026) : le lot l’avait laissée dans l’ADR (« non modélisée »). Hors phase : le plan de la messe ne compte que les messes du jour, sans procession ; la couleur n’a donc pas de partie pour elle. Options et recommandation quand processions et messes de plus seront modélisées. Liée à rogationsGreaterLitanies (mémoire des Rogations à la messe du 25 avril) et à footOfTheAltarAfterProcession (prières au bas de l'autel de la messe des Rogations, n. 424e).

## Propres locaux

### condition196WithoutSubject

- Sorte : `disagreement`
- Phase : `local`
- Groupe : `local`
- Question : Sens de la condition « (196) » sans sujet (horas/Sancti/Brasilia/07-09-ReginaPacis) ?
- Règles citées : —
- Comportement de DO : Évaluée par SetupString ; écart classé vigilia-bug sur [Rank] en phase 1.
- Lignes de DO : `web/www/horas/Latin/Sancti/Brasilia/07-09-ReginaPacis.txt`, [Rank]
- Lecture des rubriques : Sens d'une condition de DO, pas une rubrique.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Comme DO
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (à mesurer)
  - Note : Propre local, hors calendrier général.
- `disagreesOn` : `null`
- Notes : Question déjà ouverte (CLAUDE.md).

### passauCommemorations1960

- Sorte : `disagreement`
- Phase : `local`
- Groupe : `local`
- Question : Les commémoraisons de Tempora/Bavaria/Passaviensis (Nat1-0, Nat29 à Nat31) s'appliquent-elles en 1960 ?
- Règles citées : —
- Comportement de DO : Gardées.
- Lignes de DO : `web/www/horas/Latin/Tempora/Bavaria/Passaviensis/Nat1-0.txt, Nat29.txt, Nat30.txt, Nat31.txt`, [Commemoratio…] ; `web/www/Tabulae/Tempora/Passaviensis.txt`, 6 lignes valables pour 1960
- Lecture des rubriques : Propre local : au propriétaire.
- `readingIsExplicit` : `false`
- Options :
  - `do` : Gardées
- `writtenRubricsOption` : `null`
- Réglage courant : `do`
- État : `pending` (question ouverte au propriétaire)
- `appliesOn` : `measured` (à mesurer)
  - Note : Propre local, hors calendrier général.
- `disagreesOn` : `null`
- Notes : Question déjà ouverte (CLAUDE.md).
