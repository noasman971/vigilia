# Messe

État : **plan de la messe codé (lot P12, 10 décembre 2026)** : jour de la messe, messes du jour,
formulaire, Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, oraison du
couronnement, mémoires (lot P11), couleur (lot P14 ; [calendrier.md](calendrier.md), « Couleur
liturgique »). **Propres composés (lot P13, 11 décembre 2026)** : dix sections, textes de la base
assemblés comme DO (section « Composition des propres »), et parties que la règle ajoute avant et
après la messe (23 décembre 2026 ; section « Parties ajoutées avant et après la messe »). **Phase 2 finie (lot P17, 23 décembre
2026)** : options et dossier du propriétaire (lot P15), commande `mass` (lot P16), durées
([calendrier.md](calendrier.md), « Performance »). **Ordinaire au fil (phase 3,
23 décembre 2026)** : la messe entière, du bas de l'autel aux prières de la fin (section « Ordinaire de la
messe »). L'app la montre (`apps/mobile/src/screens/mass/`). Restent la messe solennelle, et les réponses du
propriétaire aux questions de l'ordinaire. Conception :
[ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md), sections
3.5, 6.2 et 6.3. Calendrier, occurrence et mémoires : [calendrier.md](calendrier.md).

Règle de travail : chaque règle cite sa référence. Une question de rubriques n'est jamais tranchée
seule : elle devient une entrée du [registre](decisions-rubriques.md), réglée selon la politique A
(lecture écrite explicite : `provisional`, réglage sur l'option écrite ; sinon : `do`, `pending`).

Sigles : ceux de l'ADR 0008 (section « Sigles »). `pr` : `missa/propers.pl` ; `Mi` : `missa/missa.pl` ;
`ordo` : `missa/ordo.pl` ; `hc` : `horas/horascommon.pl` ; `Dir` : `Directorium.pm`. Numéros du Code
(CR n. X) : traduction de l'aide de DO, **à vérifier** (Q-E1).

## API

`planMass(date, data, settings)` (`packages/liturgy-engine/src/mass/mass-plan.ts`) rend un `MassPlan` :
jour de la messe (`day`), messes (`masses`, une par numéro), messe montrée (`shownMassNumber`) et
explication du jour. Chaque `PlannedMass` a son explication (étapes et décisions) : formulaire,
parties ajoutées (`addedParts`), `gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronation`,
`commemorations`, `color` (règles : [calendrier.md](calendrier.md), « Couleur liturgique »).
Fonctions pures, sans texte. Règles de l'explication : `mass.*` du catalogue
(`src/explanation/rule-catalogue.ts`).

## Jour de la messe

- DO calcule l'occurrence de la messe avec les rangs des fichiers `missa` (`precedence`, `hc`
  l. 1682-1870). Ils diffèrent parfois de ceux de l'office.
- Point de décision `massPrecedenceRanks` (CR n. 91) : `do`, rangs de la messe ; `office-ranks`
  (réglage courant), gagnant de l'office imposé à la messe (règle `occurrence.office-ranks-for-mass`).
- Consulté seulement quand les deux domaines ont des gagnants d'origine différente : **1 jour** en
  2020-2050, le 9 mars 2049 (office : `Tempora/Quad1-2`, 3.9 ; messe : `Sancti/03-09`, 3, contre
  `Quad1-2` à 2.1 dans `missa`). **Vérifié** (mesure et comparaison).

## Plusieurs messes

- Nombre de messes (`setmissanumber`, `Mi` l. 474-499) : lu sur la règle de la messe 1. « multiple3 »
  donne 1, 2, 3 ; « celebranda aut A aut B » donne A, B. Sinon une messe. Propre aux données de DO.
- Formulaire de la messe n : `<gagnant>m<n>` s'il existe dans `missa` (`hc` l. 1757-1760), sinon le
  gagnant (`Quad6-4rm` et ses messes au Jeudi saint, `12-25m1` à `m3` à Noël, `11-02m1` à `m3`).
- Conditions : DO relance `precedence` par messe avec `$missanumber` = n ; le sujet `missa` des
  conditions (« missa prima », « secunda », « tertia », « longior », « brevior ») vaut n (`SetupString.pl`
  l. 18-39). Aucun `[Rank]` ni aucune ligne de `[Rule]` lue par l'occurrence n'en dépend (relevé dans
  la copie) : l'occurrence est calculée une fois, puis chaque formulaire est relu avec son numéro.
- Messe montrée : point de décision `massNumbersShown` (display) : `do`, messe 1 (toutes calculées) ;
  `choose-per-day`, aucune imposée (`shownMassNumber` nul). Consulté les jours à deux messes ou plus.
- 2020-2050 : 11 323 jours, 11 592 messes ; 11 116 jours à une messe, 145 à deux, 62 à trois
  (**vérifié**, mesure ; nombre égal à l'oracle).

## Formulaire

- Rang et règle de la messe 1 : ceux de la préséance (office de la Vierge le samedi compris, `hc`
  l. 1866-1870). Autre messe : `officestring` du formulaire, conditions de la messe n.
- Commun (`$commune`, `extract_common`, `hc` l. 1596-1610) : celui du gagnant ; en temps pascal, un
  commun `C<n>` prend `p` si `Commune/C<n>p` existe. Aux féries après le Ier dimanche après
  l'Épiphanie, avant le 13 janvier : `Tempora/Epi1-0a` (`hc` l. 1766-1777 ; VAR n. 23). La messe lit
  les communs `C<chiffre>` dans l'office (couche de domaine, ADR 0008, section 4.2).
- Messe des défunts : rang dont la ligne contient « Defunctorum ».
- Règle « Full text » (vendredi et samedi saints, 62 messes) : l'Ordo ne montre que `[Prelude]`
  (`ordo` l. 35-39). Aucune clé de l'Ordo : Gloria, Credo, préface, Communicantes, Hanc igitur,
  couronnement, renvoi et dernier Évangile à `null`, mémoires vides ; ni étape de l'explication, ni
  décision à leur sujet. Ce que la messe en a est dans le texte de `[Prelude]`. Seule la couleur est
  calculée. Texte de `[Prelude]`, et règles « Prelude » et « Post Missam » : « Parties ajoutées avant et
  après la messe », plus bas.
- Gloria et Credo d'une messe « Full text » : DO les évalue dans `specials`, puis `ordo` jette le
  résultat. Cette valeur serait fausse le Samedi saint : « omis », alors que CR n. 431c prescrit le Gloria
  à la messe de la Vigile pascale et que `[Prelude]` le contient. Le plan, l'oracle et la commande `mass`
  la rendaient ; corrigé le 23 décembre 2026.

## Gloria

Port de `gloriflag` (`pr` l. 922-940). CR n. 431, 432. Premier cas vrai :

1. « no Gloria » dans la règle de la messe, ou dans celle du commun sans « Gloria » dans la règle :
   omis.
2. « Gloria » dans la règle (casse comprise) ou dans celle du commun : dit.
3. Messe des défunts : omis. Sanctoral : dit.
4. Avent, Carême (semaines `Adv`, `Quad`) : omis. Temps pascal : dit.
5. Sinon : dit le dimanche seulement.

Aucune décision. 2020-2050, sous `divinum-officium` : 7 836 messes avec, 3 694 sans, 62 où il n'est pas
calculé (« Full text »).

## Credo

Port de `Credo` (`pr` l. 983-1021), option `do` : dit le dimanche, aux fêtes du sanctoral de rang 5 ou
plus hors vigiles, et dans les octaves ; « no Credo » (règle, ou commun sans « Credo » dans la règle)
l'ôte, « Credo » le donne ; « CredoDA » l'ôte. Les branches des mémoires (l. 990-1008) exigent une
autre version : mortes en 1960. CR n. 475, 476.

Deux points de décision :

- `credoSecondClassFeasts` (réglage `listed-feasts-only`, provisoire) : aux fêtes de IIe classe du
  sanctoral, Credo seulement aux fêtes listées (n. 475c, 475e), le dimanche (n. 475a) et dans les
  octaves de Noël, de Pâques et de la Pentecôte (n. 475d : le 26 et le 28 décembre le gardent ;
  testé avec la base). Identification des fêtes listées, **supposée** (lecture mécanique) : marque
  `Festum Domini` de la messe ou de l'office du même fichier (`Sancti/01-13` ne l'a qu'à l'office),
  Vierge (commun `C11`, ou titre « Maria… Virg… »), apôtre ou évangéliste (titre), Chaire de S. Pierre
  (22 février), S. Barnabé (11 juin). Consulté 772 jours ; désaccord 27 : seule S. Laurent
  (10 août en semaine) sort de la liste avec le Credo de DO (S. Anne et S. Joachim : pas de Credo chez
  DO). **Vérifié** sur la base (relevé de chaque fête de IIe classe consultée).
- `credoThirdClassMarianFeasts` (réglage `no-credo`, provisoire ; CR n. 476d) : 11 février et
  12 septembre, fêtes de IIIe classe de la Vierge, où DO dit le Credo (règle `Credo`, commun `C11`) ;
  50 jours.

2020-2050, sous `divinum-officium` : 3 394 messes avec, 8 136 sans, 62 où il n'est pas calculé (« Full
text »).

## Préface

Port de `prefatio` (`pr` l. 1088-1135), avec `Ordo/Prefationes.txt`. La clé est le nom de la section
(`Adv` en 1960 renvoie à `Adv_` : la clé reste `Adv`, comme l'oracle). Section absente de
`Ordo/Prefationes` : clé `null` (DO rend un texte vide ; l'oracle, aucune clé), et l'explication dit
« aucune (X absente) », jamais le nom seul (second tour de la relecture de P12). Premier cas vrai :

1. Préface d'une mémoire (l. 1092-1105) : si ni la règle ni le commun n'en donnent, la première
   mémoire du jour dont la `[Rule]` a `Prefatio=X` ajoute sa ligne à la règle.
2. `Prefatio1960=` de la règle, puis `Prefatio=` de la règle, puis du commun.
3. Avent (semaines `Adv1` à `Adv4`).
4. Temps (l. 1111-1118) : Noël (25 au 31 décembre, 1er janvier), Épiphanie (6 au 13 janvier), Carême,
   Passion, Pâques (jusqu'au mercredi de `Pasc5`), Ascension, Pentecôte.
5. Fin (l. 1119-1123) : Vierge (titre du rang), apôtres (commun `C2b`, `C3b`, `C4b` ; le test `C1$`
   sur un nom en « .txt » est mort), défunts, dimanche (Trinité), commune.

Cinq points de décision, consultés dans cet ordre, chacun avec les issues des précédents (CR n. 482-498) :

| Décision | Réglage | Consultée quand | Jours (2020-2050) |
|---|---|---|---|
| `prefaceFromCommemoration` | `never`, provisoire (n. 483) | une mémoire donne sa préface (cas 1) | 65 ; désaccord 56 |
| `dataPrefaces` | `do`, question ouverte | préface propre `Sacramento`, `Baptista` ou `Dedicatio` | 120 |
| `adventPreface` | `trinity-or-common`, provisoire (n. 482, 494b, 498) | cas 3 atteint | 708 |
| `firstClassFeastOnSundayPreface` | `do`, question ouverte | fête de Ire classe du sanctoral un dimanche, sans préface propre, qui reçoit la Trinité (branche du dimanche ou mémoire du dimanche) | 9 |
| `saturdayOfOurLadyChristmastidePreface` | `do`, question ouverte | messe de la Vierge le samedi, 2 au 12 janvier | 41 ; désaccord 18 (2 au 5) |

- Sous `current`, `firstClassFeastOnSundayPreface` est consultée 4 jours de plus : la vigile de Noël
  un dimanche (2023, 2028, 2034, 2045). L'option `trinity-or-common` d'`adventPreface` ôte la préface
  de l'Avent, et la branche du dimanche est atteinte. Avertissement de `liturgie:comparer`, attendu.
- Option `christmas-january-2-5` : préface de Noël avant la préface propre de la Vierge, du 2 au
  5 janvier (n. 484b, lecture large).
- Toussaint et S. Michel un dimanche : la mémoire du dimanche apporte `Prefatio=Trinitate` ; sous
  l'option `common` de `firstClassFeastOnSundayPreface`, cette ligne est ôtée aussi.
- Une section absente de `Ordo/Prefationes` donne une préface nulle (DO rend un texte vide).

## Canon

Port de `communicantes` (`pr` l. 1161-1184), `hancigitur` (l. 1186-1192) et `specials` (l. 43-48).
CR n. 501.

- Communicantes : Noël (25 décembre au 1er janvier), Épiphanie (6 janvier), octave de Pâques,
  Ascension (jeudi de `Pasc5`), Pentecôte (octave, et samedi de `Pasc6`), sinon commun ; suffixe
  `1962`. Les octaves de l'Épiphanie et de l'Ascension, ôtées en
  1960, ne comptent pas.
- Hanc igitur : `H-Pent` dans les octaves de Pâques et de la Pentecôte (`Pasc0`, `Pasc7`), sinon
  aucun.
- Règle « Communicantes » (Jeudi saint, messe du soir) : DO met la section `[Communicantes]` du
  formulaire à la place des deux ; clé `winner:Communicantes`.
- Point de décision `pentecostVigilHancIgitur` (`do`, question ouverte) : Hanc igitur de la Pentecôte
  dès la vigile ? DO : non (l. 1177, 1186-1190). 31 jours.

2020-2050, sous `divinum-officium` : Communicantes `C-common1962` 10 631, `C-Nat1962` 310,
`C-Pent1962` 279, `C-Pasc1962` 217, `C-Epi1962` 31, `C-Asc1962` 31, `winner:Communicantes` 31,
aucun 62 (« Full text ») ; Hanc igitur `H-Pent` 465, `winner:Communicantes` 31, aucun 11 096.

## Renvoi et dernier Évangile

Renvoi (`itemissaest`, `pr` l. 1244-1261 ; CR n. 507) : « Ite, missa est, alleluia » dans l'octave
de Pâques (`Pasc0`) ; « Requiescant in pace » aux messes des défunts ; « Benedicamus Domino » si la
règle le dit (ligne seule) ; sinon « Ite, missa est ». Les branches de `$solemn` (Fête-Dieu suivie de
la procession, messe solennelle) sont hors de la phase 2 : messe basse.

Dernier Évangile (`CheckUltimaEv`, l. 1212-1215 ; `Ultimaev`, l. 1275-1311 ; CR n. 509, 510) :
l'Initium de S. Jean, sauf « no Ultima Evangelium » (troisième messe de Noël, `Quad6-0r`,
`Quad6-4rm2`). Point de décision `palmSundayLastGospel` (`do`, question ouverte) : DO n'en donne
aucun aux Rameaux (messe après la procession, n. 510c) ; option `proper-without-procession` :
dernier Évangile propre (n. 509). 31 jours.

2020-2050, sous `divinum-officium` : `ite` 11 189, `ite-alleluia` 217, `requiescant` 93,
`benedicamus` 31, aucun 62 ; Initium 11 437, aucun 155 (62 « Full text », 93 « no Ultima
Evangelium »).

## Couronnement

DO (`check_coronatio`, `Dir` l. 295-299 ; `oratio`, `pr` l. 249-255) : oraison pour le pape chaque
18 mai (date écrite dans `check_coronatio`), sans regarder le jour (même à l'Ascension). Point de
décision `papalCoronationAnniversary` (réglage `configured`, provisoire ; CR n. 91, 363, 364, 449,
450) :

- `may-18-with-impediments` : 18 mai, omise aux messes des défunts et les jours des n° 1, 2, 3 et 8 du
  tableau n. 91, renvoyée au premier jour suivant qui n'est pas aux n° 1, 2, 3 ou 8 (lecture a,
  ci-dessous ; au plus 7 jours examinés) ;
- `configured` : jour lu dans le réglage `papalCoronation` (mois, jour), même empêchement et renvoi ;
  omise sans réglage. Le nom vient du réglage à part `popeName` (« N. » sans lui ; ci-dessous, « Noms
  du pape et de l'évêque »).

Nom du pape (relecture de P12, second tour ; forme : relecture de P13). DO le lit dans son réglage
« Pope » (`$pope` ; `web/www/missa/missa.setup` l. 2, défaut « Leone,Leo » ; `missa.dialog` l. 2 ;
chargé par `missa.pl` l. 102-111, `loadsetup` puis `set_runtime_options`). `replaceNpb` (`pr`
l. 814-834) le décline : le réglage donne l'ablatif (« Leone »), d'où « Leonem » dans l'oraison (`pr`
l. 253, accusatif) et « Leone » au canon (« una cum fámulo tuo Papa nostro N.p », `Ordo/Ordo.txt`
l. 216 ; `pr` l. 49). « N. » seulement si le réglage est vide. L'oracle (`liturgie:oracle`) tourne sans
ce réglage : il rend « N. » (`tools/reference/README.md`, « Réglages de DO absents de l'oracle »).
Vigilia prend le nom du réglage `popeName` sous chaque option, comme le réglage « Pope » de DO (quelle
que soit la date) ; sans réglage, `null` (« N. »), comme l'oracle. Le défaut de DO n'est pas repris :
le nom du pape régnant est un réglage, pas une donnée du moteur (décision technique). Écart au rendu
par défaut du site de DO, noté ici. La clé comparée `coronatio` ne porte que « dite » ou « omise ».
Depuis le lot P13, les clés des propres `Oratio`, `Secreta` et `Postcommunio` comparent aussi le
« N. » de l'oraison jointe. Le moteur le rend sans `popeName`, comme l'oracle : la passe de fidélité
ne voit donc pas cet écart (**vérifié** : « N. » dans les trois sections de l'oracle chaque 18 mai
de 2020-2050, 31 fois chacune, et 0 écart de fidélité ; `tools/reference/README.md`, « Réglages de DO absents de l'oracle »).
Forme du nom : deux formes saisies, aucune déclinaison (ci-dessous, « Noms du pape et de l'évêque »).
Le Te igitur de la Vigile pascale (`Quad6-6r [Prelude]`) porte aussi « N.p » et, dans la même phrase,
« N.b » (l'évêque) : DO les montre tels quels. `replaceNpb` n'est appelé que par `specials` (`pr`
l. 49-50), sur l'Ordo, avant que `ordo` ne mette `[Prelude]` à sa place, et par l'oraison du
couronnement (l. 253) : **vérifié** dans le code, et sur le texte de l'oracle (« N.p » et « N.b » y
restent). Vigilia les garde aussi ; y mettre les noms des réglages (`popeName.ablative` et
`bishopName.ablative`) revient à l'ordinaire au fil, avec le canon (« Ordinaire de la messe »).

Jour du renvoi : **question ouverte** (relecture de P12, 11 décembre 2026 ; registre, notes de
l'entrée). N. 449 renvoie à n. 363 ; n. 450 renvoie l'oraison empêchée au premier jour suivant « non
ainsi empêché », « de la même manière » que la messe votive conventuelle (n. 364) ; n. 364 dit que
l'oraison suit le renvoi de cette messe, et n. 363b renvoie la messe au premier jour suivant qui n'est
pas de Ire classe. Deux lectures :

- (a) premier jour suivant qui n'est pas aux n° 1, 2, 3 ou 8 (n. 450 à la lettre) : **codée** ;
- (b) premier jour suivant qui n'est pas de Ire classe (n. 363b) : non codée, recommandée au
  propriétaire ; elle deviendra une option si elle est retenue.

Elles diffèrent dès qu'un jour qui suit l'empêchement est de Ire classe sans être aux n° 1, 2, 3 ou 8 :
l'oraison va à ce jour sous (a), au premier jour suivant hors de la Ire classe sous (b). Aucun jour de
2020-2050 ne les sépare sous les réglages par défaut (`configured` sans date ; le 18 mai à l'Ascension
donne le 19 sous les deux). Avec une date réglée, en 2020-2050 (**vérifié** sur la base publique,
numéros n. 91 du moteur) :

- 20 avril, Pâques le 20 avril 2025 : (a) 21 avril, lundi de Pâques (n° 10) ; (b) 28 avril, après le
  dimanche in Albis (n° 6) ;
- 31 octobre, Christ-Roi (n° 3) en 2021, 2027 et 2032 : (a) 1er novembre, Toussaint (n° 11) ; (b)
  3 novembre, après les Défunts (n° 8) ;
- 23 juin 2028 et 28 juin 2030, Sacré-Cœur (n° 3) : (a) 24 juin (S. Jean-Baptiste) et 29 juin
  (S. Pierre et S. Paul), n° 11 ; (b) 25 et 30 juin.

Fenêtre de (b) : le renvoi peut aller jusqu'à 13 jours (**mesuré** sur tout le domaine du moteur,
1583-4099, sous `current` et `divinum-officium`). Jeudi saint 22 mars 2035 ou 2046 (Pâques le 25) :
4 avril, l'Annonciation et S. Joseph étant renvoyées aux lundi et mardi après le dimanche in Albis
(n° 11). Plus longue suite de jours de Ire classe : 17 (du dimanche des Rameaux au mardi après le
dimanche in Albis, par exemple en 1595). Si (b) est retenue : recherche vers l'avant sans fenêtre fixe,
ou fenêtre d'au moins 13 jours. Empêchement perpétuel (n. 363a : nouvelle date fixe) : à la charge du
réglage, qui donne la date.

Le réglage refuse le 29 février : le Code ne dit pas où tombe l'anniversaire les années communes, et
`configured` ne dirait l'oraison qu'une année sur quatre. Question de rubriques non tranchée, posée au
propriétaire dans les notes de `papalCoronationAnniversary` (registre ; relecture de P12).

Consultée seulement quand une option dit l'oraison : chaque 18 mai, et le 19 mai 2023, 2034, 2045
(Ascension le 18) : 34 jours. Tests dans les deux sens, avec la base : 18 mai 2023 (DO : dite ;
`may-18-with-impediments` : omise) et 19 mai 2023 (l'inverse).

Correspondance des n° 1, 2, 3, 8 de n. 449 avec les étiquettes du tableau n. 91 du moteur
(`precedenceSlot`) : **supposée**, numéros à vérifier ; chacun des 28 numéros est testé sans base
(seuls 1, 2, 3 et 8 empêchent). La fenêtre de 7 jours (lecture a) : la plus longue suite de jours aux
n° 1, 2, 3 ou 8 est de 4 (Jeudi saint à Pâques ; **vérifié** sur 2026 : n° 2, 2, 2, 1, puis 10).

Couronnement dit un dimanche des Missions sous l'option `sub-unica` de `missionSundayCollect` :
point de décision `coronationOnMissionSunday` (« Composition des propres », règle 7).

## Noms du pape et de l'évêque

Décision technique (relecture de P13 ; réglages à part depuis le second tour). Deux réglages du moteur,
sans date, car le canon nomme le pape et l'évêque à chaque messe (« N.p » et « N.b » d'`Ordo/Ordo.txt`
l. 216 et de `Quad6-6r`, composés par l'ordinaire au fil ; réglages « Pope » et « Bishop » de `missa.dialog`) :

- `popeName` : nom du pape régnant. Accusatif pour « N.p » de l'oraison du couronnement
  (`Commune/Coronatio` : « Leonem »), ablatif pour « N.p » du canon (« Leone ») ;
- `bishopName` : nom de l'évêque du lieu. Ablatif pour « N.b » du canon ; l'accusatif servira à
  l'oraison pour l'évêque (CR n. 449), que DO ne compose pas.

Chacun se donne sous les deux formes des textes (`LatinNameForms` : `accusative`, `ablative`), saisies
telles quelles. Le moteur ne décline aucun nom. DO garde l'ablatif seul et en tire l'accusatif par la
dernière lettre (`replaceNpb`, `pr` l. 814-834) : « Leone » donne « Leonem », mais « Ioanne Paulo »
donne « Ioanne Paulum », un latin faux. Un nom décliné par le moteur serait un texte inventé ; deux
formes saisies n'en produisent aucun. Les formes sont contrôlées (non vides, d'une ligne) ; une chaîne
seule est refusée, comme la forme du premier tour (nom dans `papalCoronation`, qui ne garde que le
jour). Sans réglage : « N. », comme l'oracle (DO, sur son site, rend le nom de `missa.setup`). À
signaler au propriétaire, qui saisira les deux formes de chaque nom.

Seules les marques « N.p » et « N.b » reçoivent le nom. L'Exsultet de la Vigile pascale et l'oraison pour le
pape du Vendredi saint ont « N. » sans marque dans la base : ils le gardent, nom réglé ou non.

Dans l'app, le pape régnant est nommé d'office (propriétaire, 29 décembre 2026) : Léon XIV, « Leonem » et « Leone », les formes que DO
donne à ce nom, et « Léon » en français (`REIGNING_POPE`, `apps/mobile/src/preferences/settings.ts`). Un nom effacé le remet ; un autre
nom saisi prend sa place. À changer là au prochain pape. L'évêque est celui du
diocèse où l'on est, trouvé sur le téléphone ou choisi dans une liste ; un nom saisi prend sa place. Son prénom latin attend une relecture :
d'ici là, le latin garde « N. » ([dioceses.md](dioceses.md)).

## Mémoires

Mémoires de la messe n : lot P11 ([calendrier.md](calendrier.md), « Commémoraisons (lot P11) » ; ADR
0008, section 6.2). Le plan de la messe les calcule avec le formulaire de la messe n.

## Composition des propres

`composeMass(plan, massNumber, data, texts, settings)` (`src/mass/compose-mass.ts`, lot P13) rend un
`ComposedMass` : dix sections dans l'ordre de l'Ordo (`Introitus`, `Oratio`, `Lectio`, `Graduale`,
`Evangelium`, `Offertorium`, `Secreta`, `Prefatio`, `Communio`, `Postcommunio`), chacune avec son
texte et ses sources (domaine, fichier, section, condition de la variante), et son explication. Les sources ne citent
que les textes rendus : `[Graduale]` n'y paraît plus quand `[GradualeP]` ou `[Tractus]` le remplace ; la `[Rule]`, lue
sans être montrée, n'est pas citée. Elle
prend `data` (l'instantané du plan) en plus de la signature prévue par l'ADR 0008 : les mémoires
relisent les en-têtes par `officestring`. Messe « Full text » (vendredi et samedi saints) : aucune des
dix sections, comme l'Ordo de DO (`ordo` l. 35-39). À part des dix sections : `prelude` et
`postMissam`, les parties que la règle ajoute (section suivante). Port de `pr` et d'`ordo` (licence
MIT, avis en tête des fichiers).

Règles, dans l'ordre où elles s'appliquent :

1. **Lecture d'un texte** (`src/text/text-resolution.ts`) : domaine de lecture de `setupstring_layers`
   (un fichier absent de `missa`, et tout nom en « C<n> » ou « Comment », se lit dans `horas`) ;
   dernière variante dont la condition est vraie, avec le contexte complet du jour
   (`createTextConditionContext` : `tempore` porté de `get_tempus_id`, `missa`, `die`, `feria`,
   `commune`, `officio`, `ad missam`, `mense`, `anno`) ; texte dépendant du jour : lignes à conditions
   (`processConditionalLines`), puis renvois gardés (`src/text/kept-references.ts`, comme
   `get_loadtime_inclusion` : lignes blanches qui précèdent avalées, cible terminée par un seul « \n »,
   substitutions, renvois imbriqués jusqu'à 7 niveaux). Cible absente : `⟦manquant fichier:section⟧`
   (DO : « … is missing! »). Rien n'est inventé ni complété.
2. **Fichiers lus comme DO les charge** : formulaire (`%winner`) et mémoire retenue par `officestring`
   (semaine du mois versée sur `Pent…` et `Epi…`), commun (`%commune`) par `setupstring`.
3. **Forme de `setupstring`** : une section lue est suivie d'une ligne vide (celle qui la sépare de la
   suivante dans le fichier). La base ne garde pas cette ligne : elle est **supposée** présente. Faux
   pour la dernière section d'un fichier sans ligne vide finale : 273 sections en 2020-2050,
   identiques aux lignes vides près (ci-dessous).
4. **Introït, offertoire, communion, graduel, leçon, Évangile** (`getitem`, `pr` l. 857-903) :
   section du formulaire, sinon du commun, sinon (formulaire du temporal) du dimanche de la semaine ;
   `GradualeP` au temps pascal, `Tractus` en Carême, `GradualeF` en semaine pour le dimanche ;
   « (Alléluia…) » dé-parenthésé au temps pascal, ôté sinon ; « (texte) » devient `<<texte>>`.
   Séquence (`Sequentia`). Leçon : `$Deo gratias`. Évangile : « ¶ » ôté, « v. » en tête,
   `$Gloria tibi` et `$Laus tibi`, sauf la Passion (règle `Passio`) ; Jeudi saint, règle `Maundi` :
   Mandatum, sans ses rubriques simples ni ses parenthèses (`norubr1`).
5. **Oraisons** (`oratio`, `pr` l. 161-375 ; `src/mass/orations.ts`) : `<type>W` en semaine, sinon
   `<type>`, du dimanche (règle `Oratio Dominica`), du commun ; « N. » remplacé par [Name] ;
   oraison du commun des souverains pontifes (règle `OPapa…`) ; Triduum, « &psalm(n) _ » ;
   *sub unica* (règle du formulaire ou de la mémoire retenue, dimanche des Missions) : conclusion de
   l'oraison du jour ôtée. Invitation `$Oremus` (sauf la secrète), `Flectamus` aux Quatre-Temps.
   Oraison du couronnement : conclusions ôtées, `$Papa`, `Commune/Coronatio`, « N.p » remplacé par
   l'accusatif du nom du pape donné par le réglage (`popeName.accusative`), tel quel, ou par « N. »
   sans réglage (ci-dessus, « Noms du pape et de l'évêque »).
6. **Mémoires** : à la collecte, la liste du plan (lot P11), dans son ordre. À la secrète et à la
   postcommunion, la liste refaite pour chaque oraison, comme DO (`getcommemoratio($commemo, $type)`,
   `setcc` seulement si le texte existe, limite de 1960 comptée pour chaque oraison ;
   `src/mass/oration-commemorations.ts`, relecture de P13, second tour) : elle se calcule avec les
   réglages du plan, dans un carnet à part (ses décisions sont celles de la collecte). Si elle diffère
   de celle de la collecte, point de décision `secretPostcommunionCommemorations` (désaccord, `pending`,
   réglé sur `do` ; CR n. 480 et 505 : autant de secrètes et de postcommunions que de collectes, dans
   le même ordre), tracé au carnet de la composition (étape `commemorations.mass-oration-list`) :
   `do` garde la liste de l'oraison ; `same-as-collect` reprend celle de la collecte, et une mémoire
   sans texte pour l'oraison est marquée `⟦manquant fichier:section⟧` (la marque tient lieu de la
   mémoire, conclusion comprise). Jours (vigile de l'Ascension, **mesuré**) : le 20 mai 2020 et les 17 mai 2023, 2034,
   2045, S. Bernardin ou S. Pascal Baylon à la collecte, aucune mémoire à la secrète ni à la
   postcommunion (DO cherche leur secrète dans `Commune/C5p`, absent) ; hors de 2020-2050, le 10 mai
   1961, 1972, 2051, 2056, S. Antonin à la collecte, Ss. Gordien et Épimaque à la secrète et à la
   postcommunion (`Commune/C4p`, absent). Avant le second tour, la liste de la collecte servait aux
   trois oraisons et une mémoire sans texte était passée sans le dire : même texte que DO en
   2020-2050, pas le 10 mai de ces quatre années. Office commémoré : forme de
   `getcommemoratio` (« !Commemoratio <titre> », « v. »), avec son commun ; texte inclus
   (`[Commemoratio <type>]`) : refus de 1960 de `commemoratio` (octave, dimanche, vigiles), « N. » en
   `<<N.>>`. Chaque mémoire passe par `delconclusio` : « _ » et `$Oremus` avant la première (sauf la
   secrète), conclusions ôtées, la dernière remise à la fin ; au plus deux oraisons un jour de IIe
   classe et plus, trois sinon (compte de DO). Vigile (règle `Vigilia`), leçons des Quatre-Temps
   (`LectionesTemporum`, règle `LectioL<n>`, titres « !! »).
7. **Dimanche des Missions, option `sub-unica`** (réglage courant de `missionSundayCollect`, CR
   n. 453 à vérifier) : l'oraison de la Propagation (`Tempora/10-DUP [Commemoratio <type>]`, titre
   gardé) est jointe juste après l'oraison du jour, sans « _ » ni `$Oremus`, et sa conclusion conclut
   les deux ; les autres mémoires suivent. Forme du chemin *sub unica* de DO d'avant 1960,
   **supposée** pour 1960 : question ouverte, écrite au registre (notes de `missionSundayCollect`,
   question 1 : forme codée, ou celle que DO donne à l'oraison du pape ; recommandation : la forme
   codée). Sous cette option, la Propagation n'est pas une mémoire de la liste, même un 20 octobre : la
   table des transferts de l'option n'a pas la ligne T17 (`Commune/Propaganda`), qui n'existe que sous
   `do` (lot P11 corrigé au lot P13). Oraison du couronnement dite le même dimanche (latent : seul un
   jour réglé du 18 au 24 octobre le donne) : deux oraisons seraient jointes *sub unica* (n. 449 et
   453), et n. 445 n'en admet qu'une. Point de décision `coronationOnMissionSunday` (relecture de P13,
   second tour ; `pending`, réglé sur `do` ; `src/mass/mission-sunday-coronation.ts`), consulté au
   plan avant les mémoires : `do`, forme de DO, oraison du pape jointe et Propagation dite en mémoire
   (elle entre dans la liste du plan) ; `coronation-only`, Propagation omise (n. 445 et ordre de
   n. 444c ; recommandation). Le plan donne la forme retenue (`PlannedMass.propagation` :
   `commemoration`, `sub-unica`, `omitted`, ou `null` un autre jour) ; la composition la lit. La
   ligne T17 n'est pas reprise sous `do` : la table des transferts reste celle de `sub-unica`. Avant
   le second tour, la composition joignait les trois oraisons sous la seule conclusion de celle du
   pape (contraire à n. 445, ni DO ni une lecture).
8. **Préface** : section `<préface du plan>` de `Ordo/Prefationes` ; « \*…\* » remplacé par le texte de
   `Prefatio=X=texte;` (règle, ou ligne ajoutée par une mémoire), sinon les « \* » ôtés ; rubriques
   simples ôtées (`norubr`).
9. **Jetons** gardés (l'ordinaire au fil les développe) : `$Oremus`, `$Per Dominum`, `$Qui tecum`,
   `$Deo gratias`, `$Gloria tibi`, `$Laus tibi`, `$Papa`, `&Gloria`, `<<…>>`, « _ », « ! », « !! ».
   `Flectamus` et `Dominus vobiscum` sont lus dans `Ordo/Prayers` (comme DO).

Point de décision `nonRubrica1960Condition` (confirmation, `pending`) : une variante sous « non
rubrica 1960 » passe par lui (règle `texts.non-rubrica-1960`). Avec le contexte complet du jour, la
condition est fausse, comme chez DO. Les 10 clés sont dans `missa Tempora/Pasc5-3` et `Pasc5-3t`
(vigile de l'Ascension). La liste des mémoires de la messe (lot P11) lit `[Commemoratio Oratio]` du
gagnant avec le temps (`tempore`) et par ce point (relecture de P13) : la condition est tracée au
plan de chaque vigile de l'Ascension, 31 jours en 2020-2050 (**mesuré**, `compose-mass.test.ts`) ;
la composition ne lit aucune des 10 clés. Les listes de la secrète et de la postcommunion (règle 6)
relisent `[Commemoratio Secreta]` et `[Commemoratio Postcommunio]` du gagnant dans leur carnet à
part : la condition y est fausse aussi, et sa trace n'est pas reprise au carnet de la composition. Le test avec la base lit les 10 clés le 13 mai 2026 :
toutes fausses, chacune tracée.

Correction du lot P11 faite au lot P13 : le 20 octobre un dimanche (2024, 2030, 2041, 2047), la mémoire
de `Sancti/../Commune/Propaganda` (code 2) n'était pas admise (chemin non normalisé) ; le texte inclus
`Tempora/10-DUP` (code 10) la remplaçait. Même identifiant, donc la clé `commemorations` était égale ;
le texte, non. Elle est maintenant admise et gardée, comme chez DO. Jours consultés en 2020-2050 :
`seasonCommemoration` et `commemorationOrder` 207 (203 avant), `massCommemorationLimitChoice` 73 (69).

## Parties ajoutées avant et après la messe

La règle du formulaire peut ajouter à l'Ordo deux sections du formulaire (`ordo` l. 35-66 ;
`src/mass/added-parts.ts`). Règle propre à DO : aucun numéro du Code n'est cité.

| Règle | DO | Effet | Jours (messes en 2020-2050) |
|---|---|---|---|
| `/prelude/i` | l. 41-53 | `[Prelude]` avant l'Ordo | Chandeleur (`Sancti/02-02` 29, `02-02-quadp` 2), Cendres (`Quadp3-3`, 31), Rameaux (`Quad6-0r`, 31), Jeudi saint, messe 1, chrismale (`Quad6-4rm1`, 31) |
| `/Post Missam/i` | l. 55-66 | `[Post Missam]` après l'Ordo | Jeudi saint, messe 2, in Cena Domini (`Quad6-4rm2`, 31) |
| `/Full text/i` | l. 35-39 | l'Ordo est vidé, la règle devient « Prelude » : `[Prelude]` seule, « Post Missam » n'est plus lue | vendredi et samedi saints (`Quad6-5r`, `Quad6-6r`, 31 chacun) |

- La règle lue est celle du formulaire de la messe. La seule ligne que `pr` ajoute à `$rule` en 1960,
  « Prefatio=… » (l. 1101), vient après ces tests, pendant l'affichage : sans effet (**vérifié**, code
  relu et oracle). Les suffrages (« Suffr…=… », l. 340 et 347) ne sont jamais atteints en 1960 :
  `oratio` rend son texte avant (l. 336-339).
- **Plan** : `PlannedMass.addedParts`, liste de `Prelude` et `Post Missam` (vide le plus souvent),
  lue sans les textes ; étapes `mass.prelude`, `mass.post-missam` et `mass.full-text`.
- **Composition** : `ComposedMass.prelude` et `ComposedMass.postMissam`, chacune avec sa section, son
  texte et ses sources, ou `null` quand la règle ne la demande pas. Champs à part : les dix sections
  de l'Ordo (`PROPER_SECTIONS`) ne changent pas.
- **Texte** : lu comme les propres (règles 1 à 3 ci-dessus : variante du jour, conditions, renvois
  gardés, ligne vide de fin), puis rendu tel quel. `ordo` prend la section sans `getitem` ni
  `specials` : parenthèses, « (Alléluia…) », « _ », rubriques « ! », jetons (`&Gloria`,
  `&DominusVobiscum`, `$Per Dominum`…), « N.p » et « N.b » y restent, et aussi des marques
  qu'aucune des quatorze sections de l'Ordo de l'oracle ne contient (**mesuré**, 2020-2050) :
  - `wait5`, `wait10`, `wait16` (Samedi saint) et l'accent grave (vendredi et samedi saints) : marques
    d'édition, que DO ôte à l'affichage (`webdia.pl`, `setcell`, l. 690 et 694) ;
  - `&Alpha;`, `&Omega;` et `&Psi;` (Samedi saint) : entités HTML (lettres grecques), pas des jetons
    « & » de DO.
- **Texte absent** : une section demandée et absente du formulaire est dite absente
  (`⟦manquant fichier:section⟧`), jamais remplacée. DO n'afficherait rien (chaîne vide). Aucun cas en
  2020-2050.
- Ces textes sont longs (blancs de fin ôtés) : `[Prelude]` du Samedi saint 69 581 caractères, du
  Vendredi saint 42 599, des Rameaux 13 539 ; `[Post Missam]` 7 327 ; Chandeleur 7 298, Cendres 4 422,
  messe chrismale 138. Les deux premiers finissent leur fichier : Vigilia y met une ligne vide de plus
  que DO (règle 3, « fin de fichier »), sans autre effet.
- Durée : sous Node, composer le Vendredi saint prend 0,2 ms et le Samedi saint 0,4 ms (médianes), pour
  0,3 ms un jour ordinaire ; sous `--jitless`, 0,2 et 0,4 ms, bien moins qu'un jour ordinaire (1,3 ms).
  **Mesuré** sur les 365 jours de 2026, propres seuls, textes relus, médiane de 15 calculs par jour, trois
  fois (script jetable). Dans le budget ([calendrier.md](calendrier.md), « Performance »).
- Ligne de commande : `mass` les montre à leur place, avec leurs sources
  (`packages/liturgy-cli/README.md`).
- L'ordinaire au fil (section suivante) les coupe en paragraphes et y met les noms du pape et de l'évêque
  (Te igitur de la Vigile). À l'affichage : ôter `wait<n>` et l'accent grave, lire les entités HTML comme
  des lettres (`@vigilia/text-markup`) ; l'orthographe (section « Orthographe »).

## Ordinaire de la messe

Phase 3, 23 décembre 2026. `composeOrdinary(plan, massNumber, data, texts, settings)`
(`src/mass/ordinary/`) rend la messe entière dans l'ordre où elle se dit : parties, paragraphes,
morceaux. C'est le port de l'étage du texte de DO (`specials`, `pr` l. 21-113 ; `resolve_refs` et
`expand` pour les appels), sans son affichage (`setcell` : orthographe, balises). L'Ordo est
`Ordo/Ordo`, section `__preamble`, telle que la base la donne. Aucun texte n'est écrit dans le code.

### Ce que rend le moteur

| Type | Contenu |
|---|---|
| `ComposedOrdinary` | Date, numéro de la messe, formulaire, `isFullText`, `parts`, explication (celle des propres, puis celle de l'ordinaire) |
| `MassPart` | `key` (22 clés, `MASS_PART_KEYS`), titre latin de l'Ordo ou `null`, nature (`ordinary`, `proper`, `mixed`), `blocks`, `omission` |
| `MassBlock` | Paragraphe : ce qui est entre deux lignes vides. `title` : « Incensatio », au milieu de l'offertoire ; sinon `null` |
| `MassTextPiece` | Texte brut de la base, jeton qui l'a donné (`&introitus`, `$Per Dominum`) ou `null`, textes lus (`sources`), `parentheses`, `isJoined` |
| `MassOmission` | Ce qui est omis, à sa place, avec sa raison et les numéros du Code (à vérifier) |

- **Parties** : `prelude`, `foot-of-the-altar`, `incensation`, `introit`, `kyrie`, `gloria`, `collect`,
  `epistle`, `gradual`, `gospel`, `creed`, `offertory`, `secret`, `preface`, `canon`,
  `communion-preparation`, `communion`, `postcommunion`, `conclusion`, `last-gospel`,
  `leonine-prayers`, `post-missam`. Elles commencent à des ancres lues dans le texte de l'Ordo
  (`PART_ANCHORS` : un titre, « # » ou « !! » ; pour le dernier Évangile, qui n'en a pas, son crochet
  `!*&CheckUltimaEv`), jamais à un numéro de ligne. Un titre de l'Ordo que le moteur ne connaît pas fait
  échouer un test avec la base.
- Une partie omise ce jour-là (Gloria, Credo) est rendue vide, avec son `omission`. Une partie que la
  **forme** de la messe saute suit l'un de deux cas : l'encensement d'avant l'introït, à une messe basse, n'est
  pas rendu du tout ; les prières de Léon XIII, à la forme solennelle (Jeudi saint, 62 messes), sont rendues
  vides, avec l'omission `solemn-mass`.
- **Texte** : jamais réécrit. Les marques restent (« ! », « v. », « r. », « + », « _ », `wait5`) :
  `@vigilia/text-markup` les lit. Seuls « N.p » et « N.b » sont remplacés par `popeName.ablative` et
  `bishopName.ablative`, « N. » sans réglage, y compris dans le Te igitur de la Vigile pascale, que DO
  laisse tel quel. Un « N. » sans marque reste « N. », même avec les noms réglés : dans l'Exsultet de la
  même Vigile et dans l'oraison pour le pape du Vendredi saint, rien ne dit au moteur quel nom mettre. La partie
  `prelude` de la Vigile montre donc « N. » à un endroit et le nom à l'autre (**vérifié**, 2026).
- **`parentheses`** : `rubric` pour l'Ordo, les prières et les parties ajoutées, où « (…) » est une
  rubrique ; `said` pour les dix propres, où `composeMass` a déjà mis les rubriques entre `<<…>>`.
- **`isJoined`** : la phrase du morceau précédent continue. Communicantes et Hanc igitur : la ligne
  suivante de l'Ordo finit la phrase ; l'insert du Hanc igitur continue celle qui le précède. Un insert
  peut commencer par une rubrique (« ! »), au milieu de la phrase. DO joint ces lignes aussi (`ordo`
  l. 123-141), sauf la fin du Hanc igitur un jour sans insert : l'appel vide sort avant (l. 115), et un retour à
  la ligne reste au milieu de la phrase. Vigilia joint ce jour-là aussi : aucun mot ne change, et la comparaison
  ne voit pas l'écart, car elle réduit les blancs (**vérifié**, `test-oracle/ordinary-text.test.ts`).
- **`sources`** : textes lus, avec leurs lignes pour l'Ordo et le renvoi. Pour un morceau de propre, ce sont
  ceux de toute la section composée : nom du saint (`[Name]`) et oraisons des mémoires compris. La collecte du
  7 octobre cite ainsi `Commune/C4`, le commun de la mémoire de S. Marc, qui est un autre morceau (**vérifié**).
  Ne pas les montrer comme l'origine d'un morceau.
- **`ember-lessons`** (raison d'une omission) : des leçons précèdent la collecte (règle « LectioL »).
  Quatre-Temps, mais aussi mercredi de la 4e semaine de Carême et mercredi saint (CR n. 467).
- **Texte absent** : `⟦manquant …⟧`, sans source, jamais remplacé. Aucun en 2020-2050 sous les
  réglages par défaut (**mesuré**). Sous l'option `proper-without-procession` de
  `palmSundayLastGospel`, le dernier Évangile propre des Rameaux est dit absent : le formulaire n'a pas
  cette section.

### Règles (port de `specials`)

`assembleOrdinaryScript` rend les lignes gardées et les omissions, avant tout développement :

1. **Crochets « !\*&Nom »** (`ORDINARY_HOOK_NAMES`) : s'il rend « sauter », la suite est sautée jusqu'à la
   ligne vide.

   | Crochet | Sauté si | Lignes |
   |---|---|---|
   | `Introibo` (psaume 42) | défunts, ou messe du temps de la Passion | `pr` l. 917-920, 1336-1346 |
   | `GloriaM`, `Credo` | le plan ne les dit pas | `pr` l. 977-986 |
   | `CheckQuiDixisti` | défunts, ou règle « no Qui Dixisti » | `pr` l. 1207 |
   | `CheckPax` | messe basse, défunts, ou règle « no Pax » | `pr` l. 1208 |
   | `CheckBlessing` | défunts, ou règle « no Benedictio » | `pr` l. 1209 |
   | `CheckUltimaEv` | le plan n'a pas de dernier Évangile | `pr` l. 1212 |
   | `placeattibi` | jamais | `pr` l. 1264 |

2. **Formes « !\*S », « !\*R », « !\*D », « !\*nD »** : messe solennelle, messe basse, défunts, hors des
   défunts. La forme solennelle ne vaut que pour les deux messes du Jeudi saint, comme DO (`ordo`
   l. 18-19) : question ouverte `holyThursdaySolemnMass`.
3. **Titres « # »** : la règle « omit … » du formulaire saute jusqu'au titre suivant, crochets
   compris. Seul cas réel : « omit Incipit », le 2 février, aux Cendres et aux Rameaux. DO avale alors
   le « !\*S » qui précède l'encensement, qui paraît dans une messe basse : décision
   `lowMassIncensation` (`do` : montré ; `solemn-mass-only` : non montré).
4. **« Graduale »** s'intitule « Allelúja. » de Pasc1 à Pasc5 (texte de
   `horas/Psalterium/Common/Translate`).
5. **Règle « Passio »** (Rameaux, mardi et mercredi saints) : rien de l'Ordo avant la Passion. Le propre a son
   Munda cor. Le dialogue (Dominus vobiscum, Sequentia, Gloria tibi) n'est pas remplacé : il ne se dit pas
   (CR n. 472). C'est l'omission `gospel-dialogue`.
6. **Règle « Communicantes »** (Jeudi saint au soir) : la section du formulaire remplace tout jusqu'à la
   consécration.
7. **« ter miserere »** (Jeudi saint au soir) : la troisième ligne de l'Agnus Dei est la deuxième.

Appels (`ORDINARY_CALL_NAMES`) : les dix propres (`composeMass`) ; `&Gloria` (« Réquiem » aux défunts, omis
au temps de la Passion) ; `&DominusVobiscum` (omis avant la collecte sous la règle « LectioL ») ;
`&communicantes`, `&hancigitur`, `&itemissaest`, `&Ultimaev` (clés du plan) ; `&Vidiaquam` (vide à la messe
basse) ; `&Communio_Populi` (un lien chez DO : une omission `linked-text`, question
`communionOfTheFaithful`). « $Nom » : section de `Ordo/Prayers`. Un appel lu dans un propre se développe
aussi, à sa place.

**Piège** : l'Ordo ne passe jamais par `processConditionalLines`. Quatre lignes du canon, entières entre
parenthèses, y seraient prises pour des conditions, et le Hanc igitur disparaîtrait. DO ne les traite pas
non plus (`do_read`).

### Rubriques des propres

`composeMass` ôte, comme DO sans rubriques, celles du Mandatum et de la préface : c'est ce que la
comparaison lit, et rien n'y change. L'ordinaire les garde (`composeMass(…, { showsRubrics: true })`). Seul
texte changé en 2026 : l'Évangile du Jeudi saint au soir (**mesuré**, `ordinary.test.ts`).

### Mesures (2020-2050, 11 592 messes)

Politique de fidélité ; sous les réglages courants, deux nombres diffèrent : Gloria 3 695, Credo 8 213.

| Omis | Messes |
|---|---|
| Prières au bas de l'autel, par la règle | 93 |
| Psaume 42 : temps de la Passion ; défunts | 361 ; 93 |
| Gloria ; Credo | 3 694 ; 8 136 |
| Dominus vobiscum d'avant la collecte | 405 |
| Dialogue de l'Évangile (Passion) | 93 |
| Gloria Patri du Lavabo : temps de la Passion ; défunts | 392 ; 93 |
| Prière pour la paix : défunts ; règle | 93 ; 31 |
| Baiser de paix : messe basse ; défunts ; règle | 11 375 ; 93 ; 31 |
| Bénédiction : défunts ; règle | 93 ; 31 |
| Dernier Évangile | 93 |
| Prières de Léon XIII (Jeudi saint) | 62 |

- **Fidélité** : script des lignes, appels et texte composé identiques à l'oracle sur les 11 592 messes de
  2020-2050 (**vérifié**, 23 décembre 2026 : clés `missa.ordinary.*` de `liturgie:comparer`, 0 écart ; limites :
  [fidelite.md](fidelite.md), « Ordinaire de la messe »).
- **Durée** : environ 3 à 4 ms par messe sous Node, sur un poste chargé (ordre de grandeur). Hermes :
  non testé.
- **Explication** : règles `mass.ordinary-*` du catalogue, pour ce que le plan n'explique pas déjà
  (prières au bas de l'autel, encensement, psaume 42, Gloria Patri du Lavabo, Dominus vobiscum, dialogue de
  l'Évangile, prière pour la paix, bénédiction, forme solennelle). Le Gloria Patri de l'introït, omis au temps de
  la Passion (CR n. 428), n'a pas d'étape : l'introït de la base ne l'a déjà plus, rien n'est à omettre. La
  prière pour la paix a deux règles : aux défunts, une rubrique de l'Ordo le dit (OM) ; le Jeudi saint au
  soir, la règle « no Qui Dixisti » du formulaire de DO seule.

### Questions au propriétaire

DO est suivi en attendant ([registre](decisions-rubriques.md), « Affichage (phase 3) » ;
[dossier](validation-des-rubriques.md), partie 4) :

| Entrée | Question |
|---|---|
| `footOfTheAltarAfterProcession` | 2 février, Cendres, Rameaux, messe des Rogations : prières au bas de l'autel ? La messe suit-elle la bénédiction ou la procession ? |
| `lowMassIncensation` | Ces jours-là, encensement montré dans une messe basse ? (deux options codées) |
| `holyThursdaySolemnMass` | Jeudi saint : parties de la messe solennelle ? |
| `communionOfTheFaithful` | Communion des fidèles : quels textes ? |
| `leoninePrayers` | Prières de Léon XIII : quels jours ? |
| `kissOfPeaceInLowMass` | Baiser de paix à la messe basse ? |
| `lavaboGloriaPatriInPassiontide` | Temps de la Passion : Gloria Patri du Lavabo ? |
| `requiemLastGospelBeforeAbsolution` | Messe des défunts suivie de l'absoute : dernier Évangile ? |
| `requiemPrayerAfterGospel` | Messe des défunts : prière du prêtre après l'Évangile, que l'Ordo joint au baiser du livre ? |

Laquelle des messes d'un même jour montrer d'abord : `massNumbersShown`, déjà au registre.

### Limites

- Messe solennelle, messe chantée et aspersion du dimanche : non rendues. Autres versions que 1960 et
  messes votives : hors du calcul.
- Communion des fidèles : son texte est dans la base (`Ordo/Communio`), mais il n'est pas composé avant la
  réponse du propriétaire.
- « omit Graduale », « omit Conclusio », forme solennelle hors du Jeudi saint : portés comme DO, testés sans
  base seulement ; aucun jour réel.
- DO ôte « allelúia » de tout texte affiché à partir de la Septuagésime (`setcell`) : non porté.

## À l'écran

L'app change l'affichage, jamais un texte ni une règle. Le choix du propriétaire, écran par écran :
[ADR 0016](decisions/0016-le-melange-des-deux-versions.md).

### La messe

- **En tête** : le feuillet (gravure, titre latin, date, couleur, classe, Gloria et Credo), puis les mémoires, la préface et
  « Changer de date », qui ouvre le calendrier. Les messes du jour viennent dessous, s'il y en a plusieurs.
- **À minuit**, la messe ouverte sous les yeux ne change pas, celle du jour comme celle d'un jour choisi à l'accueil. Le nouveau
  jour arrive quand on revient à l'écran ou à l'app ; le choix de la veille ne vaut plus (`mass-request.ts`).
- **Rubriques** : le réglage « Rubriques » montre ou masque toutes les rubriques, latines et françaises. Une rubrique latine
  ne laisse sa place qu'à une rubrique française de la bibliothèque, posée au même endroit pour cette forme de messe (basse ou
  chantée). Sinon elle reste. En « Latin », aucune rubrique française ne se montre (`accompany.ts`).
- **Le français d'une oraison** se pose après sa conclusion, si le bloc suivant est bien cette conclusion. Sinon (deux oraisons sous
  une seule conclusion, une rubrique entre les deux), il se pose juste sous son latin. Une oraison sans français garde sa conclusion en
  latin, même si le livre la traduit : une seule phrase, une seule langue.
- **La feuille des parties** ne liste que les parties de la page. À la messe chantée, avec les notes, les prières après la messe
  basse n'y sont pas. Une partie omise y reste, avec « pas aujourd'hui » ou « pas à cette messe ».
- **Là où le français manque** : le latin entier, avec ses rubriques. Rien ne dit un manque.
- **Le français public** vient de trois livres du domaine public : l'ordinaire du *Paroissien romain très complet* (Mame, 1905, 177 textes), le
  canon du *Nouveau paroissien romain* (Émile Solis, 1913, 33 textes) et le propre du *Missel des fidèles* de Dom van Caloen (1882, 3110 textes). Un texte par bloc latin, posé dessous
  (`readPrintedFrench`, `mass-words.ts`). Mots et orthographe du livre gardés.
- **Au canon**, « sed et beáti Joseph, ejúsdem Vírginis Sponsi » reste en latin entre deux morceaux de français : ces mots datent de 1962. Le
  latin ne se coupe là que si le français se montre (`hasGap`, `accompany.ts`).
- **Reste en latin au canon** : saint Joseph ; le *Communicántes* et le *Hanc ígitur* propres à Noël, à l'Épiphanie,
  au Jeudi saint, à Pâques, à l'Ascension, à la Pentecôte et à leurs octaves ; le *Qui prídie* du Jeudi saint ; à la Vigile
  pascale, la fin du canon (« Per ipsum », « omnis honor, et glória », « Per ómnia sǽcula sæculórum »), que la base y coupe et y écrit
  autrement.
- **Il manque** aussi les fêtes d'après 1882 : Christ-Roi, Sainte Famille, saint Joseph artisan, messe de l'Assomption de 1950, rites de
  1955.
- **Noms du pape et de l'évêque** : ils ne changent pas la clé du *Te ígitur* (`CANON_NAMES`, `companion-keys.ts`). Le français dit « notre
  Pape, Léon » pour le pape régnant, là où le latin le nomme ; « notre
  Évêque, Benoît » pour l'évêque du diocèse, même quand son prénom latin attend sa relecture. Pour un nom saisi à la main, il garde le
  « N. » du livre.
- **Part des textes dits qui ont leur français**, messes de 2020 à 2050, chaque texte compté une fois par messe :

  | Partie | Toutes les messes | Le dimanche |
  |---|---|---|
  | Introït | 97,3 % | 98,2 % |
  | Collecte | 96,6 % | 98,9 % |
  | Épître | 93,8 % | 92,3 % |
  | Graduel, trait, Alléluia, séquence | 98,2 % | 98,5 % |
  | Évangile | 99,3 % | 99 % |
  | Offertoire | 99,6 % | 99,6 % |
  | Secrète | 95,4 % | 97,9 % |
  | Préface | 98,9 % | 99,5 % |
  | Canon | 99,3 % | 99,4 % |
  | Communion | 97,2 % | 97,4 % |
  | Postcommunion | 98 % | 99,2 % |
- **Une seule traduction à la fois** : dans l'app d'essai, le français du missel du Barroux (`mass/words`) prend toute la place. Les vieux
  livres n'y comblent rien : le français d'un bloc y est parfois dit dans le bloc voisin, et la même phrase se lirait deux fois.
- **Les explications publiques** sont de Dom Guéranger (*L'Année liturgique*, *Le Temps après la Pentecôte*, tome I, 1911, pages 38 à
  73) : 73 passages, dans la graphie du livre (« Eglise », « Epître »). Quatre ne se montrent qu'à la messe chantée : l'encens, deux
  fois, le diacre, le baiser de paix. « Notes explicatives » les cache. Fichier : `content/bibliotheque/messe-gueranger/messe.json`.
- **Leur place** se dit par la clé latine du bloc qu'elles précèdent (`companion-keys.ts`). Relevée sur chaque messe de 2020 à 2050 : aucune
  deux fois à la même messe. Une messe sans Gloria, sans Credo ou sans Alléluia n'a pas l'explication correspondante. L'Alléluia finit
  souvent le verset du graduel : le verset se coupe là, sans perdre un mot, et son français au même endroit (`cutBeforeAlleluia`). Après 2050, un verset jamais vu n'aurait que cette explication en moins.
- **Accrochée au titre d'une partie**, une note a deux places : le premier morceau se lit devant le titre (elle parle de ce qui précède, comme
  dans les notes du propriétaire), le second dessous (elle ouvre la partie, comme chez Dom Guéranger). La gravure de la partie reste sous le titre.
- **Des explications sans gestes ni consignes** : ces deux réglages ne se montrent pas, et l'app pose elle-même ses gravures
  (`hasNotesOfKind`). Dans l'app d'essai, les notes du propriétaire prennent la place de celles-ci, jamais les deux ensemble (`standsInFor`).

### L'évangile du jour

- **De haut en bas** : la gravure de l'évangéliste, les messes du jour s'il y en a plusieurs, la date, le nom latin de la fête, le
  choix de la langue, puis l'évangile comme à la messe : son annonce (« Sequéntia… »), sa référence, sa grande lettrine.
- **L'évangile finit au premier titre** : le Jeudi saint au soir, le lavement des pieds le suit dans la même partie.
- **Le français** est celui du missel, si la bibliothèque l'a en entier. Sinon, l'app prend les versets dans une Bible
  française, d'après la référence latine montrée, et la nomme : « Saint Luc 2, 33-40 (Bible Fillion) ». Ce n'est jamais dit
  être le texte du missel.
- **Quelle Bible** : celle que la personne lit, si elle est française ; sinon la première de la bibliothèque. Une Bible ne sert que
  si elle a tous les versets demandés. Cinq chapitres n'ont pas partout les mêmes numéros (Mt 17, Mc 4, Mc 9, Jn 6, Jn 11) : là,
  elle doit avoir autant de versets que la Vulgate, sinon l'app prend la suivante (`bible-gospel.ts`).
- **Versets entiers** : quand le latin de la messe s'arrête au milieu d'un verset (1er novembre, Matthieu 5, 1-12 ; 20 janvier,
  Luc 6, 17-23 ; lundi de la Passion, Jean 7, 32-39 ; vigile de l'Ascension, Jean 17, 1-11 ; 9e dimanche après la Pentecôte,
  Luc 19, 41-47), le français de la Bible va plus loin que lui. Rien n'est coupé.
- **Sans français**, l'évangile est en latin, quel que soit le réglage, sous sa référence française (« Saint Luc 3, 1-6 »). Le choix
  de la langue ne se montre pas.
- **Sans évangile à part** (Vendredi et Samedi saints) : la page dit où il se lit.
- **Mesuré** le 28 décembre 2026, sur les 195 références des messes de 2026 à 2028 : 194 ont leur français avec la Bible Fillion ou
  celle de Tours. La dernière est une coquille de la base, « Joannes 21:15-10 » : elle reste en latin, et rien n'est corrigé.
- **Supposé** : hors de ces cinq chapitres, les Bibles françaises ont les numéros de la Vulgate. Seul le nombre de versets de chaque
  chapitre a été comparé.
- **À minuit**, l'évangile ouvert sans date ne change pas sous les yeux. Le nouveau jour arrive quand on revient à l'écran ou à
  l'app, comme à la messe (`useWatchedDays`).

## Orthographe : la base, pas la page de DO

Vaut pour **tout** texte latin rendu : propres, parties ajoutées et ordinaire.

- **DO** change l'orthographe à l'affichage seulement. `setcell` (`horas/webdia.pl`, l. 688) passe tout
  texte latin par `spell_var` (`horas/horascommon.pl`, l. 2300-2316). Pour la version 1960 : « j »
  devient « i », « J » devient « I » (sauf « H-Jesu ») et « er eúmdem » devient « er eúndem » (« Per
  eúmdem », « Per eúndem »), hors des balises HTML. Le latin d'une page de DO n'a donc aucun « j ».
- **Vigilia** rend l'orthographe de la base, donc des fichiers de DO : rien n'est changé. Les deux
  orthographes s'y mêlent, parfois dans un même texte : `Quad6-6r [Prelude]` (Vigile pascale) a
  « Jesum » et « Iesum ». **Mesuré** dans l'oracle, avant l'affichage : 11 837 « j » dans les quatorze
  sections de l'Ordo en 2026 ; « Per eúmdem » dans un seul texte de la messe en 2020-2050, le
  `[Prelude]` du Vendredi saint (`Quad6-5r`).
- La comparaison ne voit pas cet écart : elle porte sur le texte d'avant l'affichage
  ([fidelite.md](fidelite.md), « Ce que cela ne prouve pas »).
- **Question au propriétaire** (phase 3 ; rien n'est tranché) : (a) montrer l'orthographe de la base ;
  (b) appliquer à l'affichage la règle de DO, sans changer la base. Recommandation : (a) tant que le
  missel de référence n'est pas désigné, puis suivre ce missel.
- Autre règle de `setcell` (l. 684-685) : à partir de la Septuagésime (semaines
  `Quadp|Quad[1-5]|Quad6-[0-5]`), DO ôte « allelúia » de tout texte affiché. Sans effet sur nos textes :
  de la Septuagésime au Vendredi saint, aucun n'en contient en 2020-2050 (**mesuré** dans l'oracle,
  jetons non développés). Pour l'ordinaire : non porté, effet non mesuré.

## Mesures (2020-2050)

Parties ajoutées (23 décembre 2026, `liturgie:comparer -- --check`, code 0) : clés
`missa.propers.Prelude` et `missa.propers.PostMissam`, 0 écart dans les deux passes, texte identique
partout (11 592 messes chacune ; 186 textes `Prelude`, dont 62 « Full text », et 31 `PostMissam` ;
`null` des deux côtés ailleurs). Titre et rang aussi (`missa.title`, `missa.rank`) : 0 écart de
fidélité ; passe des réglages, 5 écarts chacun, les jours où le gagnant de la messe diffère. **Vérifié.**

Gloria et Credo des messes « Full text » (23 décembre 2026) : `null` chez les deux, pour 62 messes ; les
11 530 autres gardent leur valeur (**vérifié**, ancienne et nouvelle sorties de l'oracle comparées ligne à
ligne). Mêmes nombres dans les deux passes, `--check` à 0. Une égalité de `null` ne prouve rien : la preuve
de ces jours est le texte de `[Prelude]`.

Composition des propres (11 décembre 2026, piste « propres » du lot P13, partie de `f51a869`, avant
la relecture de P12 ; `liturgie:comparer -- --check`) : passe de fidélité, 0 écart sur les dix
sections (11 592 messes) ; `Introitus`, `Oratio`, `Graduale`, `Offertorium`, `Secreta`, `Prefatio`,
`Communio` identiques partout ; `Lectio` 103, `Evangelium` 168, `Postcommunio` 2 identiques aux
lignes vides près (règle 3 ; `Postcommunio` : `Commune/Coronatio` le 18 mai 2039 et 2050). Passe des
réglages : 1 986 écarts (piste seule : 953 du plan de la messe d'avant les quatre clés de la relecture
de P12, et 1 033 des propres), tous attribués à une décision du propriétaire (propres : préface 800,
collecte et postcommunion 75 chacune, secrète 53, autres sections 5 chacune). **Vérifié.**

Second tour de la relecture de P13 (11 décembre 2026, `liturgie:comparer -- --check`) : mêmes nombres
dans les deux passes ; `decisionDisagreements` : `secretPostcommunionCommemorations` 4 jours, 0 écart
attribué (réglée sur `do`) ; `coronationOnMissionSunday` 0. Option `same-as-collect` imposée
(`--decision`) : 8 unités changent (secrète et postcommunion des 4 jours). Hors de 2020-2050, oracle de
DO de la relecture (1960-1985, 2051-2075, passe de fidélité) : 0 écart sur les dix sections (8 avant le
second tour : secrète et postcommunion des 10 mai 1961, 1972, 2051, 2056). **Vérifié.**

Après la fusion des pistes P13 et P14 (11 décembre 2026, `feature/phase-2-messe`,
`liturgie:comparer -- --check`, code 0) : clés des propres, mêmes nombres dans les deux passes. Passe
des réglages : plan de la messe 968 écarts (gagnant de l'office compris ; ci-dessous) et propres
1 033, soit 2 001, tous attribués ; avec la couleur (`horas.color` 170, `missa.color` 66, dont les 3
écarts de fidélité du 3 février, classés), 2 237 en tout, dont 2 234 hors fidélité, tous attribués
(`docs/fidelite.md`, « Comparaison liturgique », entrée de la fusion). Passe de fidélité : 0 écart
sur les clés de la messe hors de la couleur. **Vérifié** (relecture de la fusion). Mêmes nombres au
lot P17 (23 décembre 2026) : **vérifié**.

`npm run liturgie:comparer -- --check` (10 décembre 2026 ; relecture de P12, 11 décembre 2026) :

- Passe de fidélité (`divinum-officium`) : 0 écart sur toutes les clés comparées, dont `missa.winner`,
  `gloria`, `credo`, `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`,
  `lastGospel`, `coronatio`, `commemorations` (11 592 messes). **Vérifié.** Depuis la relecture,
  aussi le formulaire de chaque messe, que la composition (lot P13) lit : `massChoice` (nom de la
  messe), `rankLine`, `rule` (conditions de la messe n jugées), `commune` ; 0 écart. **Vérifié.**
- Passe des réglages (`current`) : 968 écarts, tous attribués à une décision du propriétaire :
  préface 800, Credo 77, mémoires 35, couronnement 31, gagnant de la messe 5, rang, règle et commun
  de la messe 5 chacun (mêmes jours que le gagnant), gagnant de l'office 4, Gloria 1. Avant les
  quatre clés : 953.
- Sommes du plan (prototypes) : même total (11 592), autre découpe. Les 62 messes « Full text »
  (vendredi et samedi saints, sans renvoi ni Communicantes) y comptaient avec `ite` (11 251 = 11 189
  + 62). `C-common1962` (10 724) y comptait aussi ces 62 messes et les 31 messes `winner:Communicantes`
  (messe du soir du Jeudi saint, `Quad6-4rm2`, règle « Communicantes ») : 10 724 = 10 631 + 31 + 62
  (**vérifié** sur l'oracle, relecture de P12). L'oracle fait foi : 0 écart. `H-Pent` 465 : égal.

## Vérifié, supposé, non testé

- **Vérifié** : fidélité à l'oracle sur 2020-2050 (ci-dessus) ; chaque point de décision testé dans
  les deux sens sans base (`liturgy-engine/test/rubric-decisions/`), et avec la base pour le
  couronnement, le Credo des 26 et 28 décembre et du 10 août, le 9 mars 2049 et Noël
  (`liturgy-cli/test-content/mass-plan.test.ts`) ; jours de consultation égaux au registre.
- **Vérifié** aussi (relecture de P12) : chaque branche portée sans cas en 2020-2050 a un cas sans
  base (règle du commun pour le Gloria et le Credo, dimanche de l'Avent, octave « Simplex », octaves
  de Pâques et de la Pentecôte et dimanche pour le Credo, garde de la préface d'une mémoire, préface
  propre de la Trinité, section absente du Communicantes, ancre de « Benedicamus Domino », n° 8 du
  couronnement ; 1er janvier, rang des fêtes mariales, commun « Credo ») ; mutations de la relecture
  relancées : 62 sur 73 détectées par les tests sans base (41 avant). Des 11 autres, 8 changent une
  clé ou une trace en 2020-2050 (vues par `liturgie:comparer` et `test:contenu`) ; 3 sont sans effet
  avec les données de 1960 : office du samedi relu, borne du 6 janvier de la préface de Noël (non
  atteinte), « =…; » de la préface d’une mémoire (le plan ne garde que le nom ; la composition, lot
  P13, lit ce reste depuis la fusion des pistes P13 et P14 : effet de cette mutation sur les propres
  non mesuré, la mesure étant d'avant la composition).
- **Vérifié** aussi (second tour de la relecture de P12) : nom du pape du réglage sous chaque option
  du couronnement, « N. » sans lui ; phrase de la préface quand sa section manque (« aucune ») ; tests
  sans base, qui échouent sur le code d'avant. Jours qui séparent les lectures (a) et (b) du renvoi
  (ci-dessus) et fenêtre de (b) : mesurés sur la base publique.
- **Vérifié (P13)** : propres identiques à l'oracle, ou aux lignes vides près, sur 2020-2050 ; chaque
  messe de 2026 composée sans exception ni marque « manquant », sous les deux politiques
  (`liturgy-cli/test-content/compose-mass.test.ts`) ; règles 1 à 9 testées sans base
  (`liturgy-engine/test/mass/`, `test/text/` ; sujets `tempore` et `die` : chaque branche de
  `get_tempus_id` et de `get_dayname_for_condition`, hors Vêpres et Complies, relecture de P13).
- **Vérifié (relecture de P13, second tour)** : listes de la secrète et de la postcommunion refaites
  comme DO : les quatre 10 mai de DO hors de 2020-2050 (1961, 1972, 2051, 2056) composés comme l'oracle
  de la relecture (`compose-mass.test.ts`, avec la base ; comparaison de l'oracle 1960-1985 et
  2051-2075 : 0 écart sur les dix sections) ; `secretPostcommunionCommemorations` consultée les 4
  jours de son `disagreesOn` en 2020-2050, sous les trois politiques, et `coronationOnMissionSunday`
  jamais ; chacune testée sans base dans les deux sens. La comparaison lit aussi les décisions de la
  composition (`VigiliaComposedMass`, `tools/reference`).
- **Vérifié (parties ajoutées, 23 décembre 2026)** : `[Prelude]` et `[Post Missam]` identiques au texte
  que rend `ordo` de DO, appelé lui-même par l'oracle, sur les 217 messes qui les ont ; appel contrôlé
  par un script jetable, avec le vrai Ordo (`getordinarium` et `specials` de DO, affichage seul
  retenu) : 11 592 messes, 0 différence. Sept textes gardés par leur empreinte
  (`liturgy-cli/test-content/added-parts.test.ts`) ; chaque branche testée sans base
  (`liturgy-engine/test/mass/added-parts.test.ts`).
- **Vérifié (ordinaire au fil, 23 décembre 2026)** : 2020-2050 identique à l'oracle (script, appels,
  texte ; 11 592 messes, clés `missa.ordinary.*`) ; ordre des parties, omissions, aucun texte absent, aucun
  appel oublié (`liturgy-cli/test-content/ordinary.test.ts`) ; chaque branche sans base, avec un Ordo
  factice, y compris celles sans cas réel (`liturgy-engine/test/mass/ordinary-*.test.ts`,
  `test/rubric-decisions/lowMassIncensation.test.ts`).
- **Supposé** : identification des fêtes listées du Credo ; correspondance des numéros de n. 449 ;
  jour du renvoi du couronnement (question ouverte, lecture a codée) ; tous les numéros du Code (à
  vérifier, Q-E1) ; ligne vide après chaque section (règle 3 de la composition) ; forme de l'option
  `sub-unica` (règle 7, question ouverte au registre) ; présence d'une oraison jugée sur les noms de
  sections (`sectionNames`) pour les listes de la secrète et de la postcommunion, comme pour la
  collecte (lot P11).
- **Non testé** : messe solennelle (`$solemn`), autres versions que 1960, messes votives, propres
  locaux, années hors de 2020-2050 avec la base (tests sans base seulement) ; oraison pour plusieurs
  papes (`Oratio91`, absente de `Commune/C4b`).
