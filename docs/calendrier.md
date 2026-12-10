# Calendrier liturgique

État : **conception faite, ADR 0008 ; dates codées (lot P07, section « Règles écrites »), le reste à
venir.** La conception du moteur (calendrier et
messe) est dans [l'ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md). La phase 1 a posé
les données : fêtes fixes dans `calendar_entries`, textes et variantes dans `texts`
([modele-de-donnees.md](modele-de-donnees.md)). Les remplacements de fichiers du temporal
(`Tabulae/Tempora/Generale.txt`) entrent au schéma 2 : le propriétaire l'a accepté le 4 décembre 2026
(question R1 ; ADR 0008, section 4.4). Les tables de transfert restent hors de la base (oracle de test).

Règle de travail : chaque règle est écrite ici **avec sa référence** avant d'être codée. Une question de
rubriques n'est jamais tranchée seule : on cite la règle et on demande au propriétaire.
Chaque lot de la phase 2 écrit ses règles avant son code (section « Règles écrites » ; lot P07 : dates).
Ce document liste aussi ce qu'il reste à écrire, où le lire, et les décisions de rubriques, avec leur
réglage courant. Le détail de chaque décision est dans [decisions-rubriques.md](decisions-rubriques.md).

## Ce que le moteur calculera

Pour une date, un calendrier (général, puis propres locaux) et des options :

- temps liturgique, semaine, fête, classe, couleur ;
- occurrence, commémoraisons, vigiles, Quatre-Temps, transferts ;
- propre de la messe, préface, Gloria, Credo, parties omises ou ajoutées ;
- concurrence et composition de chaque heure de l'office (phase 5) ;
- jeûne et abstinence, avec la discipline choisie clairement nommée (phase 4 ; voir « Jeûne et
  abstinence » plus bas).

Contraintes :

- Une date liturgique est un **jour civil** (année, mois, jour), sans heure ni fuseau.
- Fonctions pures et déterministes.
- Le moteur garde une **explication** : pourquoi telle fête l'emporte.
- `liturgy-cli day <date> --explain` et `liturgy-cli mass <date>` serviront à le tester.

## Sources à citer

| Source | Rôle | État |
|---|---|---|
| *Rubricæ generales* de 1960 (Code des rubriques) | Référence des règles : chaque règle cite son numéro | Édition latine de référence **à désigner** par le propriétaire (Q-E1). En attendant (décision du 4 décembre 2026) : numéros de la traduction anglaise de l'aide de Divinum Officium (`web/www/horas/Help/Rubrics/`, déjà dans la copie), paraphrasés en français sans recopie, marqués « à vérifier ». Le n. 109 manque dans cette traduction |
| Divinum Officium, version « Rubrics 1960 - 1960 » | Données et oracle de comparaison | Copie au commit `12159e71` |
| Missel et bréviaire imprimés de 1962 | Contrôle humain d'un échantillon | **À désigner** par le propriétaire |

Citation : « CR n. X » désigne le Code des rubriques en numérotation continue (1-137 rubriques
générales, 138-268 bréviaire, 269-530 missel). Autres sigles (TAB, OCC, CONC, VAR, CAL, YP) : ADR 0008,
section « Sigles ».

### Fichiers de Divinum Officium utiles (lus dans la copie, vérifiés)

| Fichier | Contenu |
|---|---|
| `web/www/Tabulae/data.txt` | Tableau des versions. « Rubrics 1960 - 1960 » utilise le calendrier `1960`, les transferts `1960`, et hérite de « Reduced - 1955 » |
| `web/www/Tabulae/Kalendaria/<version>.txt` | Fêtes fixes. `1960.txt` ne note que les changements par rapport à 1955, qui note ceux par rapport à 1954, et ainsi de suite jusqu'à 1570 |
| `web/www/Tabulae/Tempora/Generale.txt` | Remplacements de fichiers du temporal selon la version (ex. `Tempora/Quad6-0=Tempora/Quad6-0r;;1960 Newcal`). 25 lignes valent pour 1960, plus une ligne morte (`C05-18=Votive/Coronatio`) |
| `web/www/Tabulae/Transfer/<a-g>.txt` | Transferts selon la lettre dominicale de l'année |
| `web/www/Tabulae/Transfer/<MMJJ>.txt` | Transferts selon la date de Pâques (`322` à `425`, plus `426`). Année bissextile : `load_transfers` prend janvier et février dans les tables de la lettre et de la date suivantes |
| `web/www/Tabulae/Transfer/<diocèse>/` | Mêmes tables pour des propres locaux (`Urbis`, `Monacensis`…) |
| `web/www/Tabulae/Stransfer/` | Même découpage, pour l'Écriture occurrente (« scriptura transfer table ») ; phase 5 |
| `web/cgi-bin/DivinumOfficium/Date.pm` | `getweek` (l. 22), `getadvent` (l. 82), `geteaster` (l. 93), `leapyear`, `day_of_week`, `monthday` (l. 195), `get_sday` (l. 254) |
| `web/cgi-bin/DivinumOfficium/Directorium.pm` | `load_kalendar`, `load_transfers` (choix des tables par lettre dominicale et date de Pâques), `get_from_directorium`, `transfered`, `check_coronatio` (l. 295-299) |
| `web/cgi-bin/horas/horascommon.pl` | `occurrence` (l. 20 : candidats, branches de l'occurrence, gagnant), `precedence` (l. 1682 : variantes, retraits de mémoires), `climit1960` (l. 1993), `rankname` (l. 2039), `nooctnat` (l. 2295), `papal_prayer` (l. 2361) ; `concurrence` (l. 919, phase 5) |
| `web/cgi-bin/missa/propers.pl` | Messe : `oratio` (l. 161), `commemoratio` (l. 461), `setcc` (l. 379), `getitem` (l. 857), `gloriflag` (l. 922), `LectionesTemporum` (l. 943), `Credo` (l. 983), `prefatio` (l. 1088), `communicantes` (l. 1161), `hancigitur` (l. 1186), `CheckUltimaEv` (l. 1212), `itemissaest` (l. 1244). `getproprium` et `getfromcommune` y sont définis mais jamais appelés |
| `web/cgi-bin/horas/specials/orationes.pl` | Commémoraisons dites à Laudes, limite de 1960 (l. 591-601) ; `getrefs` ([fidelite.md](fidelite.md)) |
| `web/cgi-bin/DivinumOfficium/SetupString.pl` | Conditions, renvois, `officestring` (l. 860-917 : féries de l'Avent, titres, sections `093-x`) |
| `web/cgi-bin/DivinumOfficium/Main.pm` | `liturgical_color` (l. 26-58) |

Lus pour la conception le 4 décembre 2026 (lecture et exécution par des prototypes hors du dépôt). Les
numéros de ligne sont à relire avant chaque port.

### Fête sans date fixe : `01-00`

`calendar_entries` contient une ligne `01-00`, position 0 : `Sancti/01-00`, « Sanctissimi Nominis
Iesu », rank `5` (`Kalendaria/1939.txt`, ligne 3 : `01-00=01-00=Sanctissimi Nominis Iesu=5=`). `01-00`
n'est pas une date : c'est la convention de Divinum Officium pour une fête sans date fixe. La phase 1
garde la ligne telle quelle ([modele-de-donnees.md](modele-de-donnees.md)).

Ce qu'en font les tables de Divinum Officium (lu dans la copie, **non exécuté**) :

- `Sancti/01-00` hérite de `Tempora/Nat2-0` (`@Tempora/Nat2-0` en tête). Dans l'office, il n'a en
  propre qu'un `[Rank]` pour 1888 et 1906 et un `[Rule]` ; dans la messe, rien d'autre.
- Pour la version 1960, `Tabulae/Transfer/a.txt` à `g.txt` (lettre dominicale) placent
  `Tempora/Nat2-0` au 2, 3, 4 ou 5 janvier (lignes `01-02=Tempora/Nat2-0;;… 1960 …`, `01-03`, `01-04`,
  `01-05`). Ils ne citent pas `01-00` pour 1960.
- La clé `01-00` n'apparaît dans ces tables que pour 1888, 1906 et C1951 (ex. `Transfer/a.txt` :
  `01-15=01-00~01-15~01-15cc;;1888 1906 C1951`), et dans `Stransfer/405.txt` (`01-00=Epi1-0a;;Newcal`).

En phase 2 : placer cette fête comme le fait Divinum Officium (règle T1 de l'ADR 0008, section 5.2), et
le vérifier par la comparaison jour par jour. Le jour retenu pour 1960 reste une question de rubriques :
c'est la décision `holyNamePlacement` (plus bas). La lecture écrite (CR n. 17a) donne la même issue que
DO ; elle reste à valider par le propriétaire.

Les tables `Transfer` et `Stransfer` sont **précalculées**. Choix fait (ADR 0008, section 5.2 ; décision
technique déléguée) :

- **(A, retenue)** calculer les transferts à partir des règles citées, et se servir des tables comme
  oracle de test (70 tables à reproduire) ;
- (B, écartée) importer les tables telles quelles. Plus rapide, mais la règle n'est plus expliquée.

## Plan des règles à écrire

Chaque ligne deviendra une section de ce document : énoncé, référence, cas limites, tests. Elle est
écrite par le lot de la phase 2 qui code la règle, **avant** le code (ADR 0008, section 13).
La colonne « Référence » donne les numéros de la traduction anglaise, **à vérifier** sur l'édition
latine quand le propriétaire l'aura désignée (Q-E1).

| # | Sujet | Référence (numéros à vérifier) | Divinum Officium | Phase |
|---|---|---|---|---|
| 1 | Date de Pâques | — (comput grégorien) | `Date.pm`, `geteaster` (oracle seulement : le moteur a son propre algorithme, lot P07) | 2 |
| 2 | Temps liturgiques et semaines (Avent, Noël, Épiphanie, Septuagésime, Carême, Passion, Pâques, après la Pentecôte) | CR n. 18-20, 71-77 | `Date.pm`, `getweek`, `getadvent`, `monthday` ; fichiers `Tempora/<Temps><semaine>-<jour>` ; `Tabulae/Tempora/Generale.txt` | 2 (semaines : lot P07 ; bornes des temps, n. 71-77 : lot P09, le premier qui teste un temps) |
| 3 | Dimanches après l'Épiphanie et après la Pentecôte reportés | CR n. 18 | `getweek` (`PentEpi` à la messe) ; `Stransfer` pour l'Écriture (phase 5) | 2 |
| 4 | Fêtes fixes du calendrier général | CAL ; VAR | `Kalendaria/1960.txt` et ses bases ; déjà dans `calendar_entries` (rang brut, pas la classe ; `01-00` placé par T1) ; clé du sanctoral `get_sday` | 2 |
| 5 | Classes des jours et tableau des préséances | CR n. 91 ; TAB | `horascommon.pl`, `occurrence` (échelle numérique de `[Rank]`), `rankname` ; libellés de `Psalterium/Comment` | 2 |
| 6 | Occurrence et commémoraisons | CR n. 15-17, 23, 26, 30, 33, 78, 95, 108-114 ; OCC | `horascommon.pl` : `occurrence` l. 364-548, `precedence` l. 1682-1989, `climit1960` ; `orationes.pl` l. 591-601 ; `propers.pl` `setcc` l. 379-431 | 2 |
| 7 | Concurrence (vêpres), pour l'office | CR n. 104-105 ; CONC | `horascommon.pl`, `concurrence` (l. 919) | 5 |
| 8 | Transferts | CR n. 16-17, 69, 95-98 | `Transfer/` (oracle) ; règles T1-T17 de l'ADR 0008, section 5.2 | 2 |
| 9 | Vigiles et octaves retenues en 1960 | CR n. 28-33, 64-70 | `Kalendaria`, `Tempora` ; `horascommon.pl` l. 364-385 (vigile le dimanche) | 2 |
| 10 | Quatre-Temps | CR n. 19 ; YP | `Date.pm`, `monthday` (semaine `093`) ; `LectionesTemporum` (messe) | 2 |
| 11 | Couleur liturgique | CR n. 117-132 | `Main.pm`, `liturgical_color` (heuristique du titre) | 2 |
| 12 | Messe : Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, oraisons | CR n. 269-530 (missel), dont 431, 444-453, 475-499, 509-510 | `missa/propers.pl` (fonctions ci-dessus) ; `Ordo/Prefationes.txt` | 2 (règles dans `docs/messe.md`) |
| 13 | Jeûne et abstinence | aucune règle dans le Code des rubriques (recherche dans la traduction) ; discipline actuelle par défaut, celle de 1962 en option (décision du propriétaire, Q-D1) ; **source des normes à fournir** (plus bas) | — (DO ne calcule rien) | 4 |
| 14 | Propres locaux (diocèses, ordres) | à relever | `Tabulae/*/<diocèse>` | à fixer |
| 15 | Textes dépendant du jour (en latin : 304 par leur contenu, dont 190 avec des renvois gardés, 106 variantes sous condition, 401 lignes en tout) | — | `evaluateCondition` et `processConditionalLines` de `liturgy-engine`, avec le contexte du jour ; renvois gardés et de domaine ; choix de la variante : [modele-de-donnees.md](modele-de-donnees.md) | 2 (messe), 5 (office) |
| 16 | Psautier : Vulgate par défaut, Pie XII en option (office) | à relever (Q-D3) | à identifier | 5 |

## Règles écrites

Chaque section : énoncé, références (numéros du Code « à vérifier », Q-E1), lignes de Divinum
Officium relues dans la copie (commit `12159e71…`), cas limites, tests. Les fonctions portées de DO
gardent l'avis MIT en tête de leur fichier (`THIRD_PARTY_LICENSES.md`).

### Jour civil et domaine de dates (lot P07)

- Une date est un jour civil grégorien `{ year, month, day }` (`CivilDate`), sans heure ni fuseau. Le
  moteur n'emploie jamais `Date` (ESLint le refuse, ADR 0008, section 3.7).
- Lecture : « AAAA-MM-JJ » seulement, quatre chiffres pour l'année, deux pour le mois et le jour.
- Domaine accepté : 1583 à 4099 (ADR 0008, section 5.1). 1583 : première année grégorienne entière
  (DO refuse une date avant le 15 octobre 1582, `hc` l. 1712-1716). Une date hors du domaine, ou qui
  n'existe pas (31 avril, 29 février d'une année commune), est refusée (`RangeError`). La comparaison
  avec DO ne couvre que 2020-2050.
- Année bissextile : règle grégorienne (divisible par 4, sauf les siècles non divisibles par 400),
  `leapyear` (`Date` l. 107-120).
- Jour de la semaine : 0 = dimanche … 6 = samedi, comme `day_of_week` (`Date` l. 122-146). Jour de
  l'année : `date_to_ydays` (`Date` l. 166-173).
- Tests : chaque jour de 1583 à 4099 contre la congruence de Zeller ; dates invalides refusées.

### Date de Pâques (règle 1, lot P07)

- Énoncé : Pâques est le dimanche qui suit le 14e jour de la lune pascale, ce jour tombant le 21 mars
  ou après ; s'il tombe un dimanche, Pâques est le dimanche suivant. Comput grégorien (nombre d'or,
  épactes, lettre dominicale). Source lue : YP, « The Year and its Parts » d'un missel anglais (règle
  de Pâques p. LX-LXI ; comput p. LIV-LIX), à vérifier sur le missel de référence. Aucun numéro du
  Code n'est relevé pour le comput.
- Moteur : algorithme « anonyme » grégorien (publié en 1876 dans *Nature*, repris par Butcher, Jones
  et Meeus), écrit pour Vigilia (`computeEasterDate`).
- DO : `geteaster` (`Date` l. 90-105), formule que DO dit tirée du module CPAN Date::Easter 1.22
  (commentaire l. 92). La licence de ce module n'est pas vérifiée : sa formule n'est pas portée, et
  `geteaster` ne sert que d'oracle. Les deux donnent les mêmes dates de 1583 à 4099 (vérifié le
  10 décembre 2026 par un script jetable qui appelle `geteaster` dans la copie ; `docs/fidelite.md`).
- Pâques tombe du 22 mars au 25 avril. De 2020 à 2050 : au plus tôt le 25 mars (2035, 2046), au plus
  tard le 25 avril (2038) ; le 31 mars en 2024.
- Tests : Pâques de 2020 à 2050 écrites en dur (et retrouvées dans l'oracle : jour `Pasc0-0`) ; chaque
  année de 1583 à 4099 contre un second algorithme (formule de Gauss avec la correction de
  Lichtenberg), et entre le 22 mars et le 25 avril.

### Lettre dominicale (lot P07)

- Énoncé : lettre de A à G du premier dimanche de janvier (A si le 1er janvier est un dimanche, G si
  c'est le 7). Année bissextile : deux lettres ; la première vaut du 1er janvier au 24 février (le
  jour ajouté) ; la seconde, qui recule d'un rang, vaut à partir de la Saint-Matthias (25 février) et
  sert aux fêtes mobiles (YP, p. LIX-LXIII ; à vérifier).
- DO : `load_transfers` (`Dir` l. 140-161). La lettre vient de Pâques : `(MMJJ − 319 + (avril ? 1 : 0))
  mod 7`, rang dans `a`…`g`. C'est la seconde lettre. En année bissextile, les clés du sanctoral du
  1er janvier au 23 février, et `02-29` (le 24 février réel), se lisent dans la table de la lettre
  suivante, la première (`$letters[$letter - 6]`, filtre de `load_transfer_file`, `Dir` l. 61-67) ;
  à partir de la clé `02-24` (S. Matthias, le 25), dans celle de la seconde. Ce choix des tables est
  porté au lot P09.
- Le moteur rend les deux lettres (`beforeLeapDay`, `afterLeapDay`), égales en année commune, en
  majuscules (les tables de DO s'appellent `a.txt` à `g.txt`). Elles servent au choix des règles de
  transfert (lot P09).
- Tests : chaque année de 1583 à 4099 contre le jour de la semaine du 1er janvier ; en 2024, le
  dimanche 18 février porte la première lettre (G), le dimanche 25 février (S. Matthias) la seconde
  (F).

### Semaines : noms de DO (règle 3 et partie de la règle 2, lot P07)

Cette section donne les **noms de semaine de DO**, qui choisissent les fichiers du temporal. Ces noms
ne sont pas les temps liturgiques. Les bornes des temps (CR n. 71-77, à vérifier) ne sont pas écrites
ici : le lot P09 les écrira, avant son code (« Plan des règles à écrire », règle 2). C'est le premier
lot qui teste un temps : octaves ôtées en Carême (`hc` l. 253-254, sanctoral), féries de l'Avent
après le 16 décembre (`SS` l. 877, `officestring`). Deux exemples d'écart entre nom et temps : le
mercredi des Cendres est dans `Quadp3`, alors que le Carême commence à ses Matines (n. 74) ; `Epi1`
peut commencer le 7 janvier, alors que le temps de Noël dure jusqu'au 13 inclus (n. 72), et le temps
« per annum » commence le 14 (n. 77).

Nom de la semaine d'un jour, port de `getweek` (`Date` l. 18-78) pour le jour même. Le paramètre
« lendemain » (`$tomorrow`, Vêpres et Complies) n'est pas porté : la concurrence est en phase 5.
Avec `t` le jour de l'année :

1. Avent : du Ier dimanche de l'Avent au 24 décembre, `Adv1` à `Adv4` (1 + semaines écoulées). Le Ier
   dimanche est celui du 30 novembre ou le plus proche (CR n. 20) : `getadvent` (`Date` l. 80-88),
   Noël moins son jour de la semaine (dimanche compté 7) moins 21, soit du 27 novembre au 3 décembre.
   Du 25 au 31 décembre : `Nat25` à `Nat31`.
2. Janvier, avant le premier dimanche qui suit le 6 janvier (`$ordtime` = 13 − jour de la semaine du
   6) : `Nat01` à `Nat12`, sur deux chiffres.
3. Puis, avant la Septuagésime (Pâques − 63) : `Epi<n>`, n = 1 + semaines écoulées depuis ce dimanche.
4. `Quadp1` à `Quadp3` : semaines qui commencent aux dimanches de la Septuagésime, de la Sexagésime et
   de la Quinquagésime (`Quadp3` va jusqu'au samedi, mercredi des Cendres compris) ; `Quad1` à `Quad6` :
   semaines qui commencent au Ier dimanche de Carême, … , aux Rameaux.
5. De Pâques à Pâques + 55 : `Pasc0` à `Pasc7` (`Pasc7` : semaine de la Pentecôte).
6. Ensuite, n = semaines écoulées depuis la Pentecôte (le dimanche de la Trinité est `Pent01-0`) :
   `Pent01` à `Pent22` tant que n < 23. Puis, à moins de deux semaines de l'Avent, `Pent24` ; sinon,
   si n = 23, `Pent23` ; sinon les dimanches après l'Épiphanie reportés, `Epi<8 − w>` à l'office et
   `PentEpi<8 − w>` à la messe (w = semaines qui restent avant l'Avent). CR n. 18 : les dimanches
   après l'Épiphanie empêchés par la Septuagésime se disent après le XXIIIe après la Pentecôte ; le
   XXIVe est toujours le dernier, ceux qui n'ont pas de place sont omis.

Nombre de dimanches après la Pentecôte, 2020-2050 : 23 en 2038 (le XXIIIe est omis, `Pent24` suit
`Pent22` : décision `twentyThreeSundaysAfterPentecost`, confirmation, lecture écrite identique, à
valider) ; 27 en 2024, 2027, 2029, 2032, 2040, 2043 ; 28 en 2035 et 2046 ; 24 à 26 les autres années.

Clé du temporal (clé `temporal` de la comparaison, ADR 0008, section 8.3) : le nom du jour
(`$dayname[0]`) après `occurrence`, puis le jour de la semaine.

- Nom du jour : le nom de `getweek`, sauf en janvier avant le 14 : un nom qui n'est pas `Epi…` devient
  `Nat<jour>`, sans zéro (`hc` l. 906 ; DO reçoit la date sans zéros, `gettoday`, `hc` l. 1657-1665,
  et l'oracle aussi). Exemple : le 2 janvier 2026, `Nat2`.
- Clé : le nom seul s'il contient `Nat`, sinon `<nom>-<jour de la semaine>` (même forme que `$tday`,
  `hc` l. 141 ; `describe_temporal_key` de l'oracle). Exemples : `Nat2`, `Pent17-3`, `Epi4-0` à
  l'office et `PentEpi4-0` à la messe le 1er novembre 2043.
- Le fichier du temporal (`Tempora/Nat02`, lot P09) garde le nom de `getweek` : le renommage ne
  touche que le nom du jour. Dans `occurrence`, avant la l. 906, les tests sur `$dayname[0]` voient
  aussi le nom de `getweek` (`Nat01` ne contient pas `Nat1`) : le lot P10 prend le bon des deux.

Semaines des mois d'août à novembre, port de `monthday` (`Date` l. 192-250), pour le jour même, en
1960 (`$modernstyle`, vrai pour une version « 196 », `SS` l. 885) :

- rien avant le premier dimanche d'août, ni à partir du Ier dimanche de l'Avent ; sinon
  `<mois><semaine>-<jour>`, par exemple `093-3` ;
- le premier dimanche d'un mois est celui du 1er au 7 (CR n. 19, à vérifier : c'est ainsi qu'on
  compte, d'août à novembre, les semaines de l'Écriture occurrente ; `Date` l. 210-211) ;
- août et septembre : semaines comptées depuis ce premier dimanche ; une Ve semaine n'existe que si
  le mois a cinq dimanches.

Semaines omises en octobre et en novembre : **question ouverte** (décision
`monthWeeksOctoberNovember`, [registre](decisions-rubriques.md#monthweeksoctobernovember), phase 5,
réglage `do`). Deux lectures, calculées toutes deux par `computeMonthWeek` :

- `do`, comme DO en 1960 : octobre perd sa IIIe semaine quand son premier dimanche tombe du 4 au 7
  (`Date` l. 230-237 : le IIIe dimanche d'octobre s'intitule alors « IV. Octobris ») ; novembre se
  compte à rebours depuis l'Avent (`Date` l. 239-244) : il perd sa IIe semaine quand il a quatre
  dimanches avant l'Avent, et ses Ire et IIe quand il n'en a que trois (2021, 2022, 2027, 2032, 2033,
  2038, 2039, 2044, 2049, 2050 : le premier dimanche de novembre 2022 s'intitule « III. Novembris ») ;
- `last-weeks-omitted`, CR n. 19 et 225 lus à la lettre (à vérifier) : les semaines se comptent depuis
  le premier dimanche du mois ; celles qu'empêche le premier dimanche du mois suivant ou le Ier
  dimanche de l'Avent sont omises (n. 225, rubriques du bréviaire), donc les dernières.

Les deux lectures diffèrent sur 889 jours de 2020-2050, chaque année (238 du mois liturgique
d'octobre, 651 de celui de novembre). Effet en phase 2 : le titre des dimanches et des féries, à
l'office **et à la messe** (clés `horas.title` et `missa.title`, informatives ; 276 jours chacune en
2020-2050, ceux dont le titre porte la semaine). `officestring` ajoute en effet la semaine et le mois
(« IV. Octobris ») à la ligne de rang (`SS` l. 909) du gagnant que lit `precedence` (`hc` l. 1763),
commun aux deux domaines (la messe l'appelle : `web/cgi-bin/missa/missa.pl` l. 150). En phase 5 : les
leçons de Matines. Les textes de la messe ne sont pas
touchés (`missa/Latin/Tempora` n'a que `093-3`, `093-5`, `093-6`). Le point de décision (phase 5)
couvre les leçons et les deux titres : le titre de la messe suit la même option que celui de
l'office, et un écart de la passe des réglages est attribué à la décision. D'ici là, les deux titres
suivent l'option `do`. Le propre du temps du bréviaire de référence peut porter une rubrique
particulière : d'où la lecture non explicite, le réglage `do` et la question au propriétaire.

`officestring` (`SS` l. 860-917, lot P09) s'en sert pour les féries d'août à novembre (titre « III.
Septembris », sections de `Tempora/<mois><semaine>-<jour>`). Les Quatre-Temps de septembre en
viennent : `Tempora/093-3`, `093-5`, `093-6`, mercredi, vendredi et samedi qui suivent le IIIe
dimanche de septembre ; le mercredi tombe donc du 18 au 24 (YP, p. LV ; CR n. 19 ; décision
`septemberEmberDays`, question ouverte, réglage `do`). Le paramètre « lendemain » n'est pas porté
(phase 5).

Tests : semaines des cas limites de l'ADR 0008, section 10.3 (Pâques au plus tôt et au plus tard,
dimanches reportés, Avent du 27 novembre au 3 décembre, 2043-11-01) ; Ier dimanche de l'Avent de 1583
à 4099 contre « le dimanche le plus proche du 30 novembre » ; nombre de dimanches après la Pentecôte
de 2020 à 2050 ; mercredi des Quatre-Temps de septembre, de 1583 à 4099, du 18 au 24 ; octobre et
novembre sous les deux lectures (novembre à quatre et à trois dimanches : 2026, 2022), et les
889 jours où elles divergent. La clé `temporal` (office et messe) est comparée à DO sur 2020-2050.

### Clé du sanctoral (règle 4, lot P07)

- Énoncé : en année bissextile, février a 29 jours ; le jour ajouté se place au 24 février, et l'on
  dit deux fois *sexto kalendas* ; S. Matthias se fête le 25 (CAL, février ; TAB ; à vérifier).
- DO : `get_sday` (`Date` l. 252-271), clé `MM-JJ` du dossier `Sancti`. En année bissextile, le
  24 février réel prend la clé `02-29` (le jour ajouté), et les 25 à 29 février prennent les clés
  `02-24` à `02-28`. S. Matthias (`Sancti/02-24`) tombe ainsi le 25. Décision `leapYearFeasts`
  (confirmation, lecture écrite identique, à valider ; point de décision au lot P09).
- Tests : du 23 février au 1er mars 2024 et 2048 ; une année commune (clé = date) ; années
  séculaires 1700, 1800, 1900 (communes) et 2000 (bissextile).

## Jeûne et abstinence

Décision du propriétaire (4 décembre 2026, question Q-D1) :

- par défaut, la discipline actuelle : Code de droit canonique de 1983, can. 1249-1253, et normes de
  la Conférence des évêques de France. Elle est nommée à l'écran ;
- en option, la discipline de 1962.

État : aucun texte de ces normes n'est dans le dépôt, et Divinum Officium ne calcule rien. Rien n'est
inventé, rien n'est téléchargé. Le calcul (phase 4) attend une source, **à demander au propriétaire**,
pour chacune des deux disciplines. Aucune règle n'est écrite ici avant.

## Décisions de rubriques

Chaque désaccord entre Divinum Officium et une lecture des rubriques est une entrée du registre
(ADR 0008, section 7 ; détail dans [decisions-rubriques.md](decisions-rubriques.md)). Chaque entrée est
réglable sans réécrire le moteur, et testée dans les deux sens.

Politique décidée par le propriétaire le 4 décembre 2026 : **A**. Le Code des rubriques prime là où il
est explicite, DO ailleurs. (L'autre option, B, était : DO partout, écarts listés.) Donc :

- **lecture explicite** (28 entrées) : le réglage courant est la lecture écrite. État : **provisoire, à
  valider par le propriétaire**, point par point, jamais en bloc. 17 entrées sont réglées sur une autre
  option que `do` ; trois d'entre elles (`ascensionVigilMassRank`, `commemorationCountLowerClasses`,
  `sungMassCommemorations`) ne changent aucun jour de 2020-2050 en phase 2, et `dedicationFeasts` n'a
  montré aucun effet à ce jour. Pour 11 entrées, la lecture écrite dit la même chose que DO ;
- **lecture non explicite** (27 entrées) : le réglage courant est le comportement de DO. La question
  reste **ouverte**. Les 16 de la phase 2 ont une recommandation dans le registre (notes de l'entrée) :
  11 ont deux options ; les 5 à une seule option (confirmations, affichage) décrivent les deux réponses
  possibles, confirmer DO ou l'autre lecture. Les 11 hors de la phase 2 reçoivent options et
  recommandation dans leur phase ; `monthWeeksOctoberNovember` (phase 5, ajoutée au lot P07) a déjà
  les siennes.

Trois politiques existent : `current` (ces réglages, par défaut), `divinum-officium` (DO partout) et
`written-rubrics` (la lecture écrite partout où il y en a une), les deux dernières pour comparer.
Chaque écart avec DO qui vient d'une décision lui est attribué par la comparaison, et compté ; il
n'est jamais caché (ADR 0008, sections 7.5 et 8.7).

Sortes : **D** désaccord, **C** confirmation, **A** affichage, **L** latente (aucun cas en 2020-2050).
Sigles des fichiers de DO : ADR 0008, section « Sigles ». Colonne « Réglage courant » : identifiant de
l'option prise ; « DO » pour l'option `do` ; « à valider » pour une lecture explicite ; « question
ouverte » pour une lecture non explicite.

### Calendrier (phase 2)

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `massPrecedenceRanks` | D | Rangs de la messe ou de l'office pour le gagnant de la messe ? | CR n. 91 | Rangs `missa` : `missa/Latin/Tempora/Quad1-2.txt` l. 4-5 à 2.1 ; Ste Françoise gagne la messe du 2049-03-09 | `office-ranks`, à valider |
| `holyNameSundayJanuary5Commemoration` | D | Saint Nom un dimanche 5 janvier : mémoire de S. Télesphore ? | CR n. 17, 111b, 111c | Aucune (`hc` l. 379-381) ; 5 jours | DO, question ouverte |
| `saturdayJanuary12Office` | D | Samedi 12 janvier (13 un dimanche) : samedi de la Vierge ou férie ? | CR n. 78, 169, 213, 221a ; VAR n. 24 | Férie `Sancti/01-12` (`hc` l. 423-443) ; 4 jours | `saturday-office`, à valider |
| `saturdayOfOurLadyInChristmastide` | C | Samedis du 2 au 11 janvier : office de la Vierge ? | CR n. 78 | `C10b` (`hc` l. 1722-1729) | DO (lecture écrite identique), à valider |
| `christmasOctaveSundayCommemoration` | D | Dimanche du 29 au 31 décembre : une mémoire ? | CR n. 69, 108c, 111b, 112c | Aucune (`hc` l. 457-463 ; `missa/Latin/Tempora/Nat1-0.txt` l. 30, 59, 71) ; 12 jours | DO, question ouverte |
| `transferArrivalDayCommemorations` | C | Jour d'arrivée d'un transfert : ses mémoires effacées ? | CR n. 108, 111a | Effacées (`hc` l. 201-421) ; 2035-04-02, 2046-04-02 | DO (lecture écrite identique), à valider |
| `annunciationAndJosephAfterEaster` | D | Annonciation et S. Joseph reportés après Pâques : place propre de l'Annonciation (n. 96a), ou n. 98 (office empêché le premier) étendu à deux fêtes qui ne tombent pas à des jours successifs (19 et 25 mars) ? | CR n. 96a, 97, 98 | Annonciation lundi, S. Joseph mardi (`Transfer/325.txt` l. 7-9) ; 2035, 2046 | DO, question ouverte |
| `holyNamePlacement` | C | Saint Nom : dimanche du 2 au 5 janvier, sinon le 2 (ligne `01-00`) ? | CR n. 17a | `Transfer/a.txt`-`g.txt` l. 2 | DO (lecture écrite identique), à valider |
| `leapYearFeasts` | C | Année bissextile : 24 février doublé, S. Matthias le 25 ? | CAL ; TAB | `get_sday` (`Date.pm` l. 254-271) | DO (lecture écrite identique), à valider |
| `twentyThreeSundaysAfterPentecost` | C | 23 dimanches après la Pentecôte : XXIIIe omis ? | CR n. 18 | Omis (`Date.pm` l. 69-71) ; 2038 | DO (lecture écrite identique), à valider |
| `septemberEmberDays` | C | Quatre-Temps de septembre : mercredi du 18 au 24 ? | YP ; CR n. 19 | Semaine `093` (`Date.pm` l. 195-250) | DO, question ouverte |
| `holyFamilyJanuary13Sunday` | C | 13 janvier un dimanche : Sainte Famille sans mémoire ? | CR n. 17b, 112a ; VAR n. 24 | Aucune mémoire (`hc` l. 1799-1802) ; 4 jours | DO (lecture écrite identique), à valider |
| `lordsFeastsList` | D | Quelles fêtes sont « du Seigneur » ? | CR n. 16a, 17, 37c, 112a-b ; VAR n. 45a, 60 | Marque `Festum Domini` de `[Rule]`, par domaine | DO, question ouverte |
| `lordsFeastOnSundayCommemoration` | C | 6 août, 9 novembre un dimanche : la mémoire de IIIe classe tombe ? | CR n. 16a, 111b | Oui (`Transfer/a.txt` l. 20, `e.txt` l. 42) | DO, question ouverte |
| `carmelOnSaturday` | C | 16 juillet un samedi : office de la Vierge (`07-16sab`) ? Quelle messe ? | CR n. 78, 112d | `07-16sab` (`Transfer/b.txt` l. 19 ; `hc` l. 2003), messe par repli | DO, question ouverte |
| `purificationOnPreLentSunday` | C | Purification un dimanche de Septuagésime à Quinquagésime : fête gardée ? | CR n. 16a | `02-02-quadp` (`Transfer/323.txt` l. 10) ; 2042, 2048 | DO (lecture écrite identique), à valider |
| `vigilsOmitted` | C | Vigile un dimanche (hors Noël) : omise ? | CR n. 33 | Omise (`hc` l. 373-375 ; `Transfer/f.txt` l. 11, `b.txt` l. 27) ; 19 jours | DO (lecture écrite identique), à valider |
| `allSoulsOnSunday` | C | Défunts un dimanche : reportés au lundi 3 ? | CR n. 16b, 91, 96b | `11-03sec` (`Transfer/e.txt` l. 34, 38) ; 2025, 2031, 2036, 2042 | DO (lecture écrite identique), à valider |
| `immaculateOnAdventSunday` | C | 8 décembre un dimanche : Immaculée avant le dimanche ? | CR n. 15 | Oui (`hc` l. 494-496) ; 2024, 2030, 2041, 2047 | DO (lecture écrite identique), à valider |
| `ascensionVigilMassRank` | L | Messe : vigile de l'Ascension contre une fête de IIe classe ? | CR n. 91 | Égalité à 5 : la vigile (`missa` `Pasc5-3`) ; aucun cas en 2020-2050 | `feast`, à valider |
| `saturdayOfficeClass` | A | Classe affichée de l'office du samedi ? | CR n. 91 (n° 27) | IVe classe (rang 1.3) ; 359 jours | DO, question ouverte |
| `seasonCommemoration` | D | Quelles mémoires sont « du temps » ? | CR n. 81, 112c, 113 | Mémoire du temporal en tête (`hc` l. 516-548) ; notion non définie | DO, question ouverte |

### Commémoraisons (phase 2)

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `missionSundayCollect` | D | Dimanche des Missions : comment dire l'oraison de la Propagation ? | CR n. 111b, 444-446, 453 | Messe du dimanche. Mémoire `10-DUP` les dimanches du 18 au 24 octobre, perdue le 18 (S. Luc) ; si le 20 est un dimanche, mémoire de `Commune/Propaganda`, jamais gagnante (`pr` l. 324, 445-457 ; `Transfer/f.txt` l. 22) ; 31 jours | `sub-unica`, à valider |
| `rogationsGreaterLitanies` | D | Grandes litanies quand S. Marc n'est pas dit : mémoire ? | CR n. 80, 81, 108f, 111a-b | Seulement si `Sancti/04-25` gagne (`missa/Latin/Sancti/04-25.txt` l. 28, 56, 68) ; 8 jours | `privileged`, à valider |
| `papalCoronationAnniversary` | D | Oraison du couronnement : chaque 18 mai avec « N. », ou selon n. 449-450 (empêchement, renvoi) ? | CR n. 91, 449, 450 | Chaque 18 mai, même à l'Ascension (2023, 2034, 2045) (`Directorium.pm` l. 295-299 ; `pr` l. 249-255) ; 34 jours de désaccord | `configured`, à valider |
| `commemorationOrder` | D | Ordre de plusieurs mémoires ? | CR n. 113-114 | Clés de `setcc` (`pr` l. 379-431) et de l'office (`or` l. 591-601) | `precedence-table`, à valider |
| `commemorationCountLowerClasses` | D | IIIe et IVe classe : deux ou trois mémoires au plus ? | CR n. 111d | Plafond 3 (`pr` l. 400) ; jamais 3 observées | `two`, à valider |
| `massCommemorationLimitChoice` | D | IIe classe à la messe : quelle mémoire garder ? | CR n. 111b-c, 113 | La première insérée (`pr` l. 391-399), sauf du 25 au 31 décembre | `first-by-order`, à valider |

### Messe (phase 2)

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `credoSecondClassFeasts` | D | Credo aux fêtes de IIe classe du sanctoral ? | CR n. 475a, 475c-e, 476b | Credo (`pr` l. 983-1021) | `listed-feasts-only`, à valider |
| `credoThirdClassMarianFeasts` | D | Credo le 11 février et le 12 septembre ? | CR n. 476d | Credo (règle `Credo`, commun C11) | `no-credo`, à valider |
| `adventPreface` | D | Préface de l'Avent à toutes les messes de l'Avent ? | CR n. 482, 494b, 498 | Oui (`Ordo/Prefationes.txt` `[Adv]` : `(sed rubrica 196) @:Adv_`) | `trinity-or-common`, à valider |
| `dataPrefaces` | D | Préfaces `Sacramento`, `Baptista`, `Dedicatio` des données ? | CR n. 484-499 | Gardées (`Prefatio=` de `[Rule]`) | DO, question ouverte |
| `prefaceFromCommemoration` | D | Préface d'une commémoraison si le jour n'en a pas ? | CR n. 483 | Oui (`pr` l. 1094-1105) | `never`, à valider |
| `firstClassFeastOnSundayPreface` | D | Fête de Ire classe un dimanche, sans préface propre : Trinité ? | CR n. 482, 494b, 498 | Trinité (`pr` l. 1088-1135) ; ex. 2026-11-01 | DO, question ouverte |
| `saturdayOfOurLadyChristmastidePreface` | D | Messe de la Vierge le samedi du 2 au 11 janvier : préface de Noël du 2 au 5 ? | CR n. 482, 484b, 485b, 495 | Vierge (`pr` l. 1088-1135) | DO, question ouverte |
| `palmSundayLastGospel` | D | Rameaux : dernier Évangile ? | CR n. 509, 510c | Aucun (`no Ultima Evangelium`, `pr` l. 1212), le cas de la messe après la procession ; 31 jours | DO, question ouverte |
| `pentecostVigilHancIgitur` | D | Hanc igitur de la Pentecôte dès la vigile ? | CR n. 501 (renvoi au propre) ; titre de `[H-Pent]` | Non (`pr` l. 1186-1190) ; 31 jours | DO, question ouverte |
| `massNumbersShown` | A | Jours à plusieurs messes : laquelle montrer ? | — | Messe 1, toutes calculées | DO, question ouverte |

### Couleur et textes (phase 2)

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `roseVestments` | A | *Gaudete*, *Lætare* : rose, ou « violet ou rose » ? | CR n. 131 | Rose (`deeppink`, `Main.pm` l. 44-48) ; 62 jours | `violet-or-rose`, à valider |
| `dayColorSource` | D | Une couleur par domaine (DO), ou office et messe selon les rubriques, avec leurs parties ? | CR n. 88, 119b, 122, 126, 130a, 130c, 132a | Une couleur par domaine, tirée du titre du gagnant ; couleur du jour = celle de l'office (`Main.pm` l. 26-58 ; `horas/kalendar/ordo.pl` l. 22-31) ; Rogations violet à l'office, 15 jours | `office-and-mass`, à valider |
| `sacredHeartColor` | C | Sacré-Cœur : blanc ? | CR n. 120a, 124a | Blanc | DO (lecture écrite identique), à valider |
| `dedicationFeasts` | D | Dédicaces : fêtes du Seigneur ? | VAR n. 60 ; CR n. 16a, 112b, 120a | `11-09` marquée, `11-18r` non | `all-dedications`, à valider |
| `nonRubrica1960Condition` | C | « non rubrica 1960 » : toujours faux ? | — (sens d'une condition) | Toujours faux ; notre moteur aussi avec le contexte du jour | DO, question ouverte (proposer de clore) |

### Hors du calcul de la phase 2

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `septemberEmberUnderMatthew` | D, phase 5 | Quatre-Temps sous S. Matthieu : Laudes seulement ? | CR n. 108d ; OCC (code 3) ; VAR n. 37 | « ad Laudes tantum » (`hc` l. 547-548) ; 13 jours | DO, question ouverte |
| `sameClassConcurrence` | D, phase 5 | Concurrence de deux jours de même classe ? | CR n. 105 | Le jour qui précède (`hc` l. 1345-1346) | DO, question ouverte |
| `laurenceVigilSecondVespers` | C, phase 5 | Vigile de S. Laurent : IIes Vêpres gardées ? | — (numéros du bréviaire à relever en phase 5) | Gardées (`hc` l. 328-330) | DO, question ouverte |
| `lordsFeastReplacingSundayConcurrence` | D, phase 5 | Fête du Seigneur qui remplace un dimanche, en concurrence ? | CR n. 16a, 17, 37c ; TAB note 3 | Non étudié | DO, question ouverte |
| `firstClassOctaveDaysConcurrence` | D, phase 5 | Jours des octaves de Ire classe en concurrence ? | CR n. 13, 76c, 77, 105 | Non étudié | DO, question ouverte |
| `allSoulsFirstVespers` | D, phase 5 | Défunts : début à Matines ? | — (numéros du bréviaire à relever en phase 5) | Oui, avec un doute dans le code (`hc` l. 307-311) | DO, question ouverte |
| `immaculateConceptionVespers` | D, phase 5 | Immaculée et IIe dimanche de l'Avent : Vêpres ? | CR n. 15, 104, 105, 112a | Branches propres (`hc` l. 495, 1213-1214, 1234-1235) ; ex. 2025-12-07 | DO, question ouverte |
| `monthWeeksOctoberNovember` | D, phase 5 | Octobre et novembre : quelles semaines de l'Écriture occurrente sont omises ? | CR n. 19, 225 | Octobre sans IIIe semaine (premier dimanche du 4 au 7), novembre compté depuis l'Avent (`Date.pm` l. 230-244) ; 889 jours ; en phase 2, titres de l'office et de la messe (276 jours chacun) | DO, question ouverte |
| `laudesOnlyCommemorationsDisplay` | A, phase 3 | Mémoire « ad Laudes tantum » à l'écran ? | — | En-tête de DO (`hc` l. 547-548) | DO, question ouverte |
| `sungMassCommemorations` | D, hors phase | Messe chantée : quelles mémoires ? | CR n. 111a, 434 | Toutes ôtées (`pr` l. 257-258) | `privileged-only`, à valider (sans effet en phase 2 : messe basse seulement) |
| `condition196WithoutSubject` | D, propre local | Sens de « (196) » sans sujet ? | — | `horas/Sancti/Brasilia/07-09-ReginaPacis` | DO, question ouverte |
| `passauCommemorations1960` | D, propre local | Mémoires de Passau en 1960 ? | — | Gardées (`horas/Tempora/Bavaria/Passaviensis`) | DO, question ouverte |

Trois désaccords (`christmasOctaveSundayCommemoration`, `dataPrefaces`,
`firstClassFeastOnSundayPreface`) n'ont pas de lecture des rubriques assez sûre : leur autre option est
la lecture la plus mécanique, marquée « lecture à préciser ».

Lectures non explicites : le texte admet une autre lecture, se tait, ou reste à relire. Le réglage
courant y est DO (`writtenRubricsOption` nulle) et la question va au propriétaire avec une
recommandation, écrite dans les notes de l'entrée du registre : deux options, ou, pour une
confirmation ou un affichage à une seule option, les deux réponses possibles (confirmer DO, ou
l'autre lecture). Une recommandation ne tranche rien. Les 16 de la phase 2 ont chacune la leur.
En phase 2 : `holyNameSundayJanuary5Commemoration`, `christmasOctaveSundayCommemoration`,
`annunciationAndJosephAfterEaster`, `septemberEmberDays`, `lordsFeastsList`,
`lordsFeastOnSundayCommemoration`, `carmelOnSaturday`, `saturdayOfficeClass`, `seasonCommemoration`,
`dataPrefaces`, `firstClassFeastOnSundayPreface`, `saturdayOfOurLadyChristmastidePreface`,
`palmSundayLastGospel`, `pentecostVigilHancIgitur`, `massNumbersShown`, `nonRubrica1960Condition`.
Hors de la phase 2 (11 entrées : phases 3 et 5, propres locaux), options et recommandation viennent
dans la phase de l'entrée ; `monthWeeksOctoberNovember` (lot P07) a déjà les siennes.

Les jours touchés sont de deux sortes : ceux où la règle joue (`appliesOn`) et ceux où les options
divergent (`disagreesOn`, contrôlés par la comparaison). Un nombre de jours de la colonne
« Comportement de DO » est celui de `disagreesOn` quand l'entrée en a une liste exacte. Sinon, c'est
celui d'`appliesOn` : confirmation, affichage ou entrée hors de la phase 2, où `disagreesOn` est nul
(`holyFamilyJanuary13Sunday` 4, `vigilsOmitted` 19, `saturdayOfficeClass` 359,
`septemberEmberUnderMatthew` 13, `monthWeeksOctoberNovember` 889) ; désaccord encore « à mesurer »
(`dayColorSource` 15). Une entrée à `disagreesOn` nul ne signale jamais de désaccord (ADR 0008,
section 8.7).

Le registre détaillé (options, lecture des rubriques, réglage courant, état, jours exacts) est
[decisions-rubriques.md](decisions-rubriques.md), créé au lot P00 ; le lot P08 le transcrit en code.
Quand le propriétaire répond sur une entrée, elle passe à `decided`, ici et dans le registre, et la
comparaison attendue est mise à jour.

## Cas limites à tester

Pâques précoce et tardive, année bissextile, Annonciation en Semaine sainte, 8 décembre un dimanche,
2 novembre un dimanche, dimanches après l'Épiphanie reportés, Avent, Quatre-Temps de septembre,
Christ-Roi, Triduum. Dates exactes de 2020-2050 : ADR 0008, section 10.3 (dont : un 1er mai un dimanche
garde S. Joseph artisan, sans transfert).

## Vérification prévue

- Comparaison automatique avec Divinum Officium « Rubrics 1960 », jour par jour, de **2020 à 2050**
  (ADR 0008, section 8) : oracle Perl, comparateur, nombres attendus, job de CI « Liturgie ».
- Perl : celui de Git pour Windows en local, `ubuntu-latest` en CI.
- Deux passes (ADR 0008, section 7.5) : sous la politique `divinum-officium`, pour mesurer la fidélité
  du port ; sous `current`, pour ce que l'app montrera.
- Chaque écart classé : bug chez nous, bug chez eux, choix documenté, décision du propriétaire. Un écart
  dû à une décision du registre est attribué automatiquement à cette décision, et compté. On ne modifie
  pas un test pour le faire passer.
- Critère : aucun écart inexpliqué sur la fête, la classe et les commémoraisons de 2020 à 2050 ; propres
  latins identiques, sauf écarts documentés.
- Performance : une journée en moins de 50 ms sur un téléphone milieu de gamme (indicatif, chiffres réels
  à rapporter). Mesure sous Node en phase 2 (ADR 0008, section 11), résumé ici ; téléphone en phase 3.

## Questions ouvertes

Réglé par le propriétaire le 4 décembre 2026 : politique générale des rubriques (A), questions de
droits R1 à R3, discipline du jeûne et de l'abstinence, origine des numéros du Code en attendant
l'édition latine (ADR 0008, « Décisions du propriétaire »).

Reste :

- Valider, point par point, les 28 lectures écrites appliquées à titre provisoire ; répondre aux
  27 questions ouvertes du registre (dont `monthWeeksOctoberNovember`, ajoutée au lot P07 : semaines
  omises en octobre et en novembre ; ADR 0008, « Points laissés au propriétaire »).
- Quelle édition latine des *Rubricæ generales* sert de référence (Q-E1) ? Les numéros restent « à
  vérifier » jusque-là.
- Quelle source pour les normes du jeûne et de l'abstinence (discipline actuelle, et discipline de
  1962) ?
- Quels missel et bréviaire de 1962 pour le contrôle humain ?
- Quels propres diocésains inclure ?
