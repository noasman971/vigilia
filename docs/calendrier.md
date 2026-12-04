# Calendrier liturgique

État : **rien n'est encore codé.** Ce document est le plan de la phase 2. La phase 1 a seulement posé
les données : fêtes fixes dans `calendar_entries`, textes et variantes dans `texts`
([modele-de-donnees.md](modele-de-donnees.md)). Tables de transfert et `Tabulae/Tempora` : absentes du
schéma version 1, à ajouter en phase 2.

Règle de travail : chaque règle est écrite ici **avec sa référence** avant d'être codée. Une question de
rubriques n'est jamais tranchée seule : on cite la règle et on demande au propriétaire.
Ce document ne contient encore **aucune règle** : seulement la liste de ce qu'il faudra écrire et où le lire.

## Ce que le moteur calculera

Pour une date, un calendrier (général, puis propres locaux) et des options :

- temps liturgique, semaine, fête, classe, couleur ;
- occurrence, concurrence, commémoraisons, vigiles, octaves, Quatre-Temps, transferts ;
- propre de la messe, préface, Gloria, Credo, parties omises ou ajoutées ;
- composition de chaque heure de l'office (phase 5) ;
- jeûne et abstinence, avec la discipline choisie clairement nommée.

Contraintes :

- Une date liturgique est un **jour civil** (année, mois, jour), sans heure ni fuseau.
- Fonctions pures et déterministes.
- Le moteur garde une **explication** : pourquoi telle fête l'emporte.
- `liturgy-cli day <date> --explain` et `liturgy-cli mass <date>` serviront à le tester.

## Sources à citer

| Source | Rôle | État |
|---|---|---|
| *Rubricæ generales* de 1960 (Code des rubriques) | Référence des règles : chaque règle cite son numéro | Édition de référence **à désigner** par le propriétaire |
| Divinum Officium, version « Rubrics 1960 - 1960 » | Données et oracle de comparaison | Copie au commit `12159e71` |
| Missel et bréviaire imprimés de 1962 | Contrôle humain d'un échantillon | **À désigner** par le propriétaire |

### Fichiers de Divinum Officium utiles (lus dans la copie, vérifiés)

| Fichier | Contenu |
|---|---|
| `web/www/Tabulae/data.txt` | Tableau des versions. « Rubrics 1960 - 1960 » utilise le calendrier `1960`, les transferts `1960`, et hérite de « Reduced - 1955 » |
| `web/www/Tabulae/Kalendaria/<version>.txt` | Fêtes fixes. `1960.txt` ne note que les changements par rapport à 1955, qui note ceux par rapport à 1954, et ainsi de suite jusqu'à 1570 |
| `web/www/Tabulae/Tempora/Generale.txt` | Remplacements de fichiers du temporal selon la version (ex. `Tempora/Quad6-0=Tempora/Quad6-0r;;1960 Newcal`) |
| `web/www/Tabulae/Transfer/<a-g>.txt` | Transferts selon la lettre dominicale de l'année |
| `web/www/Tabulae/Transfer/<MMJJ>.txt` | Transferts selon la date de Pâques (`322` à `425`, plus `426`). Année bissextile : `load_transfers` prend janvier et février dans les tables de la lettre et de la date suivantes |
| `web/www/Tabulae/Transfer/<diocèse>/` | Mêmes tables pour des propres locaux (`Urbis`, `Monacensis`…) |
| `web/www/Tabulae/Stransfer/` | Même découpage, pour l'Écriture occurrente (« scriptura transfer table ») |
| `web/cgi-bin/DivinumOfficium/Date.pm` | `geteaster`, `getweek`, `getadvent`, `leapyear`, `day_of_week` |
| `web/cgi-bin/DivinumOfficium/Directorium.pm` | `load_kalendar`, `load_transfers` (choix des tables par lettre dominicale et date de Pâques), `get_from_directorium`, `transfered` |

Dans la copie depuis la phase 1 (dossiers publics `web/cgi-bin/horas/` et `web/cgi-bin/missa/` de
`packages/content-builder/divinum-officium.json`), pas encore lus pour le calendrier :

- `web/cgi-bin/horas/horascommon.pl`, `web/cgi-bin/missa/propers.pl` et voisins.
- Le calcul des préséances et des commémoraisons s'y trouverait. **Non lu, à vérifier** en phase 2.
- La phase 1 n'en a lu que l'affichage des psaumes et de l'ordinaire (`do_read`) et `getrefs`
  (`horas/specials/orationes.pl`) : voir [fidelite.md](fidelite.md).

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

En phase 2 : placer cette fête comme le fait Divinum Officium, et le vérifier par la comparaison jour par
jour. Le jour retenu pour 1960 est une question de rubriques : la règle sera citée et la question posée
au propriétaire, sans rien trancher ici.

Les tables `Transfer` et `Stransfer` sont **précalculées**. Décision à prendre en phase 2 :

- (A, recommandée) calculer les transferts à partir des règles citées, et se servir des tables comme
  oracle de test ;
- (B) importer les tables telles quelles. Plus rapide, mais la règle n'est plus expliquée.

## Plan des règles à écrire

Chaque ligne deviendra une section de ce document : énoncé, référence, cas limites, tests.
La colonne « Référence » est **à remplir** depuis le texte officiel.

| # | Sujet | Référence *Rubricæ generales* | Divinum Officium |
|---|---|---|---|
| 1 | Date de Pâques | à relever | `Date.pm`, `geteaster` |
| 2 | Temps liturgiques et semaines (Avent, Noël, Épiphanie, Septuagésime, Carême, Passion, Pâques, après la Pentecôte) | à relever | `Date.pm`, `getweek`, `getadvent` ; fichiers `Tempora/<Temps><semaine>-<jour>` |
| 3 | Dimanches après l'Épiphanie et après la Pentecôte reportés | à relever | `Transfer`, `Stransfer` |
| 4 | Fêtes fixes du calendrier général | à relever | `Kalendaria/1960.txt` et ses bases ; déjà dans la table `calendar_entries` (rang brut, pas la classe ; `01-00` à placer, plus haut) |
| 5 | Classes des jours et tableau des préséances | à relever | à identifier (`horascommon.pl` ?) |
| 6 | Occurrence et commémoraisons | à relever | à identifier |
| 7 | Concurrence (vêpres), pour l'office | à relever | à identifier |
| 8 | Transferts | à relever | `Transfer/` |
| 9 | Vigiles et octaves retenues en 1960 | à relever | `Kalendaria`, `Tempora` |
| 10 | Quatre-Temps | à relever | `Tempora` |
| 11 | Couleur liturgique | à relever | à identifier |
| 12 | Messe : Gloria, Credo, préface, parties omises ou ajoutées | à relever (et rubriques du missel) | `missa/propers.pl` ? |
| 13 | Jeûne et abstinence | discipline **à choisir avec le propriétaire** | — |
| 14 | Propres locaux (diocèses, ordres) | à relever | `Tabulae/*/<diocèse>` |
| 15 | Textes dépendant du jour (en latin : 304 par leur contenu, dont 190 avec des renvois gardés, 106 variantes sous condition, 401 lignes en tout) | — | `evaluateCondition` et `processConditionalLines` de `liturgy-engine`, avec le contexte du jour ; choix de la variante : [modele-de-donnees.md](modele-de-donnees.md) |
| 16 | Psautier : Vulgate par défaut, Pie XII en option (office) | à relever | à identifier |

## Cas limites à tester

Pâques précoce et tardive, année bissextile, Annonciation en Semaine sainte, 8 décembre un dimanche,
2 novembre un dimanche, dimanches après l'Épiphanie reportés, Avent, Quatre-Temps de septembre,
Christ-Roi, Triduum.

## Vérification prévue

- Comparaison automatique avec Divinum Officium « Rubrics 1960 », jour par jour, de **2020 à 2050**.
- Perl : celui de Git pour Windows.
- Chaque écart classé : bug chez nous, bug chez eux, choix documenté. On ne modifie pas un test pour le faire passer.
- Critère : aucun écart inexpliqué sur la fête, la classe et les commémoraisons de 2020 à 2050.
- Performance : une journée en moins de 50 ms sur un téléphone milieu de gamme (indicatif, chiffres réels à rapporter).

## Questions ouvertes

- Quelle édition des *Rubricæ generales* sert de référence ?
- Quels missel et bréviaire de 1962 pour le contrôle humain ?
- Quels propres diocésains inclure ?
- Quelle discipline du jeûne et de l'abstinence proposer par défaut ?
