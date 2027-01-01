# Calendrier liturgique

État : **phase 2 finie (lot P17, 23 décembre 2026) ; codés, section « Règles écrites » : dates
(lot P07), transferts, temporal et sanctoral (lot P09), occurrence, préséance et classe (lot P10),
commémoraisons (lot P11), couleur (lot P14), temps liturgique (phase 4). À venir : concurrence et reste du calendrier pour l'office (phase 5), jeûne
et abstinence (phase 4, source à fournir), propres locaux (phase à fixer).** Règles de la messe :
[messe.md](messe.md) (lots P12 et P13). La conception du moteur (calendrier et messe) est dans
[l'ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md).
La phase 1 a posé les données : fêtes fixes dans `calendar_entries`, textes et variantes dans `texts`
([modele-de-donnees.md](modele-de-donnees.md)). Les remplacements de fichiers du temporal
(`Tabulae/Tempora/Generale.txt`) entrent au schéma 2 : le propriétaire l'a accepté le 4 décembre 2026
(question R1 ; ADR 0008, section 4.4 ; fait au lot P06). Les tables de transfert restent hors de la
base : les transferts sont des règles du moteur (lot P09), confrontées aux 70 tables de l'oracle.

Règle de travail : chaque règle est écrite ici **avec sa référence** avant d'être codée. Une question de
rubriques n'est jamais tranchée seule : on cite la règle et on demande au propriétaire.
Chaque lot de la phase 2 a écrit ses règles avant son code (section « Règles écrites »).
Ce document liste aussi ce qu'il reste à écrire, où le lire, et les décisions de rubriques, avec leur
réglage courant. Le détail de chaque décision est dans [decisions-rubriques.md](decisions-rubriques.md).

## Ce que le moteur calculera

Pour une date, un calendrier (général, puis propres locaux) et des options :

- temps liturgique (« Temps liturgiques : bornes »), semaine, fête, classe, couleur ;
- occurrence, commémoraisons, vigiles, Quatre-Temps, transferts ;
- propre de la messe, préface, Gloria, Credo, parties omises ou ajoutées ;
- concurrence et composition de chaque heure de l'office (phase 5) ;
- jeûne et abstinence, avec la discipline choisie clairement nommée (phase 4 ; voir « Jeûne et
  abstinence » plus bas).

Contraintes :

- Une date liturgique est un **jour civil** (année, mois, jour), sans heure ni fuseau.
- Fonctions pures et déterministes.
- Le moteur garde une **explication** : pourquoi telle fête l'emporte.
- `liturgy-cli day <date> --explain` et `liturgy-cli mass <date>` le testent (lot P16 ;
  `packages/liturgy-cli/README.md`).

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

Fait au lot P09 : le moteur place cette fête comme Divinum Officium (règle T1 de l'ADR 0008,
section 5.2), et la comparaison jour par jour le vérifie (0 écart de fidélité). Le jour retenu pour 1960
reste une question de rubriques :
c'est la décision `holyNamePlacement` (plus bas). La lecture écrite (CR n. 17a) donne la même issue que
DO ; elle reste à valider par le propriétaire.

Les tables `Transfer` et `Stransfer` sont **précalculées**. Choix fait (ADR 0008, section 5.2 ; décision
technique déléguée) :

- **(A, retenue)** calculer les transferts à partir des règles citées, et se servir des tables comme
  oracle de test (70 tables à reproduire) ;
- (B, écartée) importer les tables telles quelles. Plus rapide, mais la règle n'est plus expliquée.

## Plan des règles à écrire

Chaque ligne a, ou aura, sa section dans ce document ou dans [messe.md](messe.md) : énoncé, référence,
cas limites, tests. Elle est écrite par le lot qui code la règle, **avant** le code (ADR 0008,
section 13). Les lignes de la phase 2 sont écrites et codées, comme les bornes des temps (ligne 2,
n. 71-77, codées en phase 4). Restent le jeûne et l'abstinence (phase 4) et les lignes de la phase 5.
La colonne « Référence » donne les numéros de la traduction anglaise, **à vérifier** sur l'édition
latine quand le propriétaire l'aura désignée (Q-E1).

| # | Sujet | Référence (numéros à vérifier) | Divinum Officium | Phase |
|---|---|---|---|---|
| 1 | Date de Pâques | — (comput grégorien) | `Date.pm`, `geteaster` (oracle seulement : le moteur a son propre algorithme, lot P07) | 2 |
| 2 | Temps liturgiques et semaines (Avent, Noël, Épiphanie, Septuagésime, Carême, Passion, Pâques, après la Pentecôte) | CR n. 18-20, 71-77 | `Date.pm`, `getweek`, `getadvent`, `monthday` ; fichiers `Tempora/<Temps><semaine>-<jour>` ; `Tabulae/Tempora/Generale.txt` | 2 (semaines : lot P07 ; bornes des temps, n. 71-77 : écrites au lot P09, « Temps liturgiques : bornes ») ; 4 (le temps d'un jour, comme une valeur) |
| 3 | Dimanches après l'Épiphanie et après la Pentecôte reportés | CR n. 18 | `getweek` (`PentEpi` à la messe) ; `Stransfer` pour l'Écriture (phase 5) | 2 |
| 4 | Fêtes fixes du calendrier général | CAL ; VAR | `Kalendaria/1960.txt` et ses bases ; déjà dans `calendar_entries` (rang brut, pas la classe ; `01-00` placé par T1) ; clé du sanctoral `get_sday` | 2 |
| 5 | Classes des jours et tableau des préséances | CR n. 91 ; TAB | `horascommon.pl`, `occurrence` (échelle numérique de `[Rank]`), `rankname` ; libellés de `Psalterium/Comment` | 2 |
| 6 | Occurrence et commémoraisons | CR n. 15-17, 23, 26, 30, 33, 78, 95, 108-114 ; OCC | `horascommon.pl` : `occurrence` l. 364-548, `precedence` l. 1682-1989, `climit1960` ; `orationes.pl` l. 591-601 ; `propers.pl` `setcc` l. 379-431 | 2 |
| 7 | Concurrence (vêpres), pour l'office | CR n. 104-105 ; CONC | `horascommon.pl`, `concurrence` (l. 919) | 5 |
| 8 | Transferts | CR n. 16-17, 69, 95-98 | `Transfer/` (oracle) ; règles T1-T17 de l'ADR 0008, section 5.2 | 2 (écrits et codés au lot P09, « Transferts T1 à T17 ») |
| 9 | Vigiles et octaves retenues en 1960 | CR n. 28-33, 64-70 | `Kalendaria`, `Tempora` ; `horascommon.pl` l. 364-385 (vigile le dimanche) | 2 |
| 10 | Quatre-Temps | CR n. 19 ; YP | `Date.pm`, `monthday` (semaine `093`) ; `LectionesTemporum` (messe) | 2 |
| 11 | Couleur liturgique | CR n. 117-132 | `Main.pm`, `liturgical_color` (heuristique du titre) | 2 |
| 12 | Messe : Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, oraisons | CR n. 269-530 (missel), dont 431, 444-453, 475-499, 509-510 | `missa/propers.pl` (fonctions ci-dessus) ; `Ordo/Prefationes.txt` | 2 (règles écrites dans [messe.md](messe.md), lot P12 ; oraisons et textes : lot P13) |
| 13 | Jeûne et abstinence | aucune règle dans le Code des rubriques (recherche dans la traduction) ; discipline actuelle par défaut, celle de 1962 en option (décision du propriétaire, Q-D1) ; **source des normes à fournir** (plus bas) | — (DO ne calcule rien) | 4 |
| 14 | Propres locaux (diocèses, ordres) | à relever | `Tabulae/*/<diocèse>` | à fixer |
| 15 | Textes dépendant du jour (en latin : 471 par leur contenu, dont six gabarits des heures et 351 avec des renvois gardés ; 106 variantes sous condition, dont 9 comptées aussi dans les 471 ; 568 lignes en tout) | — | `evaluateCondition` et `processConditionalLines` de `liturgy-engine`, avec le contexte du jour ; renvois gardés et de domaine ; choix de la variante : [modele-de-donnees.md](modele-de-donnees.md) | 2 (messe), 5 (office) |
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
  à partir de la clé `02-24` (S. Matthias, le 25), dans celle de la seconde. Le lot P09 calcule les
  transferts par règles, depuis les dates : ce choix devient implicite, et le contrôle des tables le
  reproduit pour comparer.
- Le moteur rend les deux lettres (`beforeLeapDay`, `afterLeapDay`), égales en année commune, en
  majuscules (les tables de DO s'appellent `a.txt` à `g.txt`). Les règles de transfert (lot P09)
  n'en ont pas besoin : elles calculent le jour de la semaine depuis Pâques.
- Tests : chaque année de 1583 à 4099 contre le jour de la semaine du 1er janvier ; en 2024, le
  dimanche 18 février porte la première lettre (G), le dimanche 25 février (S. Matthias) la seconde
  (F).

### Semaines : noms de DO (règle 3 et partie de la règle 2, lot P07)

Cette section donne les **noms de semaine de DO**, qui choisissent les fichiers du temporal. Ces noms
ne sont pas les temps liturgiques. Les bornes des temps (CR n. 71-77, à vérifier) et les écarts entre
noms et temps sont écrits au lot P09 (section « Temps liturgiques : bornes »).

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

Semaines omises en octobre et en novembre : décision `monthWeeksOctoberNovember`
([registre](decisions-rubriques.md#monthweeksoctobernovember), phase 5), réglage `do`, **à valider par le
propriétaire** : au lot L7, VAR n. 38 et 39 ont donné raison à DO. Deux lectures, calculées toutes deux par `computeMonthWeek` :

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
l'office **et à la messe** (clés `horas.title` et `missa.title` ; 276 jours chacune en
2020-2050, ceux dont le titre porte la semaine). `officestring` ajoute en effet la semaine et le mois
(« IV. Octobris ») à la ligne de rang (`SS` l. 909) du gagnant que lit `precedence` (`hc` l. 1763),
commun aux deux domaines (la messe l'appelle : `web/cgi-bin/missa/missa.pl` l. 150). À l'office : les
leçons de Matines et l'antienne du *Magníficat* ([office.md](office.md), 3.6). Les textes de la messe ne sont pas
touchés (`missa/Latin/Tempora` n'a que `093-3`, `093-5`, `093-6`). La question couvre les leçons et les
deux titres. Son point de décision est écrit depuis le lot L7 pour les heures de l'office (semaine du mois et titre de
l'heure ; un écart des réglages lui est attribué), et leurs textes suivent son option : l'antienne de Magnificat du samedi
soir en change ([office.md](office.md), 3.6). `computeLiturgicalDay` et la messe gardent l'option `do`. Le propre du
temps du bréviaire de référence peut porter une rubrique particulière : d'où la lecture non explicite, le réglage `do` et la question au propriétaire.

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
  (confirmation, lecture écrite identique, à valider). Point de décision au lot P09 : notée du 24 au
  29 février des années bissextiles, quand la clé n'est pas la date (48 jours en 2020-2050 ; règle
  `calendar.leap-year-sanctoral-key`).
- Tests : du 23 février au 1er mars 2024 et 2048 ; une année commune (clé = date) ; années
  séculaires 1700, 1800, 1900 (communes) et 2000 (bissextile).

### Temps liturgiques : bornes (règle 2, lot P09)

Énoncé (CR n. 71-77, à vérifier) :

- Avent : des Ires Vêpres du Ier dimanche de l'Avent à None de la vigile de Noël (n. 71).
- Temps de Noël : des Ires Vêpres de Noël au 13 janvier inclus (n. 72). Il contient le temps de Noël
  proprement dit, jusqu'à None du 5 janvier (n. 72a), et le temps de l'Épiphanie, des Ires Vêpres de
  l'Épiphanie au 13 janvier (n. 72b).
- Septuagésime : des Ires Vêpres du dimanche de la Septuagésime aux Complies du mardi de la
  Quinquagésime (n. 73).
- Carême : des Matines du mercredi des Cendres à la messe de la vigile pascale, exclue (n. 74). Il
  contient le Carême proprement dit, jusqu'à None du samedi avant le Ier dimanche de la Passion
  (n. 74a), et le temps de la Passion (n. 74b). Semaine sainte : des Rameaux au Samedi saint (n. 75).
- Temps pascal : du début de la messe de la vigile pascale à None du samedi dans l'octave de la
  Pentecôte (n. 76). Il contient le temps de Pâques, jusqu'à None de la vigile de l'Ascension
  (n. 76a), le temps de l'Ascension, des Ires Vêpres de l'Ascension à None de la vigile de la Pentecôte
  (n. 76b), et l'octave de la Pentecôte, de la messe de la vigile au samedi suivant (n. 76c).
- Temps « per annum » : du 14 janvier à None du samedi avant la Septuagésime, puis des Ires Vêpres de
  la Trinité à None du samedi avant le Ier dimanche de l'Avent (n. 77).

En phase 2, le jour est celui de Laudes et de la messe : une borne placée aux Vêpres ou à None ne
change que la phase 5.

**Codé en phase 4** (24 décembre 2026) : `computeLiturgicalSeason`
(`liturgy-engine/src/dates/liturgical-season.ts`), code écrit pour Vigilia. `LiturgicalDay.season` donne
le temps (`season`, six valeurs) et sa partie (`period`, douze valeurs) :

| Partie | Temps | Du … au … (à Laudes) | Code |
|---|---|---|---|
| `advent` | `advent` | Ier dimanche de l'Avent, 24 décembre | n. 71 |
| `christmas` | `christmas` | 25 décembre, 5 janvier | n. 72, 72a |
| `epiphany` | `christmas` | 6 janvier, 13 janvier | n. 72, 72b |
| `after-epiphany` | `per-annum` | 14 janvier, samedi avant la Septuagésime | n. 77 |
| `septuagesima` | `septuagesima` | dimanche de la Septuagésime, mardi de la Quinquagésime | n. 73 |
| `lent` | `lent` | mercredi des Cendres, samedi avant le Ier dimanche de la Passion | n. 74, 74a |
| `passion` | `lent` | Ier dimanche de la Passion, samedi avant les Rameaux | n. 74, 74b |
| `holy-week` | `lent` | Rameaux, Samedi saint | n. 74b, 75 |
| `easter` | `paschal` | Pâques, vigile de l'Ascension | n. 76, 76a |
| `ascension` | `paschal` | Ascension, vigile de la Pentecôte | n. 76, 76b |
| `pentecost-octave` | `paschal` | Pentecôte, samedi suivant | n. 76, 76c |
| `after-pentecost` | `per-annum` | Trinité, samedi avant l'Avent | n. 77 |

- Le jour est celui de ses Laudes. Une borne placée aux Vêpres ou à None tombe donc le lendemain.
- Deux jours changent de temps à la messe et gardent ici celui de leurs Laudes : le Samedi saint (la messe
  de la vigile ouvre le temps pascal, n. 76) et la vigile de la Pentecôte (sa messe ouvre l'octave,
  n. 76c).
- La Semaine sainte (n. 75) est dans le temps de la Passion : la partie la plus précise l'emporte.
- L'explication d'un jour commence par son temps (douze règles `season.…` du catalogue).
- Affiché par `liturgy-cli day` et, dans l'app, par le calendrier. Les mots français « temps après
  l'Épiphanie » et « temps après la Pentecôte » sont ceux de l'app : le Code dit « per annum » pour les deux.
- Divinum Officium n'a pas cette valeur : rien à comparer jour par jour. Tests : bornes écrites à la main pour
  1818 (Pâques le 22 mars), 2024 (bissextile), 2026 et 2038 (Pâques le 25 avril) ; chaque jour de 2020-2050
  contre la semaine de DO ; chaque borne mobile de 1583 à 4099.

Les règles de la phase 2 qui dépendent du temps ne s'en servent pas : elles sont comparées à DO, et
chacune le lit à sa façon, dans son propre code :

- sujet « tempore » des conditions : `computeTempusId`, port de `get_tempus_id` de DO, avec ses noms à
  lui (« Adventus », « post Pentecosten in hieme » ; lot P13) ;
- mémoire « du temps » : celle du temporal (`seasonCommemoration`, question ouverte ; lot P11) ;
- préface du temps et Credo : la semaine de DO et la date (`findSeasonPreface`, `isCredoSeasonDay` ;
  lot P12) ;
- couleur : le début de la clé du temporal, et le 13 janvier de n. 72 (`SEASON_RULES`,
  `isChristmasSeason` ; lot P14).

Écarts entre les noms de semaine de DO (`getweek`, section « Semaines : noms de DO ») et les temps,
avec un exemple :

- Mercredi des Cendres : `Quadp3-3`, alors que le Carême commence à ses Matines (n. 74), et que la
  Septuagésime finit le mardi (n. 73).
- `Epi1` peut commencer le 7 janvier (2024), alors que le temps de Noël dure jusqu'au 13 (n. 72) et
  que le temps « per annum » commence le 14 (n. 77).
- `Nat01` à `Nat12` ne marquent pas la borne du 5 et du 6 janvier (n. 72a-b).
- `Pasc5` contient la vigile de l'Ascension (mercredi) et l'Ascension (jeudi) : la borne entre le
  temps de Pâques et celui de l'Ascension est au milieu de la semaine (n. 76a-b).
- `Pasc7` est la semaine de la Pentecôte. La vigile de la Pentecôte (`Pasc6-6`) est déjà dans
  l'octave pour la messe (n. 76c).
- Avent : `Adv1` à `Adv4` vont jusqu'au 24 décembre. Au jour civil, c'est la borne de n. 71.

Deux tests de DO sur un temps entrent au lot P09. Tous deux sont relus contre l'énoncé :

- Féries de l'Avent du 17 au 23 décembre : IIe classe (CR n. 24a, à vérifier) ; celles d'avant le 17
  sont de IIIe classe (n. 25b). DO : `officestring` porte à 4.9 le rang 2.1 d'une férie dont le titre
  contient « III Adv » ou « IV Adv » après « Feria », quand le jour du mois dépasse 16 (`SS`
  l. 877-879). Du 17 au 23 décembre, la semaine est toujours `Adv3` ou `Adv4` (Ier dimanche de
  l'Avent du 27 novembre au 3 décembre). Le 24 décembre en semaine est aussi porté à 4.9 ; la vigile de
  Noël, de Ire classe, l'emporte (lot P10). 135 jours en 2020-2050 : 113 du 17 au 23 (règle
  `officestring.advent-feria`, CR n. 24a) et 22 le 24 (règle `officestring.advent-feria-christmas-eve`,
  propre à DO : n. 24a s'arrête au 23 ; relecture de P09, l'explication de ces 22 jours citait n. 24).
  Le test du titre n'égale pas l'énoncé en un point (relecture de P09) : à la messe, le samedi des
  Quatre-Temps de l'Avent (`missa/Tempora/Adv3-6`, titre « Sabbato Quattuor Temporum in Adventu »,
  rang 2.1), toujours du 17 au 23 décembre, n'a pas « III Adv » après « Feria » : DO le laisse à 2.1,
  alors que n. 24a et 24b en font une férie de IIe classe. L'office (`horas/Tempora/Adv3-6`) est déjà
  à 4.9. Le moteur reproduit DO (fidélité). En 2020-2050, DO rend ces jours-là le même gagnant, la
  même classe (« II. classis ») et les mêmes commémoraisons aux deux domaines (oracle, 31 samedis) :
  seul le rang de la messe diffère. Il compte sous l'option `do` de `massPrecedenceRanks` (rangs de
  la messe), pas sous le réglage courant `office-ranks` (registre, « Comportement de DO »).
- Octaves ôtées en Carême (`hc` l. 253-267) : le fichier du sanctoral dont le titre contient
  « in … octava » est ôté quand le fichier du temporal est `Quad<n>` ou `Quadp3-3` à `Quadp3-6` (du
  mercredi des Cendres au samedi, puis le Carême et la Passion). C'est la borne de n. 74. Aucune
  octave du calendrier de 1960 ne tombe en Carême : aucun jour en 2020-2050 (règle
  `sanctoral.lent-octave-removed`, propre à DO, gardée pour la fidélité).

### En-têtes : `[Rank]`, `[Rule]`, domaine lu (lot P09)

Un en-tête est une section du motif `CALENDAR_SECTION_PATTERN` (`[Rank]`, `[Rule]`, `[Officium]`,
`[Name]`…), dans l'instantané `CalendarData` (ADR 0008, section 4.2). Lignes relues le 10 décembre 2026
(commit `12159e71…`).

- Variante gardée : la dernière, dans l'ordre de la base, dont la condition est vraie (`SS`
  l. 334-347). Une section existe un jour donné si une de ses variantes est vraie ce jour-là, jamais
  d'après `sectionNames` seul (57 clés n'ont que des variantes sous condition).
- Conditions : sujets connus sans l'occurrence (`createHeaderConditionContext`) : `feria`, `ad`
  (`Laudes` à l'office, `missam` à la messe), `missa` (1), `mense`, `anno`, version 1960. Les sujets
  `tempore`, `die`, `officio`, `commune`, `votiva`, `dioecesis` restent inconnus (faux) : dans le
  calendrier général, seules quatre sections [Rule] en dépendent (office `Sancti/01-11`,
  `Commune/C12`, `C12N` ; messe `Sancti/07-04oct`) ; aucun [Rank] ni [Officium]. Les lots P10 à P13
  complètent le contexte.
- Texte dépendant du jour : conditions de ligne appliquées (`processConditionalLines`).
- Renvoi d'une ligne `@Fichier:Section` : suivi (profondeur 4 au plus). La base publique en a 113
  dans ces sections, tous dossiers compris (par exemple `Sancti/10-DP` vers `Sancti/10-07:Rank`).
- Domaine lu (`setupstring_layers`, `SS` l. 551-576) : la messe lit dans l'office un commun
  `C<chiffre>`, `Psalterium/Comment`, et tout fichier absent de `missa`. Chaque lecture, renvoi
  compris, repart du domaine du lecteur (`$datafolder`) : un renvoi d'un fichier lu dans `horas` est
  lu dans `missa` s'il y existe.
- Existence en latin (`checklatinfile`, `SS` l. 961-982) : office, le fichier est dans `horas` ;
  messe, dans `missa`, sinon dans `horas`, et dans `horas` seul si le nom contient « C1 » suivi ou
  non d'une lettre (l. 968). Renommages `Cist`, `M`, `OP` non portés (hors du rit romain).
- `[Rank]` : première ligne non vide ; titre remplacé par `[Officium]` quand le fichier en a un (`SS`
  l. 845-849). Découpe en `Titre;;Rang ancien;;Nombre;;Commun` comme `split(";;", …)` de Perl : les
  champs vides de la fin tombent (`hc` l. 189, 246). Seul le nombre se compare.
- `[Rule]` : section entière après conditions, et ses lignes non vides (lots P10 à P12).
- Chemin `Sancti/../Commune/Propaganda` : lu `Commune/Propaganda` (le système de fichiers résout
  « .. »).

### Transferts T1 à T17 (règle 8, lot P09)

Option A (ADR 0008, section 5.2) : la table de l'année est calculée par des règles
(`transfer-rules.ts`, code écrit pour Vigilia). Les 70 tables de DO (`Tabulae/Transfer`) ne sont pas
lues ; elles servent d'oracle. Une table ne dépend que de la date de Pâques et de la longueur de
l'année : Pâques est un dimanche, donc le jour de la semaine de chaque date s'en déduit. Le choix des
tables de DO par lettre dominicale (section « Lettre dominicale ») devient implicite ; le contrôle
des tables (`check-transfer-tables.ts`) le reproduit pour comparer.

Forme d'une ligne : clé du sanctoral du jour d'arrivée (`get_sday`) → valeur au format de DO (`03-25`,
`Tempora/Nat2-0`, `X-X`…), règle, décision consultée. Années de 2020 à 2050 (calculées par le moteur,
égales aux tables de l'oracle) :

| # | Règle | Référence (à vérifier) | Valeur, table de DO | Années 2020-2050 | Décision |
|---|---|---|---|---|---|
| T1 | Saint Nom : dimanche du 2 au 5 janvier, sinon le 2 | CR n. 17a | `Tempora/Nat2-0`, `a.txt`-`g.txt` l. 2 | toutes | `holyNamePlacement` |
| T2 | Christ-Roi : dernier dimanche d'octobre | CR n. 17d | `10-DUr`, `a.txt`-`g.txt` | toutes | — |
| T3 | Dimanche du 26 au 31 décembre ; `Nat1-0a` le 29 ; rien si Noël est un dimanche | CR n. 69 | `Tempora/Nat1-0`, `Nat1-0a`, `a.txt`, `c.txt`-`g.txt` | toutes sauf 2022, 2033, 2039, 2044, 2050 | — |
| T4 | Vigile de Noël un dimanche | CR n. 30a | `12-24s`, `a.txt` l. 34 | 2023, 2028, 2034, 2045 | — |
| T5 | Vigile de IIe classe un dimanche (23 juin, 14 août) : omise | CR n. 33 | `X-X`, `f.txt` l. 11, `b.txt` l. 27 | 23 juin : 2024, 2030, 2041, 2047 ; 14 août : 2022, 2033, 2039, 2044, 2050 | `vigilsOmitted` |
| T6 | S. Laurent un dimanche : vigile du 9 omise | CR n. 16, 33 | `08-09cc`, `e.txt` l. 21 | 2025, 2031, 2036, 2042 | — |
| T7 | Fête du Seigneur de IIe classe un dimanche (6 août, 9 novembre) : la commémoraison de IIIe classe tombe | CR n. 16a, 111b (supposée) | `08-06`, `11-09`, `a.txt` l. 20, `e.txt` l. 42 | 6 août : 2023, 2028, 2034, 2045 ; 9 novembre : 2025, 2031, 2036, 2042 | `lordsFeastOnSundayCommemoration` |
| T8 | 16 juillet un samedi : office de la Vierge le samedi (`07-16sab`) | non trouvée (propre à DO) | `07-16sab`, `b.txt` l. 19 | 2022, 2033, 2039, 2044, 2050 | `carmelOnSaturday` |
| T9 | Défunts un dimanche : lundi 3 novembre ; le 2, office du sanctoral ôté | CR n. 16b, 91, 96b | `11-03sec` ; DO met `11-02oct` au 2 (`e.txt` l. 34, 38), le moteur `X-X` | 2025, 2031, 2036, 2042 | `allSoulsOnSunday` |
| T10 | Purification un dimanche de la Septuagésime à la Quinquagésime | CR n. 16a | `02-02-quadp`, `323.txt` l. 10, `330.txt` l. 5, `406.txt` l. 5 | 2042, 2048 | `purificationOnPreLentSunday` |
| T11 | Annonciation empêchée | CR n. 96, 96a | `03-25`, tables de Pâques | 2024, 2027, 2029, 2032, 2035, 2040, 2043, 2046 | `annunciationAndJosephAfterEaster` (2035, 2046) |
| T12 | S. Joseph empêché | CR n. 96, 97, 98 | `03-19`, tables de Pâques | 2023, 2028, 2034, 2035, 2045, 2046 | `annunciationAndJosephAfterEaster` (2035, 2046) |
| T13 | S. Joseph artisan empêché | CR n. 96 | `05-01r`, `323.txt` l. 34, `424.txt` l. 6, `425.txt` l. 4 | 2038 | — |
| T14 | Nativité de S. Jean-Baptiste empêchée : le 25, vigile omise | CR n. 33, 96, 97 | `06-24` et `X/X` au 23, `417.txt` l. 16-18, `425.txt` l. 27-30 | 2022, 2033, 2038, 2044 | — |
| T15 | Ss. Pierre et Paul empêchés : le 30, vigile omise | CR n. 33, 96, 97 | `06-29`, `422.txt` l. 28-30 | aucune | — |
| T16 | Précieux Sang empêché : le 4 juillet | CR n. 96 | `07-01`, `424.txt` l. 31 | aucune | — |
| T17 | 20 octobre un dimanche : `Commune/Propaganda` à la place du sanctoral | aucune (propre à DO) | `../Commune/Propaganda`, `f.txt` l. 22 | 2024, 2030, 2041, 2047 | `missionSundayCollect` |

Règles communes de T11 à T16 :

- Une fête de Ire classe empêchée va au premier jour suivant qui n'est ni de Ire ni de IIe classe
  (CR n. 96). Jours du temporal qui l'empêchent : Cendres, dimanches de Carême et de la Passion,
  Semaine sainte et octave de Pâques, Ascension, vigile et octave de la Pentecôte, Trinité, Fête-Dieu,
  Sacré-Cœur (CR n. 91, 95-96). Un dimanche de IIe classe n'empêche pas une fête de Ire classe (n. 91).
  Fêtes de IIe classe qui ferment un jour d'arrivée : S. Marc (25 avril), Ss. Philippe et Jacques
  (11 mai), Visitation (2 juillet). Liste bornée aux fenêtres d'arrivée des 35 dates de Pâques.
- L'Annonciation reportée après Pâques a sa place propre : le lundi après le dimanche in Albis
  (n. 96a). Quand S. Joseph l'est aussi (2035, 2046), l'option `do` met l'Annonciation le lundi et
  S. Joseph le mardi ; l'option `joseph-first` (n. 98 étendu), l'inverse.
- La vigile d'une fête transférée est omise (n. 33, à vérifier : une vigile de IIe ou IIIe classe
  tombe quand sa fête est transférée) : `X/X` au 23 juin (T14), au 28 juin (T15). La ligne `X/X` a
  sa propre règle, `transfer.transferred-feast-vigil-omitted`, car son jour est celui de la vigile :
  sous la règle de la fête, l'explication disait la fête « transférée au 06-23 » (relecture de P09).
  Pas de décision : la règle écrite est explicite et DO la suit.
- Explication : le modèle de T11 ne nomme que le jour d'arrivée. Il n'y ajoute pas « lundi après le
  dimanche in Albis » : avant Pâques, la fête va au jour libre suivant (un lundi de Carême quand le
  25 mars est un dimanche, par exemple 2057) ; sous `joseph-first`, elle va au mardi (relecture de
  P09).

Points de contrôle :

- Contrôle des tables : 70 sur 70, sous la politique `divinum-officium` (options `do` des deux
  décisions qui changent la table). Deux écarts de forme, écrits dans `check-transfer-tables.ts` :
  - `11-02oct` (`e.txt` l. 34) : fichier de DO que l'occurrence ôte (`hc` l. 376) ; le moteur écrit
    `X-X`, même effet (règle `transfer.t9-octave-day-placeholder`, propre à DO) ;
  - clés `C…` (`C03-20`, `C04-05=Votive/Coronatio`, `327.txt` l. 27-28) : anniversaire du couronnement
    du pape, lu par `check_coronatio`, pas par `occurrence` ; hors du contrôle, lot P12
    (`papalCoronationAnniversary` ; fait : [messe.md](messe.md), « Couronnement »).
- Un 1er mai un dimanche (2022, 2033, 2039, 2044, 2050) garde S. Joseph artisan, sans transfert.
- Tests : une suite par règle, années 2020-2050 et cas des tables de Pâques sans année dans cette
  période (T15 : Pâques le 22 avril ; T16 : Pâques le 24 avril).
- Jours de consultation des décisions du calendrier : un test avec base
  (`packages/liturgy-cli/test-content/decision-days.test.ts`) les compte sur 2020-2050, office et
  messe, sous `divinum-officium`, `current` et `current` avec `joseph-first`, et les confronte à
  `appliesOn` du registre (mêmes jours, ou `expectedCount`). La comparaison avec DO ne les voit pas
  pour une confirmation, dont les options ne divergent jamais (relecture de P09). Exception écrite :
  les vigiles du 28 juin et du 9 août de `vigilsOmitted`, ôtées par la branche c3 (lot P10). Le même
  test vérifie que chaque étape notée fournit les paramètres de son modèle de phrase.

### Transferts d'un jour (lot P09)

La ligne du jour se lit comme `occurrence` lit `get_from_directorium('transfer', …)` (`hc`
l. 101-134). Le jour, le moteur :

- consulte la décision de la ligne (`applyDecision`). `annunciationAndJosephAfterEaster` n'est
  consultée que là où ses deux options diffèrent : 8 jours (2035 et 2046). Les 2 et 3 avril, elles
  placent des fêtes différentes. Les 19 et 25 mars, jours empêchés, la fête part sous les deux
  options, mais pas au même jour : la décision choisit le jour d'arrivée que note l'explication
  (`transfer.transferred-away`, `findDayTransferDestination` ; corrigé à la relecture de P09 : le
  lot notait le jour de l'option `do` sous toute option) ;
  `missionSundayCollect`, chaque dimanche des Missions (18 au 24 octobre, 31 jours), car son option
  change aussi l'oraison de la Propagation (lot P11), pas seulement la table ;
- répartit la valeur : un fichier `Tempora/…` va au temporal, les autres au sanctoral (`Sancti/` ajouté
  quand il manque, `hc` l. 106-115), « ~ » sépare l'office et ses commémoraisons ;
- trouve aussi si le fichier du jour est transféré ailleurs, et où, sous les réglages (`transfered`,
  `Dir` l. 233-290 ; seule `annunciationAndJosephAfterEaster` change une destination : la ligne T17
  ne nomme aucun fichier du calendrier ni du temporal, vérifié sur 2020-2050).

Non porté (mort dans le calendrier général de 1960) : transferts permanents et propres diocésains
(`$permTransfer`, `;;diocèse`), vigile transférée sans fichier (`v` final, l. 125-131).

Jour d'arrivée d'une fête transférée (T11 à T16) : la ligne remplace les commémoraisons du jour (`hc`
l. 222-225). Décision `transferArrivalDayCommemorations`, consultée quand le calendrier du jour n'est
pas vide et que la valeur est une fête (pas `X-X` ni `X/X`) : 9 jours en 2020-2050 (2022-06-25,
2027-04-05, 2032-04-05, 2033-06-25, 2035-04-02, 2038-05-03, 2038-06-25, 2044-06-25, 2046-04-02).
Corrigé au lot P09 dans le registre : les dates 2035-04-02 et 2046-04-02 n'y comptaient que pour
l'Annonciation et S. Joseph. L'oracle confirme : aucune commémoraison ces 9 jours.

### Dimanche des Missions sous `sub-unica` (T17, lot P09)

Le réglage courant de `missionSundayCollect` est `sub-unica` (lecture écrite, provisoire, à valider).
Sous cette option, il n'y a pas de T17 : le sanctoral du 20 octobre reste `Sancti/10-20` (S. Jean de
Kenty, IIIe classe, `Duplex;;3`), à l'office et à la messe. L'oraison de la Propagation est jointe à
celle de la messe sous une seule conclusion (n. 453, lot P11).

Ce que devient S. Jean de Kenty ces années-là (2024, 2030, 2041, 2047) : le dimanche de IIe classe
l'emporte (lot P10). Un dimanche de IIe classe n'admet qu'une commémoraison, celle d'une fête de
IIe classe (CR n. 111b, à vérifier) : pas de mémoire de S. Jean de Kenty. La règle écrite ne se tait
pas : pas de nouvelle entrée du registre. DO fait de même pour toute fête de IIIe classe un dimanche
(oracle : 2025-10-19, S. Pierre d'Alcantara, ni à l'office ni à la messe). L'office est donc le même
sous les deux options (aucune mémoire) ; la messe diffère par l'oraison de la Propagation (mémoire de
`Commune/Propaganda` sous `do`, oraison jointe sous `sub-unica`).

### Temporal (lot P09)

Port d'`occurrence` (`hc` l. 136-199, relu le 10 décembre 2026), pour le jour même :

- fichier du jour : `Tempora/<semaine>-<jour>`, ou `Tempora/<semaine>` si la semaine est `Nat…`
  (`hc` l. 141 ; `Tempora/Nat02`) ;
- remplacement de 1960 (`Tabulae/Tempora/Generale.txt`, table `temporal_substitutions` du schéma 2) :
  pris seulement vers un fichier du temporal (`hc` l. 146-157) ; 775 jours en 2020-2050 (règle
  `temporal.substitution`, propre à DO) ;
- un fichier du temporal transféré ici (T1, T3) remplace celui du jour (l. 162-166) ;
- un fichier transféré ailleurs laisse le jour sans temporal (l. 167-172) ;
- le fichier est lu s'il existe en latin, ou si la semaine est `Epi0` (l. 174) ; `officestring` en
  donne les en-têtes (l. 182).

Le jour où l'année n'a que 23 dimanches après la Pentecôte (2038), la semaine `Pent24` suit `Pent22` :
la décision `twentyThreeSundaysAfterPentecost` est notée chaque jour de cette semaine (7 jours, du
21 au 27 novembre 2038).

Non porté : le paramètre « lendemain » (Vêpres, phase 5), `$initia` (Matines, phase 5), les transferts
permanents (propres locaux).

### `officestring` (lot P09)

`officestring` (`SS` l. 860-917, relu le 10 décembre 2026) lit le fichier par `setupstring`, puis,
pour le temporal :

- féries de l'Avent après le 16 décembre : rang 2.1 porté à 4.9 (l. 877-879 ; section « Temps
  liturgiques : bornes ») ;
- jours `Pent…` et `Epi…` d'août à novembre (sauf `Pent01` à `Pent05`) : titre suivi de la semaine et
  du mois (« III. Septembris », l. 896-909), puis en-têtes de `Tempora/<mois><semaine>-<jour>` versés
  par-dessus (l. 910-915) ; 3654 jours en 2020-2050 (règle `officestring.month-week`).

La semaine du mois vient de `computeMonthWeek(date, 'do')`, en un seul endroit
(`computeOfficeMonthWeek`), partagé avec la messe (lot P13). Le point de décision de
`monthWeeksOctoberNovember` est écrit pour les heures de l'office (lot L7) ; ces deux titres-ci gardent `do`. Seuls `093-3`, `093-5` et `093-6`
(Quatre-Temps de septembre) ont des en-têtes : la décision `septemberEmberDays` est notée ces jours-là
(93 jours en 2020-2050).

Ces effets valent aussi pour les commémoraisons lues par `officestring` (lot P11).

### Sanctoral (lot P09)

Port d'`occurrence` (`hc` l. 201-267, relu le 10 décembre 2026), pour le jour même :

- clé du sanctoral (`get_sday`, section « Clé du sanctoral ») ; entrées du calendrier de ce jour
  (l. 205-220) : la première est l'office, les autres ses commémoraisons ;
- ligne de transfert du sanctoral : elle remplace l'office et les commémoraisons (l. 222-227 ;
  décision `transferArrivalDayCommemorations`, plus haut) ;
- office transféré ailleurs : le jour n'a plus d'office du sanctoral, les autres entrées restent des
  commémoraisons (l. 228-231) ;
- garde de S. Matthias (l. 233-237) : les 22 et 23 février des années bissextiles, `02-23o` ôté,
  `02-23` lu `02-23r`. Le calendrier de 1960 donne déjà `Sancti/02-23r` : aucun effet en 2020-2050
  (règle `sanctoral.leap-year-matthias-guard`, propre à DO) ;
- lecture (l. 239-251) par `setupstring`, si le fichier existe en latin ;
- octaves ôtées en Carême (l. 253-267 ; section « Temps liturgiques : bornes »).

Non porté : transferts permanents ; renommage `11-02t` (l. 242, absent du calendrier de 1960) ; fête
mobile du propre placée par le temporal (l. 269-291 : aucune cible de `Generale.txt` n'est du sanctoral
en 1960) ; Vêpres et Complies (l. 294-362, phase 5). Les retraits de l'occurrence (l. 364-405) sont au
lot P10.

Contrôle informatif (2020-2050, office et messe, 22 646 jours) : la ligne de rang du candidat qui
gagne chez l'oracle est la même que celle du moteur 21 825 fois. Les 10 différences sont les samedis
16 juillet (T8, 2022, 2033, 2039, 2044, 2050, à l'office et à la messe) : l'oracle montre le rang de
l'office du samedi (`Simplex;;1.3`, `hc` l. 1869), que pose la préséance (lot P10, fait). 811 jours ont
un gagnant qui n'est ni le temporal ni le sanctoral : office du samedi (lot P10, fait), messes
multiples (lot P12, fait : [messe.md](messe.md)).

### Occurrence (lot P10)

Port d'`occurrence` (`hc` l. 239, 364-514, relu le 10 décembre 2026), pour le jour même, à Laudes,
dans le domaine du calcul (`src/precedence/`). Le moteur lit les rangs du domaine : rangs `horas` pour
le jour, rangs `missa` pour la messe (option `do` de `massPrecedenceRanks`, dont le point de décision
est au lot P12 : fait, [messe.md](messe.md), « Jour de la messe »). La marque `Festum Domini` est lue dans le même domaine ; à la messe, si elle diffère
de celle de l'office, la décision `lordsFeastsList` est notée (aucun jour en 2020-2050).

Ordre des étapes (T : nombre du temporal ; S : nombre du sanctoral) :

1. Garde du bloc (l. 239) : les retraits ne sont examinés que si le sanctoral a un fichier latin (avant
   l'octave ôtée en Carême, l. 253-267, dans le bloc : aucun jour de 2020-2050, test sans base depuis
   le second tour de la relecture de P10), ou si `$tempTransfer` ne nomme pas un fichier du temporal.
   `$tempTransfer` (l. 146-148) est la ligne de transfert indexée par le jour du temporal (`$tday`), à
   défaut son remplacement de `Generale.txt` ; aucune table de transfert du calendrier général n'a de
   clé du temporal (seules des tables locales, `Transfer/Augustanae`) : en 1960, c'est le remplacement.
   Sinon, le sanctoral est vide et les commémoraisons restent. Exemple : les dimanches 23 juin où la
   vigile omise (`X-X`, T5) rencontre `Pent02-0r` (2030, 2041, 2047) : rien n'est ôté ni noté
   (corrigé à la relecture de P10 ; la garde lisait la ligne de transfert du jour civil).
2. Retraits du sanctoral (l. 364-387 ; une seule branche chez DO, partagée par le moteur en quatre
   règles, notée dans la première vraie) : c1 (T ≥ 6, S < 6) ; c3 (vigile un dimanche, hors décembre ;
   confirmation `vigilsOmitted`) ; c4 (« infra octavam » hors du 25 au 31 décembre) ; c5 (dimanche :
   T ≥ 6 et S < 6, ou T ≥ 5 et S < 5 ; le dimanche du Saint Nom, décision
   `holyNameSundayJanuary5Commemoration` : son option `commemorate` garde le saint, noté sous la règle
   `occurrence.c5-holy-name-saint-kept`). La branche c2 (octaves d'avant 1960) est morte en 1960 :
   sa seule moitié possible est couverte par c1. Le saint ôté emporte ses commémoraisons. Sans saint ni
   commémoraison, rien n'est noté (la branche de DO ne change rien).
3. Sinon, retraits du temporal (l. 388-405) : b1 (S ≥ 6, T < 6, T autre que 2.1, 3.9 et 4.9, titre sans
   « Dominica ») ; b2 (dimanche hors de `Nat1`, T ≤ 5, S ≥ 5, fête du Seigneur). Quand la marque est lue
   par la décision `lordsFeastsList` et vaut faux, le dimanche est gardé, noté sous la règle
   `occurrence.b2-sunday-kept`.
4. Office de la Vierge le samedi (l. 423-443) : samedi, T < 1.4 et S < 1.4 ; le temporal devient
   `Commune/C10x` (`C10a` en Avent, `C10b` en janvier et le 1er février, `C10c` après l'Épiphanie et en
   Carême, `C10Pasc` au temps pascal, sinon `C10`), rang « Sanctæ Mariæ Sabbato;;Simplex;;1.3 ». Un saint
   de 1.4 ou plus l'empêche ; le 12 janvier, décision `saturdayJanuary12Office` (option `do` : règle
   `occurrence.saturday-of-our-lady-impeded` ; option `saturday-office` : office posé, règle
   `occurrence.saturday-of-our-lady-january-12`). Du 2 au 11 janvier, confirmation
   `saturdayOfOurLadyInChristmastide`.
5. Octave de Noël ou abaissement (`elsif`, l. 457-468) : temporal `Nat1…` après le 28 décembre, le
   sanctoral devient `Tempora/Nat<jour>`, que DO lit vide (décision
   `christmasOctaveSundayCommemoration` ; en 1960, la branche ne joue que le dimanche : T3 ne place
   `Nat1-0` qu'un dimanche, mesuré de 1583 à 4099) ; sinon,
   fête de plus de 6 en Avent ou de la Septuagésime à Pâques, hors `12-24` et règle `Patronus` : 6.01.
6. Octave de l'Épiphanie (l. 470-473, propre à DO) : sous `Epi1-0`, un saint à 5.6 passe à 2.9.
7. Gagnant (l. 476-514), premier cas vrai : temporal par défaut (S ≤ 1.1, ou office du samedi) ; saint
   si S > T (comparaison stricte) ; dimanche (titre « Dominica », hors `Nat1`) : la fête de Ire classe
   ou du Seigneur gagne, l'Immaculée gagne un dimanche de l'Avent (confirmation
   `immaculateOnAdventSunday`), sinon le temporal ; messe : une vigile de l'Avent hors Quatre-Temps
   gagne (l. 508-511, propre à DO ; aucun jour en 2020-2050, test sans base) ; messe, `Pasc5-3` à 5 contre une fête à 5 : décision `ascensionVigilMassRank` ;
   sinon le temporal.

Jours de 2020-2050 (office, politique de fidélité, **mesuré** par le moteur) : c1 622, c3 10, c4 0,
c5 818, b1 320, b2 52, samedi 359 (4 empêchés le 12 janvier), octave de Noël 12, abaissement 31,
Immaculée 4, temporal par défaut 5 216, saint plus haut 5 487, temporal non dépassé 616. Les nombres de
c1, c4 et c5 diffèrent de ceux de l'ADR 0008 (section 5.4, sonde du lot P00) : le moteur ne note un
jour que dans la première sous-condition vraie, et jamais quand la branche ne change rien ; c4 vaut 0
car le moteur écrit `X-X` au 2 novembre au lieu de `11-02oct` (T9), et c5 ôte ce fichier (ces 4 jours
comptent dans c5). c5 valait 821 avant la correction de la garde (relecture de P10).

Modèle de phrase : une issue de décision que le modèle de la branche contredirait (saint ou dimanche
gardé, office du samedi malgré le seuil) prend une règle à part. Les tests le contrôlent : chaque jour
des tests sans base, et 2020-2050 sous trois réglages avec la base (`decision-days.test.ts`).

### Préséance (lot P10)

Port de `precedence` (`hc` l. 1682-1870, jour même) et d'`extract_common` (l. 1589-1633) : fichier
gagnant, nombre, ligne de rang, règle du jour, commun (`ex` ou `vide`), et deux retraits de toutes les
mémoires : `Tempora none` quand le sanctoral gagne (vigile de Noël, 31 jours) ; `No Sunday
commemoratio` un dimanche (31 jours ; le 13 janvier un dimanche, confirmation
`holyFamilyJanuary13Sunday`, notée seulement s'il reste une mémoire à ôter). Office du samedi (commun
`C10…`) : DO réécrit le rang (« Sanctæ Mariæ Sabbato;;Simplex;;1.3;;ex C10x ») et la règle (`ex C10x`,
sans `Oratio Dominica`, l. 1866-1870) ; le samedi 16 juillet (`07-16sab`), aussi.

Faits au lot P11 (section « Commémoraisons (lot P11) ») : mémoire du temporal, `climit1960`, paires
de fêtes du Seigneur, 28 juin un dimanche. Au lot P12 : messes multiples (`m1` à `m3`) du gagnant
de la préséance, commun `Epi1-0a` des féries après le Ier dimanche après l'Épiphanie, point de
décision de `massPrecedenceRanks` (faits : [messe.md](messe.md)).

### Classe (lot P10)

Port de `rankname` (`hc` l. 2039-2142, branches de 1960) : libellés lus dans `Psalterium/Comment`
(`[Festa]`, `[Dies Octavæ]`, `[classis]`, `[Vigilia]`). Branches : vigile de l'Épiphanie (« III. classis
Vigilia II. classis ») ; vigile « In Vigilia » de rang 2.5 ou moins (IVe classe) ; office du samedi
(commun C10, `hc` l. 2095-2096, « IV. classis » ; affichage `saturdayOfficeClass`, consulté chaque
jour de cette branche : les 359 où l'occurrence pose `Commune/C10x` et les 5 samedis 16 juillet, où
T8 place `07-16sab`, `ex C10` ; 364 jours en 2020-2050) ; jours dans l'octave de Pâques (« Dies
Octavæ I. classis ») ; `Pasc6-6` et `Pasc5-3` ; féries du 17 au 24 décembre hors dimanche (IIe
classe) ; sinon la partie entière du nombre (4.9 compte pour 5). Le numéro de classe (1 à 4, ou aucun
pour « Feria ») vient de l'index de `[Festa]` ; le test avec base vérifie qu'il égale la classe du
libellé.

Mesure (2020-2050, office) : gagnant, numéro de classe et libellé identiques à l'oracle les 11 323
jours (clés `horas.winner`, `horas.classNumber`, `horas.classLabel` de la comparaison). Messe (script
du lot, hors comparaison jusqu'au lot P12) : gagnant (aux suffixes de messe `m1` à `m3` près), nombre
et libellé identiques les 11 323 jours (premières messes). Depuis le lot P12, `missa.winner` est
comparé : identique les 11 592 messes (**vérifié**).

### Tableau des préséances (n. 91) et inversions latentes (lot P10)

Les 28 numéros du tableau n. 91 sont des étiquettes (`PRECEDENCE_TABLE`, paraphrase française) : le
numéro du gagnant entre dans l'explication (règle `precedence.table-number`), il ne décide rien. Le
rattachement d'un candidat à un numéro (motifs sur les fichiers, titre, rang) est **supposé**.

Invariant (test avec base `precedence-invariant.test.ts`, office et messe, politique de fidélité) : sur
une année par type (date de Pâques × année bissextile ou non), le gagnant a un numéro inférieur ou égal
à celui du perdant, et un samedi où rien n'est au-dessus du n° 27, le gagnant est l'office du samedi.
Il y a **69 types**, pas 70 : Pâques le 24 avril n'arrive jamais une année bissextile de 1583 à 4099
(comput du moteur). Le perdant est pris après le remplacement du dimanche dans l'octave de Noël. Un
perdant ôté par un retrait (c1 à c5, b1, b2) est confronté d'après son candidat du calendrier, d'avant
les retraits (relecture de P10 : sans cela, ces paires échappaient au test). Écarts, tous attribués :

- samedis 12 janvier (13 janvier un dimanche), office et messe : `saturdayJanuary12Office` ;
- messe, `Tempora/Quad1-2` (2.1 sans variante de 1960) contre une fête de IIIe classe (2049-03-09 en
  2020-2050) : `massPrecedenceRanks` ;
- messe, vigile de l'Ascension à égalité avec le 11 ou le 31 mai (2067, 2079, 2140, 2152 parmi les années
  types) : `ascensionVigilMassRank`.

Les paires IVe × IVe (n° 28 contre n° 28) ne sont pas tolérées en bloc : ce sont toutes des féries du 7
au 12 janvier du sanctoral, gagnantes (136 jours en 2020-2050).

Les 9 inversions latentes (`LATENT_INVERSIONS` ; ordre des nombres de DO contraire au tableau, sans
effet en 2020-2050) :

| N° | Domaine | Cas | Sort |
|---|---|---|---|
| 1 | les deux | fêtes de IIIe classe à 4 au-dessus des féries du Carême (3.9) | jamais rencontrées (test sans base, 1583-4099) |
| 2 | les deux | 18 mars (2.1) à égalité avec les féries de l'Avent | jamais rencontrées |
| 3 | les deux | vigiles de IIe classe au-dessus des Quatre-Temps | jamais rencontrées |
| 4 | les deux | Sacré-Cœur (6) sous l'Immaculée et l'Assomption | jamais rencontrées |
| 5 | les deux | vigile de la Pentecôte sous les jours d'octave | jamais rencontrées |
| 6 | les deux | Défunts au-dessus d'un dimanche de IIe classe | réglée avant l'occurrence (T9) |
| 7 | messe | vigile de l'Ascension à égalité avec une fête de IIe classe | décision `ascensionVigilMassRank` : 109 années de 1583 à 4099, aucune en 2020-2050, première 2067 |
| 8 | messe | samedi des Quatre-Temps de l'Avent à 2.1 | sans effet (`fidelite.md`) |
| 9 | messe | fêtes de IIIe classe de février à avril à 2.1 | sans effet (`fidelite.md`) |

### Tableau d'occurrence (OCC, lot P10)

Le tableau d'occurrence de 1960 (8 lignes × 16 colonnes, 128 cases) est transcrit depuis les images de
l'aide de DO, lues dans la copie (`web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` et `.gif`,
commit `12159e7`), le 10 décembre 2026 (réponse R3). Transcription **à vérifier** (relecture humaine) ;
provenance et empreintes dans `packages/liturgy-cli/test-content/occurrence-table-1960.ts`. Aucune case
illisible ; le début de l'en-tête de la colonne 1 est coupé dans les deux images (« …and day within 2nd
class octave »), et les en-têtes des colonnes 2 à 16 commencent par un guillemet de répétition dont le
sens n'est pas établi.

Test avec base (`occurrence-table.test.ts`, 2020-2050, office) : le sanctoral donne la ligne, le
temporal la colonne (par les numéros du tableau n. 91, rattachement supposé ; candidats avant
l'occurrence). 29 cases sur 128 sont rencontrées ; les codes 8 et 9 jamais. Le côté gagnant de DO suit
la case, sauf trois exceptions écrites ailleurs, que l'image n'a pas (elle n'a pas les notes du
tableau) : fête du Seigneur de IIe classe un dimanche de IIe classe (17 jours ; CR n. 16a, 17 ; branche
b2) ; Immaculée un dimanche de l'Avent (4 jours ; CR n. 15) ; 13 janvier un dimanche, case 0 (4 jours ;
VAR n. 24). La légende de l'image ne définit que les codes 1 à 9 : le sens du code 0 (« pas
d'occurrence prévue ») est **supposé**, et ces 4 jours le contredisent. La vigile de Noël, vigile de Ire classe, n'a pas de ligne.
Le test signale un désaccord nouveau sans rien décider.

### Commémoraisons (lot P11)

Port de la fin d'`occurrence` (`hc` l. 534-550, 670-778), de `climit1960` (l. 1993-2018), d'`oratio`
et de `getcommemoratio` de l'office (`or` l. 248-625, 651-889 ; `getrefs`, l. 954-1146) et de la
messe (`pr` l. 249-344, 379-565). Jour même : Laudes à l'office, chaque messe. Code :
`packages/liturgy-engine/src/commemorations/`, `src/precedence/temporal-commemoration.ts`,
`commemoration-limit.ts`. API : `computeLaudesCommemorations` (aussi dans `computeLiturgicalDay`,
champ `laudesCommemorations`) et `computeMassCommemorations` (messe n).

Liste après l'occurrence (`@commemoentries`) :

- le saint gagne : le temporal passe en tête s'il atteint 2.1 (saint de rang 5 ou plus) ou 1.5, sauf
  sous un saint de rang 7 ou plus, le 1er janvier, et un temporal « Cor… » sous le Précieux Sang
  (l. 537-540) ; le 12 janvier
  (`01-12t`), l'Épiphanie à sa place, à l'office (l. 534-537) ;
- le temporal gagne : le saint passe en tête si `climit1960` l'admet (l. 670, 684-695) et si la règle du
  temporal n'omet pas les mémoires ; sinon la première mémoire du calendrier, à la même condition
  (l. 723-752 ; liste vidée si `climit1960` l'omet) ; `Epi1-0a` gagnant à l'office : l'Épiphanie en
  tête (l. 772-778) ;
- `$commemoratio` (mémoire retenue) : la première de la liste. Les retraits de la préséance s'y
  ajoutent : paire de fêtes du Seigneur (`Festum Domini` du gagnant et de la mémoire retenue) et 28
  juin un dimanche (`hc` l. 1804-1820). Aucun cas en 2020-2050, comme `climit1960` (mesuré).

Laudes (`or` l. 248-601) :

- rien si la règle dit « omit … commemoratio », ou si le jour est de rang 7 ou plus ;
- textes inclus du gagnant (`[Commemoratio 2]`, sinon `[Commemoratio]`), sauf Ire classe hors
  `Pasc0`, `Pasc7`, `Pent01`, et `nocomm1960` ; coupés aux lignes « ! » ; pièce omise : vide, octave
  ou dimanche hors de l'octave de Noël (`nooctnat`), vigile incluse dans un saint hors des quatre
  vigiles de 1960 ; clé 3000 (dimanche), 7900 + indice (octave), 9900 + indice ;
- chaque fichier de la liste, si `getcommemoratio` en compose le texte : oraison (propre, du
  dimanche avec « Oratio Dominica », `Oratio 2`, du commun, du pape) et antienne trouvées ; férie de
  rang inférieur à 2.1 refusée ; jour dans une octave refusé sous un saint de IIe classe ; clé
  10000 − 1000 × rang + indice (7000 pour un dimanche ou le 5 janvier) ; puis ses textes inclus et
  sa vigile (clé 8500 + indice) ;
- tri des clés en chaînes (`sort keys` de Perl ; nombres écrits comme Perl, `%.15g`) ; limite de
  1960 : gagnant de rang 5 ou plus, ou férie de rang 4 ou plus, la première clé seule.

Messe (`pr` l. 249-344, 379-509) :

- formulaire de la messe n : `<gagnant>m<n>` s'il existe dans `missa` (`hc` l. 1756-1760) ; sa règle
  et son rang ; les numéros de messe venaient de l'oracle jusqu'au lot P12, qui les calcule ;
- la liste vaut pour la collecte ; DO la refait pour la secrète et la postcommunion (même calcul, avec
  la section de cette oraison) : voir [messe.md](messe.md), « Composition des propres », règle 6
  (`secretPostcommunionCommemorations`, relecture de P13, second tour) ;
- code 2 : chaque fichier de la liste (rang du jour inférieur à 6, ou dimanche, ou rang 6, ou
  temporal de rang 2 à 4), si son oraison est trouvée (propre, du commun, du dimanche, du pape) ;
  férie de rang inférieur à 2 refusée ;
- code 10 : texte inclus du gagnant (`[Commemoratio Oratio]`), sauf octave d'un jour de rang 5 ou
  plus, dimanche, rang au-dessus de 6.9, `nocomm1960`, « no commemoratio ». La section se lit avec le
  temps (`tempore`) en plus du contexte des en-têtes, comme `setupstring` ; une variante sous « non
  rubrica 1960 » (`Tempora/Pasc5-3`, `Pasc5-3t` : vigile de l'Ascension) passe par le point de
  décision `nonRubrica1960Condition` (relecture de P13). Propagation (`Tempora/10-DUP`) le dimanche
  des Missions, option `do` de `missionSundayCollect` (issue `collect: 'commemoration'`) ; sous
  `sub-unica`, elle n'est pas une mémoire, sauf si l'oraison du couronnement est dite ce jour-là et
  que `coronationOnMissionSunday` garde la forme de DO (option `do` ; relecture de P13, second
  tour). Code 22 : texte inclus de la mémoire retenue, sous la IIe classe ;
- clés de `setcc` (dimanche 10, saint 30 + 8 − rang, octave 40, férie majeure 50, vigile 60, simple ou
  texte inclus 80, 99 le dimanche des Missions ; `Comkey=`), puis « 1 » ou « 0 », puis l'indice ;
  clés de 999 ou moins écartées (`getcc`) ; IIe classe ou plus : la première insérée, sauf du 25 au
  31 décembre (`nooctnat`, `hc` l. 2295-2297 : aucune limite) ; plafond 3. Sous l'option écrite
  `first-by-order` de `massCommemorationLimitChoice` : la première selon l'ordre, octave de Noël
  comprise (n. 111c ne l'excepte pas ; relecture de P11) ;
- grandes litanies : décision `rogationsGreaterLitanies` le 25 avril (le mardi de Pâques si Pâques
  tombe le 24 ou le 25 avril ; `findGreaterLitaniesDate`).

Points de décision (2020-2050, Laudes et messe 1 ; test avec base `commemoration-days.test.ts`, et
`compose-mass.test.ts` de `liturgy-cli` pour les trois dernières lignes) :

| Id | Consultée | Option `do` | Autre option | Jours de désaccord |
|---|---|---|---|---|
| `seasonCommemoration` | deux candidates au moins : 207 jours (Laudes 198, messe 207 ; 203 avant la correction du lot P13, `Commune/Propaganda`) | temporal mis en tête | liste lue | 0 |
| `commemorationOrder` | les mêmes jours | clés de DO | mémoire du temps, puis n. 91 ; à égalité, clés de DO du domaine | 0 |
| `massCommemorationLimitChoice` | messe, IIe classe, deux candidates : 73 jours (69 avant le lot P13 ; aucun du 25 au 31 décembre) | première insérée ; aucune limite du 25 au 31 décembre | première selon l'ordre, octave comprise | 0 |
| `commemorationCountLowerClasses` | IIIe et IVe classe, plus de deux : 0 jour | Laudes toutes, messe trois | deux selon l'ordre | 0 |
| `rogationsGreaterLitanies` | messe, jour des litanies : 31 jours | mémoire si la messe l'inclut | mémoire privilégiée, seule en IIe classe, sinon en tête (ordre **supposé**) | 8 |
| `nonRubrica1960Condition` | messe, vigile de l'Ascension (`[Commemoratio Oratio]` du gagnant) : 31 jours | condition fausse | aucune (confirmation) | 0 |
| `secretPostcommunionCommemorations` | secrète ou postcommunion dont la liste diffère de celle de la collecte : 4 jours (vigile de l'Ascension, 20 mai 2020, 17 mai 2023, 2034, 2045 ; hors de la fenêtre, 10 mai 1961, 1972, 2051, 2056) | liste refaite pour l'oraison | liste de la collecte, texte absent marqué absent | 4 |
| `coronationOnMissionSunday` | oraison du couronnement dite un dimanche des Missions sous `sub-unica` : 0 jour (latente, jour réglé seulement) | Propagation dite en mémoire | Propagation omise | 0 |

Liste lue de `seasonCommemoration` (supposée) : dimanches, féries de l'Avent, du Carême (dès le
mercredi des Cendres) et de la Passion, Quatre-Temps (titre lu après `officestring`), jours dans
l'octave de Noël ; jamais un texte inclus (identifiant suffixé), ni les grandes litanies (n. 81). Le
numéro de n. 91 d'une mémoire est celui de son fichier (rattachement supposé) ; un texte inclus est
une simple mémoire.

Égalité de n. 91 sous `precedence-table` (relecture de P11, second tour) : deux mémoires de même
numéro (deux simples mémoires, par exemple) gardent l'ordre des clés de DO, et ces clés diffèrent d'un
domaine à l'autre. Avec le plafond `two` de `commemorationCountLowerClasses`, Laudes et la messe
peuvent alors omettre des mémoires différentes. **Mesuré** sur 1900-2300 (politique `current`,
Laudes et messe 1) : 46 jours où, parmi les mémoires que DO dit aux deux domaines, `current` n'omet
pas les mêmes à Laudes et à la messe. 40 sont des 25 avril un dimanche (S. Marc à Laudes, litanies
seules à la messe : `rogationsGreaterLitanies`, voulu). Les 6 autres sont des 14 avril, vendredi de la
Passion (1905, 1916, 2000, 2079, 2152, 2220 ; Pâques le 23 avril), aucun en 2020-2050.
Ce jour-là, sous `Tempora/Quad5-5Feria` (IIIe classe), trois candidates : `Sancti/04-14` (S. Justin,
`Duplex;;3`), `Sancti/04-14t` (`Simplex;;1.1`) et le texte inclus des Sept Douleurs
(`Tempora/Quad5-5Feria#Commemoratio`), ces deux dernières simples mémoires de n. 91. Clés de Laudes :
7002, 8903, 9901 ; de la messe : 3600, 5002, 8001 (les Sept Douleurs avant `04-14t`). Sous `current`,
Laudes gardent `04-14` et `04-14t`, la messe `04-14` et les Sept Douleurs ; sous la politique de
fidélité, les trois sont dites aux deux. Réglage gardé en attendant le propriétaire (registre, notes de
`commemorationOrder` et de `commemorationCountLowerClasses`) ; test avec base pour le 14 avril 2079
(`commemoration-days.test.ts`, deux politiques).

Identifiants (ADR 0008, section 8.4) : le moteur les produit dans la grammaire de la comparaison
(`COMMEMORATION_ID_PATTERN`, même source que le comparateur ; test dans `tools/reference`).

Mesure (`liturgie:comparer -- --check`, 2020-2050) : `horas.laudesCommemorations` identique à
l'oracle les 11 323 jours (7 903 sans mémoire, 3 286 à une, 134 à deux) ; `missa.commemorations`
identique les 11 592 messes, dont les trois messes de Noël et des Défunts (numéros empruntés). Passe
des réglages : 34 écarts à la messe, tous attribués : `missionSundayCollect` 26 (les 5 autres
dimanches des Missions sont des 18 octobre, où S. Luc, inséré le premier, reste seul sous les deux
options) et `rogationsGreaterLitanies` 8. Branches sans cas en 2020-2050 (paire « Festum Domini »,
28 juin un dimanche, Épiphanie à Laudes, `climit1960`, vigile à Laudes, code 22, plafond 3, dispense
de l'octave de Noël) : gardées par des tests sans base (relecture de P11).

Approximations du moteur (**supposé**, mesuré sans écart sur 2020-2050) :

- présence d'une section jugée sur `sectionNames` (une section peut n'avoir que des variantes sous
  condition) ; l'instantané n'a pas le texte des oraisons et antiennes ;
- un renvoi `@Fichier:…Oratio…` d'une section `[Commemoratio…]` devient le titre que DO lui donne
  (« !Commemoratio » et l'`[Officium]` du fichier) et des lignes neutres : les tests de DO ne portent
  que sur les titres. Renvoi à `Commemoratio…` ou à `Octava…` : DO lit la section du mot seul (`$ita`,
  `[Commemoratio]` ou `[Octava]`), puis `<mot> <ind>`, puis l'autre indice, écrit sinon « <fichier>
  <élément> <ind> missing », et omet une octave ou une mémoire déjà dite (`$octavam`, `or` l. 997-1024) ;
  le moteur lit la section que nomme le renvoi si ce nom contient « Commemoratio », sans ces replis ni
  ce filtre, et écrit « <fichier> <élément> missing » pour `Octava…`. Renvoi à toute autre section : DO
  en lit le texte et n'écrit cette ligne que si la section manque (l. 1136-1141) ; le moteur l'écrit
  toujours, titres perdus. Seuls des offices d'autres rubriques (tridentines, Divino Afflatu,
  cisterciennes) et les propres de Passau ont ces deux dernières sortes de renvois (relevé de la
  relecture de P11) ;
- `$solemn` (messe chantée, `pr` l. 258 ; décision `sungMassCommemorations`, hors de la phase) et les
  variantes d'autres versions ne sont pas portés ; retraits de la
  préséance jugés sur le gagnant de l'office, pas sur le formulaire `m<n>` ;
- la lecture des mémoires par `officestring` note aussi la confirmation `septemberEmberDays`
  (Quatre-Temps de septembre commémorés), seulement des jours où le calendrier la note déjà (mesuré).

### Couleur liturgique (règle 11, lot P14)

Énoncé (CR n. 117-132, à vérifier, Q-E1 ; traduction anglaise de l'aide de DO,
`horas/Help/Rubrics/General Rubrics.html` l. 524-610, relue le 11 décembre 2026) :

- cinq couleurs, blanc, rouge, vert, violet et noir, selon l'office et la messe du jour, ou toute autre
  messe (n. 117) ; le rose est permis aux dimanches *Gaudete* et *Lætare*, office et messe du dimanche
  seulement (n. 131) ;
- blanc (n. 119-122) : temps de Noël, jusqu'à la fin du temps de l'Épiphanie (n. 119a) ; temps pascal,
  de la messe de la vigile pascale à la messe de la vigile de la Pentecôte exclue (n. 119b) ; fêtes du
  Seigneur, sauf celles de la Passion (n. 120a), de la Vierge (n. 120b), des anges (n. 120c), de la
  Toussaint (n. 120d), des saints non martyrs (n. 120e) ; S. Jean (27 décembre), Chaire de S. Pierre,
  Conversion de S. Paul, Nativité de S. Jean-Baptiste (n. 120f) ; messes du Jeudi saint, Exsultet et
  rénovation des promesses du baptême (n. 122) ;
- rouge (n. 123-126) : de la messe de la vigile de la Pentecôte à None du samedi suivant (n. 123) ;
  mystères et instruments de la Passion (n. 124a), Apôtres et Évangélistes (n. 124b), commémoraison de
  S. Paul (n. 124c), martyrs (n. 124e) ; bénédiction et procession des rameaux (n. 126) ;
- vert (n. 127) : du 14 janvier au samedi avant la Septuagésime (n. 127a), du lundi après le
  Ier dimanche après la Pentecôte au samedi avant l'Avent (n. 127b), sauf Quatre-Temps de septembre et
  vigiles de IIe et IIIe classe hors du temps pascal ;
- violet (n. 128-131) : de l'Avent à la vigile de Noël incluse (n. 128a) ; de la Septuagésime à la
  vigile pascale, sauf la procession des rameaux, les messes du Jeudi saint, l'action liturgique du
  Vendredi saint jusqu'à la communion exclue, l'Exsultet et la rénovation des promesses (n. 128b) ;
  Quatre-Temps de septembre (n. 128c) ; vigiles de IIe et IIIe classe hors du temps pascal (n. 128d) ;
  procession et messe des litanies majeures et mineures (n. 130a) ; communion du Vendredi saint
  (n. 130c) ;
- noir (n. 132) : action liturgique du Vendredi saint jusqu'à la communion exclue (n. 132a) ; offices
  et messes des défunts (n. 132b).

Ce que fait DO : une couleur par page, tirée du **titre** du gagnant de ce domaine par une suite
d'expressions régulières (`liturgical_color`, `Main` l. 26-58) ; la couleur du jour de son ordo est
celle du gagnant de l'office (`horas/kalendar/ordo.pl` l. 22-31). Correspondance avec nos couleurs
(choix documenté, ADR 0008, section 6.5) : `black` et `blue` → blanc, `grey` → noir, `deeppink` →
rose, `purple` → violet. Le moteur ne lit pas les titres : il applique les règles ci-dessous, écrites
d'après le Code. Aucune ligne de DO n'est portée (pas d'avis MIT).

Méthode, pour l'office (gagnant de Laudes) et pour chaque messe (son formulaire), dans l'ordre :

1. Gagnant du temporal (`Tempora/<temps><semaine>-<jour>`, suffixe ignoré) : plages du temps.

   | Fichier | Couleur | Règle |
   |---|---|---|
   | `Adv…` | violet ; `Adv3-0` : rose (décision `roseVestments`) | n. 128a ; n. 131 |
   | `Nat…` | blanc | n. 119a |
   | `Epi…` | blanc jusqu'au 13 janvier, puis vert ; office d'octobre et de novembre (semaines reprises) : vert | n. 119a ; n. 127a ; n. 127b |
   | `PentEpi…` | vert | n. 127b |
   | `Quadp…`, `Quad…` | violet ; `Quad4-0` : rose (`roseVestments`) | n. 128b ; n. 131 |
   | `Quad6-0` (Rameaux), messe | violet ; parties (`dayColorSource`) | n. 126, 128b |
   | `Quad6-4` (Jeudi saint) | messes blanches ; office (`triduumOfficeColor`) | n. 122 ; n. 128b |
   | `Quad6-5` (Vendredi saint) | noir à l'action liturgique, parties (`dayColorSource`) ; office (`triduumOfficeColor`) | n. 132a, 130c ; n. 128b |
   | `Quad6-6` (Samedi saint) | office violet ; messe (`easterVigilMassColor`), parties (`dayColorSource`) | n. 128b ; n. 119b, 122 |
   | `Pasc…` | blanc | n. 119b |
   | `Pasc5-1`, `Pasc5-2` (Rogations) | messe violette ; office (`dayColorSource`) | n. 130a, 88 ; n. 119b |
   | `Pasc6-6` (vigile de la Pentecôte) | messe rouge ; office (`pentecostVigilOfficeColor`) | n. 123 ; n. 119b |
   | `Pasc7…` | rouge | n. 123 |
   | `Pent01-0` (Trinité), `Pent01-4` (Fête-Dieu) | blanc (décision `trinityAndCorpusChristiColor`) | n. 120a, ou règle propre à DO |
   | `Pent02-5` (Sacré-Cœur) | blanc (décision `sacredHeartColor`) | n. 120a, ou règle propre à DO (messe) |
   | `Pent…`, semaine du mois `093-3`, `093-5`, `093-6` | violet | n. 128c |
   | autres `Pent…` | vert | n. 127b |

   Quatre-Temps de septembre : la semaine du mois que `officestring` a versée sur le temporal
   (`093-3`, `093-5`, `093-6` ; `monthWeek`, lot P09), quand le gagnant est ce temporal. Semaines
   `Epi…` : en octobre et en novembre, l'office reprend les dimanches et féries reportés après
   l'Épiphanie (la messe lit `PentEpi…`) ; c'est le temps après la Pentecôte (n. 127b), non
   n. 127a (relecture de P14 : 79 offices citaient n. 127a, couleur inchangée).
2. Fichier du sanctoral dans la table des exceptions (clé sans suffixe de messe `m1` à `m3`) :
   `src/color/color-exceptions.ts`, 21 fichiers, chacun avec sa règle.

   | Règle | Fichiers |
   |---|---|
   | fête du Seigneur, blanc (n. 120a) | `08-06`, `10-DUr` (Christ-Roi) |
   | Passion, rouge (n. 124a) | `07-01` (Précieux Sang), `09-14` (Exaltation de la Croix) |
   | anges, blanc (n. 120c) | `03-24`, `09-29`, `10-02`, `10-24` |
   | Toussaint, blanc (n. 120d) | `11-01` |
   | saint non martyr, blanc (n. 120e) | `03-19`, `05-01r` (S. Joseph) |
   | fêtes nommées, blanc (n. 120f) | `01-25r`, `02-22`, `06-24`, `12-27` |
   | vigile de Noël, violet (n. 128a) | `12-24`, `12-24s` |
   | vigiles de IIe et IIIe classe, violet (n. 128d) | `06-23`, `06-28r`, `08-09t`, `08-14` |

   Ce sont les fêtes du calendrier de 1960 sans commun, ou dont le commun donne une autre couleur ou une
   autre règle (relevé de toutes les entrées de `calendar_entries` et de leur `[Rank]` dans les deux
   domaines, 11 décembre 2026). Une fête qui n'est que commémorée en 1960 (rang 1.1) n'y est pas : son
   commun donne la couleur. Sept d'entre elles ont un commun de martyrs (`01-18r`, `02-15`, `05-03r`,
   `07-20o`, `09-01cc`, `10-21cc`, `11-04cc`) : le moteur suit leur commun, rouge (n. 124e). Leur
   titre donnerait à DO blanc à la messe pour les sept ; à l'office, blanc pour `02-15`, `05-03r`,
   `09-01cc`, `10-21cc`, rouge pour `01-18r`, `07-20o`, `11-04cc` (titres lus, relecture de P14).
   Ce sont des commémoraisons de rang 1.1, jamais gagnantes : leur couleur n'est jamais rendue. Pas
   d'entrée au registre : n. 124e est explicite, et l'écart viendrait de l'heuristique du titre de DO
   (comme la coquille « Epiiphaniam », classée `divinum-officium-bug`).

   Les fêtes du Seigneur du temps de Noël (`12-25`, `01-06`, `01-13`) ne sont pas dans la table : le
   temps de Noël (étape 4, n. 119a) leur donne le blanc sans supposer de liste des fêtes du Seigneur
   (`lordsFeastsList`). En 1960, le Saint Nom est `Tempora/Nat2-0` (ligne `Nat…` de l'étape 1) ;
   `Sancti/01-00` ne gagne jamais (0 jour en 2020-2050).
3. Commun du gagnant (`C1` à `C12`, champ commun de `[Rank]` ; un gagnant `Commune/C10…` est son
   propre commun) → genre → couleur :

   | Commun | Genre | Couleur | Règle |
   |---|---|---|---|
   | `C1v` | vigile d'Apôtre | violet | n. 128d |
   | `C1…` (`C1`, `C1a`, `C1p`, `C1ap`) | Apôtres, Évangélistes | rouge | n. 124b |
   | `C2…`, `C3…` | martyrs | rouge | n. 124e |
   | `C4…`, `C5…` | confesseurs | blanc | n. 120e |
   | `C6a`, `C7a` | vierges, saintes femmes non martyres | blanc | n. 120e |
   | autres `C6…`, `C7…` | vierges martyres, saintes martyres | rouge | n. 124e |
   | `C8` | dédicace | blanc (décision `dedicationFeasts`) | n. 120a, VAR n. 60 |
   | `C9` | défunts | noir | n. 132b |
   | `C10…`, `C11…`, `C12…` | Vierge Marie | blanc | n. 120b |
4. Sinon, du 25 décembre au 13 janvier : blanc (n. 119a). C'est le cas de Noël (`Sancti/12-25`), de
   l'octave de Noël (`Sancti/01-01`), de l'Épiphanie (`Sancti/01-06`), des féries du temps de
   l'Épiphanie (`Sancti/01-07` à `01-12`, commun `Sancti/01-06`) et du Baptême du Seigneur
   (`Sancti/01-13`).
5. Sinon : pas de couleur (`null`). Aucun cas au calendrier de 1960 (relevé ci-dessus).

Points de décision (registre, `docs/decisions-rubriques.md`) :

- `roseVestments` (dimanches `Adv3-0` et `Quad4-0` gagnants, office et messe) : `do` rose ;
  `violet-or-rose` violet, rose permis (n. 131). Forme dans le résultat : couleur `violet`, couleur
  permise `rose` ; valeur comparée `violet-or-rose`.
- `dayColorSource`, consultée seulement quand ses deux options diffèrent pour cet office ou cette
  messe. Option `do` : la couleur du titre de DO, sans parties (règle propre à DO). Option
  `office-and-mass`, lecture littérale des n. 88, 119b, 122, 126, 128b, 130a, 130c, 132a :

  | Jour, domaine | `do` | `office-and-mass` |
  |---|---|---|
  | Rogations, lundi et mardi, office | violet | blanc (n. 119b ; n. 88 : rien des litanies à l'office) |
  | Rameaux, messe | violet | violet ; parties : bénédiction et procession rouge (n. 126), messe violet (n. 128b) |
  | Vendredi saint, action liturgique | noir | noir ; parties : action noir (n. 132a), communion violet (n. 130c) |
  | Samedi saint, messe (vigile pascale) | sans parties | parties : rites avant la messe hors Exsultet et promesses violet, avant comme après l'Exsultet (n. 128b), Exsultet blanc, promesses du baptême blanc (n. 122), messe blanc (n. 119b) |

  L'office du jour est celui de Laudes (ADR 0008, section 1.1). Messes des Rogations (violet, n. 130a),
  messes du Jeudi saint (blanc, n. 122) et office du Samedi saint (violet, n. 128b) : même couleur sous
  les deux options, sans parties, décision non consultée. Champ réduit à la relecture de P14 : trois
  lectures que le lot y avait ajoutées ont leur entrée (ci-dessous). Une partie est un ensemble de
  rites, pas une plage : à la vigile pascale, les rites violets se font avant l'Exsultet (bénédiction
  du feu) et après (leçons, litanies, bénédiction des fonts). `dayColorSource` à `do`, seule, ne rend pas la
  couleur de DO partout : il faut aussi `do` à `triduumOfficeColor`, `pentecostVigilOfficeColor`
  et `easterVigilMassColor` (politique `divinum-officium`).
- `triduumOfficeColor` (office des Jeudi et Vendredi saints) : `do` blanc et noir, couleurs du titre ;
  `violet` (n. 128b : seules les messes du Jeudi saint et l'action liturgique du Vendredi saint sont
  exceptées), réglage courant, à valider.
- `easterVigilMassColor` (messe du Samedi saint, couleur principale) : `do` violet, couleur du titre ;
  `paschal-white` blanc, couleur de la messe (n. 119b). Le Code donne une couleur par partie, pas de
  couleur unique : question ouverte, réglage `do`. Les parties restent à `dayColorSource` ; l'étape
  porte cette décision-ci.
- `pentecostVigilOfficeColor` (office de la vigile de la Pentecôte) : `do` rouge, couleur du titre ;
  `white-until-mass` blanc, avec deux parties : heures avant la messe blanc (n. 119b), heures depuis la
  messe rouge (n. 123). Réglage courant, à valider.
- `litaniesProcession` (hors phase) : procession et messe des Rogations, violettes (n. 130a), quand
  une autre messe est celle du jour (25 avril, Rogations) : non modélisées, question au propriétaire.
- `sacredHeartColor` (`Pent02-5` gagnant, office et messe) : `do` suit la marque « Festum Domini »
  de la `[Rule]` du domaine, que seul l'office porte : fête du Seigneur (n. 120a) à l'office, couleur
  du titre de DO à la messe ; `lords-feast` en fait une fête du Seigneur aux deux. Blanc dans les deux
  cas ; seule la règle citée change, à la messe. Question ouverte, liée à `lordsFeastsList`
  (confirmation au lot P14 ; seconde relecture : la messe citait n. 120a sans décision).
- `dedicationFeasts` (commun `C8`) : `do` suit la marque « Festum Domini » de la `[Rule]` du gagnant
  (`11-09` marquée, `11-18r` non) ; `all-dedications` fait de toute dédicace une fête du Seigneur
  (VAR n. 60). Blanc dans les deux cas : fête du Seigneur (n. 120a), ou, pour une dédicace non marquée
  sous `do`, la couleur du titre de DO (règle propre à DO). L'issue décrit la classe de la fête.
- `trinityAndCorpusChristiColor` (`Pent01-0r` et `Pent01-4` gagnants, office et messe) : `do` suit la
  marque « Festum Domini » de la `[Rule]` (aucune), sinon la couleur du titre de DO (blanc par défaut) ;
  `lords-feast` en fait des fêtes du Seigneur (n. 120a). Blanc dans les deux cas ; seule la règle
  citée change. Question ouverte, liée à `lordsFeastsList` (relecture de P14 : la couleur citait
  n. 120a sans décision, comme pour `12-25`, `01-06`, `01-13` et `01-00`, retirées de la table).
- N. 120a n'est cité sans décision que pour les fêtes que DO marque « Festum Domini » à l'office et à
  la messe (`08-06`, `10-DUr`, table des exceptions). La recommandation de
  `trinityAndCorpusChristiColor` et de `sacredHeartColor` (`lords-feast`) s'oppose à celle de
  `lordsFeastsList` (`do`) : suivies ensemble, elles font de ces fêtes des fêtes du Seigneur pour la
  couleur seulement, sans effet sur un gagnant ni sur une couleur (notes de `lordsFeastsList`).

Résultat (`ColorAssignment`) : couleur, couleur permise à sa place (rose, ou `null`), règle, parties
(chacune avec sa couleur et sa règle). `LiturgicalDay.color` (office) et `PlannedMass.color` (chaque
messe) ; `collectDayColors` les réunit (`ColorResult`). La couleur du jour de DO est celle de
l'office. Une étape d'explication par office et par messe
(règles `color.*`), qui porte la décision consultée.

Mesure (`liturgie:comparer -- --check`, 2020-2050 ; lot P14, 11 décembre 2026) :
- passe de fidélité (`divinum-officium`) : `horas.color` identique 11 323 jours sur 11 323 ;
  `mass.<n>.color` identique pour 11 589 messes sur 11 592. Les 3 autres sont classées
  `divinum-officium-bug` : 3 février 2020, 2025, 2031 (coquille « Epiiphaniam »,
  `missa/Latin/Tempora/Epi4-1.txt` l. 2 ; DO rend blanc, le moteur vert, n. 127a) ;
- passe des réglages (`current`) : `horas.color` 170 écarts, tous attribués ; `mass.<n>.color` 66,
  dont 63 attribués et les 3 écarts de fidélité du 3 février (classés `divinum-officium-bug`, sans
  décision ; relecture de la fusion des pistes P13 et P14). Office : `dayColorSource` 15
  (Rogations), `triduumOfficeColor` 62 (Jeudi et Vendredi saints), `pentecostVigilOfficeColor` 31,
  `roseVestments` 62. Messe :
  `roseVestments` 62, `massPrecedenceRanks` 1 (2049-03-09, messe de la férie, violette). La messe du
  Samedi saint reste violette (`easterVigilMassColor` à `do`) ; 97 écarts avant la relecture de P14.
  Attribution par jour (`decisionDisagreements`) : `dayColorSource` 46 (les 31 Vendredis saints aussi,
  consultée par la messe du jour), `triduumOfficeColor` 62, `pentecostVigilOfficeColor` 32 (le
  couronnement du 18 mai 2024 aussi), `easterVigilMassColor` 0, `trinityAndCorpusChristiColor` 0.
  Depuis la fusion des pistes P13 et P14 (11 décembre 2026), un écart compte pour chaque clé
  comparée : `pentecostVigilOfficeColor` 35 (le couronnement du 18 mai 2024 se voit dans
  `coronatio`, `Oratio`, `Secreta` et `Postcommunio`), `roseVestments` 186 (124 de la couleur ; la
  préface du plan et la section `Prefatio` des propres des dimanches Gaudete, 31 chacune) ; registre
  et `docs/fidelite.md`.
- jours de consultation des huit décisions, office et messe, égaux au registre sous
  `divinum-officium` (`liturgy-cli/test-content/color-days.test.ts`) : `roseVestments` 62,
  `dayColorSource` 108, `triduumOfficeColor` 62, `easterVigilMassColor` 31,
  `pentecostVigilOfficeColor` 31, `sacredHeartColor` 31 (31 de désaccord, à la messe ; seconde
  relecture), `dedicationFeasts` 58 (27 de désaccord : 11-18r), `trinityAndCorpusChristiColor` 62
  (relecture de P14, 11 décembre 2026).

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
Dossier de validation pour le propriétaire (lot P15), une section par entrée, avec les jours
touchés par chaque option : [validation-des-rubriques.md](validation-des-rubriques.md).

Politique décidée par le propriétaire le 4 décembre 2026 : **A**. Le Code des rubriques prime là où il
est explicite, DO ailleurs. (L'autre option, B, était : DO partout, écarts listés.) Donc :

- **lecture explicite** (36 entrées) : le réglage courant est la lecture écrite. État : **provisoire, à
  valider par le propriétaire**, point par point, jamais en bloc. 22 entrées sont réglées sur une autre
  option que `do` ; sept d'entre elles ne changent aucun jour de 2020-2050 (impact mesuré aux lots
  P15 et L7) : `ascensionVigilMassRank`, `secondClassFeastBeforeFirstClass`, `holyWeekAntiphonAlleluia` (latentes), `commemorationCountLowerClasses` (jamais consultée),
  `sungMassCommemorations` (hors phase), `commemorationOrder` et `massCommemorationLimitChoice`
  (options aux mêmes issues) ; `dedicationFeasts` ne change que la règle citée (blanc sous les deux
  options ; lot P14). Pour 14 entrées, la lecture écrite
  dit la même chose que DO ;
- **lecture non explicite** (49 entrées) : le réglage courant est le comportement de DO. La question
  reste **ouverte**. Les 21 de la phase 2 ont une recommandation dans le registre (notes de l'entrée) :
  16 ont deux options ; les 5 à une seule option (confirmations, affichage) décrivent les deux réponses
  possibles, confirmer DO ou l'autre lecture. Les 28 hors de la phase 2 reçoivent options et
  recommandation dans leur phase ; les six que le lot L7 laisse ouvertes (phase 5) ont déjà
  les leurs, comme les neuf de l'ordinaire de la messe (phase 3) et les onze du lot L1 (phase 5).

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
| `transferArrivalDayCommemorations` | C | Jour d'arrivée d'un transfert : ses mémoires effacées ? | CR n. 108, 111a | Effacées (`hc` l. 222-225) ; 9 jours (T11 à T16 sur un jour à calendrier non vide ; corrigé au lot P09) | DO (lecture écrite identique), à valider |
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
| `saturdayOfficeClass` | A | Classe affichée de l'office du samedi ? | CR n. 91 (n° 27) | IVe classe (rang 1.3 ; 1.4 pour `07-16sab`) ; 364 jours | DO, question ouverte |
| `seasonCommemoration` | D | Quelles mémoires sont « du temps » ? | CR n. 81, 112c, 113 | Mémoire du temporal en tête (`hc` l. 516-548) ; notion non définie | DO, question ouverte |

### Commémoraisons (phase 2)

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `missionSundayCollect` | D | Dimanche des Missions : comment dire l'oraison de la Propagation ? | CR n. 111b, 444-446, 453 | Messe du dimanche. Mémoire `10-DUP` les dimanches du 18 au 24 octobre, perdue le 18 (S. Luc) ; si le 20 est un dimanche, mémoire de `Commune/Propaganda`, jamais gagnante (`pr` l. 324, 445-457 ; `Transfer/f.txt` l. 22) ; 31 jours | `sub-unica`, à valider |
| `rogationsGreaterLitanies` | D | Grandes litanies quand S. Marc n'est pas dit : mémoire ? | CR n. 80, 81, 108f, 111a-b | Seulement si `Sancti/04-25` gagne (`missa/Latin/Sancti/04-25.txt` l. 28, 56, 68) ; 8 jours | `privileged`, à valider |
| `papalCoronationAnniversary` | D | Oraison du couronnement : chaque 18 mai, ou selon n. 449-450 (anniversaire du pape régnant, empêchement, renvoi) ? | CR n. 91, 363, 364, 449, 450 | Chaque 18 mai, même à l'Ascension (2023, 2034, 2045) (`Directorium.pm` l. 295-299 ; `pr` l. 249-255) ; nom du réglage « Pope » de DO, « Leonem » par défaut (`pr` l. 814-831 ; l'oracle, sans ce réglage, rend « N. ») ; 34 jours de désaccord | `configured`, à valider |
| `coronationOnMissionSunday` | L | Couronnement un dimanche des Missions sous `sub-unica` : quelle oraison joindre, que devient l'autre ? | CR n. 444, 445, 449, 453 | Oraison du pape jointe, Propagation en mémoire (`pr` l. 236-255, 311-324) ; aucun cas en 2020-2050 | DO, question ouverte |
| `commemorationOrder` | D | Ordre de plusieurs mémoires ? | CR n. 113-114 | Clés de `setcc` (`pr` l. 379-431) et de l'office (`or` l. 591-601) | `precedence-table`, à valider |
| `commemorationCountLowerClasses` | D | IIIe et IVe classe : deux ou trois mémoires au plus ? | CR n. 111d | Plafond 3 (`pr` l. 400) ; jamais 3 observées | `two`, à valider |
| `massCommemorationLimitChoice` | D | IIe classe à la messe : quelle mémoire garder, et la limite vaut-elle du 25 au 31 décembre ? | CR n. 111b-c, 113 | La première insérée (`pr` l. 391-399) ; aucune limite du 25 au 31 décembre (`nooctnat`) | `first-by-order` (octave comprise), à valider |
| `secretPostcommunionCommemorations` | D | Secrète et postcommunion : une autre mémoire quand celle de la collecte n'a pas de texte, ou les mêmes ? | CR n. 480, 505 | Liste refaite pour chaque oraison (`pr` l. 286-344, 379-410, 511-565) : aucune mémoire à la secrète ni à la postcommunion le 20 mai 2020 et les 17 mai 2023, 2034, 2045 (commun C5p absent) ; une autre mémoire le 10 mai 1961, 1972, 2051, 2056 | DO, question ouverte |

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
| `dayColorSource` | D | Office des Rogations, parties des messes des Rameaux, du Vendredi saint et de la vigile pascale : couleur du titre (DO), ou selon les rubriques ? | CR n. 88, 119b, 122, 126, 128b, 130a, 130c, 132a | Une couleur par domaine, tirée du titre du gagnant ; couleur du jour = celle de l'office (`Main.pm` l. 26-58 ; `horas/kalendar/ordo.pl` l. 22-31) ; Rogations violet à l'office ; options divergentes 108 jours (mesuré à la relecture de P14) | `office-and-mass`, à valider |
| `triduumOfficeColor` | D | Office des Jeudi et Vendredi saints : couleurs du titre, ou violet ? | CR n. 122, 128b, 132a | Blanc (« Cena »), noir (« Parasceve ») ; 62 jours | `violet`, à valider |
| `easterVigilMassColor` | D | Messe de la vigile pascale : violet ou blanc ? | CR n. 119b, 122, 128b | Violet (titre) ; 31 jours | DO, question ouverte |
| `pentecostVigilOfficeColor` | D | Office de la vigile de la Pentecôte : rouge, ou blanc avant la messe ? | CR n. 119b, 123 | Rouge (titre) ; 31 jours | `white-until-mass`, à valider |
| `sacredHeartColor` | D | Sacré-Cœur : blanc par n. 120a à la messe aussi ? | CR n. 120a, 124a | Blanc ; marque `Festum Domini` à l'office seul ; 31 jours, blanc sous les deux options | DO, question ouverte |
| `dedicationFeasts` | D | Dédicaces : fêtes du Seigneur ? | VAR n. 60 ; CR n. 16a, 112b, 120a | `11-09` marquée, `11-18r` non ; 27 jours (`11-18r` gagnant), blanc sous les deux options | `all-dedications`, à valider |
| `trinityAndCorpusChristiColor` | D | Trinité et Fête-Dieu : blanc par n. 120a ? | CR n. 120a | Blanc par défaut, sans marque `Festum Domini` ; 62 jours, blanc sous les deux options | DO, question ouverte |
| `nonRubrica1960Condition` | C | « non rubrica 1960 » : toujours faux ? | — (sens d'une condition) | Toujours faux ; notre moteur aussi avec le contexte du jour | DO, question ouverte (proposer de clore) |

### Hors du calcul de la phase 2

| Id | Sorte | Question | Règle citée | Comportement de DO | Réglage courant |
|---|---|---|---|---|---|
| `septemberEmberUnderMatthew` | D, phase 5 | Quatre-Temps sous S. Matthieu : Laudes seulement ? | CR n. 106, 108d ; OCC (code 3) ; VAR n. 37 | « ad Laudes tantum » (`hc` l. 547-548) ; 9 jours | DO, question ouverte |
| `sameClassConcurrence` | D, phase 5 | Concurrence de deux jours de même classe ? | CR n. 105, 112a, 112b | Le rang le plus haut, le jour qui précède à égalité (`hc` l. 1213-1254, 1345-1353) ; 2038-07-01 | `preceding-day`, à valider |
| `laurenceVigilSecondVespers` | C, phase 5 | Vigile de S. Laurent : IIes Vêpres gardées ? | CR n. 34, 37b | Gardées (`hc` l. 328-330) ; 22 jours | DO, question ouverte |
| `lordsFeastReplacingSundayConcurrence` | C, phase 5 | Fête du Seigneur qui remplace un dimanche, en concurrence ? | CR n. 16a, 17, 37c, 112b ; TAB note 3 | Comme le dimanche (`hc` l. 1050-1053, 1270-1274) ; 58 jours | DO, à valider |
| `firstClassOctaveDaysConcurrence` | D, phase 5 | Jours des octaves de Ire classe en concurrence ? | CR n. 13, 27, 76c, 77, 105 | Samedi in Albis et samedi de Pentecôte : Ires Vêpres du dimanche (`hc` l. 1140-1164) ; 31 jours | DO, question ouverte |
| `allSoulsFirstVespers` | C, phase 5 | Défunts : début à Matines ? | VAR n. 58 | Oui, avec un doute dans le code (`hc` l. 307-311, 1043) ; 31 jours | DO, à valider |
| `immaculateConceptionVespers` | C, phase 5 | Immaculée et IIe dimanche de l'Avent : Vêpres ? | CR n. 15, 104, 105, 108a, 108b | Le jour qui précède, avec la mémoire du suivant (`hc` l. 495, 1213-1230, 1345-1353) ; 12 jours | DO, à valider |
| `monthWeeksOctoberNovember` | D, phase 5 | Octobre et novembre : quelles semaines de l'Écriture occurrente sont omises ? | CR n. 19, 225 ; VAR n. 38, 39 | Octobre sans IIIe semaine (premier dimanche du 4 au 7), novembre compté depuis l'Avent (`Date.pm` l. 230-244) ; 889 jours ; en phase 2, titres de l'office et de la messe (276 jours chacun) | DO, à valider |
| `newYearsEveConcurrence` | D, phase 5 | 31 décembre au soir : mémoire du jour qui finit ? | CR n. 104, 108c, 112a, 175d ; CONC (code 2) | Rien (`hc` l. 1283) ; 31 jours | DO, question ouverte |
| `concurrentUnderHighestRank` | D, phase 5 | Fête-Dieu, puis fête de Ire classe : mémoire ? | CR n. 105, 108b, 111a | Retenue, puis perdue (`hc` l. 1346-1353, `or` l. 259) ; 2038-06-24 | DO, question ouverte |
| `secondClassFeastBeforeFirstClass` | L, phase 5 | Fête de IIe classe, puis de Ire classe : mémoire du jour ? | CR n. 106, 108, 111a ; CONC (code 3) | Annoncée, jamais dite (`hc` l. 1400-1411, `or` l. 259) ; aucun jour | `nothing-of-day`, à valider |
| `holyWeekAntiphonAlleluia` | L, phase 5 | Semaine sainte : « Allelúja » d'une antienne ? | CR n. 195 | Gardé (`horas/webdia.pl` l. 683-684) ; aucun texte ne l'a | `omitted`, à valider |
| `eveningMonthWeek` | D, phase 5 | Le soir, du mois d'août au samedi avant l'Avent : semaine du mois de quel office ? | — (repère de calcul) | Celle du dernier fichier lu (`SS` l. 885) ; 322 jours | DO, question ouverte |
| `january12Scripture` | D, phase 5 | 12 janvier avant un dimanche 13 : Écriture ? | CR n. 213 ; VAR n. 24 | Versets 1 à 3 répétés, 10 à 13 perdus (`Stransfer/f.txt` l. 2) ; 4 jours | DO, question ouverte |
| `saintJamesEpistleBeginning` | D, phase 5 | IVe dimanche après Pâques un 2 mai : Écriture ? | CR n. 212, 220 | Leçons du lundi (`specmatins.pl` l. 905, 1892-1942) ; 2021-05-02 | DO, question ouverte |
| `conversionOfSaintPaulLesson` | D, phase 5 | 25 janvier : IIIe leçon ? | CR n. 221b | Suite des Actes (`Sancti/01-25r` `[Lectio4]`) ; 27 jours | DO, question ouverte |
| `singleNocturnSundayVersicle` | D, phase 5 | Dimanche à un nocturne : quel verset ? | CR n. 166c, 204 | Ier nocturne aux temps à versets propres, IIIe ailleurs (`specmatins.pl` l. 266-283) ; 865 jours | DO, question ouverte |
| `fridayBeforePentecostMagnificat` | D, phase 5 | Vendredis entre l'Ascension et la Pentecôte : antienne du Magnificat ? | CR n. 194, 76a ; VAR n. 26, 29a | Celle de l'Ascension (`Tempora/Pasc5-5`, `Pasc6-5`) ; 22 jours | DO, question ouverte |
| `easterOctaveNuncDimittis` | D, phase 5 | Octave de Pâques, Complies : antienne du Nunc dimittis ? | CR n. 190 | Alléluias, puis « Hæc dies » (`Pasc0-0` `[Ant 43]`) ; 186 jours | DO, question ouverte |
| `littleOfficeTeDeum` | D, phase 5 | Petit Office, quand son formulaire omet le Te Deum (Avent, de la Septuagésime à Pâques, Annonciation) : dit aux fêtes de la Vierge ? | — (aucune règle lue) | Dit (`hc` l. 1922) ; 90 jours | DO, question ouverte |
| `littleOfficeChristmasVespersPrayer` | D, phase 5 | Petit Office, Vêpres au temps de Noël : oraison ? | — (aucune règle lue) | Selon les Vêpres du jour (`or` l. 34, 74-86) ; 1 271 soirs | DO, question ouverte |
| `aprilRogationLitanies` | D, phase 5 | Rogations en avril : litanies à Laudes ? | CR n. 88, 90 ; VAR n. 27 | Dites en avril, rien en mai (`specials.pl` l. 361-365) ; 2 jours | DO, question ouverte |
| `laudesOnlyCommemorationsDisplay` | A, phase 3 | Mémoire « ad Laudes tantum » à l'écran ? | — | En-tête de DO (`hc` l. 547-548) | DO, question ouverte |
| `footOfTheAltarAfterProcession` | D, phase 3 | Prières au bas de l'autel le 2 février, aux Cendres, aux Rameaux et à la messe des Rogations : la messe suit-elle la bénédiction ou la procession ? | CR n. 424 | Omises les trois premiers jours (`pr` l. 89-94), 93 ; dites à la messe des Rogations, 15 | DO, question ouverte |
| `lowMassIncensation` | D, phase 3 | Encensement d'avant l'introït, ces jours-là, dans une messe basse ? | CR n. 426 | Montré, par un saut de ligne (`pr` l. 89-94) ; 93 jours | DO, question ouverte |
| `holyThursdaySolemnMass` | A, phase 3 | Jeudi saint : parties de la messe solennelle ? | CR n. 271, 426 | Montrées (`ordo` l. 18-19) ; 31 jours | DO, question ouverte |
| `communionOfTheFaithful` | A, phase 3 | Communion des fidèles : quels textes ? | CR n. 502, 503 | Un lien, sans texte (`pr` l. 1268-1273) | DO, question ouverte |
| `leoninePrayers` | A, phase 3 | Prières de Léon XIII : quels jours ? | — (aucune source) | Après toute messe non solennelle (`pr` l. 69) | DO, question ouverte |
| `kissOfPeaceInLowMass` | A, phase 3 | Baiser de paix à la messe basse ? | — (aucune source) | Ôté (`pr` l. 1208) | DO, question ouverte |
| `lavaboGloriaPatriInPassiontide` | D, phase 3 | Temps de la Passion : Gloria Patri du Lavabo ? | CR n. 428 | Omis (`pr` l. 836-855) ; 361 jours | DO, question ouverte |
| `requiemLastGospelBeforeAbsolution` | D, phase 3 | Défunts suivis de l'absoute : dernier Évangile ? | CR n. 510e | Montré (`pr` l. 1275-1285), après une rubrique de l'Ordo qui dit l'exception ; 31 jours | DO, question ouverte |
| `requiemPrayerAfterGospel` | D, phase 3 | Défunts : prière du prêtre après l'Évangile ? | — (rubriques de l'Ordo) | Montrée, comme aux autres messes (`pr` l. 1067) ; 31 jours | DO, question ouverte |
| `sungMassCommemorations` | D, hors phase | Messe chantée : quelles mémoires ? | CR n. 111a, 434 | Toutes ôtées (`pr` l. 257-258) | `privileged-only`, à valider (sans effet en phase 2 : messe basse seulement) |
| `litaniesProcession` | D, hors phase | Litanies : procession et messe des Rogations quand une autre messe est celle du jour ? | CR n. 81, 82, 86, 88, 89, 130a | Messes du jour seulement, sans procession | DO, question ouverte |
| `condition196WithoutSubject` | D, propre local | Sens de « (196) » sans sujet ? | — | `horas/Sancti/Brasilia/07-09-ReginaPacis` | DO, question ouverte |
| `passauCommemorations1960` | D, propre local | Mémoires de Passau en 1960 ? | — | Gardées (`horas/Tempora/Bavaria/Passaviensis`) | DO, question ouverte |

Trois désaccords (`christmasOctaveSundayCommemoration`, `dataPrefaces`,
`firstClassFeastOnSundayPreface`) n'ont pas de lecture des rubriques assez sûre : leur autre option est
la lecture la plus mécanique, marquée « lecture à préciser ».

Lectures non explicites : le texte admet une autre lecture, se tait, ou reste à relire. Le réglage
courant y est DO (`writtenRubricsOption` nulle) et la question va au propriétaire avec une
recommandation, écrite dans les notes de l'entrée du registre : deux options, ou, pour une
confirmation ou un affichage à une seule option, les deux réponses possibles (confirmer DO, ou
l'autre lecture). Une recommandation ne tranche rien. Les 21 de la phase 2 ont chacune la leur.
En phase 2 : `holyNameSundayJanuary5Commemoration`, `christmasOctaveSundayCommemoration`,
`annunciationAndJosephAfterEaster`, `septemberEmberDays`, `lordsFeastsList`,
`lordsFeastOnSundayCommemoration`, `carmelOnSaturday`, `saturdayOfficeClass`, `seasonCommemoration`,
`dataPrefaces`, `firstClassFeastOnSundayPreface`, `saturdayOfOurLadyChristmastidePreface`,
`palmSundayLastGospel`, `pentecostVigilHancIgitur`, `massNumbersShown`, `nonRubrica1960Condition`,
`coronationOnMissionSunday`, `secretPostcommunionCommemorations` (relecture de P13),
`easterVigilMassColor`, `trinityAndCorpusChristiColor` (relecture de P14), `sacredHeartColor` (seconde
relecture de P14).
Hors de la phase 2 (28 entrées : phases 3 et 5, hors phase, propres locaux), options et
recommandation viennent dans la phase de l'entrée ; les six que le lot L7 laisse ouvertes ont déjà
les leurs, comme les neuf de l'ordinaire de la messe (phase 3 ; `docs/messe.md`, « Ordinaire de la
messe ») et les onze de la conception de l'office (phase 5, lot L1 ; [office.md](office.md),
« Questions ouvertes ») ; `litaniesProcession` (hors phase) les recevra quand processions et messes de plus seront
modélisées.

Les jours touchés sont de deux sortes : ceux où la règle joue (`appliesOn`) et ceux où les options
divergent (`disagreesOn`, contrôlés par la comparaison). Un nombre de jours de la colonne
« Comportement de DO » est celui de `disagreesOn` quand l'entrée en a une liste exacte. Sinon, c'est
celui d'`appliesOn` : confirmation, affichage ou entrée sans point de décision, où `disagreesOn` est nul
(`holyFamilyJanuary13Sunday` 4, `vigilsOmitted` 19, `saturdayOfficeClass` 364 ; lot L7 : `laurenceVigilSecondVespers` 22,
`lordsFeastReplacingSundayConcurrence` 58, `allSoulsFirstVespers` 31, `immaculateConceptionVespers` 12) ; désaccord mesuré sans liste
de dates (`dayColorSource` 108 ; `triduumOfficeColor` 62, `easterVigilMassColor` 31,
`pentecostVigilOfficeColor` 31, `trinityAndCorpusChristiColor` 62, `sacredHeartColor` 31 ; lot P14 et sa
relecture ; `firstClassOctaveDaysConcurrence` 31, `monthWeeksOctoberNovember` 889, `newYearsEveConcurrence` 31,
`eveningMonthWeek` 322 ; lot L7 ; `conversionOfSaintPaulLesson` 27, `singleNocturnSundayVersicle` 865,
`fridayBeforePentecostMagnificat` 22, `easterOctaveNuncDimittis` 186 ; réunion des huit heures). Une entrée à `disagreesOn` nul ne signale jamais de désaccord (ADR 0008,
section 8.7).

Le registre détaillé (options, lecture des rubriques, réglage courant, état, jours exacts) est
[decisions-rubriques.md](decisions-rubriques.md), créé au lot P00 ; le lot P08 le transcrit en code.
Quand le propriétaire répond sur une entrée, elle passe à `decided`, ici, dans le registre et dans le
dossier de validation, et la comparaison attendue est mise à jour (étapes : registre, « Modifier ce
registre »).

## Cas limites à tester

Pâques précoce et tardive, année bissextile, Annonciation en Semaine sainte, 8 décembre un dimanche,
2 novembre un dimanche, dimanches après l'Épiphanie reportés, Avent, Quatre-Temps de septembre,
Christ-Roi, Triduum. Dates exactes de 2020-2050 : ADR 0008, section 10.3 (dont : un 1er mai un dimanche
garde S. Joseph artisan, sans transfert).

## Vérification

Faite en phase 2, sauf ce qui est dit d'une autre phase. Résultats : [fidelite.md](fidelite.md),
« Comparaison liturgique ».

- Comparaison automatique avec Divinum Officium « Rubrics 1960 », jour par jour, de **2020 à 2050**
  (ADR 0008, section 8) : oracle Perl, comparateur, nombres attendus, job de CI « Liturgie ».
- Perl : celui de Git pour Windows en local, `ubuntu-latest` en CI.
- Deux passes (ADR 0008, section 7.5) : sous la politique `divinum-officium`, pour mesurer la fidélité
  du port ; sous `current`, pour ce que l'app montrera.
- Chaque écart classé : bug chez nous, bug chez eux, choix documenté, décision du propriétaire. Un écart
  dû à une décision du registre est attribué automatiquement à cette décision, et compté. On ne modifie
  pas un test pour le faire passer.
- Critère : aucun écart inexpliqué sur la fête, la classe et les commémoraisons de 2020 à 2050 ; propres
  latins identiques, sauf écarts documentés. **Atteint** (23 décembre 2026) : sous
  `divinum-officium`, 3 écarts, tous classés (couleur de la messe du 3 février 2020, 2025, 2031 :
  coquille d'un titre de DO) ; sous `current`, 2 252 écarts de plus, chacun attribué à une décision
  du registre (3 275 depuis que l'ordinaire de la messe est comparé, phase 3). Ces lectures attendent la
  validation du propriétaire.

## Performance

But de la spécification : une journée en moins de 50 ms sur un téléphone milieu de gamme (indicatif,
chiffres réels à rapporter). La phase 2 mesure sous Node (ADR 0008, section 11) ; le téléphone vient
en phase 3. Aucun temps ne fait échouer un test ni la CI. Les huit heures de l'office : [office.md](office.md), 14.1.

`npm run liturgie:mesurer`, 23 décembre 2026 : Intel Core i5-12400, Windows (`win32-x64`), Node 22.14.0,
base publique, réglages par défaut (`current`), 2020-2050 (11 323 jours), poste chargé de 20 à 40 %
par d'autres programmes (relevé avant et après). Mesure refaite à la relecture du lot. Un jour : office
(`computeLiturgicalDay`), plan de la messe (`planMass`), propres de la première messe
(`composeMass`). Durées en millisecondes.

| Mesure | Node | `node --jitless` |
|---|---|---|
| À froid : ouvrir la base, lire le calendrier, calculer le premier jour | 88 (1, 72, 14) | 88 (1, 73, 13) |
| Au chaud, textes relus chaque jour : médiane, 95e centile, maximum | 0,4 ; 0,9 ; 5,5 | 2,4 ; 4,3 ; 11,7 |
| dont office, plan, propres (médianes) | 0,1 ; 0,1 ; 0,3 | 0,3 ; 0,5 ; 1,5 |
| Au chaud, textes gardés d'un jour à l'autre : médiane, 95e centile, maximum | 0,3 ; 0,8 ; 4,6 | 2,1 ; 3,8 ; 12,0 |
| Mémoire (tas) en fin de série | 29 Mo | 25 Mo |
| Budget par jour, au chaud | 5 | 20 |

Lectures par jour (médiane, 95e centile, maximum) : 72, 159 et 234 appels à `TextLookup` ; 28, 48 et
69 requêtes SQL quand les textes sont relus.

- La médiane et le 95e centile tiennent dans le budget sous les deux modes. Le maximum en
  sort souvent sous Node (5 à 44 ms selon la mesure), parfois sous `--jitless` (11 à 60 ms).
- Sous Node, les maximums ne désignent pas un jour lent : d'une mesure à l'autre, les jours changent.
  Le bruit du poste et le ramassage de la mémoire en seraient la cause (**supposé**).
- Sous `--jitless`, sur un poste assez calme, deux jours sont vraiment plus longs : le 25 janvier et le
  22 février (Conversion de S. Paul, Chaire de S. Pierre). Leurs propres prennent environ 8 ms, contre 1
  à 1,5 la veille (**mesuré** en 2025, médiane de 25 calculs). Dans le budget. Le motif de
  `finishDayOration` en était la cause : il relisait toute l'oraison à chaque place. Corrigé le 1er janvier 2027, même
  texte rendu. Sur 2025, même machine (Cortex-A78, Linux, Node 22.24), textes relus, sous `--jitless` : ces deux jours passent de 5,5 et
  5,3 ms à moins de 2,6, et la médiane de tous les jours de 2,1 à 1,3.
- Une mesure bouge d'une fois à l'autre, avec la charge du poste. 2020-2050, cinq mesures le même jour,
  textes relus : médiane de 0,4 à 1,0 ms et 95e centile de 0,9 à 3,5 ms sous Node ; 2,2 à 3,3 et 4,1 à
  7,5 ms sous `--jitless`.
- Parties ajoutées avant et après la messe (23 décembre 2026) : mesure refaite sur 2020-2050, textes
  relus, médiane et 95e centile 0,4 et 0,8 ms sous Node, 2,2 et 3,8 ms sous `--jitless` ; mêmes lectures
  par jour. Les textes des 3 et 4 avril 2026 (42 600 et 69 600 caractères) se composent en 0,2 et 0,3 ms
  sous les deux modes, au lieu de 0,01 quand rien n'était rendu ; le jour entier en prend 0,3 et 0,5 sous
  Node, 0,6 et 0,8 sous `--jitless`. Ailleurs (Chandeleur, Cendres, Rameaux, Jeudi saint), elles
  ajoutent 0,2 ms au plus (**mesuré**, médiane de 25 calculs, script jetable).
- Un processeur saturé fait dépasser le budget, quelle que soit la plage. Sur 2026 (Node, textes
  gardés), médiane et 95e centile : 1,3 et 6,1 ms à 100 % de charge ; 0,7 à 1,1 et 1,6 à 2,3 ms entre
  30 et 75 % (quatre mesures). Le départ à froid le montre : 80 à 160 ms d'ordinaire, plus de 180 ms à
  100 %.
- Sur 2024-2027, la plage de la CI : 0,5 à 0,7 et 1,3 à 1,9 ms sous Node (textes gardés, sept mesures),
  2,2 à 2,7 et 3,8 à 5,2 ms sous `--jitless` (six mesures), même quand d'autres programmes occupent 50 à
  70 % du processeur. Dans le budget. La toute première, 1,3 et 5,7 ms sous Node, avait un départ à
  froid de 371 ms : elle venait d'un poste plus chargé, pas de la plage. Aucune mesure n'a été faite sur
  un poste vraiment au repos.
- `--jitless` ôte la compilation à la volée. Il approche un téléphone : **supposé**, le rapport avec
  Hermes est inconnu. Sur un téléphone : **non testé**.
- L'essentiel du départ à froid est la lecture du calendrier (`readCalendarData`), une fois par
  ouverture.
- La base est lue dans une transaction gardée ouverte. Effet mesuré sous Windows sur 2026 (Node, textes
  relus, cinq paires alternées, avec et sans elle) : une requête coûte moins de 0,01 ms, au lieu de 0,1
  à 0,2 ms. Hors saturation du processeur, la médiane est de 0,5 à 0,8 ms au lieu de 3,9 à 4,7, et le
  95e centile de 1,0 à 1,6 ms au lieu de 8 à 16 : sans la transaction, il sort du budget.

## Questions ouvertes

Réglé par le propriétaire le 4 décembre 2026 : politique générale des rubriques (A), questions de
droits R1 à R3, discipline du jeûne et de l'abstinence, origine des numéros du Code en attendant
l'édition latine (ADR 0008, « Décisions du propriétaire »).

Reste :

- Valider, point par point, les 36 lectures écrites appliquées à titre provisoire (dont deux de la
  couleur, `triduumOfficeColor` et `pentecostVigilOfficeColor`, relecture de P14, et sept de l'office, lot L7) ; répondre aux
  49 questions ouvertes du registre (dont neuf de l'ordinaire de la messe, phase 3 ; quinze de l'office, phase 5, lots L1 et L7 ; `coronationOnMissionSunday`, latente, et
  `secretPostcommunionCommemorations`, ajoutées à la relecture de P13 ; trois de la couleur, ajoutées à
  la relecture de P14 : `easterVigilMassColor`, `trinityAndCorpusChristiColor`, `litaniesProcession` ;
  une à sa seconde relecture : `sacredHeartColor` ; ADR 0008, « Points laissés au propriétaire »).
- Quelle édition latine des *Rubricæ generales* sert de référence (Q-E1) ? Les numéros restent « à
  vérifier » jusque-là.
- Relire la transcription du tableau d'occurrence (OCC, lot P10 ; « à vérifier ») ; lire le début coupé
  de l'en-tête de sa colonne 1 sur une autre source.
- Quelle source pour les normes du jeûne et de l'abstinence (discipline actuelle, et discipline de
  1962) ?
- Quels missel et bréviaire de 1962 pour le contrôle humain ?
- Quels propres diocésains inclure ?
