# 0008. Moteur du calendrier et de la messe (rubriques de 1960)

- Date : 2026-12-04 ; révisée le même jour après une relecture adverse (19 défauts vérifiés, tous
  corrigés ; section 15), puis après les décisions du propriétaire (section « Décisions du
  propriétaire »). Corrigée le 2026-12-09 après la relecture adverse du lot P00 (section 15).
- Statut : **acceptée (décisions techniques déléguées). Politique de rubriques décidée par le
  propriétaire (A) ; chaque lecture des rubriques reste à valider par lui, point par point**.
- Phase : 2, « Calendrier et messe » (spécification, sections 4 et 7).
- Liens : spécification, section 4 (critères de réussite) ; ADR
  [0003](0003-sqlite-embarque-et-liste-blanche-des-droits.md),
  [0006](0006-divinum-officium-reference-latine.md), [0007](0007-schema-definitif-du-contenu.md) ;
  [calendrier.md](../calendrier.md), [modele-de-donnees.md](../modele-de-donnees.md),
  [fidelite.md](../fidelite.md), [architecture.md](../architecture.md) ; registre complet :
  [decisions-rubriques.md](../decisions-rubriques.md) (créé au lot P00).

Cette note est un contrat. Les lots de la section 13 l'appliquent l'un après l'autre, sans se
concerter. En cas de doute, ce texte fait foi ; un écart se décide par une modification de cette note,
pas en silence.

Les questions de rubriques n'y sont **pas** tranchées par le moteur. Chacune est nommée, citée, et
réglée selon la politique choisie par le propriétaire (section 7.2) :

- lecture explicite du Code : la lecture écrite s'applique, à titre provisoire, jusqu'à sa validation
  par le propriétaire ;
- lecture non explicite : comportement de Divinum Officium, et question ouverte au propriétaire.

Liste : [calendrier.md](../calendrier.md) ; détail : [decisions-rubriques.md](../decisions-rubriques.md).

## Sigles

| Sigle | Sens |
|---|---|
| DO | Divinum Officium, version « Rubrics 1960 - 1960 ». Copie `.cache/divinum-officium` au commit `12159e7156102b5c1aad29c612beab281ea96ec5` |
| `hc` | `web/cgi-bin/horas/horascommon.pl` (`occurrence` l. 20, `concurrence` l. 919, `precedence` l. 1682, `climit1960` l. 1993, `rankname` l. 2039, `nooctnat` l. 2295, `papal_prayer` l. 2361) |
| `pr` | `web/cgi-bin/missa/propers.pl` (`oratio` l. 161, `commemoratio` l. 461, `getitem` l. 857, `gloriflag` l. 922, `LectionesTemporum` l. 943, `Credo` l. 983, `prefatio` l. 1088, `communicantes` l. 1161, `hancigitur` l. 1186, `CheckUltimaEv` l. 1212, `itemissaest` l. 1244) |
| `Mi` | `web/cgi-bin/missa/missa.pl` (`$missanumber` l. 98-99, `setmissanumber` l. 474-499) |
| `ordo` | `web/cgi-bin/missa/ordo.pl` (ordre de l'Ordo et règle « Full text », l. 16-69) |
| `or` | `web/cgi-bin/horas/specials/orationes.pl` |
| `SS` | `web/cgi-bin/DivinumOfficium/SetupString.pl` (`officestring` l. 860) |
| `Date`, `Dir`, `Main` | `web/cgi-bin/DivinumOfficium/Date.pm` (`getweek` l. 22, `geteaster` l. 93, `monthday` l. 195, `get_sday` l. 254), `Directorium.pm`, `Main.pm` |
| CR n. X | Code des rubriques de 1960, numérotation continue : 1-137 rubriques générales, 138-268 bréviaire, 269-530 missel. Numéros de la traduction anglaise de l'aide de DO (`web/www/horas/Help/Rubrics/`), déjà dans la copie. Paraphrasé en français, jamais recopié. Les numéros restent « à vérifier » jusqu'à ce que le propriétaire désigne l'édition latine (Q-E1). Le n. 109 manque dans cette traduction |
| TAB, OCC, CONC | `Tables 1960.txt`, `Occurrence table 1960.jpg` (et `.gif`), `Concurrence table 1960.jpg` (même dossier) |
| VAR, CAL, YP | `Variationes1960.html`, `1960calendarium.pdf`, `yearparts.pdf` (même dossier) |
| OM | Rubriques de l'ordinaire de la messe, `web/www/missa/Latin/Ordo/Ordo.txt` (ajouté en phase 3, 23 décembre 2026) |

## Contexte

- La phase 1 est finie (tags `phase-0` et `phase-1`). La base contient les textes latins, leurs
  variantes et `calendar_entries` (336 lignes). Aucun calcul liturgique n'existe.
- La spécification (section 4) fixe trois critères pour la phase 2 :
  - aucun écart inexpliqué sur la fête, la classe et les commémoraisons, de 2020 à 2050 ;
  - propres latins identiques, sauf écarts documentés ;
  - moins de 50 ms par jour sur un téléphone de milieu de gamme (indicatif ; chiffres réels rapportés).
- État du code :
  - `liturgy-engine` n'a que les conditions (`evaluateCondition`, `processConditionalLines`) ;
  - `liturgy-cli` n'a que l'aide (`commandNotAvailableYet`) ;
  - `content-reader` n'est qu'une interface.
- DO répartit ses règles entre des tables (`Tabulae/Kalendaria`, `Tempora`, `Transfer`) et du code
  Perl (`hc`, `pr`). Les tables ne suffisent pas : une partie des cas est traitée par le code
  (vigiles le dimanche, `hc` l. 373-375).
- Trois conceptions ont été proposées puis jugées : « port fidèle de DO » (la mieux notée), « données et
  vérification d'abord », « règles d'abord ». Cette note part de la première.
  - Elle prend à la deuxième : oracle et comparateur avant le moteur, contrat de données synchrone,
    schéma 2, classement exact des écarts, nombres attendus par clé.
  - Elle prend à la troisième : tableau n. 91 comme étiquettes et invariant, test de l'OCC,
    inversions latentes sur 1583-4099, réglage par entrée.
  - Les erreurs de fait relevées par les juges ont été vérifiées et corrigées (section 15).

## Décisions déjà tranchées (rappel)

| Sujet | Décision |
|---|---|
| Base de contenu | Jamais migrée, reconstruite. Changer le schéma : ADR, `CONTENT_DATABASE_SCHEMA_VERSION` + 1, lecteurs, `docs/modele-de-donnees.md`, tests, dans la même PR (ADR 0007) |
| Droits | Liste blanche `libre`, `licence_ouverte` (ADR 0003). `do-latin` en `licence_ouverte` pendant le développement (ADR 0006, option A). Dépôt privé alors, public depuis le 18 décembre 2026 : ADR 0006, « Note du 23 décembre 2026 » |
| Code de DO porté | Pratique de la phase 1 : avis MIT en tête du fichier, ligne dans `THIRD_PARTY_LICENSES.md` (`conditions.ts`, `divinum-officium-corpus.ts`) |
| Moteur Perl de DO | Chargé depuis la copie, jamais recopié (`tools/reference/perl/dump-sections.pl`). Perl de Git pour Windows en local, `ubuntu-latest` en CI |
| Catégories d'écart | `vigilia-bug`, `divinum-officium-bug`, `documented-choice`, `owner-decision` (`tools/reference/src/classifications.ts`) |
| Délégation (3 décembre 2026) | Décisions techniques : option recommandée, écrite. Rubriques, droits, téléchargements : au propriétaire |

## Décisions du propriétaire (4 décembre 2026)

Réponses aux questions posées par la conception. Elles ont été transmises aux lots par la consigne de
la phase ; le lot P00 les a reportées ici, dans [calendrier.md](../calendrier.md) et dans le registre.

| Sujet | Décision | Conséquence dans cette note |
|---|---|---|
| Politique de rubriques | **A** : le Code des rubriques prime là où il est explicite, DO ailleurs | Entrée à lecture explicite (`readingIsExplicit`, `writtenRubricsOption` non nulle) : réglage courant = `writtenRubricsOption`, état « provisoire, à valider par le propriétaire ». Entrée non explicite : réglage `do`, question ouverte. Le propriétaire valide point par point, jamais en bloc. Chaque écart avec DO qui vient d'une décision lui est attribué, jamais caché (sections 7.2, 7.5, 8.7) |
| Numéros du Code (Q-E1) | Ceux de la traduction anglaise de l'aide de DO, déjà dans la copie ; paraphrasés en français, sans recopie ; marqués « à vérifier » jusqu'à ce que le propriétaire désigne l'édition latine | Section « Sigles ». Le n. 109 manque dans cette traduction |
| Jeûne et abstinence (Q-D1) | Discipline actuelle par défaut (Code de droit canonique de 1983, can. 1249-1253, et normes de la Conférence des évêques de France), nommée à l'écran ; discipline de 1962 en option | Hors de la phase 2 (section 1.2). Aucun texte de ces normes n'est dans le dépôt : rien n'est inventé ; le calcul attend une source, à demander au propriétaire ; rien n'est téléchargé |
| R1 (droits) | `content/sources/do-latin.json` couvre aussi `web/www/Tabulae/Tempora/Generale.txt`, avec le même statut | Le lot P06 n'attend plus (section 4.4) ; `pendingR1` doit finir à 0 |
| R2 (droits) | Port du code MIT de DO en TypeScript accepté, comme en phase 1 : avis MIT en tête de chaque fichier porté, ligne dans `THIRD_PARTY_LICENSES.md` | Les merges n'attendent pas (section 13) |
| R3 (droits) | Le tableau d'occurrence de 1960 (OCC, 128 cases) se transcrit depuis les images de l'aide de DO (`web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` et `.gif`), provenance notée, marqué « à vérifier » | Test de l'OCC au lot P10 (sections 4.6, 5.6) |

Ce qui reste au propriétaire : section « Points laissés au propriétaire ».

## Mesures préalables (vérifiées les 3 et 4 décembre 2026)

Prototypes jetables hors du dépôt, en lecture seule sur la copie de DO (Git avec `--no-lazy-fetch`) et
sur `content/build/public.sqlite`. Perl 5.38.2 de Git pour Windows, Node 22.14.0.

| Mesure | Résultat |
|---|---|
| Oracle des jours, 2020-2050, office et messe | 62 processus, 8 en parallèle : 317 s (somme 2 350 s). Sortie : 24 Mo pour les 31 années |
| Une année (2026) | office 63,6 s ; messe 19,5 s |
| Isolation des dates dans un processus | Remettre `main::` et vider `%setupstring_caches_by_version` donne le même résultat qu'un processus neuf (2026). Sans cela : 59 messes fausses (`$votive`) et 1 date d'office fausse |
| Oracle des propres | 104 s, 86 Mo ; 0 écart avec l'oracle des jours |
| Composition des propres depuis la base | Introitus, Offertorium, Prefatio, Communio : 11 592 identiques. Graduale : 10 976, plus 616 aux lignes vides près. Lectio : 103, plus 11 489. Evangelium : 261, plus 11 300 ; 31 non composés (Mandatum). Oraisons : 82, 27 et 27 écarts, 3 causes connues (section 6.4) |
| Non composé par le prototype | `LectionesTemporum` (405), couronnement (31 × 3), Propagation (26 × 3), Mandatum (31) |
| Commémoraisons dites à Laudes | 0 : 7 903 jours ; 1 : 3 286 ; 2 : 134 ; jamais 3. Messe 1 : 7 854, 3 335, 134 |
| Laudes contre messe 1 (clé normalisée) | Identiques 11 272 jours sur 11 323. Les 51 autres : 26 Propagation, 23 grandes litanies (25 avril, texte inclus de `Sancti/04-25`), 1 nom (2043-11-01, `Epi4-0` contre `PentEpi4-0`), 2049-03-09. Mesure des prototypes, sans la règle `PentEpi` → `Epi` de la section 8.4 ; avec elle (lot P02) : 11 273 |
| `@commemoentries` contre liste dite | Diffère 116 jours (Laudes) et 240 (messe) : ce n'est pas la clé à comparer |
| Tables de transfert | 70 tables, dont 24 servent en 2020-2050. Un prototype de règles en reproduit 70 sur 70 avec la règle de DO pour les Missions (`Transfer/f.txt` l. 22 : seulement quand le 20 octobre est un dimanche) ; 10 sur 70 avec la règle écrite de l'avant-dernier dimanche d'octobre (CR n. 453), les 60 autres ne différant que par ce dimanche |
| `Tabulae/Tempora/Generale.txt` | 25 lignes valables pour 1960 (filtre sans `\b`), plus la ligne morte `C05-18=Votive/Coronatio` |
| Jours où DO prend une cible de `Generale.txt` | Gagnant : 425 jours à l'office, 425 à la messe 1. Cible citée dans un champ quelconque : 694 jours (office), 744 (messe 1), au format des prototypes ; 430 et 430 dans les lignes de l'oracle du lot P01 (mesure du lot P02) |
| Rangs par domaine | 342 fichiers ont un `[Rank]` différent entre `horas` et `missa`. Un seul gagnant change : 2049-03-09 (`missa/Latin/Tempora/Quad1-2.txt` l. 4-5, `;;Feria major;;2.1`) |
| Jours T28 × S28 (férie et commémoraison) | 568 : DO prend le temporal 432 fois, le sanctoral 136 fois, selon le fichier |
| Couleurs de DO, 2020-2050 | Office (Laudes) : `black` 4 600, `blue` 766, `red` 1 664, `green` 1 983, `purple` 2 186, `deeppink` 62, `grey` 62. Messe 1 : `black` 4 657, `blue` 713, `red` 1 664, `green` 1 980, `purple` 2 185, `deeppink` 62, `grey` 62 |
| Couleur de l'office contre celle de la messe chez DO | Chacune vient du titre du gagnant de son domaine (`Main` l. 26-58) ; la couleur du jour de DO (ordo) est celle de l'office (`horas/kalendar/ordo.pl` l. 22-31). Après la correspondance de la section 6.5, elles diffèrent 4 jours : 2049-03-09 (office violet, messe blanche) ; 3 février 2020, 2025, 2031 (office vert ; messe blanche, coquille « Epiiphaniam » de `missa/Latin/Tempora/Epi4-1.txt` l. 2) |
| Couleur par lecture littérale des rubriques | Couleur de l'office : diffère de DO 15 jours, lundi (`Pasc5-1r`, 8) et mardi (`Pasc5-2`, 7) des Rogations (DO : violet ; rubriques : blanc à l'office, violet à la messe). **Corrigé au lot P14 et à sa relecture** (section 6.5 ; politique `written-rubrics`, 2020-2050) : 108 offices, Rogations 15 (`dayColorSource`), Jeudi et Vendredi saints 62 (`triduumOfficeColor` : violet), vigile de la Pentecôte 31 (`pentecostVigilOfficeColor` : blanc avant la messe) ; 170 avec les dimanches *Gaudete* et *Lætare* (62, `roseVestments` : violet, rose permis). La mesure du 4 décembre ne lisait que les Rogations |
| Messes de DO | Renvoi : `Ite` 11 251, alleluia 217, `Requiescant` 93, `Benedicamus` 31. Communicantes : `C-common1962` 10 724, `C-Nat1962` 310, `C-Pent1962` 279, `C-Pasc1962` 217, `C-Epi1962` 31, `C-Asc1962` 31. Hanc igitur propre : 465 |
| En-têtes lus par le calendrier | **Corrigé au lot P05** (section 4.3) : 6 131 variantes, 282 565 caractères (`[Rank]`, `[Rule]`, `[Officium]`, `[Name]` de `Tempora`, `Sancti`, `Commune` sans les propres locaux, deux domaines, base d'après P04). La mesure du 4 décembre, « 6 146 lignes, 284 223 caractères », ne se reproduit sur aucune base (phase 0 : 6 303 variantes, 289 657 caractères ; phase 1 : 6 131, 283 083) |
| ESLint `max-lines-per-function` à 40 | `packages/*/src` et `tools/*/src` : 0 dépassement. Dossiers de test : 30 |

## 1. Périmètre

### 1.1 Dans la phase 2

- Calendrier général de 1960 pour une date civile :
  - temporal, semaine, sanctoral, transferts ;
  - occurrence, préséance, classe ;
  - commémoraisons dites à Laudes ;
  - couleur ;
  - explication de chaque étape.
- Messe, pour chaque formulaire du jour (messes 1 à 3) :
  - Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, couronnement ;
  - commémoraisons ;
  - composition des 10 sections propres en latin, avec les textes de la base : Introitus, Oratio,
    Lectio, Graduale, Evangelium, Offertorium, Secreta, Prefatio, Communio, Postcommunio ;
  - lectures des Quatre-Temps, Mandatum, textes « Full text » de la Semaine sainte (tels que la base les
    donne), et les autres parties que la règle ajoute avant ou après la messe (section 6.4).
- Registre des décisions de rubriques, politiques, rapports d'impact.
- Oracle Perl, comparateur 2020-2050, job de CI.
- CLI `day` et `mass`.
- Mesure de performance sous Node.

### 1.2 Hors de la phase 2

| Sujet | Où |
|---|---|
| Concurrence, Vêpres, autres heures, `Stransfer` (Écriture occurrente) | Phase 5 |
| Affichage de l'ordinaire de la messe | Phases 3 et 4 |
| Temps liturgique d'un jour, comme une valeur (Avent, temps de Noël, Carême… ; CR n. 71-77) | Phase 4. Ajouté à la relecture du lot P17 : la spécification le demande (section 4), et cet ADR ne le disait nulle part. Bornes écrites au lot P09 ([calendrier.md](../calendrier.md), « Temps liturgiques : bornes »). Fait le 24 décembre 2026 (section 3.5) |
| Jeûne et abstinence | Phase 4. Discipline décidée (Q-D1) : l'actuelle par défaut, celle de 1962 en option. Le calcul attend une source des normes, à demander au propriétaire |
| Propres locaux (diocèses, ordres), dont Passau | Propriétaire, puis phase à fixer |
| Psautier de Pie XII | Phase 5 (Q-D3) |
| Messe chantée (`$solemn`) | Hors phase : messe basse seulement |
| Messes votives et messes des défunts au choix | Hors phase |
| Français (base privée) | Phase 7 |
| Mesure sur téléphone | Phase 3 |
| Contrôle humain sur les livres imprimés | Quand le propriétaire les désigne |

## 2. Cœur du moteur

Options :

- **A (recommandée, retenue)** : porter DO branche par branche, sur son échelle numérique (champ 3 de
  `[Rank]`), par domaine. Le tableau n. 91 sert d'étiquette dans l'explication, de test d'invariant et
  de liste des inversions latentes (`LATENT_INVERSIONS`).
- **B** : coder n. 91 et l'OCC à partir d'attributs donnés à chaque célébration (numéro du tableau,
  fête du Seigneur, mobile, « mémoire du temps »).
- **C** : hybride, n. 91 pour l'ordre et DO pour le reste.

Raisons :

1. **Vérifié** : l'échelle de DO donne le même ordre que n. 91 et l'OCC pour toutes les paires
   rencontrées à l'office en 2020-2050. Seules exceptions : 5 dimanches 5 janvier (Saint Nom) et 4
   samedis 12 janvier. Ce sont deux décisions du registre.
2. B exige des attributs absents des données. Les donner à la main à environ 400 célébrations, ce serait
   créer des données liturgiques : la règle des textes l'interdit.
3. Le critère « 0 écart inexpliqué » est atteint par construction avec A. B et C y vont par
   approximations successives.
4. L'explication garde la règle : chaque branche cite ses numéros du Code et ses lignes de DO.
5. Un désaccord avec les rubriques écrites reste possible : c'est un point de décision du registre, pas
   une réécriture. Sous la politique A, la lecture écrite s'applique là où elle est explicite ; l'option
   `do` reste calculée et comparée (section 8.7).

Coût accepté : on porte aussi les bizarreries de DO. Chacune est nommée (`isDoOnly` dans le catalogue
des règles). Celles sans effet sont listées, pas reproduites (exemple : `11-02oct`).

## 3. Architecture

### 3.1 Principes

- Le moteur est en TypeScript pur : ni I/O, ni types Node, ni `Date`.
- Fonctions pures et déterministes : (date civile, données, réglages) → résultat.
- Le moteur ne lit pas la base. Il reçoit un instantané `CalendarData` et un `TextLookup` synchrone
  (section 4).
- Une échelle de préséance par domaine : `horas` pour le jour, `missa` pour la messe (repli `horas`).
- Chaque étape note une `ExplanationStep`. Le moteur ne fabrique aucune phrase.
- Chaque question de rubriques passe par `applyDecision` (section 7).
- Les textes ne sont jamais réécrits. Une section absente s'affiche absente (`⟦manquant …⟧`).

### 3.2 Paquets et dépendances

```
@vigilia/content-schema     types du contrat (src/engine-data.ts), schéma SQL
   ▲ import type                ▲
@vigilia/liturgy-engine     @vigilia/content-reader   (SqlRows, readCalendarData, createTextLookup ; ./node)
   ▲                            ▲
   └──── @vigilia/liturgy-cli ──┘
@vigilia/reference-comparison (tools/reference) → liturgy-engine, content-reader, content-schema
@vigilia/content-builder → liturgy-engine (conditions, substitutions), content-schema   (existant)
```

- Ni le moteur ne dépend du lecteur, ni le lecteur du moteur. Dans le moteur, code et tests, ESLint
  refuse tout paquet `@vigilia/*` autre que `content-schema` (section 3.7).
- Le moteur importe `content-schema` par `import type` seulement, et le réexporte par
  `export type { … } from` : aucun code de `zod` n'y entre.
- Nouvelles dépendances internes : moteur → `content-schema` ; CLI → moteur et lecteur ;
  `tools/reference` → moteur et lecteur. Chaque ajout passe par `npm install` (lockfile), sinon
  `npm ci` échoue en CI.

### 3.3 Flux

```
date civile
 → dates/        Pâques, semaine (getweek), clé du sanctoral (get_sday), lettre dominicale
 → calendar/     transferts de l'année (T1-T17), temporal et substitutions, sanctoral, officestring
 → precedence/   occurrence (branches c1-c5, b1-b2, samedi, Noël, Avent et Carême, gagnant),
                 precedence (variantes, retraits), classe
 → commemorations/ climit1960, liste de Laudes          color/
 → LiturgicalDay
 → mass/ planMass     formulaires, Gloria, Credo, préface, canon, renvoi, commémoraisons → MassPlan
 → mass/ composeMass  variante, conditions, renvois gardés, substitutions, échappements → ComposedMass
```

### 3.4 Arborescence

```
packages/liturgy-engine/src/
  index.ts                      API publique
  conditions.ts                 existant (phase 1)
  settings.ts                   EngineSettings, DEFAULT_ENGINE_SETTINGS
  engine.ts                     createLiturgicalEngine : mémo par année
  compute-day.ts                computeLiturgicalDay (orchestration)
  dates/
    civil-date.ts               CivilDate, jour de semaine, bissextile, lecture « AAAA-MM-JJ »
    computus.ts                 Pâques, Avent, lettre dominicale (Date : geteaster, getadvent)
    liturgical-week.ts          getweek (Date l. 22-78)
    month-week.ts               monthday (Date l. 195-250)
    sanctoral-day.ts            get_sday (Date l. 254-271)
  data/
    office-header.ts            [Rank], [Rule], [Officium], [Name] de CalendarData, après conditions
    rank-line.ts                analyse de la ligne de [Rank]
    rule-lines.ts               [Rule] : Festum Domini, Gloria, Credo, Prefatio=, no Ultima Evangelium…
    domain-fallback.ts          repli missa → horas, communs
  calendar/
    transfer-rules.ts           T1-T17 (section 5.2)
    temporal-substitutions.ts   CalendarData.temporalSubstitutions
    special-files.ts            fichiers nommés par le code de DO (Nat2-0, 10-DUr, 12-24s, Epi1-0a…)
    temporal.ts                 candidat temporal (hc l. 136-199)
    sanctoral.ts                candidat sanctoral (hc l. 201-421)
    office-string.ts            effets d'officestring (SS l. 860-917)
  precedence/
    occurrence-state.ts         état immuable de l'occurrence
    occurrence.ts               orchestration de occurrence() (hc l. 20-917, partie Laudes et messe)
    sanctoral-removal.ts        c1 à c5 (hc l. 364-387)
    temporal-removal.ts         b1, b2 (hc l. 388-405)
    saturday-of-our-lady.ts     hc l. 423-443 ; precedence l. 1722-1729
    christmas-octave-sunday.ts  hc l. 457-463
    advent-lent-lowering.ts     hc l. 464-468
    winner.ts                   hc l. 476-514
    temporal-commemoration.ts   hc l. 534-550, 670-778
    precedence.ts               precedence() (hc l. 1682-1989) : variantes, retraits
    commemoration-limit.ts      climit1960 (hc l. 1993-2018)
    liturgical-class.ts         rankname (hc l. 2039) et libellés de Psalterium/Comment
    precedence-table.ts         tableau n. 91 (28 numéros) : étiquettes
    latent-inversions.ts        LATENT_INVERSIONS (section 5.6)
  commemorations/
    commemoration.ts            types, identifiants normalisés (section 8.4)
    laudes-commemorations.ts    liste dite à Laudes (or l. 591-601 pour la limite)
    mass-commemorations.ts      ordre d'insertion, setcc (pr l. 379-431)
    commemoration-order.ts      clés de setcc et de l'office
  color/
    liturgical-color.ts         plages du temps, commun → genre → couleur
    color-exceptions.ts         table d'exceptions (21 lignes citées)
  mass/
    mass-formularies.ts         m1-m3, Quad6-4rm, commun Epi1-0a (hc l. 1757-1777)
    mass-condition-context.ts   sujets des conditions à la messe
    gloria.ts                   gloriflag (pr l. 922-940)
    credo.ts                    Credo (pr l. 983-1021)
    preface.ts                  prefatio (pr l. 1088-1135)
    canon-inserts.ts            Communicantes (pr l. 1161), Hanc igitur (pr l. 1186)
    dismissal.ts                itemissaest (pr l. 1244), dernier Évangile (CheckUltimaEv, pr l. 1212)
    orations.ts                 oratio (pr l. 161) : papal, sub unica, couronnement, delconclusio
    proper-items.ts             getitem (pr l. 857-903) seulement
    ember-lessons.ts            LectionesTemporum (pr l. 943-975)
    holy-week.ts                Mandatum
    added-parts.ts              [Prelude], [Post Missam] (ordo l. 35-66), « Full text » compris
    mass-plan.ts                planMass
    compose-mass.ts             composeMass
  text/
    text-resolution.ts          variante, conditions, renvois gardés
    kept-references.ts          @Fichier:Section[:subs], relatifs, imbriqués, de domaine
    perl-substitution.ts        déplacé de content-builder (section 4.5)
    escapes.ts                  « ~ » remis par le constructeur (P04) ; ôté par les conditions
  explanation/
    explanation-step.ts         ExplanationStep, recorder
    rule-catalogue.ts           RULE_CATALOGUE
  rubric-decisions/
    decision-types.ts           types du registre
    decision-register.ts        les entrées (section 7.6)
    policies.ts                 divinum-officium, written-rubrics, current
    apply-decision.ts           point de décision
```

Les tests du moteur ont leur propre aide de données en mémoire (`test/support/`). Le moteur ne dépend
pas de `content-reader`, même en test (ESLint le contrôle, section 3.7). Il écrit donc lui-même la clé
de `CalendarData.headers` (`${domain}:${file}`, TSDoc d'`engine-data.ts`) : une fonction de `src` (lot
P09), que `test/support/` importe ; `makeHeadersKey` de `content-reader` lui est interdit.

### 3.5 Types et API

```ts
/** Jour civil, sans heure ni fuseau. */
export type CivilDate = { readonly year: number; readonly month: number; readonly day: number };
/** 0 = dimanche, comme DO. */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Fichier de DO sans « .txt », relatif au dossier de langue : « Sancti/10-07 ». */
export type DoFileId = string;
export type DomainId = TextDomain; // 'missa' | 'horas', de content-schema

export type RubricPolicyId = 'divinum-officium' | 'written-rubrics' | 'current';
export type EngineSettings = {
  readonly policy: RubricPolicyId;
  /** Option imposée par décision : `--rubric id=option` dans la CLI. */
  readonly overrides: Readonly<Partial<Record<RubricDecisionId, string>>>;
};
export const DEFAULT_ENGINE_SETTINGS: EngineSettings; // { policy: 'current', overrides: {} }

export function computeLiturgicalDay(date: CivilDate, data: CalendarData, settings: EngineSettings): LiturgicalDay;
export function planMass(date: CivilDate, data: CalendarData, texts: TextLookup, settings: EngineSettings): MassPlan;
export function composeMass(plan: MassPlan, massNumber: number, texts: TextLookup, settings: EngineSettings): ComposedMass;
export function createLiturgicalEngine(input: {
  readonly data: CalendarData;
  readonly texts: TextLookup;
  readonly settings?: EngineSettings;
}): LiturgicalEngine; // computeDay, planMass, composeMass ; mémo par année, mêmes résultats
```

Contenu des résultats (noms définitifs fixés au lot qui les écrit) :

- `LiturgicalDay` : date, jour de semaine, clé du temporal (`Pent19-3`), candidats temporal et
  sanctoral, gagnant et son origine, classe (`classNumber`, `label` de DO), étiquette n. 91 (ou `null`),
  commémoraisons de Laudes, transferts de l'année qui touchent ce jour, couleur, explication, politique
  employée.
- `MassPlan` : un formulaire par numéro de messe ; pour chacun, le gagnant selon les rangs `missa`, les
  clés de la section 6.3, les commémoraisons, l'explication.
- `ComposedMass` : sections dans l'ordre ; pour chacune, le texte de la base (jamais réécrit), sa source
  (domaine, fichier, section, variante) et ses parties (oraison du jour, commémoraisons).
- `ColorResult` : couleurs (`white`, `red`, `green`, `violet`, `rose`, `black`) de l'office (couleur du
  jour) et de chaque messe, parties, règle appliquée (section 6.5).

`createLiturgicalEngine` garde un mémo par année : Pâques, transferts, en-têtes déjà lus. Un test vérifie
que les résultats sont égaux avec et sans mémo.

Précision du lot P12 (relecture, 11 décembre 2026) : la signature écrite est
`planMass(date, data, settings)`, sans `texts`. Le plan ne lit que les en-têtes de `CalendarData`
(`[Rank]`, `[Rule]`, sections présentes de `Ordo/Prefationes`) ; les textes vont à `composeMass`
(lot P13). Gagnant de `MassPlan` : celui des rangs `missa` sous l'option `do` de
`massPrecedenceRanks` ; sous `office-ranks`, le gagnant de l'office est imposé à l'occurrence de la
messe (règle `occurrence.office-ranks-for-mass`, section 6.3). `EngineSettings` a aussi
`papalCoronation` (mois, jour ; option `configured` de `papalCoronationAnniversary`), et depuis le
lot P13 `popeName` et `bishopName` (deux formes chacun, section 6.4).

Précision du lot P17 (23 décembre 2026) : `createLiturgicalEngine` et son mémo par année ne sont **pas
écrits**. Les appelants (ligne de commande, comparaison, mesure) se servent de
`computeLiturgicalDay`, `planMass` et `composeMass`. Raison : le mémo devait gagner du temps, et la
mesure tient dans le budget sans lui (section 11). Un mémo inutile serait un état de plus à garder
juste. À revoir en phase 3, avec la mesure sur un téléphone.

Précision de la relecture du lot P17 (23 décembre 2026) : `LiturgicalDay` ne rend pas le temps
liturgique, seulement la clé du temporal, dont la semaine ne suit pas les bornes des temps. Décision
technique : l'écrire en phase 4 (section 1.2), quand l'écran du jour et le calendrier en ont besoin,
avec ses tests ; pas dans un lot de documentation. Aucune règle de la phase 2 ne l'attend.

Fait en phase 4 (24 décembre 2026) : `LiturgicalDay.season`, par `computeLiturgicalSeason`
(`src/dates/liturgical-season.ts`). Une seule valeur par jour, celle de Laudes. Écarté : une valeur par
domaine, qui ne différerait que le Samedi saint et la vigile de la Pentecôte, et qu'aucun écran ne montre.

### 3.6 Explication

```ts
export type ExplanationStep = {
  readonly ruleId: RuleId; // « occurrence.c1-sanctoral-under-major-temporal »
  readonly parameters: Readonly<Record<string, string | number | boolean>>;
  readonly decision: AppliedDecision | null;
};
export type RubricCitation = {
  readonly source: 'CR' | 'TAB' | 'VAR' | 'CAL' | 'OCC' | 'CONC' | 'YP' | 'OM';
  readonly number: string; // « 91 », « 111b »
};
export type RuleCatalogueEntry = {
  readonly summary: string; // modèle de phrase en français, avec {paramètres}
  readonly citations: readonly RubricCitation[];
  readonly doSource: readonly { readonly file: string; readonly lines: string }[];
  readonly isDoOnly: boolean; // règle propre à DO, sans numéro du Code
};
export const RULE_CATALOGUE: Readonly<Record<RuleId, RuleCatalogueEntry>>;
```

- Format de `RuleId` : `<domaine>.<règle>` en anglais, minuscules et tirets.
- La CLI rend les phrases à partir du catalogue. L'app rendra les siennes en phase 3.
- Tests : chaque `RuleId` émis existe dans le catalogue ; chaque règle non `isDoOnly` cite le Code.
- **Fait au lot P08** (10 décembre 2026), `packages/liturgy-engine/src/explanation/`. Précisions :
  - `RubricCitation` : un numéro (`{ source, number }`, « CR n. 91 ») **ou** un autre repère
    (`{ source, place }`, « TAB, note 1 », « CAL, janvier »), comme le registre les écrit ;
  - `RuleCatalogueEntry.decisionIds` : décisions que la règle consulte. `recordStep` refuse une étape
    qui porte une décision que sa règle ne déclare pas, ou qui n'a pas été appliquée dans ce calcul ;
  - le carnet d'un calcul (`ExplanationRecorder`) garde les étapes et les décisions appliquées, dans
    l'ordre ; ces dernières sont les traces que lit la comparaison (section 7.5) ;
  - catalogue initial : les 23 branches de la section 5.4 (sans `occurrence.laudes-only-heading`, dont
    les règles sont renvoyées à la phase 5), `decisionIds` vides ; lignes de `hc` lues le
    4 décembre 2026, à relire par le lot qui porte la branche (P10, P11). Chaque lot ajoute ses règles.
- **Corrigé après la relecture de P08** (10 décembre 2026) :
  - « cite le Code » : le test exige une citation `CR` de chaque règle non `isDoOnly`, et aucune d'une
    règle `isDoOnly`, sauf les exceptions qu'il liste avec leur raison (elles citent une autre règle
    écrite). Seule exception : `precedence.epiphany-week-commune`, qui ne cite que VAR n. 23 (tableau
    de la section 5.4). Un numéro du Code ne s'y ajoute qu'après une lecture soumise au propriétaire ;
  - le contrôle d'une étape (`describeStepDecisionProblem`) vérifie aussi que la décision est la trace
    même notée dans ce carnet (pas une copie, pas celle d'un autre calcul) ; testé sans base avec une
    entrée factice, puisqu'aucune règle ne déclare encore de décision ;
  - `recordAppliedDecision` et `describeStepDecisionProblem` ne sont plus dans l'index public ;
  - trois modèles de phrase (b1, `advent-lent-lowering`, `temporal-by-default`) suivent les
    conditions de `hc`, comme la colonne « Effet » de la section 5.4.
- **Corrigé après la seconde relecture de P08** (10 décembre 2026) :
  - la première correction disait qu'une trace ne venait que d'`applyDecision`, sauf conversion de
    type. C'était faux : `ExplanationRecorder` était un type structurel, et un carnet écrit à la main
    (littéral, ou tableau gardé par l'appelant puis passé à un vrai `applyDecision`) portait une
    trace fabriquée sans aucune conversion. Le carnet est maintenant **opaque** : son contenu est dans
    une table interne du module (`WeakMap`), le type n'a qu'une marque (`unique symbol` non
    exporté). Un littéral est refusé à la compilation (figé par un `@ts-expect-error`) ; une copie
    (`{ ...carnet }`) ou un objet converti (`as`) compilent, mais chaque fonction du carnet les
    refuse à l'exécution. Les listes se lisent par `listRecordedSteps` et `listAppliedDecisions`,
    en copie ; étapes et traces sont gelées (`Object.freeze`). `recordAppliedDecision` et
    `countRecordedEntries` restent internes, et le champ `exports` du paquet n'expose que l'index
    (import profond refusé par TypeScript et par Node, `ERR_PACKAGE_PATH_NOT_EXPORTED`, vérifié).
    Reste possible : un fichier qui importe `explanation-step.ts` par un chemin relatif, hors du
    paquet ; c'est un contournement voulu ;
  - `occurrence.temporal-on-tie` devient `occurrence.temporal-not-outranked` (aucun lot ne
    l'émettait encore) : la phrase disait « rangs égaux », alors que la comparaison de `hc` l. 484
    est stricte (section 5.4).

### 3.7 Règles de code

- ESLint `max-lines-per-function` : 40 (lignes vides et commentaires exclus), sur
  `packages/*/src/**` et `tools/*/src/**`. Pas sur les tests (30 dépassements le 4 décembre 2026 ;
  29 après P03, qui a déplacé un bloc de tests).
- ESLint, moteur : `Date` interdit comme valeur (`no-restricted-globals`), dans `new Date` et
  `typeof Date` (`no-restricted-syntax`), par `globalThis.Date` (`no-restricted-properties`) et comme
  type, avec `DateConstructor` (`@typescript-eslint/no-restricted-types`) : un `Date` reçu de
  l'appelant dépend du fuseau. `Intl.DateTimeFormat`, qui lit l'horloge et le fuseau, l'est aussi
  (`no-restricted-properties`).
- ESLint : `node:*` interdit dans le moteur, et dans `content-reader` hors de `src/node/`
  (`no-restricted-imports`). Les noms nus des modules de Node (`fs`, `path`…, liste
  `builtinModules`) le sont aussi. Le moteur s'entend de tout le paquet (code et tests) pour les
  modules de Node, de `src` seulement pour `Date` et la longueur des fonctions.
- `no-restricted-imports` ne voit pas un `import()` dynamique. Le typecheck refuse celui d'un module
  de Node : ni le moteur ni `content-reader` n'ont les types de Node (essai du 9 décembre 2026 :
  `import('node:fs')`, `process`, `Buffer` refusés, TS2591 et TS2552). Il ne refuse pas celui d'un
  paquet de Vigilia (relecture de P05) : dans le moteur, ESLint refuse donc tout `import()` depuis le
  10 décembre 2026 (point suivant).
- État : en place depuis le lot P03 (`eslint.config.js`). La relecture de P03 a montré que `Date`
  passait comme type et par `globalThis.Date` ; le typecheck ne le voyait pas (`lib` ES2023 déclare
  `Date`). Règles complétées le 9 décembre 2026, puis essayées par `eslint --stdin` sur un fichier
  jetable de 17 formes (valeur, `new Date`, `Date.now()`, paramètre, `Array<Date>`, `Date[]`,
  `DateConstructor`, `typeof Date`, `typeof Date.now`, `globalThis.Date`, `globalThis.Date.now()`,
  `globalThis['Date']`, `globalThis?.Date`, `(globalThis).Date`, `new globalThis.Date`,
  déstructuration de `globalThis`, `Intl.DateTimeFormat`) : 17 refusées dans `src` du moteur ; aucune
  refusée dans ses tests, dans `content-builder` ni dans `tools/reference` ; aucun faux positif sur
  `CivilDate` ni sur une propriété nommée `Date`. Ces règles évitent une erreur ; elles n'arrêtent pas
  un contournement voulu (`Reflect.get`, variable intermédiaire).
- ESLint, moteur (code et tests) : `@vigilia/content-schema` par `import type` seulement
  (`@typescript-eslint/no-restricted-imports`, `allowTypeImports`). `import { type X }` est refusé
  (`@typescript-eslint/no-import-type-side-effects`), et `export { type X } from` aussi
  (`no-restricted-syntax`, `ExportNamedDeclaration` de genre valeur) : l'un et l'autre gardent le
  module à l'exécution (`import {} from`, `export {} from`). Réexporter un type : `export type { X }
  from`. Aucun autre paquet `@vigilia/*`, même par `import type` (motif `@vigilia/*` sauf
  `content-schema`) : ni `content-reader`, ni `content-builder`. Aucun `import()` : ni dynamique
  (`ImportExpression`), ni dans un type (`TSImportType`). Les sélecteurs sont dans le même tableau
  `no-restricted-syntax` que ceux de `Date` pour `src` (en configuration plate, un second bloc
  remplacerait ce réglage au lieu de s'y ajouter), dans un bloc à part pour `test`.
- État : ajouté au lot P05. La relecture de P05 a montré que `export { type X } from`, un import de
  `content-reader` et `import('@vigilia/content-schema')` passaient (le typecheck non plus ne les
  refuse pas). Complété le 10 décembre 2026, puis essayé par l'API d'ESLint (`lintText`) sur 25
  formes, dans `src` et dans `test` du moteur : 18 refusées (`export { type X } from`, à un ou deux
  noms ; `export { valeur } from` ; `export * from` ; `export * as` ; valeur importée ;
  `import { type X }` ; `import '…'` ; `import()` de `content-schema` et de `node:fs` ;
  `import('…').X` et `typeof import('…')` ; valeur et `import type` de `content-reader` ;
  `content-reader/node` ; `content-builder` ; `liturgy-cli` ; `node:fs`), 7 acceptées (`import type`
  à un ou deux noms, `export type { … } from`, `export type * from`, réexports relatifs, valeur et
  type, fonction de clé écrite dans le moteur). Rien de changé ailleurs : les mêmes formes restent
  admises dans `content-reader`, `content-builder` et `tools/reference`. `Date` reste refusé dans
  `src` seulement. Un contournement voulu reste possible ; ces règles évitent une erreur.
- En tête de chaque fichier porté de DO : avis MIT, comme `conditions.ts`. Ligne correspondante dans
  `THIRD_PARTY_LICENSES.md`.
- TSDoc de chaque fonction de branche : fichier et lignes de DO, numéros du Code.
- Le reste suit `CLAUDE.md` : `strict`, pas de `any`, `import type`, ni `enum` ni `namespace`.

## 4. Données et schéma 2

### 4.1 Ce que lit le moteur

- Le calendrier lit les sections de `CALENDAR_SECTION_PATTERN` de chaque fichier latin (7 781
  variantes, 380 530 caractères), 36 612 noms de sections et `calendar_entries` (mesures du lot P05,
  section 4.3). Les en-têtes du seul calendrier général en font 282 565 caractères (mesure ci-dessus,
  corrigée).
- La messe lit quelques dizaines de textes par jour, dans 2,5 millions de caractères (domaine `missa`).

### 4.2 Contrat entre le moteur et les données

Options :

- **A (recommandée, retenue)** : un instantané immuable `CalendarData`, construit une fois par une
  fonction pure, et un `TextLookup` synchrone pour la composition.
- **B** : tout asynchrone (`Promise`). Rejetée : chaque étape devient `async`, les tests s'alourdissent,
  la pureté se perd.
- **C** : un moteur qui rend des demandes de textes, en boucle. Rejetée : les renvois imbriqués
  imposent plusieurs tours, pour aucun gain de test. Gardée comme repli si l'app ne peut pas lire en
  synchrone.
- **D** : tout précharger (2,5 M caractères). Rejetée pour le démarrage sur téléphone (**supposé**).
  Gardée comme repli : un `TextLookup` en mémoire existe pour les tests.

Raisons de A : un calcul de jour fait peu de lectures, connues d'avance. `node:sqlite` est synchrone
(**vérifié**, phase 1). `expo-sqlite` aurait une API synchrone (`openDatabaseSync`, `getAllSync`) :
**supposé**, à vérifier en phase 3 avec `npm view` et la documentation du SDK 58.

Types, dans `packages/content-schema/src/engine-data.ts` (TypeScript pur). Noms choisis pour ne pas
heurter les exports actuels de `content-schema` : `TextSource` y désigne déjà la fiche de source
(`text-source.ts`, utilisée par `content-builder`), et `TextDomain` y est déjà exporté par
`database-schema.ts` (`'missa' | 'horas'`) ; on le réutilise.

```ts
import type { TextDomain } from './database-schema.ts';

export type FileId = string; // 'Sancti/10-07', 'Tempora/Pent19-3', 'Commune/C2a'

export interface StoredVariant {
  readonly variantCondition: string; // '' : section sans condition
  readonly text: string;
  readonly isDayDependent: boolean;
}
export interface FileHeaders {
  readonly domain: TextDomain;
  readonly file: FileId;
  /** Sections de CALENDAR_SECTION_PATTERN, variantes dans l'ordre de la base. */
  readonly sections: ReadonlyMap<string, readonly StoredVariant[]>;
  /** Noms de toutes les sections latines du fichier : au moins une variante dans la base (voir plus bas). */
  readonly sectionNames: readonly string[];
}
/** Mêmes champs que le type actuel de content-reader. */
export interface FixedCalendarEntry {
  readonly monthDay: string; // clé « sday » 'MM-JJ', ou '01-00'
  readonly position: number;
  readonly file: FileId;
  readonly title: string;
  readonly rank: string; // brut : jamais la classe de 1960
  readonly sourceId: string;
}
export interface CalendarData {
  readonly schemaVersion: number; // PRAGMA user_version de la base lue
  readonly contentFingerprint: string;
  readonly fixedEntries: ReadonlyMap<string, readonly FixedCalendarEntry[]>;
  readonly temporalSubstitutions: ReadonlyMap<FileId, FileId>; // vide en schéma 1
  readonly headers: ReadonlyMap<string, FileHeaders>; // clé `${domain}:${file}`
  /** Psalterium/Comment : [Festa] (libellés de classe), [Hebdomadae], [Menses]. */
  readonly commentSections: ReadonlyMap<string, readonly StoredVariant[]>;
}
export const CALENDAR_SECTION_PATTERN = /^(Rank|Rule|Officium|Name|Commemoratio.*)$/;

/** Lecture synchrone des textes pour la composition (à ne pas confondre avec la fiche `TextSource`). */
export interface TextLookup {
  /** Variantes d'une section, dans l'ordre de la base ; tableau vide si absente. */
  findVariants(domain: TextDomain, file: FileId, section: string, language: string): readonly StoredVariant[];
  /** Vrai si le fichier a un texte latin dans ce domaine. Ce n'est pas checklatinfile (voir plus bas). */
  hasFile(domain: TextDomain, file: FileId): boolean;
}
```

`FixedCalendarEntry` passe de `content-reader` à `content-schema` ; `content-reader` le réexporte. Un test
avec base vérifie que l'instantané contient chaque fichier cité par les constantes du moteur.

Précisions du lot P05 (10 décembre 2026), écrites dans le TSDoc d'`engine-data.ts` :

- l'instantané est latin : `headers` a une entrée par fichier qui a au moins un texte latin dans le
  domaine (3 215 dans la base publique), pas seulement les dossiers `Tempora`, `Sancti`, `Commune` ;
  un fichier absent de `headers` n'existe pas en latin dans ce domaine ;
- `sections` garde l'ordre de la base (sections et variantes, `position` croissante) ; `sectionNames`
  est trié comme les chaînes de JavaScript, sans doublon. Raison : la requête par fichier
  (`group_concat`) est cinq fois plus rapide que la requête par section, et l'ordre de `group_concat`
  n'est pas garanti par SQLite ;
- un nom de `sectionNames` veut dire qu'au moins une variante de la section est dans la base, pas que
  la section existe un jour donné. Pour DO, une section dont toutes les variantes ont une condition
  n'existe que si l'une d'elles est vraie : `setupstring` ne garde que la variante vraie (`SS`
  l. 334-347), puis le code teste `exists($w{…})` (par exemple `pr` l. 491, `hc` l. 631 et 804).
  57 clés latines de la base publique n'ont que des variantes sous condition, dont 9 du motif (par
  exemple `missa/Tempora/Pasc5-3 [Commemoratio Oratio]`, « non rubrica 1960 » ;
  `horas/Sancti/12-14bmv [Lectio1]`, « feria 4 »). L'existence un jour donné se décide donc sur les
  variantes : `sections` pour les sections du motif, `TextLookup.findVariants` puis l'évaluation des
  conditions pour les autres ;
- `hasFile` est le test élémentaire : un texte latin du fichier dans ce seul domaine. Latin seulement,
  comme `checklatinfile` (`SS` l. 961-982) ; la base privée a 8 fichiers français sans latin, qui
  n'« existent » pas. Mais `hasFile` n'est pas `checklatinfile`, que le moteur compose avec lui (lot
  P09). Dans l'office, `checklatinfile` vaut `hasFile('horas', f)`. Pour la messe (`$datafolder` de la
  messe ; `hc` l. 176, 239, 257, 273 servent aux deux domaines), il vaut
  `hasFile('missa', f) || hasFile('horas', f)` (l. 974-975), et seulement `hasFile('horas', f)` si le
  nom contient « C1 » (l. 968 : communs `C1` à `C12…`, absents de `missa` dans la base) ; il renomme
  aussi les dossiers `Cist`, `M` et `OP` (l. 976-981, hors du rit romain). 594 fichiers `Sancti/` ou
  `Tempora/` ont du latin dans `horas` et aucun dans `missa` (base publique ; par exemple
  `Sancti/07-16sab`, `Sancti/10-DP`) : `hasFile('missa', f)` est faux, `checklatinfile` vrai. Le repli
  de lecture d'un texte de la messe vers l'office n'est pas décidé par `checklatinfile` mais par
  `setupstring_layers` (`SS` l. 570-573), selon la langue demandée. Un fichier dont toutes les
  sections ont été écartées par le tri n'existe pas non plus (effet sur le repli : à mesurer au lot
  P09) ;
- `commentSections` contient toutes les sections latines de `horas/Psalterium/Comment` (18 dans la
  base publique).

### 4.3 `@vigilia/content-reader`

- Fonctions synchrones, sans Node :

  ```ts
  export interface SqlRows {
    all(sql: string, ...params: readonly (string | number)[]): readonly Record<string, unknown>[];
  }
  export function readCalendarData(rows: SqlRows): CalendarData;
  export function createTextLookup(rows: SqlRows): TextLookup;
  export function createMemoryCalendarData(input: MemoryCalendarInput): CalendarData; // tests
  export function createMemoryTextLookup(texts: readonly MemoryText[]): TextLookup; // tests
  ```

- Sous-chemin Node `@vigilia/content-reader/node` (`src/node/open-content-database.ts`) :
  - ouverture en lecture seule ;
  - contrôle de `PRAGMA user_version` ;
  - adaptateur `SqlRows` sur `node:sqlite` ;
  - erreurs `ContentDatabaseError` avec un code : `missing`, `wrong-schema-version`, `corrupt`, et
    `busy` depuis le 23 décembre 2026 (base qu'une construction écrit) ;
  - une transaction de lecture, de l'ouverture à la fermeture (lot P17, section 11).
- Deux configurations TypeScript, lancées toutes deux par `typecheck` :
  - `tsconfig.json` (sans types Node) : `src` sauf `src/node`, et `test` (tests sans base, données en
    mémoire) ;
  - `tsconfig.node.json` (types Node) : `src/node` et `test-content` (tests avec la base).
- Même règle pour `liturgy-cli` : son `tsconfig.json` inclut `test-content` dès que ce dossier existe
  (lot P09), comme `content-builder`. Vitest exécute le TypeScript sans le vérifier : un dossier hors
  de `include` n'est jamais contrôlé.
- L'interface asynchrone `ContentReader` reste, pour l'app.
- Raison d'un seul paquet : une seule implémentation des requêtes, deux adaptateurs de quelques lignes
  (`node:sqlite`, `expo-sqlite` en phase 3). L'app n'importe jamais `./node`.
- **Fait au lot P05** (10 décembre 2026). Écarts et ajouts, décisions techniques :
  - `openContentDatabase(path, { acceptedSchemaVersions })` : par défaut, la version courante
    seulement ; l'option sert au comparateur, qui lit aussi d'anciennes bases. `corrupt` couvre aussi
    une table du lecteur absente (`metadata`, `texts`, `calendar_entries`) ;
  - `tsconfig.node.json` vérifie aussi `test/node/` : tests de l'adaptateur sur une petite base écrite
    dans un dossier temporaire, lancés par `npm test` (ni base de contenu, ni réseau, ni Perl ;
    `node:sqlite`, comme les tests de `content-builder`). `tsconfig.json` exclut `src/node` et
    `test/node` ;
  - une valeur d'un autre type que prévu (colonne, domaine inconnu) lève `corrupt` ;
  - mesures (Windows, Node 22.14.0, base publique) : `readCalendarData` 80 à 95 ms au premier appel,
    60 à 80 ms ensuite ; 3 215 fichiers, 7 779 sections du motif (7 781 variantes, 380 530
    caractères), 36 612 noms de sections. La requête des sections du motif parcourt toute la table
    (pas d'index sur `section`, environ 35 ms) : levier pour le lot P17 si le téléphone est lent
    (lot P17 : pas pris, l'instantané se lit une fois par ouverture ; à revoir avec le téléphone) ;
  - « environ 6 146 lignes d'en-tête » (mesure du 4 décembre, requête non gardée) : la base de la
    phase 1 et celle d'après P04 donnent 6 131 variantes de `[Rank]`, `[Rule]`, `[Officium]`, `[Name]`
    pour `Tempora`, `Sancti`, `Commune` sans les propres locaux (283 083 caractères dans la base de la
    phase 1, 282 565 après P04), et 7 655 avec eux ; la base de la phase 0, 6 303 variantes et 289 657
    caractères. Aucune ne redonne 6 146. Nombre figé dans `content-reader/test-content` ; la ligne du
    tableau « Mesures préalables » renvoie ici ;
  - corrigé après la relecture de P05 (10 décembre 2026) : les tests avec base comparent sections,
    variantes (condition, texte, drapeau) et noms dans leur ordre, fichier par fichier ; ceux sans base
    couvrent l'empreinte absente et le domaine inconnu (`corrupt`). `test:contenu` passe
    `--silent=false` : quand un agent lance Vitest, son rapporteur « minimal » tait la console des
    tests réussis, donc la durée de `readCalendarData`.

### 4.4 Schéma 2

Besoin : les 25 remplacements de fichiers du temporal valables en 1960 (`Tabulae/Tempora/Generale.txt`).
Sans eux, ces jours prennent le mauvais fichier (l. 54-102) : le vendredi de la semaine de la Passion
(`Quad5-5`) ; quatre jours de la Semaine sainte (`Quad6-0`, `Quad6-4` à `Quad6-6`) ; un dimanche
(`Pasc3-0`) et dix autres jours du temps pascal, dont le lundi des Rogations et la vigile de la
Pentecôte ; trois dimanches et six féries après la Pentecôte (`Pent01-0`, `Pent02-0`, `Pent02-6`,
`Pent03-0` à `Pent03-5`).

Options :

- **a (recommandée, retenue ; R1 accordée le 4 décembre 2026)** : une table dans la base.

  ```sql
  CREATE TABLE temporal_substitutions (
    from_file TEXT PRIMARY KEY,           -- 'Tempora/Quad5-5'
    to_file   TEXT NOT NULL,              -- 'Tempora/Quad5-5Feria'
    source_id TEXT NOT NULL REFERENCES sources(id)
  ) STRICT;
  ```

  25 lignes (filtre de version sans `\b`). La ligne `C05-18=Votive/Coronatio` (clé jamais lue,
  fichier absent) est écartée et notée au rapport de construction. La construction vérifie que chaque
  `to_file` existe.
- **b (repli, écarté depuis la réponse à R1)** : constantes dans le code du moteur, avec l'avis MIT.
- **c** : une table générique des lignes de `Tabulae` (transferts compris). Rejetée : les transferts
  sont des règles (section 5.2) ; une table brute inviterait le moteur à la lire.

Raisons de a :

- provenance par `source_id` ;
- droits contrôlés par `verifier-droits` ;
- reconstruction automatique quand le commit épinglé change ;
- précédent : `Kalendaria` est déjà sous `do-latin` ;
- prévu par l'ADR 0007 (limites de la version 1).

La table lit un fichier que la fiche `do-latin` ne citait pas : c'était la question de droits R1.
Réponse du propriétaire (4 décembre 2026) : `content/sources/do-latin.json` couvre aussi
`web/www/Tabulae/Tempora/Generale.txt`, avec le même statut. Le lot P06 étend le champ `edition` de la
fiche à ce fichier, dans le même commit que la table. Il n'attend plus de réponse : il passe dès que
P04 et P05 sont faits, avant les lots du moteur qui lisent les remplacements (P09 et suivants).

Tant que la base lue est au schéma 1 (avant P06, ou une base plus ancienne), `readCalendarData` rend
une table de remplacements vide, et le moteur prend le fichier de base (`Tempora/Quad6-0` au lieu de
`Tempora/Quad6-0r`…). Mesure : le gagnant de DO est une cible de `Generale.txt` 425 jours (office) et
425 (messe 1) ; une cible est citée dans un champ 694 jours (office) et 744 (messe 1) au format des
prototypes, 430 et 430 dans les lignes de l'oracle du lot P01 (les 5 de plus : commémoraisons).
Ces jours-là, `winner` diffère, et avec lui commémoraisons, couleur, `mass.*` et `propers.*`. Or
`liturgie:comparer -- --check` échoue sur tout écart non classé.

Garde pour une base au schéma 1 (décision technique, prise quand R1 attendait ; gardée) : classement
automatique et borné, dans le comparateur.

- Il ne joue que si la base lue est au schéma 1 (pas de `temporal_substitutions`).
- Il ne touche que les jours où un champ de DO cite une cible de `Generale.txt` (lignes 1960 lues
  dans la copie par l'outil de l'oracle, jamais une liste écrite à la main).
- Catégorie `vigilia-bug`, raison `r1-pending-temporal-substitutions`, avec la ligne de
  `Generale.txt` en preuve. Le nombre de ces écarts est compté à part (`pendingR1`) dans les nombres
  attendus.
- Dès que la base lue est au schéma 2 (P06 fait), ce classement est refusé : `--check` échoue s'il en
  reste un seul.
- `pendingR1` vaut 0 dès P06, et à la fin de la phase (P17) : aucun `vigilia-bug` ouvert sur une clé
  bloquante (section 8.8).

Raisons : le masque est calculé, borné, compté, et disparaît par construction avec le schéma 2. Coût :
sur ces jours, un autre écart reste caché tant que la base est au schéma 1. Dans l'ordre des lots, P06
passe avant P09 : le masque ne devrait donc jamais servir. Il reste une garde, au cas où un lot du
moteur passerait avant P06.

Conséquences, toutes dans la PR du lot P06 :

- `CONTENT_DATABASE_SCHEMA_VERSION = 2`, `CONTENT_DATABASE_SCHEMA_SQL` ;
- `detectContentDatabaseSchema` et `readComparableDatabase` lisent les versions 0, 1 et 2 (la
  non-régression compare aux bases des phases 0 et 1) ;
- typage de `tools/reference/src/vigilia-database.ts` ;
- `verifier-droits` : table connue dans `sqlite_master`, source publiable ;
- `computeContentFingerprint` couvre la table ;
- `readCalendarData` la lit ;
- `docs/modele-de-donnees.md`, tests ;
- non-régression : la référence est la base produite **après P04** (pas celle de la phase 1, qui
  compterait les changements de P04). Avant P06, copier `content/build/public.sqlite` dans
  `.cache/reference/public-p04.sqlite` (et `prive.sqlite` dans `prive-p04.sqlite`) et les passer en
  `--reference`. Attendu : 0 `changed` sur les textes ; seule l'empreinte de la base change (la table
  s'ajoute) ;
- contrôle croisé : les 25 lignes de la table égalent les lignes 1960 que l'outil de l'oracle lit dans
  la copie (section 8.2).

**Fait au lot P06** (10 décembre 2026) :

- SQL retenu : la table ci-dessus, plus des contraintes. `from_file` et `to_file` sont `NOT NULL` et
  commencent par `Tempora/` (`GLOB 'Tempora/?*'`), et `to_file <> from_file`.
- Lecture : `packages/content-builder/src/temporal-substitutions.ts`, seconde lecture de
  `load_tempora` et de `do_read`. C'est le même algorithme que celui de l'oracle
  (`temporal-substitutions-1960.ts`), écrit une seconde fois : les deux lectures ne sont pas
  indépendantes. Le code est porté sous MIT : l'avis est en tête du fichier, et une ligne est
  ajoutée à `THIRD_PARTY_LICENSES.md`.
- Règles de la construction :
  - une clé `Tempora/…` entre dans la table ;
  - une clé qui n'est ni `Tempora/…` ni `MM-JJ` n'est jamais lue par DO : elle est écartée et notée
    au rapport (`temporalSubstitutions.excluded` : `C05-18`, ligne 1) ;
  - la construction s'arrête sur une clé `MM-JJ`, une valeur à plusieurs fichiers (`~`), une valeur
    hors du temporal, ou un `to_file` sans texte de la fiche dans l'un des deux domaines. Au commit
    épinglé, aucun de ces cas n'existe.
- `source_id` : la fiche du calendrier (`calendarSourceId`, `do-latin`). Le champ `edition` de la fiche
  cite maintenant `web/www/Tabulae/Tempora/Generale.txt`.
- `readCalendarData` exige la table dès le schéma 2 : sans elle, la base est `corrupt`, car une carte
  vide ferait prendre le fichier de base sans bruit. Une base au schéma 1 rend une carte vide, si
  l'appelant l'ouvre en admettant la version 1.
- Non-régression : la table est comparée quand la référence l'a. Face à une référence au schéma 0 ou
  1, les lignes du candidat sont comptées sans être comparées.
- `liturgie:comparer` fait le contrôle croisé (`check-temporal-substitutions.ts`). Un écart fait
  échouer `--check`. Le résultat est écrit dans `summary.json` (`temporalSubstitutions`) et dans
  `report.md`. Ce contrôle vérifie que la table égale la lecture de l'oracle sur la même copie
  (écrite puis relue sans perte). Il ne vérifie pas que la lecture est fidèle à DO : une erreur
  commune aux deux lectures lui échappe.

Mesuré (**vérifié**, Windows, 10 décembre 2026) :

- `PRAGMA user_version` = 2 dans les deux bases, avec 25 lignes chacune.
- Les 25 lignes égalent `temporal-substitutions-1960.json` de l'oracle : 25 en base, 25 lus, 25
  identiques. Pour la base privée, une comparaison par un script jetable donne le même résultat.
- Non-régression contre `public-p04.sqlite` : 36 661 textes identiques, 0 `missing`, 0 `added`,
  0 `changed`, calendrier identique (336 lignes). La table est comptée (25), sans être comparée.
- Non-régression contre `prive-p04.sqlite` : 56 391 textes identiques, 0 `changed`.
- Seules l'empreinte et la fiche changent :
  - base publique : `sha256:07b7dc18…` devient `sha256:836bc43e…` ;
  - base privée : `sha256:de6664db…` devient `sha256:1259399a…` ;
  - fiche : le champ `edition`, que la non-régression ne compare pas.
- `liturgie:comparer -- --check` rend 0, avec `pendingR1` à 0. Il reste 0 classement R1 dans
  `liturgy-classifications.json`, et `liturgy-expected-counts.json` est inchangé.
- `contenu:comparer -- --check` rend 0, avec `expected-counts.json` inchangé.
- `verifier-droits` rend 0 et contrôle 25 remplacements.

**Corrigé après la relecture adverse de P06** (10 décembre 2026) :

- Lecture de l'oracle : une ligne de version « 0 » est gardée, comme par `load_tempora`
  (`!$ver || $ver =~ /1960/`, `Directorium.pm` l. 118 : « 0 » est faux en Perl). L'oracle l'écartait,
  le constructeur la gardait : une telle ligne dans un commit futur de DO aurait fait échouer le
  contrôle croisé en mettant en cause la table. Aucune ligne de version « 0 » au commit épinglé :
  défaut latent, sans effet sur les 25 lignes. Le fichier entre dans la clé de cache : l'oracle est
  recalculé une fois (sorties identiques, mesure ci-dessous ; en CI, un recalcul au prochain passage
  du job « Liturgie »).
- Fidélité des deux lectures : `tools/reference/test-oracle/temporal-substitutions.test.ts`
  (`npm run test:oracle`) charge `Directorium.pm` de la copie et demande chaque clé à
  `get_from_directorium('tempora', …)`, avec `DIRECTORIUM_DATA_PATH`. Sur un fichier factice
  (versions « 0 », vide, « 00 », « 0 » suivi d'une espace, clé répétée, ligne sans « = » d'une autre
  version, ligne vide, marque d'ordre des octets, CRLF) puis sur `Generale.txt` de la copie (26 clés
  gardées : les 25 et `C05-18`), les deux lectures rendent les valeurs de DO. Chaque clé est aussi
  demandée avec « .txt » : DO ne rend rien (section 5.3, `resolveTempNat`).
- Lecteurs de la table chez DO : trois, dans `web/cgi-bin/horas/` : `horascommon.pl` (l. 68 et
  146-147), `kalendar/kal.pl` (l. 118) et `specmatins.pl` (l. 1720-1724). Le troisième manquait au
  commentaire du constructeur et à la raison notée au rapport (`C05-18`).

Mesuré après correction (**vérifié**, Windows, 10 décembre 2026) :

- Oracle 2020-2050 avec les propres, recalculé sans cache : 95 sorties en 207 s, diagnostics à 0.
  Le manifeste ne change que par l'empreinte de `temporal-substitutions-1960.ts` dans la clé de
  cache ; les empreintes des 95 sorties, `oracle-line-fingerprints.json`,
  `temporal-substitutions-1960.json` et `transfer-tables.json` sont identiques à l'octet.
- `liturgie:comparer -- --check` rend 0 : 25 en base, 25 lus par l'oracle, 25 identiques ;
  `pendingR1` 0 ; `liturgy-expected-counts.json` inchangé. `test:oracle` : 8 tests sur 8.
- Bases : empreintes inchangées (`836bc43e…`, `1259399a…`) ; non-régression face aux bases d'avant
  la correction et à `public-p04` : 0 `changed`. Seule la raison notée pour `C05-18` au rapport de
  construction change (elle cite les trois lecteurs).

Ce qui n'entre pas en base :

- les tables `Transfer` : les transferts sont des règles ; les tables restent un oracle de
  `tools/reference`, lues dans `.cache` ;
- les couleurs, les attributs de préséance : règles et constantes du moteur, sous le registre ;
- `Stransfer` : phase 5.

`calendar_entries` ne change pas. Le moteur ne lit pas son `rank` brut (ce n'est pas la classe de 1960) :
le rang vient du `[Rank]` du fichier, variante 1960.

### 4.5 Corrections de contenu (base reconstruite)

1. **Déplacement des substitutions Perl** (lot P03). `parseInclusion`, `substituteLikePerl`,
   `translatePerlPattern`, `selectLines` et `INCLUSION_PATTERN` (`divinum-officium-corpus.ts`,
   l. 576-930 environ) passent dans `liturgy-engine/src/text/perl-substitution.ts`. Le constructeur les
   importe. Contrôle : `contenu:non-regression` donne 0 `changed` face à la base courante ; empreinte
   `sha256:1f7470f6…` inchangée.
   - **Fait au lot P03** (9 décembre 2026). Le fichier exporte aussi `applyInclusionSubstitutions`
     (`do_inclusion_substitutions`, SetupString.pl l. 491-505) : la boucle de `applySubstitutions` du
     constructeur, rendue pure (texte et expressions refusées). Le constructeur l'appelle et note les
     refus, comme avant. Code déplacé à l'octet près, sauf le formatage de Prettier (signature de
     `selectLines`, sur six lignes une fois `export` ajouté) ; seuls changent les `export` et les
     TSDoc.
   - Mesuré (**vérifié**) : base publique, 36 661 textes identiques, 0 `changed`, empreinte
     `sha256:1f7470f6…` inchangée ; base privée, 56 391 identiques, 0 `changed` (empreinte
     `sha256:5c9f18ed…` inchangée) ; `test:contenu` et `contenu:comparer -- --check` rendent 0.
   - Relecture de P03 (9 décembre 2026). La sélection de lignes s'écartait de Perl dans trois formes
     (longueur négative « 4-2 », fin « 0 », début « 0 »), toutes absentes de la copie de DO : écart
     latent, antérieur au lot. Les deux premières suivent maintenant Perl ; un début « 0 » est refusé
     (`rejectedSubstitutions`), car Perl l'envoie dans une branche `s///` accidentelle. Détail et
     mesures : `docs/fidelite.md`, section « Sélection de lignes ». Mesuré (**vérifié**) : 0 `changed`
     dans les deux bases, empreintes inchangées, `test:contenu` et `contenu:comparer -- --check` à 0.
     Garde-fou `Date` complété (section 3.7). `CLAUDE.md` (architecture, piège « Perl et
     JavaScript ») et `docs/fidelite.md` donnent le nouvel emplacement du code.
   - Reste, avant la PR 1 : la section de la phase 2 de `CHANGELOG.md`, à écrire à la fusion des
     pistes parallèles (un seul auteur, pas de conflit entre lots). Écrite à la fusion (10 décembre
     2026), pour P00 à P05 ; P06 l'y complète.
2. **Renvois de domaine** (lot P04). `horas/Commune/C10b` et `C10n` `[Oratio]` valent `@Sancti/01-01`.
   Pour la messe, DO résout ce renvoi dans `missa` (55 oraisons du prototype). Décision : le constructeur
   **garde** un renvoi dont la cible existe dans les deux domaines avec un texte différent ; le moteur le
   résout dans le domaine du lecteur.
   - Le constructeur calcule la liste ; un test de `test:contenu` la fige. Prévu : 2 textes ; mesuré :
     26 textes à renvoi écrit, puis 138 sections héritées à la relecture (plus bas).
   - `is_day_dependent` prend le sens « dépend du contexte (jour ou domaine) » ; pas de nouvelle colonne.
   - **Fait au lot P04** (10 décembre 2026). Règle appliquée telle quelle, sans liste de sections
     écrite à la main (décision technique) : un renvoi d'un texte de l'office que la messe lit dans
     `horas` (`C\d`, `Comment.txt` ou fichier absent de `missa` : `setupstring_layers`,
     SetupString.pl l. 570-573) est gardé si la messe lit le fichier visé dans `missa` et que la
     cible y donne un autre texte (ou une cible dépendant du jour) : `isDomainDependentInclusion`.
     Liste au rapport de construction (`domainReferences`, 18 renvois au lieu où ils sont écrits).
   - **Mesuré** (**vérifié**) : **24 textes**, pas 2. `C10b`, `C10n`, `Sancti/07-16sab [Oratio]`
     (gagnant de la messe 5 jours de 2020 à 2050 : le prototype ne cherchait que dans
     `horas/Commune`) ; 13 sections de `C12`, `C12N`, `C12Q` (petit office de la Vierge, sections
     de l'office seulement : coût, elles ne sont plus comparées sans jour ; le moteur leur rend le même
     texte pour l'office) ; 7 textes de propres locaux, dont 4 en-têtes (`[Rule]`, `[Name]`) ;
     `Tempora/Quad5-5Feriarc [Oratio 2]`. Le test de `test:contenu` fige 26 textes : ces 24, et 2 qui
     gardaient déjà leur renvoi pour `getrefs`. Aucun en français.
   - Conséquence pour P09 : 4 en-têtes de propres locaux (hors du calendrier général) contiennent un
     renvoi gardé ; le calendrier doit savoir les résoudre (domaine du lecteur). Complété par la
     relecture (point suivant) : bien plus d'en-têtes sont concernés.
   - **Relecture de P04** (10 décembre 2026) : **héritage de domaine**, défaut majeur, corrigé. La règle
     ne visait que les renvois écrits. Or un fichier de l'office que la messe lit hérite aussi des
     sections par son préambule (« @Parent ») : DO lit ce parent depuis le dossier du lecteur
     (`setupstring($calledlang, …)`, SetupString.pl l. 796-802 ; `$datafolder`, l. 555). Exemple :
     `horas/Sancti/Urbis/05-03` (« @Sancti/05-03 », absent de `missa`) hérite pour la messe l'oraison
     de `missa/Sancti/05-03`. Le constructeur lisait toujours le parent dans `horas`. Correction
     (décision technique) : `listSections` cherche le parent depuis le domaine demandé ; une section
     héritée par un fichier de l'office que la messe lit, venue du même parent dans les deux domaines,
     sans variante pour l'office, dont la messe hérite un autre texte, devient le renvoi
     « @Parent:Section » (`findDomainDependentParent`), `is_day_dependent = 1`. Forme fidèle : DO donne
     le même texte à un renvoi et à un héritage (`get_loadtime_inclusion` lit le parent par le même
     `setupstring`, l. 531). Notée dans `domainReferences` comme un renvoi écrit.
   - **Mesuré** (**vérifié**) : **138 sections** de 89 fichiers (64 `[Rule]`, 29 `[Oratio]`,
     25 `[Name]`, 13 `[Rank]`, 7 `[Officium]`) ; liste figée dans `test:contenu`
     (`EXPECTED_INHERITED_DOMAIN_REFERENCES`). Contrôle avec Perl : les 133 clés relevées par la
     relecture y sont, et les 5 autres diffèrent aussi chez DO entre messe et office. Aucune ne sert au
     calendrier général de 1960 : propres locaux (`Urbis`, `Bavaria`, `Neerlandia`, `aliquibus
     locis`), fichiers d'autres versions (`Sancti/10-DP`, `Quad5-6-Septem`, `12-09-da`, `10-31v`,
     `Tempora/Epi1-0g`…), un fichier que rien ne cite dans la copie (`Tempora/XPRex`) et l'office
     votif `Commune/Votiva/V4 [Oratio]` (choisi par l'utilisateur, horascommon.pl l. 1879-1903). En
     français : 2 sections
     (`Tempora/Quad2-0t [Officium]`, `[Oratio]`, fichier de 1570).
   - **Limites** (**vérifié**, écrites dans `docs/modele-de-donnees.md` et dans la dette de
     `CLAUDE.md`) : 373 sections de 61 fichiers que seule la messe hérite (`Introitus`, `Secreta`…) ne
     sont pas en base, la base n'ayant de ces fichiers que la vue de l'office ; 1 217 sections que seul
     l'office hérite gardent le texte de l'office, que la messe n'a pas ; 5 `[Rank]` propres prennent
     leur titre d'un `[Officium]` hérité qui diffère selon le domaine. Au commit épinglé : aucun parent
     différent selon le domaine, aucune variante. Les fichiers touchés sont des mêmes genres (plus
     `Tempora/Quad5-5Feriarc`, que rien ne cite non plus) : hors du calendrier général de 1960 et de
     la phase 2 (section 1.2).
   - Conséquence pour P09 et P13 : le moteur résout « @Parent:Section » dans le domaine du lecteur,
     aussi dans les en-têtes (`[Rule]`, `[Name]`, `[Rank]`, `[Officium]`) ; après la résolution de
     `[Officium]`, il réapplique le titre au premier champ de `[Rank]`, comme DO (« Safeguard [Rank] »,
     SetupString.pl l. 845-848). Cela corrige 4 des 5 `[Rank]` ci-dessus ; pas
     `aliquibus locis/Quad4-5-SanguisDNJC`, dont la messe n'a pas d'`[Officium]`.
3. **Parenthèse échappée** (lot P04). DO écrit `~(` pour une parenthèse qui n'est pas une condition
   (exemple : `missa/Latin/Tempora/Quad6-6.txt` l. 436, 450, 454). Dans un texte dépendant du jour, le
   constructeur garde `~(` ; la passe des conditions du moteur (`processConditionalLines`) ôte le
   « ~ » et rend `(`. `text/escapes.ts` sert au constructeur (point suivant).
   - **Fait au lot P04** (10 décembre 2026), avec un écart de forme. Une section gardée brute garde
     déjà ses « ~ » d'origine. Le défaut touche une section déjà traitée pour 1960 (« ~ » ôté) que
     rend dépendante du jour un renvoi gardé : le constructeur y remet un « ~ » devant chaque ligne
     que les conditions changeraient (`escapeFixedText`, `text/escapes.ts`), jamais dans un
     `__preamble`. Le moteur n'a pas d'étape à lui : `processConditionalLines` ôte ce « ~ », une
     seule fois, comme `process_conditional_lines` (SetupString.pl l. 464). Une étape de plus ôterait
     le second « ~ » d'une ligne « ~~ ».
   - **Mesuré** (**vérifié**) : 3 lignes, toutes dans `missa/Tempora/Quad6-6 [Prelude]` ; sans elles,
     la passe du moteur ôtait 5 lignes sur 622 (les 3 parenthèses et 2 prières) ; avec, aucune.

Effets du lot P04, mesurés le 10 décembre 2026 (attendu : environ 3 textes, 2 clés) :

- 25 textes changés face à `public-phase-1.sqlite` : les 24 renvois de domaine (23 deviennent
  dépendant du contexte ; `C12N [Special Completorium]` l'était déjà) et `Quad6-6 [Prelude]` ;
  0 `missing`, 0 `added`, calendrier identique ;
- 23 clés passent de `identical` à `day-dependent` dans `tools/reference/expected-counts.json`
  (propres et communs : 30 984 → 30 961, 220 → 243 ; textes de Vigilia 246 → 269) ;
- base privée face à `prive-phase-1.sqlite` : les mêmes 25 latins, 0 français ;
- empreintes : publique `sha256:042250aa…`, privée `sha256:4270f8a2…` ; 327 textes latins dépendant
  du jour (304 avant).

Après la relecture de P04 (héritage de domaine, mesuré le 10 décembre 2026, **vérifié**) :

- 138 textes changés face à la base d'avant la relecture (copie, empreinte `042250aa…`), tous de fixes
  à dépendant du contexte ; 0 `missing`, 0 `added`, calendrier identique. Base privée : 140 (138
  latins, 2 français) ;
- face à `public-phase-1.sqlite` : 163 textes (25 + 138) ; base privée : 165 (163 latins, 2 français) ;
- 138 clés de plus passent de `identical` à `day-dependent` dans `expected-counts.json` (propres et
  communs : 30 961 → 30 823, 243 → 381 ; textes de Vigilia 269 → 407) ; aucun autre nombre ne change ;
- empreintes : publique `sha256:07b7dc18…`, privée `sha256:de6664db…` ; 465 textes latins dépendant du
  jour, 55 français (53 avant) ; copies `public-p04.sqlite` et `prive-p04.sqlite` refaites après la
  relecture (référence de P06).

### 4.6 Droits

Réponses du propriétaire du 4 décembre 2026 (section « Décisions du propriétaire ») :

- R1. `Tabulae/Tempora/Generale.txt` en base : `content/sources/do-latin.json` couvre aussi ce fichier,
  avec le même statut (`licence_ouverte` pendant le développement, ADR 0006). Le lot P06 étend le champ
  `edition` de la fiche ; `verifier-droits` contrôle la table.
- R2. Code de DO porté en TypeScript (beaucoup plus qu'en phase 1) : accepté, avec la pratique de la
  phase 1. Avis MIT en tête de chaque fichier porté ; une ligne par fichier dans
  `THIRD_PARTY_LICENSES.md`.
- R3. Transcription de l'OCC (128 cases) en données de test : depuis les images de l'aide de DO
  (`Occurrence table 1960.jpg` et `.gif`). Le fichier de test note cette provenance (chemin dans la
  copie, commit de DO, date de la transcription) et porte la marque « à vérifier ». La provenance des
  images elles-mêmes reste inconnue.

Sans changement :

- Tables `Transfer` et code Perl de DO : lus par l'oracle seulement, comme en phase 1 ; rien n'entre
  dans la base ni dans Git.
- Règles du Code : paraphrasées en français, avec leur numéro ; jamais recopiées. Numéros « à
  vérifier » (section « Sigles »).
- Rien n'est téléchargé : tout est déjà dans la copie partielle (`/web/www/Tabulae/`,
  `/web/cgi-bin/…`, `/web/www/horas/Help/Rubrics/`, **vérifié**).

## 5. Préséance et calendrier

### 5.1 Dates

- Ports de `Date` : `geteaster` (oracle seulement depuis la correction de P07, plus bas), `getadvent`,
  `getweek`, `monthday`, `get_sday`, `leapyear`, `day_of_week`. Lettre dominicale pour le choix des
  règles de transfert.
- Clé `temporal` comparée : semaine et jour (`Pent19-3`). À la messe, les dimanches après l'Épiphanie
  reportés s'appellent `PentEpiN-0`.
- Année bissextile : la clé du sanctoral suit `get_sday` (24 février doublé ; S. Matthias le 25).
- Domaine de dates accepté : 1583-4099 (calendrier grégorien). La comparaison ne couvre que 2020-2050.

Fait au lot P07 (10 décembre 2026), règles dans `docs/calendrier.md` (« Règles écrites ») :

- `dates/` : `civil-date.ts` (`CivilDate`, `parseCivilDate`, `computeDayOfWeek`…), `computus.ts`
  (`computeEasterDate`, `computeFirstAdventSunday`, `computeDominicalLetters`), `liturgical-week.ts`
  (`computeLiturgicalWeek`, `computeTemporalKey`), `month-week.ts` (`computeMonthWeek`),
  `sanctoral-day.ts` (`computeSanctoralKey`). Le paramètre « lendemain » de `getweek` et `monthday`
  n'est pas porté (concurrence, phase 5).
- Clé `temporal` : nom du jour après `occurrence` (`hc` l. 906 : en janvier avant le 14, `Nat<jour>`
  sans zéro), puis jour de la semaine, sauf pour un nom en `Nat` (forme de `$tday`, `hc` l. 141). Le
  fichier du temporal garde le nom de `getweek` (`Tempora/Nat02`).
- Lettres dominicales : deux en année bissextile (`beforeLeapDay`, `afterLeapDay`), en majuscules ; DO
  ne garde que la seconde, et lit du 1er janvier au 24 février réel (clés jusqu'à `02-23`, et
  `02-29`) dans la table de la lettre suivante (`Dir` l. 61-67 et 140-161).
- Clé `temporal` comparée (office et messe) : 0 écart sur 11 323 jours et 11 592 messes.
- Corrections de la relecture adverse de P07 (10 décembre 2026) :
  - Pâques : `geteaster` n'est plus porté. DO le dit tiré du module CPAN Date::Easter 1.22, de licence
    non vérifiée ; R2 ne couvre que le code de DO. Le moteur calcule Pâques par l'algorithme
    « anonyme » grégorien (1876), écrit pour Vigilia ; `geteaster` reste l'oracle (mêmes dates de 1583
    à 4099, vérifié). Décision technique, sans question de droits au propriétaire.
  - Semaines omises en octobre et en novembre (`monthday`, `Date` l. 230-244) : question nouvelle,
    entrée `monthWeeksOctoberNovember` du registre (phase 5, `pending`, réglage `do`). DO s'écarte
    d'une lecture littérale des CR n. 19 et 225 sur 889 jours de 2020-2050. `computeMonthWeek` rend
    les deux options ; le point de décision se branche en phase 5. Il couvre les leçons de Matines et
    les deux titres : `officestring` ajoute la semaine et le mois à la ligne de rang de l'office comme
    de la messe (`SS` l. 909 ; gagnant lu dans `precedence`, `hc` l. 1763, commun aux deux domaines),
    d'où 276 jours de titre changé dans chaque domaine en 2020-2050 (seconde relecture de P07).
  - `computeDayOfYear` refuse une date inexistante ou hors du domaine, comme les autres fonctions.

### 5.2 Transferts

Option A de [calendrier.md](../calendrier.md) retenue : les transferts sont calculés par des règles
citées ; les 70 tables de DO servent d'oracle (`tools/reference`). Contrôle : 70 tables reproduites sur
70, sous la politique `divinum-officium` (les tables sont celles de DO ; une décision réglée autrement
que `do` peut changer un transfert, T17 par exemple).

| # | Cas | DO | Règle lue | Années 2020-2050 |
|---|---|---|---|---|
| T1 | Saint Nom : dimanche du 2 au 5 janvier, sinon le 2 | `Transfer/a`-`g` l. 2 | CR n. 17a | toutes |
| T2 | Christ-Roi, dernier dimanche d'octobre | `a`-`g` (`10-DUr`) | CR n. 17d | toutes |
| T3 | Dimanche dans l'octave de Noël ; rien si Noël est un dimanche | `a`, `c`-`g` (`Nat1-0`, `Nat1-0a`) | CR n. 69 | sauf lettre b |
| T4 | Vigile de Noël un dimanche | `a` l. 34 (`12-24s`) | CR n. 30a | 2023, 2028, 2034, 2045 |
| T5 | Vigile de IIe classe un dimanche : omise | `f` l. 11, `b` l. 27 ; et code (`hc` l. 373-375) | CR n. 33 | plusieurs |
| T6 | S. Laurent un dimanche : vigile du 9 omise | `e` l. 21 (`08-09cc`) | CR n. 16, 33 | 2025, 2031, 2036, 2042 |
| T7 | Fête du Seigneur de IIe classe un dimanche : la commémoraison de IIIe classe tombe | `a` l. 20, `e` l. 42 | CR n. 16a, 111b (lecture **supposée**) | 6 août : 2023, 2028, 2034, 2045 ; 9 novembre : 2025, 2031, 2036, 2042 |
| T8 | 16 juillet un samedi : office de la Vierge (`07-16sab`) | `b` l. 19 | non trouvée | 2022, 2033, 2039, 2044, 2050 |
| T9 | Défunts un dimanche : lundi 3 novembre | `e` l. 34, 38 | CR n. 16b, 91 (n° 8), 96b | 2025, 2031, 2036, 2042 |
| T10 | Purification un dimanche de Septuagésime à Quinquagésime | `323` l. 10, `330` l. 5, `406` l. 5 | CR n. 16a | 2042, 2048 |
| T11 | Annonciation empêchée | `322`-`331`, `401`, `408`, `415`, `422` | CR n. 96, 96a | 2024, 2027, 2029, 2032, 2035, 2040, 2043, 2046 |
| T12 | S. Joseph empêché | `322`-`326`, `402`, `409`, `416`, `423` | CR n. 96-98 | 2023, 2028, 2034, 2035, 2045, 2046 |
| T13 | S. Joseph artisan empêché (Ascension, Quasimodo, octave de Pâques) | `323` l. 34, `424` l. 6, `425` l. 4 | CR n. 96 | **2038 seulement** |
| T14 | Nativité de S. Jean-Baptiste sous le Sacré-Cœur ou la Fête-Dieu : le 25, vigile omise | `417` l. 16-18, `425` l. 27-30 | CR n. 96, 97, 33 | 2022, 2033, 2038, 2044 |
| T15 | Ss. Pierre et Paul sous le Sacré-Cœur : le 30, vigile omise | `422` l. 28-30 | CR n. 96, 97, 33 | aucune |
| T16 | Précieux Sang sous le Sacré-Cœur : le 4 juillet | `424` l. 31 | CR n. 96 | aucune |
| T17 | Dimanche des Missions : `Commune/Propaganda` à la place du sanctoral du 20, dit en mémoire (le dimanche gagne) | `f` l. 22 seulement | aucune | 2024, 2030, 2041, 2047 |

Points fixés :

- Un 1er mai un dimanche (2022, 2033, 2039, 2044, 2050) garde S. Joseph artisan, **sans transfert**.
  Ces années, le 16 juillet est un samedi (T8).
- `11-02oct` (`e.txt` l. 34) : effet nul, non reproduit, noté (`isDoOnly`). Le moteur écrit `X-X`
  (même effet) ; le contrôle des tables tient l'équivalence (lot P09).
- Clés `C…` des tables de Pâques (`327.txt` l. 27-28) : anniversaire du couronnement, lu par
  `check_coronatio`, pas par `occurrence`. Hors du contrôle des tables ; lot P12 (fait :
  `src/mass/coronation.ts`, [messe.md](../messe.md), « Couronnement »).
- La ligne `X/X` d'une vigile omise parce que sa fête est transférée (T14, T15 ; n. 33) a sa propre
  règle, `transfer.transferred-feast-vigil-omitted` : son jour est celui de la vigile, pas celui où
  la fête arrive (relecture de P09).
- Une valeur de transfert remplace les commémoraisons du jour d'arrivée
  (`transferArrivalDayCommemorations`). Décision consultée quand le calendrier du jour n'est pas vide
  et que la valeur est une fête (T11 à T16) : 9 jours en 2020-2050. Le registre comptait aussi
  2035-04-02 et 2046-04-02 pour la seule Annonciation : corrigé au lot P09 (10 décembre 2026).
- `annunciationAndJosephAfterEaster` n'est consultée que là où ses deux options diffèrent : 8 jours,
  les 2 et 3 avril (fête placée) et les 19 et 25 mars (jour d'arrivée noté par l'explication) de 2035 et
  2046. Relecture de P09 : le lot ne la consultait que les 2 et 3 avril, et l'explication des 19 et
  25 mars donnait le jour de l'option `do` sous toute option ; registre corrigé (`appliesOn`,
  `disagreesOn`).
- T17 est l'option `do` de `missionSundayCollect` (seulement quand le 20 octobre est un dimanche). Le
  réglage courant de cette décision est `sub-unica` (lecture écrite, provisoire). Sous cette option
  (écrit au lot P09, [calendrier.md](../calendrier.md), « Dimanche des Missions sous `sub-unica` ») :
  pas de T17, le sanctoral du 20 reste S. Jean de Kenty (IIIe classe) ; le dimanche de IIe classe
  l'emporte et n'admet que la mémoire d'une fête de IIe classe (CR n. 111b) : pas de mémoire. La
  règle écrite ne se tait pas : pas d'entrée nouvelle. La décision est consultée chaque dimanche des
  Missions (31 jours), car son option change aussi l'oraison de la Propagation (lot P11).

### 5.3 Temporal, substitutions, fichiers spéciaux

- Temporal : `hc` l. 136-199, puis `temporalSubstitutions`.
- `resolveTempNat` (`web/cgi-bin/horas/specmatins.pl`, l. 1720-1724, leçons de Matines du 29 décembre
  au 5 janvier) lit aussi la table de `Generale.txt`, mais avec une clé `Tempora/NatJJ.txt` (avec
  « .txt »). Aucune clé du fichier ne finit par « .txt » (vérifié au commit épinglé, et par
  `test-oracle/temporal-substitutions.test.ts`) : en pratique, DO n'y trouve jamais rien. Le lot qui
  portera cette fonction n'y applique donc pas `temporalSubstitutions`.
- Fichiers nommés par le code de DO (`Nat2-0`, `10-DUr`, `12-24s`, `Epi1-0a`, `Pent01-0a`, `10-DUP`,
  `Commune/Propaganda`…) : constantes de `special-files.ts`, chacune avec sa ligne de DO. Un test avec
  base vérifie qu'ils existent.
- Effets d'`officestring` (SS l. 860-917) : féries de l'Avent à 4.9, suffixe « semaine mois » des
  titres, versement des sections `093-x`. Ils valent aussi pour les commémoraisons.
- Lot P09 (10 décembre 2026) : en-têtes lus dans le domaine de `setupstring_layers` (`SS`
  l. 551-576), renvois d'une ligne suivis depuis le domaine du lecteur ; temporal (`hc` l. 136-199) ;
  sanctoral jusqu'à la lecture et aux octaves ôtées en Carême (`hc` l. 201-267), les retraits de
  l'occurrence (l. 364-405) au lot P10. Bornes des temps (CR n. 71-77) écrites dans
  [calendrier.md](../calendrier.md) avant le code. Contrôle informatif sur 2020-2050 (office et
  messe) : ligne de rang du gagnant de l'oracle égale à celle du candidat du moteur, sauf les dix
  samedis 16 juillet (T8), où l'oracle montre le rang de l'office du samedi (`hc` l. 1869, lot P10).

### 5.4 Branches de l'occurrence

Jours de 2020-2050 où la branche joue (office, Laudes ; **vérifié**). Chaque branche est une fonction
de moins de 40 lignes, avec son `RuleId`.

| `RuleId` | DO | Effet | Jours | Règles |
|---|---|---|---|---|
| `occurrence.c1-sanctoral-under-major-temporal` | `hc` l. 365 | temporal ≥ 6, saint < 6 : saint ôté | 1 043 | CR n. 15, 23, 30, 95, 108, 111a |
| `occurrence.c2-pre-1960-octaves` | l. 366-371 | règle d'avant 1960 | couverte par c1 | `isDoOnly` |
| `occurrence.c3-vigil-on-sunday` | l. 373-375 | vigile un dimanche (sauf décembre) | 10 | CR n. 33 |
| `occurrence.c4-octave-day-outside-christmas` | l. 376 | « infra octavam » hors Noël | 4 (`11-02oct`) | CR n. 64 |
| `occurrence.c5-sanctoral-on-sunday` | l. 379-381 | dimanche : saint ôté selon les rangs | 1 376 | CR n. 15, 16, 33, 111b |
| `occurrence.b1-temporal-under-major-feast` | l. 391-395 | saint ≥ 6, temporal < 6 : temporal ôté (sauf 2.1, 3.9, 4.9, dimanche) | 320 | CR n. 26, 108, 111a |
| `occurrence.b2-sunday-under-lords-feast` | l. 396-400 | dimanche ≤ 5 sous une fête du Seigneur ≥ 5 | 52 | CR n. 16a, 17, 112b ; TAB note 1 |
| `occurrence.saturday-of-our-lady` | l. 423-443 | samedi, tout < 1.4 : `C10x`, rang 1.3 | 359 | CR n. 78 |
| `occurrence.christmas-octave-sunday` | l. 457-463 | dimanche 29-31 décembre : saint remplacé par un fichier vide | 12 | CR n. 69, 108c, 111b, 112c |
| `occurrence.advent-lent-lowering` | l. 464-468 | saint > 6, semaine `Adv`, `Quadp` ou `Quad` (Avent, Septuagésime à Pâques), sauf `12-24` et règle `Patronus` → 6.01 | 31 (messe : 54) | CR n. 15 |
| `occurrence.temporal-by-default` | l. 478-483 | pas de saint, saint ≤ 1.1, ou temporal déjà « Sanctæ Mariæ Sabbato » (office de la Vierge le samedi) | 5 216 | CR n. 78 ; VAR n. 4-5 |
| `occurrence.saint-above-temporal` | l. 484-485 | saint > temporal | 5 487 | CR n. 91 |
| `occurrence.sunday-yields-to-feast` | l. 486-493 | dimanche ≤ 5 ; saint ≥ 6, ou ≥ 5 fête du Seigneur | 0 | CR n. 16a, 17, 91 |
| `occurrence.immaculate-on-advent-sunday` | l. 494-496 | Immaculée un dimanche de l'Avent | 4 | CR n. 15 |
| `occurrence.temporal-not-outranked` | l. 497-498, 512-514 (les deux « sinon ») | saint ≤ temporal, hors des cas précédents : temporal | 616 | CR n. 91 |
| `occurrence.temporal-commemoration` | l. 516-548 | mémoire du temporal sous un saint | 499 | CR n. 26, 111, 112a |
| `occurrence.laudes-only-heading` | l. 547-548 | « ad Laudes tantum » (Quatre-Temps de septembre) | 13 | phase 5 |
| `commemorations.climit1960` | l. 1993-2018 | filtre des mémoires du sanctoral | 1 714 | CR n. 108b, 111a-b, 112d |
| `precedence.tempora-none` | l. 1790-1793 | `12-24`, `12-24s` : aucune mémoire | 31 | CR n. 30a |
| `precedence.no-sunday-commemoratio` | l. 1799-1802 | règle `No Sunday commemoratio` : aucune mémoire | 31 | CR n. 17b ; VAR n. 24 |
| `precedence.lords-feast-pair` | l. 1808-1813 | fête du Seigneur contre fête du Seigneur | 0 | CR n. 112a |
| `precedence.june-28-on-sunday` | l. 1815-1820 | mémoire de `06-28` un dimanche | 0 | CR n. 33 |
| `precedence.mass-variants` | l. 1757-1760 | `m1`-`m3`, `Quad6-4rm1`-`2` | 31 × 3 (Jeudi saint, Défunts, Noël ; corrigé le 23 décembre 2026) | `isDoOnly` |
| `precedence.epiphany-week-commune` | l. 1766-1777 | messe, féries qui suivent le Ier dimanche après l'Épiphanie, avant le 13 janvier (semaine `Epi1`, fichier `01-xx` avec xx < 13, pas un dimanche) : commun `Epi1-0a`. Avant ce dimanche, messe de l'Épiphanie | — | VAR n. 23 |

Les lignes de `hc` de ce tableau viennent de la lecture du 4 décembre ; chaque lot les relit avant de
porter. La colonne « Effet » de trois lignes (b1, `advent-lent-lowering`, `temporal-by-default`) a été
relue dans la copie le 10 décembre 2026 (relecture de P08 : `hc` l. 392-394, 464, 478-483 ; `Date`
l. 54-56 pour `Quadp`) : description de DO, aucune rubrique tranchée.

`occurrence.temporal-not-outranked` (anciennement `temporal-on-tie`, renommée à la seconde relecture de
P08, avant qu'un lot ne l'émette) : la comparaison de la l. 484 est stricte (`$srank[2] > $trank[2]`).
Le temporal gagne donc aussi quand le saint a un rang inférieur, pas seulement à égalité. Les 616 jours
réunissent les deux « sinon » qui donnent le temporal (sonde de `hc` du lot P00,
`S/understand/scripts/t4/patch-horascommon.mjs`, sortie relue le 10 décembre 2026, **vérifié**) :

- l. 497-498 (temporal dont le titre a « Dominica », `$dayname[0]` hors de `Nat1`, l. 486 ; en 1960,
  saint qui n'est ni de Ire classe, ni fête du Seigneur de rang 5 ou plus, ni l'Immaculée) : 83 jours,
  tous à égalité. 69 dimanches de rang 5 contre une fête de rang 5 ; 14 dimanches dans l'octave de
  Noël (`Nat1-0`, 5.4) contre S. Étienne, S. Jean ou les Saints Innocents (5.4) ;
- l. 512-514 (dernier cas) : 533 jours. 529 jours de semaine où le saint a un rang inférieur ; 4
  égalités un dimanche dont le titre n'a pas « Dominica » (Sainte Famille contre le Baptême, 5 contre
  5, les 13 janvier 2030, 2036, 2041 et 2047).

Description de DO, aucune rubrique tranchée.

Lot P10 (10 décembre 2026) : branches portées dans `packages/liturgy-engine/src/precedence/` (une
fonction par branche, moins de 40 lignes, `RuleId` du tableau), avec quatre règles de plus :
`occurrence.saturday-of-our-lady-impeded` (samedi empêché, 4 jours), `occurrence.epiphany-octave-day-lowered`
(`hc` l. 470-473, propre à DO), `occurrence.advent-vigil-mass` (`hc` l. 508-511, propre à DO) et
`occurrence.ascension-vigil-mass-tie` (décision `ascensionVigilMassRank`). Les nombres du moteur
diffèrent de la colonne « Jours » pour c1 (622), c4 (0) et c5 (818) : DO n'a qu'une branche pour c1 à
c5, que le moteur note dans la première sous-condition vraie, et jamais quand elle ne change rien (ni
saint ni commémoraison) ; c4 vaut 0 car le moteur écrit `X-X` au 2 novembre au lieu de `11-02oct`
(T9, section 5.2), que c5 ôte (c5 compte donc ces 4 jours). Les autres nombres sont ceux du tableau.

Relecture de P10 (10 décembre 2026) :

- garde des retraits (`hc` l. 239) : `$tempTransfer` est la ligne de transfert indexée par le jour du
  temporal, à défaut son remplacement de `Generale.txt` (l. 146-148) ; aucune table du calendrier
  général n'a de clé du temporal. Le moteur lisait la ligne de transfert du jour civil : il notait c5
  les dimanches 23 juin 2030, 2041 et 2047 (vigile omise `X-X` et `Pent02-0r`), où DO n'entre pas
  dans le bloc. Gagnant inchangé ; c5 passe de 821 à 818 (messe : de 817 à 814) ;
- trois règles à part, parce que le modèle de la branche contredisait l'issue d'une décision :
  `occurrence.c5-holy-name-saint-kept` (`holyNameSundayJanuary5Commemoration`, option
  `commemorate`), `occurrence.b2-sunday-kept` (`lordsFeastsList`, marque fausse),
  `occurrence.saturday-of-our-lady-january-12` (`saturdayJanuary12Office`, option
  `saturday-office`, 4 jours sous `current`). Les tests contrôlent qu'aucune étape ne contredit son
  modèle (tests sans base, et 2020-2050 sous trois réglages avec la base) ;
- numéros du Code (« à vérifier ») dans la TSDoc de chaque fonction de branche (section 3.7).

Second tour de la relecture de P10 (10 décembre 2026) :

- garde des retraits : la clause du fichier latin d'avant l'octave ôtée en Carême (`hc` l. 239 lit
  `$sfile` avant le bloc des l. 253-267) n'avait aucun test, et aucun jour de 2020-2050 ne l'exerce.
  Test sans base ajouté (jeudi saint fictif : octave latine ôtée, commémoraison suivante sans fichier
  latin ; et le cas contraire) ; la mutation qui ôte la clause fait échouer ce test ;
- `saturdayOfficeClass` est consultée chaque fois que la classe vient de la branche du commun C10 de
  `rankname` (`hc` l. 2095-2096), donc aussi les samedis 16 juillet (`07-16sab`, T8), où DO donne
  le même libellé par la même branche. `appliesOn` : 359 → 364 jours ;
- TSDoc : numéros du Code des branches de `rankname` (`readRankBranch`, `readOtherBranch`,
  `decideSaturdayOfficeClass`) ; test « Festum Domini » du gagnant à la l. 492 (non 488) ; lignes
  de T3 pour 1960 (`c.txt` à `g.txt` et `a.txt`, du 26 au 31 décembre) ;
- lignes du bloc du sanctoral (`hc` l. 201-292) et de la découpe de [Rank] relues dans la copie : les
  citations du lot P09 (`sanctoral.ts`, catalogue des règles, `rank-line.ts`, tests, `calendrier.md`,
  `THIRD_PARTY_LICENSES.md`) et celle de `occurrence.ts` étaient décalées d'une à trois lignes
  (octaves ôtées en Carême : l. 253-267, non 251-266 ; S. Matthias : 233-237 ; lecture : 239-251 ;
  découpe : 189 et 246) ; corrigées ;
- tests de bornes ajoutés : 28 décembre un dimanche (branche de l'octave de Noël non jouée),
  égalité à 4.9 et à 6 de la vigile de l'Ascension à la messe (décision non consultée).

`occurrence.temporal-commemoration`, `commemorations.climit1960`, `precedence.lords-feast-pair` et
`precedence.june-28-on-sunday` : faits au lot P11 (section 6.1) ; `occurrence.laudes-only-heading`
en phase 5 ; `precedence.mass-variants` et `precedence.epiphany-week-commune` au lot P12 (faits :
`src/mass/mass-formularies.ts`). Gagnant, numéro et libellé de la classe de l'office
identiques à l'oracle les 11 323 jours (**vérifié**, `liturgie:comparer -- --check`).

### 5.5 Rangs par domaine

- Jour : rangs `horas`. Messe, option `do` de `massPrecedenceRanks` : rangs `missa`, repli `horas`.
- Un seul gagnant change chez DO en 2020-2050 : 2049-03-09 (Ste Françoise Romaine gagne la messe, la
  férie de Carême l'office).
- Réglage courant de `massPrecedenceRanks` : `office-ranks` (lecture écrite, provisoire, à valider) :
  la messe suit les rangs de l'office. Le 2049-03-09, la messe de Vigilia est donc celle de la férie ;
  l'écart avec DO est attribué à la décision. Sous la politique `divinum-officium`, le moteur rend le
  gagnant de DO.
- Quand les deux gagnants diffèrent, `day` le dit (« la messe suit un autre formulaire »).

### 5.6 Tableau n. 91 : étiquettes, invariant, inversions latentes

- Chaque gagnant reçoit son numéro du tableau (1 à 28) dans l'explication. Ce numéro ne décide rien.
- Test avec base : pour toutes les paires de célébrations qui peuvent se rencontrer (35 dates de Pâques
  × année bissextile ou non : 70 combinaisons, recherchées sur 1583-4099), l'ordre de DO doit suivre
  n. 91, sauf les inversions de `LATENT_INVERSIONS`. Une inversion nouvelle fait échouer.
  Fait au lot P10 (`packages/liturgy-cli/test-content/precedence-invariant.test.ts`, office et
  messe) : **69 combinaisons**, car Pâques le 24 avril n'arrive jamais une année bissextile de 1583 à
  4099 (comput du moteur, **vérifié**). Écarts, tous attribués : samedis 12 janvier
  (`saturdayJanuary12Office`) ; messe de `Quad1-2` contre une fête de IIIe classe
  (`massPrecedenceRanks`, section 5.5) ; messe de la vigile de l'Ascension à égalité (n° 7, années types
  2067, 2079, 2140, 2152). Paires IVe × IVe : seulement les féries du 7 au 12 janvier, gagnantes. Le
  rattachement des candidats aux numéros est **supposé** (motifs sur les fichiers, titre, rang).
  Depuis la relecture de P10, un perdant ôté par un retrait (c1 à c5, b1, b2) est confronté d'après
  son candidat du calendrier, d'avant les retraits : sans cela, ces paires échappaient au test
  (7 862 paires sur les années types, mesure de la relecture). Aucun écart de plus.
- Le test compare après le remplacement du dimanche dans l'octave de Noël, compte les samedis 12
  janvier, et ne tolère pas les jours T28 × S28 en bloc (section 15).
- Les 9 inversions connues :
  - n° 1 à 5 : impossibles (dates disjointes), le test le prouve sur 1583-4099 ;
  - n° 6 (Défunts contre dimanche) : réglée avant l'occurrence par le transfert T9 ;
  - n° 7 : vigile de l'Ascension à la messe (`missa` `Pasc5-3`, rang 5) contre une fête de IIe classe
    un 11 ou 31 mai ; 0 cas en 2020-2050 ; décision `ascensionVigilMassRank` (latente ; réglage
    courant `feast`, lecture écrite, provisoire) ;
  - n° 8 et 9 : sans effet sur le gagnant ; notées dans `docs/fidelite.md`.
- Test de l'OCC (128 cases), au lot P10 : le tableau est transcrit depuis les images de l'aide de DO
  (réponse R3, section 4.6), provenance notée, marqué « à vérifier ». Le test signale un désaccord sans
  rien décider. Fait au lot P10 (`packages/liturgy-cli/test-content/occurrence-table-1960.ts` et
  `occurrence-table.test.ts`) : aucune case illisible ; début de l'en-tête de la colonne 1 coupé dans
  les deux images, signalé au propriétaire. Sur 2020-2050, à l'office, 29 cases rencontrées ; le côté
  gagnant de DO suit la case sauf trois exceptions que l'image n'a pas (fêtes du Seigneur de IIe classe
  un dimanche de IIe classe, 17 jours ; Immaculée un dimanche de l'Avent, 4 ; 13 janvier un dimanche,
  case 0, 4). La légende de l'image ne définit que les codes 1 à 9 : le sens du code 0 (« pas
  d'occurrence prévue ») est **supposé**.

### 5.7 Classe

- `rankname` (`hc` l. 2039) avec les libellés de `Psalterium/Comment` `[Festa]` (variante 1960).
- La classe se compare au libellé de DO tel quel.
- Classe affichée de l'office du samedi : décision `saturdayOfficeClass` (affichage), consultée dans
  la branche du commun C10 de `rankname` (`hc` l. 2095-2096) : office posé par l'occurrence, et
  `07-16sab` (T8) depuis le second tour de la relecture de P10 ; 364 jours en 2020-2050.
- Fait au lot P10 : numéro de classe tiré de l'index du libellé dans `[Festa]`, égal à la classe du
  libellé chaque jour des années types (test avec base) ; libellé identique à l'oracle les 11 323 jours.

### 5.8 Fête `01-00`

Le moteur place le Saint Nom comme DO (T1) et ignore la ligne `01-00` de `calendar_entries` en 1960.
Décision `holyNamePlacement`, liée à la question déjà ouverte sur `01-00` : la lecture écrite (CR n. 17a)
donne la même issue que DO ; elle reste à valider par le propriétaire.

## 6. Commémoraisons et messe

Les sections 6.1 à 6.5 décrivent d'abord ce que fait DO : c'est l'option `do` de chaque décision, que
le moteur reproduit sous la politique `divinum-officium`. Sous `current`, les décisions réglées sur
leur lecture écrite s'en écartent (liste en 7.6) ; chaque lot écrit la règle de l'autre option dans
[calendrier.md](../calendrier.md) ou `docs/messe.md` avant de la coder.

### 6.1 Laudes

- `climit1960` (`hc` l. 1993-2018) filtre les mémoires du sanctoral.
- Clés de l'office : 10000 − rang × 1000 + indice.
- Limite (`or` l. 591-601) : si le gagnant est ≥ 5, ou une férie ≥ 4, seule la première clé reste.

Précision du lot P11 (10 décembre 2026) : port de la fin d'`occurrence` (`hc` l. 534-550, 670-778 :
`@commemoentries`, `$commemoratio`), de `climit1960`, d'`oratio` et de `getcommemoratio` (`or`
l. 248-625, 651-889 ; titres de `getrefs`, l. 954-1146) ; `computePrecedence` rend la liste finale
(`commemorations`, `retainedCommemoration`, `temporalCommemoration`), et `computeLaudesCommemorations`
les mémoires dites. Détail, approximations (**supposé** : sections jugées sur `sectionNames`, renvois
`@…:Oratio` réduits à leur titre) et mesures : [calendrier.md](../calendrier.md), « Commémoraisons (lot
P11) ». Clé `horas.laudesCommemorations` identique à l'oracle les 11 323 jours (**vérifié**,
`liturgie:comparer -- --check` ; 7 903 jours sans mémoire, 3 286 à une, 134 à deux).

### 6.2 Messe

- Ordre d'insertion : `commemoratio1`, `@commemoentries`, texte inclus du gagnant, Propagation, textes
  inclus des offices commémorés (rang < 5).
- Clés de `setcc` (`pr` l. 379-431) : dimanche 10, saint 30 + (8 − rang), octave 40, férie majeure 50,
  vigile 60, simple 80, Propagation 99 ; `Comkey=` les remplace ; tri en chaînes.
- Jour de IIe classe ou plus (ou férie ≥ 4) : la **première insérée** reste (`pr` l. 391-399), sauf du
  25 au 31 décembre (`nooctnat`, `hc` l. 2295). Plafond : 3 (`pr` l. 400).
- Oraison du couronnement : avant les commémoraisons, hors `setcc` (`pr` l. 249-255).

Précision du lot P11 (10 décembre 2026) : `computeMassCommemorations` (messe n, formulaire
`<gagnant>m<n>` s'il existe, `hc` l. 1756-1760) suit l'ordre d'insertion ci-dessus sans
`commemoratio1`, que DO ne pose qu'aux Vêpres hors de 1960 et aux offices votifs (`hc` l. 1795-1797,
1896) ; Propagation seulement sous l'option `do` de `missionSundayCollect` (issue
`collect: 'commemoration'`) ; grandes litanies par `rogationsGreaterLitanies` (sous `privileged` :
mémoire seule en IIe classe, sinon en tête, ordre **supposé**). Points de décision `seasonCommemoration`,
`commemorationOrder` (deux candidates au moins), `massCommemorationLimitChoice`,
`commemorationCountLowerClasses` : `src/commemorations/commemoration-order.ts`. Relecture de P11 :
la dispense du 25 au 31 décembre (`nooctnat`) n'est gardée que sous l'option `do` de
`massCommemorationLimitChoice` ; l'option écrite `first-by-order` limite aussi l'octave (n. 111c ne
l'excepte pas ; n. 109 absent de la traduction, à vérifier), point écrit au registre et soumis au
propriétaire avec la décision ; aucun jour de 2020-2050 n'y a deux mémoires candidates. Clé
`missa.commemorations` identique à l'oracle les 11 592 messes (**vérifié**), numéros de messe
empruntés (section 8.3). Couronnement : lot P12 (fait ; section 6.3).

Second tour de la relecture de P11 : sous `precedence-table`, deux mémoires de même numéro de n. 91
gardent l'ordre des clés de DO, et ces clés diffèrent entre Laudes et la messe. Avec le plafond `two`,
les deux domaines omettent alors des mémoires différentes : 6 jours sur 1900-2300, tous des 14 avril,
vendredi de la Passion (1905, 1916, 2000, 2079, 2152, 2220), aucun en 2020-2050 (**mesuré**, script
jetable ; test avec base du 14 avril 2079). Laudes gardent `Sancti/04-14` et `Sancti/04-14t`, la messe
`Sancti/04-14` et les Sept Douleurs (`Tempora/Quad5-5Feria#Commemoratio`). Réglage gardé ; question
au propriétaire (« Points laissés au propriétaire » ; registre, notes de `commemorationOrder`).

### 6.3 Clés de la messe

| Clé | DO | Valeurs |
|---|---|---|
| `gloria` | `gloriflag` (`pr` l. 922-940) | oui, non ; aucun avec « Full text » (`null`, ni dit, ni omis) |
| `credo` | `Credo` (`pr` l. 983-1021) | oui, non ; aucun avec « Full text » |
| `isFullText` | règle « Full text » (`ordo.pl` l. 35-39) : seule la section `[Prelude]` du gagnant est affichée | oui (vendredi et samedi saints), non |
| `preface` | `prefatio` (`pr` l. 1088-1135), `Ordo/Prefationes.txt` | nom de section ; aucune avec « Full text » |
| `communicantes` | `communicantes` (`pr` l. 1161) ; si la règle du gagnant contient « Communicantes », `specials` (`pr` l. 43-48) prend la section `[Communicantes]` du gagnant | `C-common1962`, `C-Nat1962`…, `winner:Communicantes` (Jeudi saint, messe 2) |
| `hancIgitur` | `hancigitur` (`pr` l. 1186-1190), jamais appelé dans le cas `winner:Communicantes` (la section du gagnant va jusqu'à la consécration) | `H-Pent` (octaves de Pâques et de la Pentecôte, `Pasc0` et `Pasc7`), aucun, `winner:Communicantes` |
| `dismissal` | `itemissaest` (`pr` l. 1244) | `ite`, `ite-alleluia`, `requiescant`, `benedicamus` ; aucun avec « Full text » |
| `lastGospel` | `CheckUltimaEv` (`pr` l. 1212), crochet évalué par `specials` | `Initium` ; aucun si `no Ultima Evangelium` (Noël 3e messe, `Quad6-0r`, `Quad6-4rm2`) ou « Full text » |
| `coronatio` | `check_coronatio` (`Dir` l. 295-299), `pr` l. 249-255 : chaque 18 mai, sans test du jour (décision `papalCoronationAnniversary`) | oui, non |
| `color` | `liturgical_color` (`Main` l. 26-58) sur le titre du gagnant de la messe | couleur, après la correspondance de la section 6.5 |
| `commemorations` | section 6.2 | liste d'identifiants (section 8.4) ; vide avec « Full text » |

Ordre de DO (`ordo.pl` l. 16-69) : `specials` évalue d'abord les crochets « !*& » de `Ordo/Ordo.txt`
(`gloria`, `credo`, `lastGospel`), avec `$solemn = 1` du mercredi au samedi saints ; puis l'affichage
appelle chaque fonction « & » une fois, dans l'ordre du texte (collecte et commémoraisons, préface,
Communicantes, Hanc igitur, renvoi). Un second appel de `prefatio` change le texte : la première
ajoute « Prefatio=… » à `$rule` (l. 1101), la seconde ne lit plus les commémoraisons (l. 1094).
Branches relevées sans effet sur ces clés : `tools/reference/README.md`, « La messe suit l'Ordo ».

Précision du lot P12 (10 décembre 2026) : `planMass` (`src/mass/`, règles dans
[messe.md](../messe.md)) calcule le jour de la messe (point `massPrecedenceRanks`, consulté
seulement quand les gagnants de l'office et de la messe diffèrent d'origine : 1 jour en
2020-2050, le 9 mars 2049 ; sous `office-ranks`, gagnant de l'office imposé à l'occurrence de la
messe, `computeOccurrence(…, forcedWinner)`, règle `occurrence.office-ranks-for-mass`), les messes
du jour (`setmissanumber`, `massNumbersShown`), puis pour chaque messe son formulaire et les clés
ci-dessus, dans l'ordre de DO. Avec « Full text », ces clés sont nulles, Gloria et Credo compris depuis
le 23 décembre 2026 (plus bas). Couronnement : point `papalCoronationAnniversary`, consulté
seulement quand une option dit l'oraison (34 jours : chaque 18 mai, et le 19 mai 2023, 2034,
2045) ; réglage `configured` (`papalCoronation` des réglages : mois, jour ; omise sans réglage ;
29 février refusé). Nom du pape (second tour de la relecture de P12) : DO le lit dans
son réglage « Pope » (`missa.setup` l. 2, défaut « Leone,Leo » ; `Mi` l. 102-111) et le décline
(`replaceNpb`, `pr` l. 814-831 : « Leonem » dans l'oraison, « Leone » au canon) ; l'oracle tourne
sans ce réglage et rend « N. ». Le plan prend le nom du réglage `popeName` sous chaque option, « N. »
sans lui (le défaut « Leone » n'est pas repris ; écart noté dans [messe.md](../messe.md)) ; forme du
nom : deux formes saisies, aucune déclinaison (lot P13, section 6.4). Jour du renvoi d'un
anniversaire empêché : lecture (a), n. 450 à la lettre (premier jour suivant qui n'est pas aux
n° 1, 2, 3 ou 8), seule codée ; lecture (b),
n. 363b auquel n. 450 renvoie (premier jour suivant qui n'est pas de Ire classe), recommandée et
soumise au propriétaire (relecture de P12 ; registre, `papalCoronationAnniversary`). Elles
diffèrent dès qu'un jour qui suit l'empêchement est de Ire classe sans être aux n° 1, 2, 3 ou 8
(Triduum et Pâques, Pentecôte, Christ-Roi un 31 octobre, Sacré-Cœur la veille d'une fête de Ire
classe…) ; aucun cas en 2020-2050 sous les réglages par défaut. Sous (b), le renvoi peut aller
jusqu'à 13 jours (mesuré sur 1583-4099 : Jeudi saint 22 mars 2035, renvoi au 4 avril). Douze
points de décision branchés et testés dans les deux sens ; nombres mesurés au registre. Clés
`missa.winner`, `gloria`, `credo`, `isFullText`, `preface`, `communicantes`,
`hancIgitur`, `dismissal`, `lastGospel`, `coronatio` actives, et depuis la relecture de P12 les
quatre clés du formulaire (`massChoice`, `rankLine`, `rule`, `commune`, lues par la composition
du lot P13) : 0 écart dans la passe de fidélité (11 592 messes, **vérifié**) ; passe des réglages :
968 écarts (953 avant ces quatre clés), tous attribués. Le samedi de la
Vierge, la section `[Rule]` lue par DO finit par un saut de ligne : « ex C10… » y fait une ligne à
part (`applySaturdayCommune`, corrigé au lot P12, vu par l'oracle).

**Corrigé le 23 décembre 2026 : Gloria et Credo d'une messe « Full text ».** Le lot P12 les calculait, parce
que l'oracle les rendait. Le Samedi saint, `mass` disait donc « Gloria : non » et `--explain` « Gloria
omis », en citant CR n. 431 et 432, alors que n. 431c prescrit le Gloria à la messe de la Vigile pascale et
que `[Prelude]` le contient. La comparaison ne voyait rien : les deux côtés rendaient la même valeur.

- DO : `specials` évalue `gloriflag` et `Credo`, puis `ordo` jette ce qu'il a rendu (`ordo.pl`
  l. 35-39). Rien de cette réponse n'est montré : ce n'est pas un choix de DO à suivre.
- Moteur : `gloria`, `credo` et `coronation` à `null`, comme la préface ; ni étape, ni décision consultée.
  Seule la couleur reste calculée. `null` veut dire « rien n'en est dit », jamais « omis ».
- Oracle : `null` aussi, plutôt qu'une exception dans la comparaison, qui aurait gardé une valeur trompeuse
  dans la référence (section 8.2). `coronatio` ne change pas : elle ne dépend que de la date.
- Écarté : lire le Gloria dans le texte de `[Prelude]`. DO ne le fait pas, et le plan se calcule sans les textes.

### 6.4 Composition des propres

- `getitem` (`pr` l. 857-903) seulement : `GradualeP`, `Tractus` quand la semaine contient `Quad`,
  commun `ex` ou `vide`, repli du dimanche (`Epi1-0a`, `Pent01-0a`), `GradualeF`, alleluia.
- `getproprium` (`pr` l. 571) et `getfromcommune` (l. 627) sont définis mais jamais appelés par la
  messe (**vérifié**) : non portés.
- Oraisons :
  - `papal_prayer` (`hc` l. 2361) ; `replaceNdot` garde « N. » ;
  - *sub unica*, `delconclusio` (`pr` l. 765) ;
  - couronnement avant les commémoraisons ; Propagation ;
  - nom du pape (oraison du couronnement, accusatif ; canon, ablatif, « N.p » de `Ordo/Ordo.txt`
    l. 216) et de l'évêque (« N.b ») : DO lit ses réglages « Pope » et « Bishop » (`missa.setup`) et
    les décline par `replaceNpb` (`pr` l. 49-50, 814-831) ; réglé au lot P13 : formes données par les
    réglages `popeName` et `bishopName`, sans déclinaison ; l'oracle rend « N. » (réglages absents).
- Effets d'`officestring` (section 5.3), aussi pour les commémoraisons.
- `LectionesTemporum` (`pr` l. 943-975), Mandatum, « Full text ».
- Commun pascal (test `/C[123]/` sur le fichier le plus externe) : office seulement.
- Résolution des textes :
  - choix de la variante ([modele-de-donnees.md](../modele-de-donnees.md)) ;
  - `processConditionalLines` avec le contexte complet du jour ; jamais sur un `__preamble` ;
  - renvois gardés : `@Fichier:Section[:subs]`, nom du fichier le plus externe pour les renvois
    imbriqués, renvoi après une condition non ancré, renvois de domaine (section 4.5) ;
  - substitutions par `perl-substitution.ts` ;
  - `~(` rendu `(` après les conditions ;
  - jetons `$…` et `&…` gardés tels quels ; marque `⟦manquant …⟧` gardée.
- Les 3 causes d'écart des oraisons du prototype sont traitées : renvois de domaine (P04), suffixe
  d'`officestring` et versement `093-x` (P13).

**Fait le 23 décembre 2026 : parties ajoutées avant et après la messe** (`src/mass/added-parts.ts`,
règles dans [messe.md](../messe.md), « Parties ajoutées avant et après la messe »). La section 1.1
les promettait (« Full text »), le lot P13 ne les avait pas composées : une messe « Full text » n'avait
aucun texte, et les deux passes de la comparaison y trouvaient `null` des deux côtés. Une critique de
complétude l'a relevé.

- `PlannedMass.addedParts` dit les parties que la règle demande, sans les textes ; `ComposedMass.prelude`
  et `ComposedMass.postMissam` portent chacune sa section, son texte et ses sources, ou `null`.
- Champs à part, et non deux sections de plus dans `PROPER_SECTIONS` : ce ne sont pas des propres de
  l'Ordo, `ordo` les ajoute après `specials`, et l'app les montrera autrement.
- Texte rendu tel quel : `ordo` prend la section sans `getitem` ni `specials` ; ses jetons, « N.p » et
  « N.b » (Te igitur de la Vigile pascale) y restent, comme à l'affichage de DO. Y restent aussi les
  marques `wait<n>` et l'accent grave, que DO ôte à l'affichage (`webdia.pl`, `setcell`), et trois
  entités HTML : à traiter en phase 3 ([messe.md](../messe.md)).
- Orthographe : celle de la base, pour ces textes comme pour les propres. En 1960, DO la change à
  l'affichage (`setcell`, puis `spell_var`, `horas/horascommon.pl`, l. 2300-2316 : « i » pour « j »,
  « Per eúndem » pour « Per eúmdem »). La suivre ou non en phase 3 se demande au propriétaire
  ([messe.md](../messe.md), « Orthographe » ; relevé le 23 décembre 2026).
- Section demandée et absente : marque `⟦manquant …⟧`, sans source. DO n'afficherait rien. Aucun cas en
  2020-2050.
- Règles de l'explication : `mass.prelude`, `mass.post-missam` ; `mass.full-text` dit maintenant ce qui
  est rendu. Elles sont propres à DO : aucun numéro du Code n'est cité.
- Mesure : 217 textes sur 217 identiques à l'oracle en 2020-2050 (62 « Full text », 124 autres
  `[Prelude]`, 31 `[Post Missam]`).

Précision du lot P13 (11 décembre 2026) : `composeMass` (`src/mass/compose-mass.ts`, règles dans
[messe.md](../messe.md), « Composition des propres ») :

- signature `composeMass(plan, massNumber, data, texts, settings)` : `data` s'ajoute à celle de la
  section 3.5, car les mémoires relisent leurs en-têtes par `officestring` ; `ComposedMass` donne, par
  section, le texte et ses sources (domaine, fichier, section, condition), et une explication propre
  (carnet neuf : `nonRubrica1960Condition`, `septemberEmberDays`, `secretPostcommunionCommemorations`) ;
- forme du texte : celle de `setupstring` (section suivie d'une ligne vide, **supposée** : la base ne
  garde pas la fin de fichier) ; jetons gardés (`$Oremus`…) ; « (texte) » rendu `<<texte>>`, comme le
  `setfont` de l'oracle ; `Flectamus` et `Dominus vobiscum` lus dans `Ordo/Prayers` ;
- `getitem` ne lit pas le commun pascal ; `setupstring_layers` : un nom « C<n> » se lit dans `horas` ;
- option `sub-unica` de `missionSundayCollect` : Propagation jointe à l'oraison du jour sous une
  conclusion (chemin *sub unica* de DO d'avant 1960) ; sa forme : question ouverte, écrite dans les
  notes de l'entrée au registre (relecture de P13 ; « Points laissés au propriétaire ») ;
- couronnement dit un dimanche des Missions sous `sub-unica` (second tour de la relecture) : point de
  décision `coronationOnMissionSunday` (latent), consulté au plan avant les mémoires. Le plan donne la
  forme retenue (`PlannedMass.propagation` : `commemoration`, `sub-unica`, `omitted`, ou `null` un
  autre jour) ; la composition la lit, sans décider de nouveau ;
- mémoires de la secrète et de la postcommunion (second tour) : la composition refait la liste de chaque
  oraison comme DO (`getcommemoratio($commemo, $type)`, `setcc` si le texte existe, limite comptée
  pour chaque oraison), avec les réglages du plan dans un carnet à part. Si elle diffère de celle de la
  collecte, point de décision `secretPostcommunionCommemorations` (désaccord : 4 jours en 2020-2050),
  tracé au carnet de la composition (`src/mass/oration-commemorations.ts`), que la comparaison lit
  aussi. Sous `same-as-collect`, un texte absent est marqué `⟦manquant …⟧` ;
- `$solemn` n'est pas lu (l'oracle le remet à 0 hors des crochets de l'Ordo) ;
- correction du lot P11 : `Sancti/../Commune/Propaganda` (code 2) admise, chemin normalisé (jours
  consultés : `seasonCommemoration` et `commemorationOrder` 207, `massCommemorationLimitChoice` 73) ;
- noms du pape et de l'évêque (décision technique, relecture de P13 ; réglages à part depuis le second
  tour) : `popeName` et `bishopName` (`EngineSettings`), chacun sous deux formes (`accusative`,
  `ablative`), sans date, car le canon les nomme à chaque messe (« N.p » et « N.b » d'`Ordo/Ordo.txt`
  l. 216, composé en phase 3 ; réglages « Pope » et « Bishop » de `missa.dialog`). `papalCoronation`
  ne garde que le jour ; la forme du premier tour (nom dans `papalCoronation`) est refusée. « N.p » de
  l'oraison du couronnement : accusatif du pape ; « N.p » et « N.b » du canon : ablatifs ; l'accusatif
  de l'évêque servira à l'oraison pour l'évêque (n. 449), que DO ne compose pas. Formes mises telles
  quelles : le moteur ne décline aucun nom. DO tire l'accusatif de l'ablatif par la dernière lettre
  (`replaceNpb`, `pr` l. 814-834), ce qui produit un latin faux pour un nom composé (« Ioanne Paulo »
  donne « Ioanne Paulum ») ; un texte décliné par le moteur serait un texte inventé. Sans réglage,
  « N. », comme l'oracle. À signaler au propriétaire, qui saisira les deux formes de chaque nom ;
- `nonRubrica1960Condition` (relecture de P13) : la liste des mémoires de la messe (lot P11) lit
  `[Commemoratio Oratio]` du gagnant avec le temps (`tempore`) et par le point de décision : la
  condition est tracée au plan de chaque vigile de l'Ascension (31 jours en 2020-2050, mesuré) ; la
  composition ne lit aucune des 10 clés ;
- mesure : 0 écart de fidélité sur les dix sections, 273 sections identiques aux lignes vides près
  (dernière section d'un fichier).

### 6.5 Couleur

- Méthode (lot P14, fait le 11 décembre 2026 ; `src/color/`, `docs/calendrier.md`, « Couleur
  liturgique ») : plages du temps (gagnant du temporal) ; au sanctoral, une table de 21 exceptions,
  puis commun (`C1` à `C12`) → genre → couleur, puis le temps de Noël (25 décembre-13 janvier).
  Chaque règle est citée (CR n. 117-132). Sinon, pas de couleur (`null`) : jamais pour un office de
  2020-2050 (mesuré). Le moteur ne lit pas les titres. Ébauche du lot P00 : 28 exceptions ; le lot
  P14 en garde 25 (les autres suivent du commun), sa relecture 21 : `12-25`, `01-06`, `01-13`
  passent par le temps de Noël (n. 119a), sans supposer de liste des fêtes du Seigneur
  (`lordsFeastsList`) ; `01-00` ne gagne jamais (le Saint Nom est `Tempora/Nat2-0` en 1960).
  Semaines `Epi…` reprises par l'office en octobre et en novembre : n. 127b, non n. 127a (relecture).
- Correspondance avec DO (`documented-choice`) : `black` et `blue` → blanc, `grey` → noir, `deeppink` →
  rose, `purple` → violet, `red` → rouge, `green` → vert.
- `ColorResult` porte la couleur de l'office, celle de chaque messe, et leurs parties. Forme
  (`ColorAssignment`) : couleur, couleur permise à sa place (`permittedColor` : rose sous
  `violet-or-rose`, sinon `null`), règle, parties (`ColorPart` : partie, couleur, règle). Valeur
  comparée : `violet-or-rose` quand le rose est permis, sinon la couleur ; les parties ne sont pas
  comparées (DO n'en a pas). Office : `LiturgicalDay.color` ; messe : `PlannedMass.color`.
- Ce que fait DO : une couleur par page, tirée du titre du gagnant de ce domaine (`Main` l. 26-58). Sa
  couleur du jour (ordo) est celle du gagnant de l'office (`horas/kalendar/ordo.pl` l. 22-31).
- Option `do` partout (politique `divinum-officium`) : une couleur par domaine, celle que DO tire du
  titre du gagnant, sans parties ; la couleur du jour de DO est celle de l'office. Elle passe par
  l'option `do` de quatre entrées : `dayColorSource` (office des Rogations, parties des messes des
  Rameaux, du Vendredi saint et de la vigile pascale), `triduumOfficeColor`,
  `pentecostVigilOfficeColor` et `easterVigilMassColor`. `dayColorSource` à `do`, seule, ne la
  donne pas : l'office des Jeudi et Vendredi saints et celui de la vigile de la Pentecôte (blanc, avec
  deux parties, sous `white-until-mass`) suivent leur entrée (seconde relecture de P14). Chaque point
  de décision n'est consulté que là où ses options diffèrent (`dayColorSource` : 108 jours, office ou
  messe) ; ailleurs, la règle écrite et DO s'accordent (mesuré). Option `do` de `roseVestments` : rose
  les 62 jours où DO met `deeppink`.
- Huit points de décision (relecture de P14 : trois lectures que le lot avait mises dans
  `dayColorSource` ont leur entrée, et la Trinité et la Fête-Dieu la leur) :
  - `dayColorSource` = `office-and-mass` (provisoire) : office des Rogations blanc (15 jours,
    n. 119b ; DO violet) ; parties des Rameaux, du Vendredi saint et de la vigile pascale ;
  - `triduumOfficeColor` = `violet` (provisoire) : office des Jeudi et Vendredi saints violet
    (62 jours, n. 128b ; DO blanc, noir) ;
  - `pentecostVigilOfficeColor` = `white-until-mass` (provisoire) : office de la vigile de la
    Pentecôte blanc avant la messe, rouge depuis (31 jours, n. 119b, 123 ; DO rouge) ;
  - `easterVigilMassColor` = `do` (question ouverte) : messe du Samedi saint violette (31 jours) ;
    `paschal-white` la ferait blanche (n. 119b). Le Code donne une couleur par partie, pas de
    couleur unique ;
  - `roseVestments` = `violet-or-rose` (provisoire) : « violet ou rose » les 62 jours, à l'office et
    à la messe (`color` violet, `permittedColor` rose) ;
  - `dedicationFeasts`, `trinityAndCorpusChristiColor` et `sacredHeartColor` (les deux dernières :
    questions ouvertes) : blanc sous les deux options ; seule la règle citée change, jamais la
    couleur. Leur option `do` suit la marque « Festum Domini » de la `[Rule]` du domaine : n. 120a
    si la fête est marquée, sinon la règle propre à DO. `sacredHeartColor`, confirmation au lot P14,
    est un désaccord depuis la seconde relecture : DO ne marque que l'office du Sacré-Cœur, et sa
    messe citait n. 120a sans décision. N. 120a n'est cité sans décision que pour les fêtes marquées
    dans les deux domaines (`08-06`, `10-DUr`, table des exceptions).
- Les écarts avec DO qui viennent de ces réglages sont attribués à leur décision (section 7.5) :
  tous l'ont été (`docs/calendrier.md`, mesure de la couleur).
- Clés comparées, toutes deux bloquantes : `color` (office, domaine `horas`) et `mass.<n>.color`
  (domaine `missa`). Chaque écart est corrigé, classé, ou attribué à une décision.
- Jours où l'office et la messe de DO ont deux couleurs (après correspondance) :
  - 2049-03-09 : office violet (`Tempora/Quad1-2`), messe blanche (`Sancti/03-09`, rangs `missa`). Le
    moteur rend ces deux couleurs sous la politique `divinum-officium`. Sous `current`,
    `massPrecedenceRanks` vaut `office-ranks` : la messe est celle de la férie, violette ; l'écart est
    attribué à cette décision ;
  - 3 février 2020, 2025, 2031 : office vert ; messe blanche chez DO, par la coquille « Epiiphaniam »
    du titre (`missa/Latin/Tempora/Epi4-1.txt` l. 2). Le moteur ne lit pas les titres : `mass.1.color`
    y est vert, écart classé `divinum-officium-bug`.

## 7. Registre des décisions de rubriques

### 7.1 Forme

```ts
export type RubricDecisionKind =
  | 'disagreement' // DO et une lecture des rubriques divergent : au moins 2 options, testées
  | 'confirmation' // DO semble suivre la règle : le propriétaire confirme ; 1 option, testée
  | 'display'      // choix d'affichage
  | 'latent';      // désaccord possible, sans cas en 2020-2050

/** Ensemble de jours de 2020-2050 (dates « AAAA-MM-JJ »). */
export type DaySet =
  | { readonly kind: 'dates'; readonly dates: readonly string[] } // liste complète
  | { readonly kind: 'examples'; readonly dates: readonly string[] } // échantillon (appliesOn seulement)
  | { readonly kind: 'measured'; readonly expectedCount: number | null }; // nombre noté par le comparateur

export type RubricDecision = {
  readonly id: string; // camelCase anglais
  readonly kind: RubricDecisionKind;
  readonly phase: 2 | 3 | 5 | 'out-of-phase' | 'local';
  readonly group: 'calendar' | 'commemorations' | 'mass' | 'color' | 'text'
    | 'office-phase-5' | 'display-phase-3' | 'out-of-phase' | 'local';
  readonly question: string; // français
  /** Toujours 'do'. Au moins 2 options pour 'disagreement' et 'latent' de la phase 2. Hors de la
   *  phase 2, 'do' seul est admis jusqu'à la phase de l'entrée (lecture pas encore établie). */
  readonly options: Readonly<Record<string, { readonly label: string; readonly rules: readonly RubricCitation[] }>>;
  readonly doOption: 'do';
  readonly readingOfRubrics: string; // lecture des règles écrites, paraphrasée
  /** Vrai si la règle écrite tranche seule la question posée : explicite sur le principe. Un détail
   *  d'application peut rester ouvert, posé dans les notes du registre (« Champs de chaque entrée »). */
  readonly readingIsExplicit: boolean;
  /** Lecture proposée, à valider. Non null si et seulement si readingIsExplicit. */
  readonly writtenRubricsOption: string | null;
  readonly doSource: readonly { readonly file: string; readonly lines: string }[];
  /** Jours où la règle joue (informatif ; source des exemples et des tests). */
  readonly appliesOn: DaySet;
  /** Jours où les options divergent. null : une seule option (confirmation, affichage sans choix),
   *  ou entrée hors de la phase 2 (pas de point de décision avant sa phase). */
  readonly disagreesOn: Exclude<DaySet, { readonly kind: 'examples' }> | null;
  readonly examples: readonly DecisionExample[];
  readonly status:
    /** Lecture non explicite : réglage `do`, question ouverte au propriétaire. */
    | { readonly state: 'pending' }
    /** Politique A : lecture explicite appliquée (option = writtenRubricsOption), à valider. */
    | { readonly state: 'provisional'; readonly option: string }
    /** Le propriétaire a répondu sur ce point. */
    | { readonly state: 'decided'; readonly option: string; readonly decidedOn: string; readonly note: string };
};
```

- Le registre est du code (`decision-register.ts`). Il transcrit `docs/decisions-rubriques.md`.
- [decisions-rubriques.md](../decisions-rubriques.md) est le registre complet, versionné : pour chaque
  entrée, question, sorte, phase, règles citées, comportement et lignes de DO, lecture des rubriques et
  `readingIsExplicit`, options (identifiants et libellés), `writtenRubricsOption`, réglage courant,
  état, `appliesOn`, `disagreesOn`, notes. Il est créé au lot P00 par transcription du registre préparé
  à la conception (aucun texte liturgique), puis tenu à la main. Un test (dans `tools/reference`,
  section 7.4) vérifie que lui et `decision-register.ts` disent la même chose.
- États, depuis la décision du 4 décembre 2026 (politique A) :
  - `provisional` : la lecture est explicite. Le réglage courant est `writtenRubricsOption` (qui peut
    être `do`, quand le Code dit la même chose que DO). À valider par le propriétaire ;
  - `pending` : la lecture admet une autre lecture, dit le Code muet, ou reste « à relire »
    (`readingIsExplicit: false`, `writtenRubricsOption: null`). Le réglage courant est `do`. La question
    va au propriétaire avec une recommandation, écrite dans les notes de l'entrée du registre : deux
    options, ou, pour une confirmation ou un affichage à une seule option, les deux réponses possibles
    (confirmer DO, ou l'autre lecture). Hors de la phase 2, options et recommandation viennent dans la
    phase de l'entrée. Une recommandation ne change ni le réglage ni l'état ;
  - `decided` : le propriétaire a validé ou choisi une option, pour cette entrée. Il valide point par
    point, jamais en bloc : on ne passe jamais plusieurs entrées à `decided` sans une réponse pour
    chacune.
- Une question nouvelle, trouvée par un lot, devient une entrée : `provisional` avec sa lecture écrite
  si elle est explicite, `pending` avec `do` sinon. Elle est signalée au propriétaire.
- Les entrées hors de la phase 2 (`office-phase-5`, `display-phase-3`, `out-of-phase`, `local`) sont
  écrites au registre sans point de décision. Elles en reçoivent un dans leur phase ; leur réglage n'a
  pas d'effet avant (`sungMassCommemorations` : `privileged-only`, messe basse seulement en phase 2).

### 7.2 Politiques

- `divinum-officium` : `doOption` partout. Elle sert à mesurer la fidélité du port et à comparer.
- `written-rubrics` : `writtenRubricsOption ?? doOption`, quel que soit l'état. Elle sert à comparer.
- `current` (par défaut) : l'option de `status` quand l'état est `decided` ou `provisional`, sinon
  `doOption`.
- `overrides` (CLI `--rubric id=option`) passe avant la politique, pour essayer une option.

Question générale, posée au propriétaire :

- **A (recommandée)** : les rubriques écrites là où elles sont explicites, DO ailleurs ; chaque écart
  classé et soumis.
- **B** : DO partout ; les écarts sont listés. `current` resterait `divinum-officium`.

Décision du propriétaire (4 décembre 2026) : **A**. Application :

- les 28 entrées à lecture explicite sont `provisional`, réglées sur `writtenRubricsOption` : 17 sur
  une option autre que `do`, 11 sur `do` (le Code y dit la même chose que DO) ; 30 et 19 depuis la
  relecture de P14 (`triduumOfficeColor`, `pentecostVigilOfficeColor`) ; 29 et 19 depuis sa seconde
  relecture (`sacredHeartColor` n'est plus explicite : 10 sur `do`) ;
- les 26 autres (27 depuis la correction de P07 : `monthWeeksOctoberNovember` ; 29 depuis la relecture
  de P13 : `coronationOnMissionSunday`, `secretPostcommunionCommemorations` ; 32 depuis la relecture
  de P14 : `easterVigilMassColor`, `trinityAndCorpusChristiColor`, `litaniesProcession` ; 33 depuis
  sa seconde relecture : `sacredHeartColor` ; les lots P13 et P14, faits en pistes parallèles, sont
  réunis le 11 décembre 2026) sont `pending`, réglées sur `do` ;
- aujourd'hui, `current` donne donc les mêmes options que `written-rubrics`. Elles se sépareront quand
  le propriétaire refusera une lecture, ou choisira une option pour une entrée non explicite ;
- chaque écart avec DO qui vient d'un de ces réglages est attribué à sa décision et compté
  (`decisionDisagreements`, sections 7.5 et 8.7). Il n'est jamais caché, ni classé à la main.

### 7.3 Point de décision

```ts
/** Calcule l'issue de chaque option (paresseux, local), retient celle des réglages,
 *  et note dans l'étape si les options divergent ici. */
export function applyDecision<T>(
  id: RubricDecisionId,
  outcomes: Readonly<Record<string, () => T>>,
  context: EngineContext,
  describe: (value: T) => string,
): T;
```

- `AppliedDecision` : `decisionId`, option prise, issue décrite de chaque option, `optionsDisagree`.
  Gelée par `applyDecision` (seconde relecture de P08).
- `--explain` montre, pour chaque jour où une décision change l'issue : l'option prise, l'autre issue,
  les règles, les lignes de DO.
- Changer une décision ne réécrit pas le moteur : on change `status` dans le registre.

### 7.4 Tests dans les deux sens

1. **Sans base** (`packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`) : données en mémoire,
   en-têtes synthétiques, titres de remplissage (aucun texte liturgique inventé). L'option DO donne
   l'issue de DO ; chaque autre option donne son issue.
2. **Avec base** (`packages/liturgy-cli/test-content/rubric-decisions.test.ts`) : pour chaque exemple,
   la vraie date, une fois par option. L'issue DO est celle de l'oracle, notée en dur avec la date de
   la mesure.
3. **Méta-tests du registre**, dans le moteur (`packages/liturgy-engine/test/rubric-decisions/`, sans
   I/O : le moteur et ses tests n'ont pas les types Node) :
   - 62 `id` (54 au lot P00, `monthWeeksOctoberNovember` ajoutée au lot P07,
     `coronationOnMissionSunday` et `secretPostcommunionCommemorations` à la relecture de P13, cinq
     de la couleur à la relecture de P14), uniques ; option `do` partout ; règle du nombre d'options (section 7.1) ;
   - `writtenRubricsOption` est une option de l'entrée, ou `null` ; non null ⇔ `readingIsExplicit` ;
   - état : une entrée non décidée est `provisional` si sa lecture est explicite (option =
     `writtenRubricsOption`), `pending` sinon ; l'option d'un état `decided` est une option de l'entrée ;
   - `disagreesOn` est `null` si et seulement si l'entrée est une confirmation, n'a qu'une option, ou
     est hors de la phase 2 ;
   - chaque `RuleId` qui consulte une décision renvoie à un `id` du registre.
4. **Méta-tests qui lisent des fichiers**, dans `tools/reference/test/liturgy/decision-register-files.test.ts`
   (types Node ; dépend du moteur depuis P07) :
   - `docs/decisions-rubriques.md` liste chaque `id` avec son état, son réglage courant, ses
     identifiants d'options, sa `writtenRubricsOption`, son `readingIsExplicit` et ses dates, comme
     `decision-register.ts` ;
   - chaque `disagreement` de la phase 2 a son fichier `packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`
     et au moins un exemple dans `packages/liturgy-cli/test-content/rubric-decisions.test.ts` ;
   - chaque `confirmation` de la phase 2 a un test qui fige l'issue de DO.
   - Ajouté au lot P15 : le fichier des exemples avec la base est exigé (plus de test sauté) ;
     `DECISION_POINTS_PENDING` est vide ; chaque test sans base exerce chaque option de son point ;
     `decisionDisagreements` de `liturgy-expected-counts.json` compte exactement les entrées à point
     écrit et à `disagreesOn` non nul (aucune « non mesurée ») ; chaque nombre du registre (liste ou
     mesure) égale `optionsDisagreeDays`, aucun « à mesurer » ; le dossier de validation
     (`docs/validation-des-rubriques.md`) a une section « ### `<id>` » par entrée, une seule fois
     (contrôles du dossier : `tools/reference/test/liturgy/validation-dossier-files.test.ts` depuis le
     second tour de la relecture de P15).
   - Renforcé à la relecture de P15 : une option est « exercée » si le code du test (sans
     commentaires) l'impose (`<id>: '<option>'`), attend sa trace (`option: '<option>'`,
     `['<option>', …]`) ou la prend par sa politique (`do` sous `'divinum-officium'`, le réglage
     courant sous `'current'`) ; son seul nom, clé d'un objet d'issues, ne suffit plus (un cas
     construit le fige). Le contrôle lit le texte, sans exécuter le test : il approche ce qui est
     exercé. Exemple avec la base exigé pour chaque entrée de la phase 2 à deux options ou plus
     (affichages et entrées latentes compris), `lordsFeastsList` par son test à part. Dossier :
     chaque section reprend du registre question, comportement de DO, lecture, libellés des options,
     réglage et état, notes des jours et notes ; la vue d'ensemble donne les jours du registre et les
     écarts attribués de la comparaison, comme la ligne de chaque section.
   - Renforcé au second tour de la relecture de P15 (22 décembre 2026). Options exercées : les unions
     de chaînes (`'a' | 'b'`, du type seulement) sont ôtées avant la recherche ; la politique ne
     compte que donnée en réglage (`policy: 'current'`) ou en dernier argument d'un appel ; la trace en
     tableau est `['<option>', true]` (option et désaccord), pas une valeur du même nom (une couleur).
     Limite : une politique prise un jour où la décision n'est pas consultée compte. Dossier : chaque
     section est confrontée ligne à ligne ; s'ajoutent sorte, phase, groupe, règles citées, caractère
     explicite de la lecture, règles des options, lecture proposée, nombre et dates listées de
     `appliesOn` et `disagreesOn`, réponse du propriétaire, impact de chaque option (face au tableau
     du registre) ; vue d'ensemble : toutes les colonnes sauf « Partie » ; nombre d'entrées de chaque
     état. Le tableau d'impact du registre a une ligne par option autre que le réglage courant. Une
     copie abîmée par sorte d'erreur fige chaque refus. Non contrôlés : remarques sur la mesure, dates
     des lignes d'impact, lignes « Tests », recommandations, texte hors des sections.

### 7.5 Lien avec le classement des écarts

Depuis la politique A, `current` s'écarte de DO partout où une lecture écrite s'applique. Une
comparaison sous `current` seule ne mesurerait plus le port de DO ces jours-là. La comparaison
officielle fait donc deux passes (décision technique, prise au lot P00) :

- **passe de fidélité**, politique `divinum-officium` : elle mesure le port. Attendu : 0 écart non
  classé. Aucun écart n'y vient d'une décision ;
- **passe des réglages**, politique `current` : c'est ce que l'app montrera. Un écart avec DO qui
  n'existe pas dans la passe de fidélité vient des réglages : il doit être attribué à une décision,
  sinon `--check` échoue.

Attribution :

- Un écart dû à une décision n'est pas classé à la main. La trace du jour porte `AppliedDecision`
  (option prise, issue décrite de chaque option, `optionsDisagree`). Le comparateur attribue l'écart à
  la décision dont l'issue de l'option prise diffère, ce jour-là, de celle de `do`. Si plusieurs
  décisions sont dans ce cas le même jour, l'écart leur est attribué ensemble ; `--decision
  id=option` permet de les séparer. `optionsDisagree` ne sert qu'à compter les jours de désaccord
  (`disagreesOn`, `optionsDisagreeDays`). Corrigé après la seconde relecture de P08 : la règle
  écrite d'abord (« option prise autre que `do`, options divergentes ») ne revient à celle-ci que pour
  une décision à deux options. `papalCoronationAnniversary` en a trois : les 19 mai de
  `disagreesOn`, `may-18-with-impediments` diverge, mais le réglage courant `configured` rend
  l'issue de `do` ; un écart propre à la passe des réglages ces jours-là lui aurait été attribué à
  tort, et caché en `owner-decision`.
- Catégorie : `owner-decision` tant que l'entrée est `provisional` (lecture à valider par le
  propriétaire) ; `documented-choice` quand elle est `decided`.
- Les écarts attribués sont comptés par décision (`decisionDisagreements`, section 8.7) et listés dans
  le rapport. Ils ne sont jamais cachés.
- `liturgy-classifications.json` ne garde que les écarts hors décision (passe de fidélité).
- `--check` refuse : un écart de la passe des réglages sans décision ; un `owner-decision` sur une
  décision déjà prise ; tout `decisionId` inconnu.
- Quand le propriétaire répond sur une entrée : son `status` passe à `decided`, dans
  `docs/decisions-rubriques.md` et dans `decision-register.ts` ; le dossier de validation
  (`docs/validation-des-rubriques.md`, tenu à la main) prend le réglage, l'état et la réponse, section
  et vue d'ensemble ; on relance `liturgie:comparer -- --update-expected-counts` ; on relit le diff,
  on le justifie au commit, et on reporte au dossier chaque nombre d'écarts qui bouge, y compris pour
  les autres entrées. Une question nouvelle reçoit aussi sa section et sa ligne au dossier. Étapes
  complètes, avec les tests et l'impact à refaire : registre, « Modifier ce registre ».
- **Fait au lot P08** (10 décembre 2026) : registre, politiques, point de décision et contrôles de la
  comparaison. Aucun point de décision n'est encore branché dans un calcul. Précisions et décisions
  techniques :
  - `decision-register.ts` transcrit les 54 entrées, 55 depuis la fusion avec le lot P07
    (`monthWeeksOctoberNovember`) ; identifiants et options typés : `RubricDecisionId`,
    `RubricDecisionOptionId<Id>`. « Comportement de DO » et notes restent au
    registre seul. `examples` est vide : les exemples arrivent avec les points de décision (au lot
    P15, ils sont écrits dans `packages/liturgy-cli/test-content/rubric-decisions.test.ts`, avec la
    base ; `examples` reste vide, le registre garde les dates de `appliesOn` et `disagreesOn`) ;
  - format de l'état `decided` au registre : « `decided` (AAAA-MM-JJ : note) » ;
  - `DECISION_POINTS_PENDING` (`decision-points-pending.ts`) : les 43 entrées de la phase 2 au lot
    P08. Chaque lot retire celles dont il écrit le point ; vide à la fin du lot P15 ; vide en fait
    depuis la fusion des pistes P13 et P14 (11 décembre 2026). Le méta-test des exemples avec la base
    (un par désaccord de la phase 2, fichier du lot P15) était sauté tant que ce fichier manquait ;
    le lot P15 a retiré la condition ;
  - `applyDecision` (section 7.3) prend une issue par option **du registre**, vérifiée à la
    compilation (figé par deux `@ts-expect-error` des tests : option manquante, option inconnue ;
    relecture de P08) et à l'exécution ; chaque issue est appelée une fois, dans l'ordre du registre, et ne
    doit rien noter au carnet (sinon l'explication garderait le chemin d'une option non prise).
    `AppliedDecision` ajoute `isDoOption` et `isOverride`. Le contexte est
    `DecisionContext { settings, recorder }`, en attendant le contexte du moteur ;
  - `settings.ts` : `parseEngineSettings` contrôle des réglages reçus (politique, décision, option) ;
  - comparaison (`tools/reference/src/liturgy/decision-checks.ts`, `decision-register-view.ts`) :
    - catégorie `owner-decision` si une des décisions de l'écart n'est pas `decided`,
      `documented-choice` si toutes le sont ;
    - `decisionDisagreements` ne garde que les décisions à `disagreesOn` non nul dont le point est
      écrit (0 si elles n'ont pas divergé). Les autres à `disagreesOn` non nul sont « non mesurées » :
      listées au rapport, pas dans le fichier, sans échec. Les confirmations et les entrées à une
      option (`disagreesOn` nul) n'y figurent pas. Au lot P08 : 27 non mesurées sur les 43 entrées de
      `DECISION_POINTS_PENDING`, `decisionDisagreements` vide ;
    - `--check` échoue aussi sur une trace d'une décision inconnue, d'une option inconnue, dont les
      issues ne sont pas une par option du registre ou dont `optionsDisagree` ne suit pas les issues
      (seconde relecture de P08), d'une décision sans point écrit (la retirer de
      `DECISION_POINTS_PENDING`), ou d'une option autre que celle de la passe (`do` en fidélité, réglage courant sous `current`) ; sur une confirmation qui
      diverge ; sur un jour de `disagreesOn` (`dates`) absent ou en trop, dans l'intervalle comparé
      et hors des jours ôtés ; sur un `decisionId` inconnu ou un `owner-decision` sur une décision
      prise dans `liturgy-classifications.json` ;
    - `disagreesOn` mesuré : le nombre est contrôlé par `liturgy-expected-counts.json`. S'il diffère du
      nombre écrit au registre (sur 2020-2050 entier), c'est un avertissement : l'entrée est à relire ;
    - jours de désaccord (contrôle de `disagreesOn`, `optionsDisagreeDays` de
      `decisionDisagreements`) : mesurés sur la **passe de fidélité** (corrigé après la relecture de
      P08). Le registre les a établis sur le comportement de DO ; sous `current`, les réglages des
      autres décisions peuvent changer le chemin du calcul, donc les jours où une décision est
      consultée ou diverge (`optionsDisagree` ne dépend pas de son propre réglage, mais du chemin).
      Des jours différents sous `current` : avertissement. Une décision à `disagreesOn: null` ne doit
      diverger dans aucune passe (échec). Les écarts attribués restent ceux de la passe des réglages ;
    - `--decision id=option` est refusé (code 2) pour une décision ou une option inconnue, et pour une
      décision dont le point n'est pas écrit (l'option n'aurait aucun effet) ;
  - méta-tests : dans le moteur, ceux de la section 7.4, point 3, et les nombres de la section 7.6 ;
    dans `tools/reference/test/liturgy/decision-register-files.test.ts`, le registre et
    `decision-register.ts` champ par champ (vue d'ensemble comprise), un `<id>.test.ts` pour chaque
    point écrit de la phase 2 (désaccord ou confirmation), et, une fois la liste vide, un exemple de
    chaque désaccord de la phase 2 dans les tests avec la base de la CLI.
- **Fait au lot P15** (11 décembre 2026, piste « options », branche `feature/phase-2-piste-options`) :
  - options : aucune ne manquait. Chacune des 34 entrées de la phase 2 à deux options ou plus
    (désaccords et entrées latentes) a son point de décision et ses options codées, testées dans les
    deux sens sans base ; trois sont « lecture à préciser » (section 7.6). Les entrées à une option
    (confirmations, `nonRubrica1960Condition`) ont un test qui fige DO. Aucune option ajoutée : les
    lectures non codées que le registre décrit (jour du renvoi (b) de `papalCoronationAnniversary`,
    forme (b) de `sub-unica`) le seront si le propriétaire les retient ;
  - méta-tests (section 7.4, point 4) : condition `it.skipIf` retirée ; le fichier des exemples avec
    la base est exigé, comme les autres contrôles ajoutés au lot ;
  - exemples avec la base (`packages/liturgy-cli/test-content/rubric-decisions.test.ts`) : 34
    exemples de 33 entrées (deux pour `papalCoronationAnniversary` : 18 mai 2020, 19 mai 2023), une
    fois par option : valeurs observées (gagnant, mémoires, Credo, préface, dernier Évangile, *Hanc
    igitur*, couronnement, Propagation, couleur, sa règle et ses parties, messe montrée, oraisons par
    empreinte) et issues de la trace. Les valeurs de `do` égalent celles de l'oracle (**vérifié** par
    un script jetable ; 2079 : oracle de cette seule année, calculé à part avec `--output`), sauf deux
    exemples sans valeur d'oracle : `massNumbersShown` (messe montrée d'abord, hors des clés
    comparées) et `coronationOnMissionSunday`, latente, essayée avec des réglages (jour du
    couronnement le 24 octobre, dimanche des Missions en 2021, `sub-unica` : mémoires de la messe et
    `Oratio` diffèrent entre les options). `lordsFeastsList`, jamais consultée, a son test à part
    (aucune consultation en 2020-2050, sous ses deux options, office et messe) ;
  - registre : `lordsFeastsList`, `disagreesOn` mesuré à 0 (« à mesurer » avant ; jamais consultée
    de 1583 à 4099) ; section « Impact mesuré de chaque option », placée avant la vue d'ensemble,
    que le lecteur du registre ignore ;
  - rapports d'impact (section 8.7) : `written-rubrics` (aucun jour : égale à `current` tant
    qu'aucune entrée n'est décidée) et les 35 options autres que le réglage courant des 34 entrées,
    toutes mesurées (code 0) ; 11 ne changent aucun jour de 2020-2050 : quatre ne sont jamais en
    cause (`ascensionVigilMassRank`, `coronationOnMissionSunday`, latentes ;
    `commemorationCountLowerClasses`, `lordsFeastsList`, jamais consultées), trois ont des options
    aux mêmes issues les jours consultés (`seasonCommemoration`, `commemorationOrder`,
    `massCommemorationLimitChoice`), quatre changent hors des clés comparées (règle citée de la
    couleur : `sacredHeartColor`, `dedicationFeasts`, `trinityAndCorpusChristiColor` ; messe
    montrée d'abord : `massNumbersShown`). Les parties de la couleur échappent aussi à la
    comparaison, mais aucune de ces 11 options n'en dépend : `dayColorSource` change 15 jours vus
    (couleur de l'office des Rogations), et 93 où la couleur de la messe reste la même : ses parties
    changent et, aux Rameaux et au Vendredi saint (62 jours), sa règle citée aussi (corrigé au second
    tour de la relecture de P15 : « seules les parties » avant) ;
  - dossier de validation : [validation-des-rubriques.md](../validation-des-rubriques.md), une section
    par entrée (62), dans l'ordre de « Points laissés au propriétaire », recopiée du registre, avec
    les jours de chaque option et la recommandation des notes. Aucune entrée n'y est décidée ;
  - constats, sans décision (dossier, « Entrées liées ») : sous `current`, `ascensionVigilMassRank`
    ne change plus rien aux vigiles latentes (2067, 2078, 2079, 2089), `massPrecedenceRanks`
    (`office-ranks`) faisant déjà gagner la fête ; `commemorationOrder` ne diverge pas, même le 14
    avril 2079 ; les options de `dedicationFeasts`, `sacredHeartColor`,
    `trinityAndCorpusChristiColor` et `massNumbersShown` ne changent aucune clé comparée ;
  - corrigé à la relecture de P15 (11 décembre 2026) : le dossier venait d'une copie du registre
    d'avant la mesure de `lordsFeastsList` (vue d'ensemble « null », `disagreesOn` « à mesurer ») et
    coupait les notes avant « Recommandation » (réponses possibles des cinq questions à une option,
    réserves des lectures codées). Il est refait depuis le registre, notes recopiées entières ; les
    méta-tests ci-dessus (section 7.4, point 4) le gardent. Exemple de `coronationOnMissionSunday`
    déplacé du 18 octobre 2026 au 24 octobre 2021 : le 18 octobre, S. Luc prend la seule mémoire
    admise, la Propagation n'est dite sous aucune option et la messe est la même. Ce jour-là, la
    trace note pourtant, sous `do`, « Propagation de la foi dite en mémoire », options divergentes :
    elle décrit la forme que le plan retient avant la limite des mémoires, pas le résultat
    (`src/mass/mission-sunday-coronation.ts`, relecture de P13 ; constat transmis, hors de ce lot ;
    sans effet sur la comparaison, où l'entrée n'est jamais consultée). Écarts attribués au-delà de
    l'impact, vérifiés sur `differences.json` : quatre paires d'entrées partagent des écarts le même
    jour (`adventPreface` et `roseVestments`, `papalCoronationAnniversary` et
    `pentecostVigilOfficeColor`, `dayColorSource` et `triduumOfficeColor`,
    `prefaceFromCommemoration` et `rogationsGreaterLitanies`) ; un tel écart ne devient
    `documented-choice` que si les deux sont décidées (`decision-checks.ts`) ;
  - corrigé au second tour de la relecture de P15 (22 décembre 2026) : la procédure d'une réponse
    nomme le dossier, les tests de nombres et l'impact à refaire (essayée sur `massPrecedenceRanks`
    et `palmSundayLastGospel`, sans rien garder) ; méta-tests du dossier et des options exercées
    (section 7.4, point 4) ; `sungMassCommemorations` : le dossier disait sa lecture « déjà
    appliquée », alors qu'aucun point de décision ne lit ce réglage (messe chantée non modélisée).

### 7.6 Liste

85 entrées (54 au lot P00 ; `monthWeeksOctoberNovember` ajoutée au lot P07 ; `coronationOnMissionSunday`,
latente, et `secretPostcommunionCommemorations`, désaccord, à la relecture de P13 ; cinq de la couleur
à la relecture de P14 ; neuf avec l'ordinaire de la messe, phase 3, 23 et 24 décembre 2026 ; onze à la
conception de l'office divin, phase 5, lot L1, 24 décembre 2026 ; trois au lot L7, 25 décembre 2026 : ADR 0010,
section 9). Résumé :
[calendrier.md](../calendrier.md), section « Décisions de rubriques ». Détail
complet (options, lectures, réglage courant, état, jours) :
[decisions-rubriques.md](../decisions-rubriques.md), versionné au lot P00 et seul à faire foi depuis.

État des lectures (25 décembre 2026) : `writtenRubricsOption` non nulle et différente de `do` pour 22
entrées ; égale à `do` pour 14 (13 confirmations et `monthWeeksOctoberNovember`) ; `null` pour 49 (lecture non
explicite, ou entrée hors de la phase 2). `disagreesOn` : liste exacte pour 22 entrées, mesurée pour 29, `null` pour 34. (Au lot
P00 : 17, 11 et 26 ; `disagreesOn` 12, 15 et 27. `monthWeeksOctoberNovember`, lot P07, ajoute un
`null` à chacun ; les deux entrées de la relecture de P13 portent `null` à 29 et la liste exacte à
14 : vide pour `coronationOnMissionSunday`, quatre jours pour `secretPostcommunionCommemorations` ;
la relecture de P14 ajoute deux lectures autres que `do`, trois `null`, quatre mesures et un
`disagreesOn` nul ; sa seconde relecture fait de `sacredHeartColor`, confirmation à `do`, un
désaccord à `null`, mesuré ; l'ordinaire de la messe ajoute neuf `null` et une mesure,
`lowMassIncensation` ; l'office divin ajoute onze `null` à chacun ; le lot L7 établit la lecture de cinq entrées et donne
les jours de désaccord de neuf, dont trois nouvelles ; la réunion des huit heures, ceux de sept.)

Réglages courants (politique A) : 36 entrées `provisional`, 49 `pending`, aucune `decided`. Les 22
entrées réglées sur une autre option que `do` :

| Entrée | Réglage courant | Jours où les options divergent (2020-2050) |
|---|---|---|
| `massPrecedenceRanks` | `office-ranks` | 1 (2049-03-09) |
| `saturdayJanuary12Office` | `saturday-office` | 4 |
| `ascensionVigilMassRank` | `feast` | 0 (latente) |
| `missionSundayCollect` | `sub-unica` | 31 |
| `rogationsGreaterLitanies` | `privileged` | 8 |
| `papalCoronationAnniversary` | `configured` | 34 pour les trois options ; `configured` sans réglage s'écarte de DO les 31 fois où DO dit l'oraison (chaque 18 mai) |
| `commemorationOrder` | `precedence-table` | 0 (mesuré au lot P11) ; hors de 2020-2050, Laudes et messe départagées autrement 6 jours (14 avril, section 6.2) |
| `commemorationCountLowerClasses` | `two` | 0 (mesuré) ; hors de 2020-2050, le 14 avril 2079 : `two` ôte la troisième mémoire, Laudes et messe ôtent des mémoires différentes (rapport d'impact : aucun jour de 2020-2050) |
| `massCommemorationLimitChoice` | `first-by-order` | 0 (mesuré au lot P11 ; 69 jours consultés, 73 depuis le lot P13) |
| `credoSecondClassFeasts` | `listed-feasts-only` | 27 (S. Laurent ; mesuré au lot P12, 772 jours consultés ; jamais dans les octaves de CR n. 475d : ni le 26 ni le 28 décembre) |
| `credoThirdClassMarianFeasts` | `no-credo` | 50 (mesuré au lot P12) |
| `adventPreface` | `trinity-or-common` | 708 (jours de l'Avent sans préface propre ; mesuré au lot P12) |
| `prefaceFromCommemoration` | `never` | 56 (mesuré au lot P12, 65 jours consultés) |
| `roseVestments` | `violet-or-rose` | 62 (mesuré au lot P14 ; 124 écarts de couleur, office et messe) |
| `dayColorSource` | `office-and-mass` | 108 (mesuré à la relecture de P14 ; couleur de l'office des Rogations 15 jours ; 93 jours à couleur égale : parties, et règle citée 62 jours) |
| `triduumOfficeColor` | `violet` | 62 (mesuré à la relecture de P14 ; office des Jeudi et Vendredi saints) |
| `pentecostVigilOfficeColor` | `white-until-mass` | 31 (mesuré à la relecture de P14 ; office de la vigile) |
| `dedicationFeasts` | `all-dedications` | 27 (mesuré au lot P14 : `11-18r` gagnant ; blanc sous les deux options, seule la règle citée change) |
| `sungMassCommemorations` | `privileged-only` | sans effet en phase 2 (messe basse seulement) |
| `sameClassConcurrence` | `preceding-day` | 1 (2038-07-01 ; mesuré au lot L7, 153 soirs consultés) |
| `secondClassFeastBeforeFirstClass` | `nothing-of-day` | 0 (latente ; lot L7) |
| `holyWeekAntiphonAlleluia` | `omitted` | 0 (latente ; lot L7) |

| Groupe | Entrées |
|---|---|
| Calendrier (22) | `massPrecedenceRanks`, `holyNameSundayJanuary5Commemoration`, `saturdayJanuary12Office`, `saturdayOfOurLadyInChristmastide`, `christmasOctaveSundayCommemoration`, `transferArrivalDayCommemorations`, `annunciationAndJosephAfterEaster`, `holyNamePlacement`, `leapYearFeasts`, `twentyThreeSundaysAfterPentecost`, `septemberEmberDays`, `holyFamilyJanuary13Sunday`, `lordsFeastsList`, `lordsFeastOnSundayCommemoration`, `carmelOnSaturday`, `purificationOnPreLentSunday`, `vigilsOmitted`, `allSoulsOnSunday`, `immaculateOnAdventSunday`, `ascensionVigilMassRank`, `saturdayOfficeClass`, `seasonCommemoration` |
| Commémoraisons (8) | `missionSundayCollect`, `rogationsGreaterLitanies`, `papalCoronationAnniversary`, `coronationOnMissionSunday`, `commemorationOrder`, `commemorationCountLowerClasses`, `massCommemorationLimitChoice`, `secretPostcommunionCommemorations` |
| Messe (10) | `credoSecondClassFeasts`, `credoThirdClassMarianFeasts`, `adventPreface`, `dataPrefaces`, `prefaceFromCommemoration`, `firstClassFeastOnSundayPreface`, `saturdayOfOurLadyChristmastidePreface`, `palmSundayLastGospel`, `pentecostVigilHancIgitur`, `massNumbersShown` |
| Couleur (8) | `roseVestments`, `dayColorSource`, `triduumOfficeColor`, `easterVigilMassColor`, `pentecostVigilOfficeColor`, `sacredHeartColor`, `dedicationFeasts`, `trinityAndCorpusChristiColor` |
| Textes (1) | `nonRubrica1960Condition` |
| Phase 5 (22) | `septemberEmberUnderMatthew`, `sameClassConcurrence`, `laurenceVigilSecondVespers`, `lordsFeastReplacingSundayConcurrence`, `firstClassOctaveDaysConcurrence`, `allSoulsFirstVespers`, `immaculateConceptionVespers`, `monthWeeksOctoberNovember`, `newYearsEveConcurrence`, `concurrentUnderHighestRank`, `secondClassFeastBeforeFirstClass`, `holyWeekAntiphonAlleluia`, `eveningMonthWeek`, `january12Scripture`, `saintJamesEpistleBeginning`, `conversionOfSaintPaulLesson`, `singleNocturnSundayVersicle`, `fridayBeforePentecostMagnificat`, `easterOctaveNuncDimittis`, `littleOfficeTeDeum`, `littleOfficeChristmasVespersPrayer`, `aprilRogationLitanies` |
| Affichage, phase 3 (10) | `laudesOnlyCommemorationsDisplay`, `footOfTheAltarAfterProcession`, `lowMassIncensation`, `holyThursdaySolemnMass`, `communionOfTheFaithful`, `leoninePrayers`, `kissOfPeaceInLowMass`, `lavaboGloriaPatriInPassiontide`, `requiemLastGospelBeforeAbsolution`, `requiemPrayerAfterGospel` |
| Hors phase (2) | `sungMassCommemorations`, `litaniesProcession` |
| Propres locaux (2) | `condition196WithoutSubject`, `passauCommemorations1960` |

Trois désaccords n'ont pas d'autre option implémentable sans le propriétaire
(`christmasOctaveSundayCommemoration`, `dataPrefaces`, `firstClassFeastOnSundayPreface`). L'autre
option implémente la lecture la plus mécanique ; elle est marquée « lecture à préciser ».

## 8. Oracle et comparaison

### 8.1 Scripts Perl (code de Vigilia, MPL-2.0)

- `tools/reference/perl/liturgy-oracle.pl --domain horas|missa --from AAAA-MM-JJ --to AAAA-MM-JJ [--propers]`.
  Réécriture propre des prototypes, sur le modèle de `dump-sections.pl` :
  - en-tête MPL-2.0 et rappel de l'avis MIT ; DO chargé depuis la copie, jamais recopié ;
  - BEGIN : `$FindBin::Bin`, `DIRECTORIUM_DATA_PATH` (`web/www/Tabulae`), `web/cgi-bin` dans `@INC` ;
    sans CGI (absent du Perl de Git pour Windows) ;
  - office et messe dans des processus séparés (collisions de noms) ; office à `$hora = 'Laudes'` ;
    `$solemn = 0` ;
  - par date : `main::` remis, `%setupstring_caches_by_version` vidé, `$votive` remis ;
  - surcharges locales pour observer seulement : `resolve_refs` = identité, `setfont` → `<<…>>`,
    lecture de la clé de préface (marque mise en tête des sections de `Ordo/Prefationes.txt` le
    temps de l'appel, ôtée du texte rendu) ;
  - messe : chaque fonction appelée une fois, dans l'ordre de l'Ordo (section 6.3) ; les branches de
    l'Ordo qui remplacent un appel (règle « Communicantes », `pr` l. 43-48 ; `CheckUltimaEv` ;
    « Full text », `ordo.pl` l. 35-39) sont suivies, pas contournées ;
  - parties ajoutées (23 décembre 2026) : `ordo` de DO, appelé lui-même avec un Ordo d'une ligne, dit
    ce qu'il met avant et après ; la règle n'est pas recopiée ;
  - sortie JSONL (`JSON::PP`, clés triées), une ligne par date, domaine et messe ; diagnostics
    `diagnostic\tnom\tvaleur` sur la sortie d'erreur ; rien d'écrit sur le disque.
- `tools/reference/perl/transfer-tables.pl` : rend les 70 tables de transfert filtrées pour 1960
  (0,5 s).

### 8.2 Exécution, cache, graine

- `tools/reference/src/liturgy/run-oracle.ts` : un processus par (année, domaine), lu en flux par
  `spawn` (jamais `execFileSync`), `--jobs` (défaut `os.availableParallelism()`).
- Environnement : `PERL_HASH_SEED=0`, `PERL_PERTURB_KEYS=0`. Raison : DO parcourt des hachages avec
  `each` (`transfered()`) ; l'ordre des clés doit être stable d'une exécution à l'autre sur une même
  Perl. D'une plateforme à l'autre : section 8.9.
- Sorties : `.cache/reference/liturgy/oracle/` seulement (elles contiennent des textes). Jamais
  versionnées, jamais en artefact de CI. Un cache de CI est permis, comme pour la copie de DO.
- Manifeste : commit de DO, motifs du sparse-checkout de la copie, empreintes des scripts Perl,
  version de Perl, plateforme, années, et empreinte sha256 de chaque sortie (domaine, année). Clé de
  cache : la même chose, sans les empreintes de sortie. Une année déjà produite avec le même manifeste
  n'est pas recalculée. `--force` recalcule les années demandées et garde les autres au manifeste.
- L'outil de l'oracle lit aussi les lignes 1960 de `Tabulae/Tempora/Generale.txt` dans la copie
  (`temporal-substitutions-1960.json`, sous `.cache`) : elles bornent la garde « base au schéma 1 »
  (`pendingR1`, section 4.4) et servent au contrôle croisé de la table de P06.
- **Fait au lot P01** (9 décembre 2026) : `liturgy-oracle.pl`, `transfer-tables.pl`,
  `tools/reference/src/liturgy/` (lanceur, lignes validées par zod, manifeste, empreintes, lignes
  1960 de `Generale.txt`), script `liturgie:oracle` ; détail dans `tools/reference/README.md`.
  Mesuré (**vérifié**, Windows, Perl 5.38.2 de Git pour Windows, 12 processus) : 2020-2050 avec les
  propres en 217 s sans cache (243 et 297 s sur une machine chargée) ; 11 323 jours, 11 592
  messes, 162 288 sections ; jours 13,2 Mo,
  propres 111,5 Mo (format différent des prototypes : à ne pas comparer aux 24 et 86 Mo du tableau
  des mesures) ; diagnostics à 0 ; deux exécutions sans cache identiques à l'octet (sorties,
  manifeste, empreintes), la troisième ne recalcule rien ; 70 tables de transfert (376 lignes) ; 25
  remplacements du temporal ; empreintes de l'annexe : 35 sur 35. Précisions : champs nommés
  `classLabel`, `preface`, `communicantes` (`class`, `prefatio`, `prefatioKey`, `communicantesKey`
  des prototypes) ; une 14e section des propres, `Communicantes` ; la clé de cache compte aussi
  `temporal-substitutions-1960.ts` ; empreintes par unité (date, sortie, messe) dans
  `oracle-line-fingerprints.json`, 16 caractères du sha256.
- **Corrigé après la relecture adverse de P01** (10 décembre 2026) :
  - la messe suit l'Ordo (section 6.3) : `prefatio` n'est plus appelée deux fois en mode
    `--propers` (la seconde ne lisait plus les commémoraisons : 22 préfaces du Mont-Carmel fausses) ;
    règle « Communicantes » (31 messes du Jeudi saint), `CheckUltimaEv` (93 messes sans dernier
    Évangile) et « Full text » (62 messes, champ `isFullText`) suivis ; champ `ordoBranch` des
    propres ; format des lignes 2 ;
  - diagnostics « unknown- » comptés aussi en mode `--propers` ; tables de transfert contrôlées
    (`unexpected-stderr-lines`, `warning-count`) ;
  - `--compare-fingerprints` : refuse deux commits de DO différents ou une comparaison vide (code 2),
    signale les sorties d'un seul côté (code 1) ;
  - clé de cache : motifs du sparse-checkout de la copie ; manifeste au format 2 ; `--force` garde
    le manifeste des autres années ; fichier `.partial` ôté quand Perl ne se lance pas ;
  - tests : `runPerlToFile`, options, codes de sortie ; `npm run test:oracle` (Perl et copie exigés).

  Mesuré après correction (**vérifié**, mêmes conditions) : 255 et 254 s sans cache ; mêmes nombres
  d'unités ; jours 13,4 Mo, propres 110,2 Mo ; diagnostics à 0 ; deux exécutions sans cache
  identiques à l'octet, la troisième ne recalcule rien. Face à la sortie d'avant la correction, seules
  changent les unités dites plus haut (comparaison unité par unité, aucun texte de l'office ni
  commémoraison de la messe touché) ; les 11 530 préfaces non nulles sont celles d'un seul appel de
  `prefatio`. Empreintes de l'annexe : 19 inchangées, 16 nouvelles, expliquées dans l'annexe.
  `CLAUDE.md` n'est pas touché dans cette piste (il est partagé avec la piste « moteur ») : les
  commandes `liturgie:oracle` et `test:oracle`, le dossier `.cache/reference/liturgy/oracle/` et les
  pièges de l'oracle y entrent après la fusion des pistes (P17 au plus tard). Fait à la fusion
  (10 décembre 2026, section 8.9, « Fusion des pistes »).

  Parties ajoutées (23 décembre 2026) : `propers-…` rend seize lignes par messe, `Prelude` en tête et
  `PostMissam` à la fin ; `null` avec la branche `part-not-requested` quand la règle ne les demande
  pas ; marque d'absence habituelle (branche `missing`, aucun cas). Oracle 2020-2050 recalculé en 183 s,
  diagnostics à 0 ; jours identiques à l'octet, propres identiques une fois ôtées les 23 184 lignes
  ajoutées ; propres 119,9 Mo (**vérifié**).

  Gloria et Credo des messes « Full text » (23 décembre 2026) : `null`, et non plus `false` (section 6.3).
  Oracle 2020-2050 recalculé en 189 s, diagnostics à 0. Ancienne et nouvelle sorties comparées ligne à
  ligne (script jetable) : office et propres identiques à l'octet ; 62 lignes de la messe sur 11 592
  changent (`Quad6-5r` et `Quad6-6r`, 31 chacun), par ces deux clés seulement, et remettre `false`
  redonne chaque ligne à l'octet ; empreintes par unité : 62 changées sur 34 507 (**vérifié**). Le format
  des lignes garde le numéro 2 : un autre numéro aurait changé chaque ligne, donc caché cette preuve.

### 8.3 Jour comparable et clés

`ComparableDay` (Vigilia et DO dans la même forme, après normalisation) :

| Clé | Domaine | Bloquante |
|---|---|---|
| `temporal` (semaine et jour) | horas, missa | oui |
| `winner` | horas | oui |
| `classNumber`, `classLabel` | horas | oui |
| `laudesCommemorations` | horas | oui |
| `color` (couleur de l'office, après correspondance) | horas | oui |
| `mass.<n>.winner`, `massChoice`, `rankLine`, `rule`, `commune`, `gloria`, `credo`, `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronatio`, `commemorations`, `color` (après correspondance) | missa, par numéro de messe | oui |
| `propers.<n>.<section>` (10 sections de l'Ordo, `Prelude`, `PostMissam`) | missa | oui |
| `rank`, `title` | horas, missa | oui depuis le 23 décembre 2026 (informatif jusque-là) |

Office et messe se comparent chacun à leur domaine de DO.

Précisions du lot P02 (10 décembre 2026) :

- Unité : `<date>|horas|<clé>`, `<date>|missa:<n>|<clé>`, `<date>|missa:<n>|propers.<section>`.
  Famille de clés (`comparedKeys`, `keys`) : `horas.<clé>`, `missa.<clé>`, `missa.propers.<section>`.
  33 familles : 8 de l'office, 15 de la messe, 10 sections. Depuis la relecture de P12 : 37, dont
  19 de la messe (`massChoice`, `rankLine`, `rule`, `commune` : formulaire de chaque messe).
- `isFullText` (messe) : champ de l'oracle depuis la relecture de P01 (62 messes « Full text ») ;
  ajouté aux clés bloquantes, comme les autres champs de l'Ordo.
- Les 10 sections : `Introitus`, `Oratio`, `Lectio`, `Graduale`, `Evangelium`, `Offertorium`,
  `Secreta`, `Prefatio`, `Communio`, `Postcommunio`. Les 4 autres sections de l'oracle
  (`Communicantes`, `HancIgitur`, `IteMissa`, `UltimaEvangelium`) se comparent par leurs clés
  (`communicantes`, `hancIgitur`, `dismissal`, `lastGospel`), pas par leur texte.
- `classNumber` : 1 à 4, lu à la fin du libellé (« II. classis ») ; `null` sans classe. Le gagnant de
  la messe garde son suffixe de formulaire (`Sancti/12-25m2`) ; une commémoraison le perd (8.4).
- Une famille absente de `comparedKeys` n'est ni calculée ni comparée : elle est « non comparée »
  (`notCompared` de `summary.json`), jamais en écart. Une famille active que le côté Vigilia ne
  rend pas : comparaison impossible (code 2).
- `rank` et `title` : comptés, jamais « non classés » ni « sans décision ».

Précisions du 23 décembre 2026 :

- `rank` et `title` étaient dits comptés ; aucun lot ne les avait activés, ils n'étaient donc pas
  mesurés. Mesure : 0 écart de fidélité pour les quatre familles (`horas.rank`, `horas.title`,
  `missa.rank`, `missa.title`) ; passe des réglages, 18 écarts, tous attribués (12 janvier 2030, 2036,
  2041, 2047 : `saturdayJanuary12Office` ; 9 mars 2049 : `massPrecedenceRanks`). Elles sont actives et
  bloquantes comme les autres : l'exception « informatif » est ôtée du code.
- Deux familles de texte de plus : `missa.propers.Prelude` et `missa.propers.PostMissam`. 39 familles en
  tout : 8 de l'office, 19 de la messe, 12 textes. La phase 3 en ajoute trois (même jour) : ordinaire de la
  messe, `missa.ordinary.*`, 42 en tout, actives et bloquantes.
- Messes « Full text » : les dix sections de l'Ordo valent `null` des deux côtés (62 messes, 620 unités),
  et sept clés aussi (`gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`,
  `lastGospel` ; 434 unités). Leur texte est `Prelude`, comparé en entier.

Précision du lot P07 (10 décembre 2026) : le nombre de messes d'un jour dépend du gagnant (règle
« multiple » ou « celebranda aut », `setmissanumber`), calculé au lot P12. D'ici là, le côté du moteur
(`tools/reference/src/liturgy/engine-vigilia-side.ts`) reprend les numéros de messe de l'oracle
(`borrowsMassNumbers`) : le comparateur les passe à `planMass`. Avec ce côté, une famille de la messe
hors de la liste `FAMILIES_WITH_BORROWED_MASS_NUMBERS` (`tools/reference/src/liturgy/vigilia-side.ts`)
rend la comparaison impossible (code 2). Au lot P07, la liste ne contient que `missa.temporal`. Le
lot P11 y ajoute `missa.commemorations` pour activer `mass.<n>.commemorations` avant le lot P12 : il
vérifie alors que ses commémoraisons suivent le numéro de messe emprunté (jours à plusieurs messes :
Noël, Défunts). S'il ne le peut pas, l'activation de `mass.<n>.commemorations` passe au lot P12. Le
lot P12 retire l'emprunt, et la liste avec lui. Fait au lot P11 : les mémoires de la messe n sont
calculées avec le formulaire `m<n>` du gagnant, comme DO ; les 11 592 messes de 2020-2050 sont
identiques à l'oracle, dont les trois messes de Noël (S. Anastasie à la deuxième) et des Défunts
(**vérifié**) ; `missa.commemorations` est dans la liste. Fait au lot P12 : `planMass` calcule les
numéros de messe ; `borrowsMassNumbers`, `FAMILIES_WITH_BORROWED_MASS_NUMBERS` et le passage des
numéros de l'oracle sont retirés. Les 11 592 messes de 2020-2050 ont les numéros de l'oracle
(**vérifié** : aucune messe d'un seul côté).

### 8.4 Clé des commémoraisons

Définition unique : la **liste ordonnée des commémoraisons effectivement dites, après la limite de
1960**, chacune par un identifiant normalisé, pour deux contextes : Laudes, et chaque messe. Ni
`@commemoentries` (état interne avant limite), ni `$dayname[2]` (une ligne d'affichage).

| Cas | Brut de DO | Identifiant |
|---|---|---|
| Office commémoré | `getcommemoratio:Sancti/09-01.txt` | `Sancti/09-01` (`.txt` et dossier de langue ôtés) |
| Variante de messe | `…m1`, `…rm1` | suffixe `m\d` ôté |
| Dimanche repris | `Tempora/PentEpi4-0` | `Tempora/Epi4-0` |
| Sept Douleurs | texte inclus de `Tempora/Quad5-5Feria` | `Tempora/Quad5-5Feria#Commemoratio` |
| Octave de Noël (messe) | texte inclus de `Sancti/12-26`… | `Tempora/Nat26` à `Tempora/Nat28` |
| Grandes litanies | texte inclus de `Sancti/04-25` | `litaniae-majores` |
| Propagation | `Tempora/10-DUP` ou `Commune/Propaganda` | `pro-fidei-propagatione` |
| Couronnement | hors `setcc` | hors liste : clé `coronatio` |
| Vigile (office) | `vigilia_commemoratio`, fichier lu | `<fichier>#Vigilia` (0 cas) |
| Vigile transférée (messe) | `setcc` code 3, fichier `$transfervigil` (`pr` l. 275-279, `hc` l. 124-128), noté `vigilia:<fichier>` par l'oracle | `<fichier>#Vigilia` (0 cas) |

Côté DO : `tools/reference/src/liturgy/commemoration-key.ts`. Côté Vigilia : le moteur produit
l'identifiant par construction ; un test vérifie la grammaire. Lot P11 :
`packages/liturgy-engine/src/commemorations/commemoration.ts` (`COMMEMORATION_ID_PATTERN`, mêmes
alias) ; `tools/reference/test/liturgy/commemoration-key.test.ts` vérifie que les deux grammaires et
les identifiants nommés sont les mêmes, et que les deux côtés identifient pareil les cas du tableau.

Règles générales du lot P02, tirées des origines réelles de 2020-2050 :

- texte inclus d'un autre fichier, hors des alias du tableau : `<fichier>#Commemoratio`, suffixe
  `m\d` ôté. Deux cas en 2020-2050 : les Sept Douleurs (`embedded:(winner)` à l'office, qui vaut le
  gagnant du jour ; 29 jours) et S. Anastasie à la deuxième messe de Noël (texte inclus de
  `Sancti/12-25m2`, identifiant `Sancti/12-25#Commemoratio` ; 31 messes) ;
- `Sancti/12-28r` est aussi un alias de `Tempora/Nat28` ;
- la règle `PentEpi` → `Epi` vaut pour tout dimanche repris (`Tempora/PentEpi<n>-<j>`) ;
- une origine inconnue (`?`, `embedded:?`, `vigilia` sans fichier, `null`, préfixe inconnu) arrête la
  comparaison : c'est un oracle à corriger, pas un écart. L'oracle compte d'ailleurs toute origine qui
  contient `?` dans `unknown-commemoration-sources` (diagnostic attendu à 0) ;
- vigile à la messe (corrigé après la relecture de P02) : en 1960, l'oraison de vigile du gagnant
  (section `[<Oraison> Vigilia]` et règle « Vigilia ») n'entre pas dans `commemorations` ; DO l'ajoute
  au texte de l'oraison, sans `setcc` (`pr` l. 266-271). Aucune telle section dans `missa/Latin`
  (**vérifié**). `setcc` code 3 ne vient que d'une vigile transférée, autre fichier que le gagnant ;
  code 13 (`commemorated`) n'est appelé que hors de 1960 (`pr` l. 331) et l'oracle le dit inconnu ;
- grammaire : `litaniae-majores`, `pro-fidei-propagatione`, ou `<Dossier>/<fichier>` suivi ou non de
  `#Commemoratio` ou `#Vigilia`.

Contrôle de l'oracle lui-même (`oracleConsistency`) : clé de Laudes égale à celle de la messe 1 sur
11 273 jours. Un autre nombre signale un oracle cassé. Mesuré au lot P02 (**vérifié**) : les 50 autres
jours sont 26 Propagation et 23 grandes litanies (25 avril, commémorées à la messe seulement), et
2049-03-09 (gagnants différents, section 6.5). Le nombre de 11 272 (tableau des « Mesures
préalables » ; cette section et la section 8.7 avant le lot P02) venait des prototypes, sans la règle
`PentEpi` → `Epi` : le 2043-11-01, Laudes commémorent `Tempora/Epi4-0` et la messe
`Tempora/PentEpi4-0`, identiques après normalisation.

### 8.5 Normalisation

- Fichiers : `.txt` et préfixe de dossier de langue ôtés.
- Classe : libellé de DO tel quel.
- Couleur : correspondance de la section 6.5.
- Textes : espaces de fin de ligne ôtés ; suites de lignes vides réduites ; saut de ligne final
  unique ; jetons `$…` et `&…` gardés ; marques `<<…>>` gardées comme marques. Lignes vides avalées par
  `$InclusionRegex` : statut « identique aux lignes vides près », compté à part.
- Oraisons : séparateurs `_` et `$Oremus` normalisés. Forme retenue (lot P02, corrigée après sa
  relecture le 10 décembre 2026, d'après l'oracle réel) :
  - DO ajoute lui-même l'invitation, déjà développée : `prayer('Oremus')` rend « v. Orémus. »
    (`Ordo/Prayers.txt` l. 199-200), en tête de l'oraison et de la postcommunion (`pr` l. 242), et
    avant la première commémoraison, après « _ » (`$oremusflag`, `pr` l. 263). Les lignes `$Oremus`
    de sa sortie sont du texte des données, gardé tel quel (`resolve_refs` neutralisé) : leçons des
    Quatre-Temps et `LectionesTemporum`. Dans les oraisons de 2020-2050 : « v. Orémus. » 31 190
    lignes, « _ » 13 747, `$Oremus` 861 (jamais après « _ »), « V. Orémus. » 29 (texte de
    `Tempora/Quad1-4`, l. 60) ;
  - dans les trois oraisons (`Oratio`, `Secreta`, `Postcommunio`), une ligne « v. Orémus. » est
    ramenée au jeton `$Oremus`, des deux côtés, dans la comparaison stricte comme aux lignes vides
    près (`normalizeProperText`). Les deux formes s'affichent pareil (`expand`, `horas/webdia.pl`
    l. 1094-1135, appelle `prayer`) ;
  - aucune ligne n'est ôtée : un `$Oremus` ou un « _ » présent d'un seul côté reste un écart (un
    `$Oremus` des Quatre-Temps omis par le moteur se voit). « _ » n'est pas normalisé : le moteur doit
    le rendre comme DO. « V. Orémus. » n'est pas touché (autre affichage, texte des données :
    `Tempora/Quad1-4`, `[Super populum]`, l. 60 ; **vérifié**) ;
  - la forme affichée (« Orémus. ») relève du lot P13.
  La première forme du lot (lignes `_` et `$Oremus` ôtées aux lignes vides près) visait un jeton que
  DO n'émet pas comme séparateur, et cachait un `$Oremus` omis : remplacée.
- Textes, détail : fins de ligne `\r\n` ramenées à `\n`, lignes vides de tête ôtées. Une section
  `null` (non affichée par l'Ordo) reste `null`. Dans un classement ou un rapport sans texte, un texte
  est noté par `sha256:<hex>` du texte normalisé.

### 8.6 Propres

- Unité : (date, numéro de messe, section), pour les 10 sections de l'Ordo, `Prelude` et `PostMissam`.
- Texte comparé avant affichage. L'ordinaire se compare à part : ses fichiers depuis la phase 1, la messe entière
  de chaque jour depuis la phase 3 (clés `missa.ordinary.script`, `calls` et `text`, unité (date, numéro de
  messe) ; [fidelite.md](../fidelite.md), « Ordinaire de la messe »).
- Critère : 0 écart inexpliqué ; « aux lignes vides près » accepté et compté.
- Section que l'Ordo n'affiche pas : texte `null` dans l'oracle, et `source.ordoBranch` dit pourquoi
  (`full-text`, `skipped-by-check-ultima-ev`, `inside-winner-communicantes`, `part-not-requested`
  pour une partie que la règle ne demande pas) ; `winner-communicantes` :
  le texte est la section `[Communicantes]` du gagnant (section 6.3). Le moteur doit rendre la même
  absence : une section absente de part et d'autre est identique, présente d'un seul côté est un écart.

### 8.7 Classement, nombres attendus, vérification

- `tools/reference/liturgy-classifications.json` : objet `"<date>|<domaine>[:<messe>]|<clé>"` →
  `{ category, decisionId?, reason, evidence, vigiliaValue, referenceValue }`. Un texte y est noté par
  son sha256, jamais en clair. Un classement dont les valeurs ont changé est périmé : `--check` échoue.
- `tools/reference/liturgy-expected-counts.json` (sans texte ; un objet, jamais un tableau, à cause de
  Prettier) :
  - `range` : 2020-01-01 à 2050-12-31 ;
  - `policies` : `divinum-officium` pour la passe de fidélité, `current` pour la passe des réglages
    (section 7.5) ;
  - `comparedKeys` : les clés actives. Chaque lot active les siennes ; la CI marche dès le premier lot ;
  - `keys` : par clé, pour la passe de fidélité, `identical`, `identicalModuloBlankLines`,
    `different`, `classified` ;
  - `oracleConsistency.laudesEqualsMass` : 11 273 (section 8.4) ;
  - `decisionDisagreements`, par décision dont `disagreesOn` n'est pas `null` :
    - le nombre de jours où ses options divergent (`optionsDisagree`, calculé par `applyDecision`),
      mesuré sur la passe de fidélité : le chemin du calcul dépend des réglages des autres décisions
      (section 7.5, lot P08). Si `disagreesOn` est une liste (`kind: 'dates'`), l'ensemble des jours doit
      l'égaler exactement ; s'il est `measured`, le nombre est noté ici et contrôlé ;
    - sous `current`, le nombre d'écarts avec DO (jour et clé) attribués à cette décision ; 0 si son
      réglage est `do` ;
    - une décision à `disagreesOn: null` ne doit jamais signaler `optionsDisagree` (dans aucune passe) ; `appliesOn` n'est
      jamais contrôlé ainsi (il est informatif) ;
  - `pendingR1` : nombre d'écarts classés automatiquement quand la base lue est au schéma 1
    (section 4.4) ; 0 exigé dès que la base est au schéma 2, donc dès P06 ;
  - `oracleFingerprints` : empreinte sha256 de la sortie de l'oracle, par (domaine, année), et
    plateforme de référence (section 8.9) ;
  - `transferTables` : 70 sur 70.
- `--check` (code 1) : un nombre a bougé, un classement est périmé, un écart de la passe de fidélité
  n'est pas classé, un écart de la passe des réglages n'est attribué à aucune décision, une décision
  est mal attribuée, un jour de `disagreesOn` manque ou est en trop, un classement
  `r1-pending-temporal-substitutions` existe avec une base au schéma 2.
- `--update-expected-counts` : réécrit le fichier ; relire le diff, le justifier au commit.
- `--decision id=option` : passage avec cette option ; écrit
  `.cache/reference/liturgy/impact/impact-<id>.json` (jours et clés touchés). Depuis le lot P15 :
  `impact-<id>-<option>.json` (une décision à trois options a deux variantes), schéma 2 (champ
  `dates`, liste des jours touchés). Un mode `--decision` ou `--policy` réécrit aussi `summary.json`
  et `report.md`, et ôte les nombres mesurés : relancer `--check` après.
- `--policy <politique>` : une seule passe sous cette politique, avec son rapport d'impact (sans
  `--check`). Sert à essayer `written-rubrics` quand elle différera de `current`.
- **Fait au lot P02** (10 décembre 2026) : `tools/reference/src/liturgy/` (jour comparable,
  normalisation, clés des commémoraisons, côté Vigilia et adaptateur d'amorçage, comparaison,
  classements, garde R1, nombres attendus, squelettes `decision-disagreements.ts`, `impact-report.ts`,
  `check-transfer-tables.ts`), point d'entrée `src/compare-liturgy.ts`, script `liturgie:comparer`,
  `liturgy-classifications.json` (`{}`), `liturgy-expected-counts.json`, job « Liturgie ». Précisions :
  - `range` compte aussi `days`, `masses`, `properSections` ; `comparedKeys` : famille → `active` ;
    `keys` : par famille active ; `oracleFingerprints` : `platform`, `divinumOfficiumCommit`,
    `outputs` (sortie → sha256 de ses lignes hors de `platformDependentDays`, sur toute plateforme ;
    sans tel jour, celle du fichier) ; `platformDependentDays` : date → explication ;
    `transferTables` : `tables`, `compared`, `identical` (70, 0, 0 jusqu'au lot P09) ;
  - déclarés à la main, repris tels quels par `--update-expected-counts` (jamais mesurés) :
    `comparedKeys` et `platformDependentDays` ; la mise à jour est refusée hors de la plateforme de
    référence quand des jours y sont notés (section 8.9 : mise à jour depuis la CI) ;
  - `liturgy-classifications.json` ne classe que des écarts de la passe de fidélité. La raison
    `r1-pending-temporal-substitutions` y est refusée : seule la garde la donne ;
  - hors de la plateforme de référence, avec des jours ôtés : un nombre qui dépend des jours devient un
    avertissement ; un classement d'un jour ôté aussi (il n'a plus d'écart en face : il n'est pas
    « périmé », il est contrôlé sur la référence ; corrigé après la relecture de P02). Empreintes,
    tables et classements des autres jours restent contrôlés ;
  - chaque jugement écrit aussi les nombres mesurés, au format du fichier et sans texte, dans
    `.cache/reference/liturgy/liturgy-expected-counts.measured.json` (ajouté après la relecture de
    P02, pour la section 8.9) ;
  - le côté Vigilia est une interface (`computeDay`, `planMass`, `composeMass`, avec les réglages) ;
    les traces `AppliedDecision` attribuent les écarts de la passe des réglages (branché en P08) ;
  - avant de comparer : manifeste au commit épinglé, chaque sortie des années demandées présente, à
    son empreinte, diagnostics à 0 ; base construite au commit épinglé. Sinon, code 2.

  Mesuré (**vérifié**, Windows, base publique au schéma 1) : `--check` rend 0 avec `comparedKeys`
  vide, en 1,2 s de comparaison (2,8 s pour la commande) ; 11 323 jours, 11 592 messes, 162 288
  sections ; `laudesEqualsMass` 11 273 ; `pendingR1` 0 ; 70 tables. `laudesEqualsMass` changé à la
  main : code 1, puis 0 une fois rétabli.
  `CLAUDE.md` n'est pas touché dans cette piste : `liturgie:comparer`, `liturgy-classifications.json`,
  `liturgy-expected-counts.json` et `.cache/reference/liturgy/` y entrent avec ce que note le lot P01.
  Fait à la fusion (section 8.9, « Fusion des pistes »).
- **Corrigé après la relecture adverse de P02** (10 décembre 2026) :
  - oraisons : « v. Orémus. » de DO ramené au jeton `$Oremus`, des deux côtés, strict et aux lignes
    vides près ; plus aucune ligne `_` ni `$Oremus` ôtée (section 8.5) ;
  - classements d'un jour ôté hors de la plateforme de référence : avertissements, plus « périmés » ;
    nombres mesurés écrits à chaque jugement (`liturgy-expected-counts.measured.json`) ;
  - vigile à la messe : l'oracle note `vigilia:<fichier>` (`$transfervigil`) pour `setcc` code 3, et
    `?` pour le code 13 ; `vigilia` seul est refusé (section 8.4) ;
  - tests : empreinte de l'oracle, tables de transfert et classement d'un autre jour restent des
    problèmes hors de la plateforme de référence ; formes réelles de l'oracle pour les oraisons ;
  - CI : clé du cache de l'oracle (section 8.9) ; nombres mesurés au journal en cas d'échec ;
  - renvois et mots de cette note (« 23 grandes litanies », « déclarés à la main »).

  Mesuré après correction (**vérifié**, Windows) : oracle recalculé (script changé) en 237 s, sorties
  identiques à l'octet à celles d'avant (seule l'empreinte du script change dans le manifeste) ;
  aucune commémoraison `setcc` code 3 ni 13 en 2020-2050 (codes 2 : 3 483, 10 : 184) ; exécution
  suivante sans recalcul, manifeste identique ; `--check` rend 0 en 4,8 s, nombres mesurés identiques
  à l'octet au fichier versionné.
- **Fait au lot P08** (10 décembre 2026) : le registre est branché (section 7.5, « Fait au lot P08 ») ;
  `summary.json` ajoute `unmeasuredDecisions` et `attributedSettingsDifferences` (par catégorie),
  `differences.json` la catégorie de chaque écart des réglages.

### 8.8 Critère de fin de la phase

- `liturgie:comparer -- --check` passe sur 2020-2050, toutes les clés bloquantes actives, pour les deux
  passes (section 7.5).
- Passe de fidélité (`divinum-officium`) : 0 écart non classé ; 0 `vigilia-bug` ouvert sur une clé
  bloquante ; `pendingR1` à 0.
- Passe des réglages (`current`) : chaque écart avec DO est attribué à une décision du registre, compté
  et listé ; aucun n'est sans explication. C'est le sens du critère « aucun écart inexpliqué » de la
  spécification sous la politique A.
- Contrôles annexes : transferts 70 sur 70 ; substitutions égales aux lignes 1960 de `Generale.txt` ;
  `calendar_entries` égal au calendrier fusionné de DO.

### 8.9 CI

Nouveau job « Liturgie » (`timeout-minutes: 60`), actions épinglées par SHA comme les autres :

1. code, Node, `npm ci` ;
2. copie de DO (même cache que le job « Contenu »), `contenu:sources` si besoin, `contenu:construire` ;
3. `actions/cache/restore` de `.cache/reference/liturgy/oracle` (dernier oracle du système) ;
4. `npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary` (rien à faire si le cache est
   bon ; `--ordinary` depuis la phase 3) ;
5. `actions/cache/save` aussitôt (un échec de la comparaison ne perd pas l'oracle), sous l'empreinte
   du manifeste, s'il a changé ;
6. `npm run liturgie:comparer -- --check` ;
7. `npm run liturgie:mesurer` (rapport seulement ; jamais d'échec sur un temps).

Cache manqué : 25 à 30 min sur un exécuteur à 2 cœurs (**supposé**).

Sortie de l'oracle sous Windows et sous Linux. `liturgy-expected-counts.json` est un seul fichier,
contrôlé en local et en CI : une sortie qui diffère ferait échouer l'un des deux. Causes possibles :
ordre des clés de hachage (Perl compilé autrement : `PERL_HASH_SEED=0` ne fixe l'ordre que pour une
même compilation), casse des noms de fichiers (Linux la respecte, Windows non), version de Perl.

- `transfered()` (`Dir` l. 233-290) parcourt `%transfer` avec `each`. Ses quatre appels (`hc` l. 159,
  169, 222, 228) n'en testent que la vérité ; les clés rendues (« MM-JJ ») sont toujours vraies.
  L'ordre ne change donc l'issue que si la seconde boucle (`tempora:$version`, l. 283-287) rend une clé
  et laisse son itérateur à mi-course (il n'est pas remis entre deux appels). Lecture du 4 décembre :
  elle ne devrait jamais rendre, car `$transfer{$key}` y cherche un nom de fichier du temporal dans un
  hachage hors de portée de la boucle précédente (commentaire « TODO » de DO, l. 274-282) ; **supposé**.
  P01 le vérifie par un diagnostic (`diagnostic\ttransfered-tempora-return\t<n>`, attendu 0 sur
  2020-2050). Mesuré au lot P01 : 0 sur 2020-2050, pour 41 565 appels (office et messe). Le
  diagnostic compte les appels où le hachage `%transfer` du paquet n'est pas vide, seule condition
  pour que la boucle rende : borne haute, exacte à 0 (**vérifié**). Ce hachage n'est jamais rempli :
  dans `Dir`, seuls `my %transfer` (l. 256) et `my @transfer` (l. 164) portent ce nom.
- Le manifeste de l'oracle note l'empreinte de chaque (domaine, année) et la plateforme.
- Première exécution en CI (P02) : le job écrit ces empreintes dans son journal (sans texte).
  - Égales à celles de Windows : elles entrent dans `oracleFingerprints` ; `--check` les contrôle sur
    les deux plateformes.
  - Différentes : la CI Linux devient la référence (c'est elle qui garde le merge). Le job écrit aussi
    l'empreinte de chaque ligne (date, domaine, messe : sha256, sans texte) ;
    `liturgie:oracle -- --compare-fingerprints <fichier>` liste en local les jours qui diffèrent.
    Chaque jour est expliqué dans `docs/fidelite.md` et noté dans `platformDependentDays` des nombres
    attendus. Sur l'autre plateforme, `--check` exclut ces jours seulement, avec un avertissement qui
    nomme la plateforme, et échoue sur tout autre écart. Les classements de ces jours y sont laissés
    de côté, avec un avertissement (section 8.7).
  - Mettre à jour les nombres quand la référence est Linux (ajouté après la relecture de P02) : sous
    Windows, `--update-expected-counts` est refusé, et un nombre qui dépend des jours n'y est qu'un
    avertissement. Un lot qui change les nombres (clés activées, écarts classés) pousse donc sa
    branche ; `--check` échoue en CI sur ces nombres ; le job écrit alors dans son journal
    `liturgy-expected-counts.measured.json` (nombres mesurés sous Linux, sans texte) ; on le recopie
    dans `tools/reference/liturgy-expected-counts.json`, on relit le diff (seuls les nombres attendus
    doivent changer ; `comparedKeys` et `platformDependentDays` sont ceux du fichier), on le justifie
    au commit. Le fichier mesuré sous Windows ne convient pas : il compte sans les jours ôtés.
- Lot P02 : job écrit (`.github/workflows/ci.yml`). Il ne sauve pas la copie de DO (le job « Contenu »
  le fait) ; il sauve l'oracle aussitôt calculé ; il écrit les empreintes de chaque sortie avec
  `--check`, et, seulement si la comparaison échoue, celles de chaque unité
  (`oracle-line-fingerprints.json`, 1,6 Mo) et les nombres mesurés. `liturgie:mesurer` est venu au lot
  P17, sur quatre années (`--from 2024 --to 2027`) pour ménager les minutes. Première exécution : **pas testée** (rien n'est poussé depuis cette piste) ; la plateforme
  de référence notée est `win32-x64`.
- Cache de l'oracle (corrigé après la relecture de P02) : la clé d'Actions ne suivait ni la version
  de Perl ni l'architecture, que compte la clé du manifeste ; après un changement de Perl, la
  restauration trouvait la clé exacte, tout était recalculé, et la sauvegarde sautée, à chaque
  exécution. Désormais, l'étape 3 restaure le dernier oracle du système (préfixe
  `liturgy-oracle-<os>-<arch>-`), le manifeste décide de ce qui est recalculé, et l'étape 5 sauve sous
  `liturgy-oracle-<os>-<arch>-<sha256 du manifeste>` quand cette clé n'est pas celle restaurée
  (`cache-matched-key`). Sans recalcul, le manifeste est réécrit identique à l'octet (**vérifié** sous
  Windows le 10 décembre 2026) : rien n'est sauvé. **Supposé** (non vérifiable hors ligne) : la sortie
  `cache-matched-key` de `actions/cache/restore` v6.1.0 ; si elle manquait, la sauvegarde serait
  tentée à chaque fois, et refusée par un simple avertissement, la clé existant déjà.
- Fusion des pistes (10 décembre 2026). La piste « oracle » (P01, P02 et leurs corrections) est
  fusionnée par `git merge --no-ff` dans `feature/phase-2-calendrier-messe`, qui porte P03 à P05.
  Aucun conflit textuel. Contrôles d'intégration (**vérifié**) :
  - le garde-fou `max-lines-per-function` de P03 s'applique au code de `tools/reference/src/liturgy`
    (règle lue par `--print-config`) : 0 dépassement ;
  - le comparateur n'importe aucune des fonctions déplacées par P03. Il lit la base directement par
    `node:sqlite` (version, table `temporal_substitutions`, commit, empreinte), avec les mêmes noms de
    table et de métadonnées que `readCalendarData` de P05. Passer par `openContentDatabase` reste
    possible (P06 ou P07), sans urgence ;
  - le lockfile n'a pas changé : `npm install --offline` puis `npm ci --offline` passent ;
  - CI : le job « Liturgie » construit la base de P04 ; le job « Contenu » lance `test:contenu` de
    tous les paquets (P05). Rien à changer dans `ci.yml`.

  Mesuré dans le dépôt principal (Windows, 12 processus) : oracle sans cache en 225 s, 97 fichiers
  identiques à l'octet à ceux de la piste (manifeste compris), puis 0,4 s avec le cache ; `--check`
  à 0 sur la base de P04 (`07b7dc18…`), nombres mesurés égaux au fichier versionné ; `test:oracle` à 0.
- Fusion des pistes « dates » et « registre » (10 décembre 2026). La piste « dates » (P07 et ses deux
  corrections) est fusionnée par `git merge --no-ff` dans `feature/phase-2-moteur`, qui porte P08
  (merge `8d34493`). Conflits de documentation seulement (`CHANGELOG.md`, `docs/architecture.md`,
  README du moteur), résolus en gardant les deux côtés. Contrôles d'intégration (**vérifié**) :
  - registre : `monthWeeksOctoberNovember`, ajoutée au registre par P07, manquait à
    `decision-register.ts` ; le méta-test de fichiers échouait (3 tests). Entrée transcrite, comptes
    des méta-tests passés à 55 entrées (commit `e4cb07d`) ;
  - index du moteur : exports des dates et du registre dans des blocs distincts, sans doublon ;
  - comparateur : le côté du moteur de P07 ne consulte aucune décision (traces vides) et compile avec
    la trace de P08 (`outcomes`) ; deux passes à 0 écart, 27 décisions non mesurées ;
  - `tools/reference/package.json` et le lockfile portaient le même ajout des deux côtés :
    `npm install --offline` ne change rien, `npm ci --offline` passe. Rien à changer dans `ci.yml`.
- Job « Liturgie » sous Linux : vert à la PR 2 (`noasman971/vigilia#4`, merge `b34194d`, 11 décembre
  2026), mêmes nombres que sous Windows (0 écart de fidélité, 968 écarts des réglages, tous
  attribués), `platformDependentDays` vide, donc mêmes empreintes de l'oracle. **Rapporté** par la
  session du merge, non revérifié depuis (hors ligne ; à confirmer par `gh pr checks 4`). Aucun jour
  dépendant de la plateforme : la procédure ci-dessus n'a pas servi.

Scripts npm : `liturgie:oracle`, `liturgie:comparer`, `liturgie:mesurer`. Noms français, comme la famille
`contenu:…` créée en phase 1.

## 9. CLI

```
liturgy-cli day <AAAA-MM-JJ> [--explain] [--json] [--policy divinum-officium|written-rubrics|current]
                [--rubric <id>=<option>]... [--db <chemin>]
liturgy-cli mass <AAAA-MM-JJ> [--mass-number <n>] [--structure] [--explain] [--json]
                 [--policy …] [--rubric …]... [--db <chemin>]
```

- Base par défaut : `content/build/public.sqlite`.
- Codes de sortie : 0 succès ; 1 erreur du calcul ; 2 usage ; 3 base absente ou de version inconnue
  (`databaseUnavailable`, nouveau). `commandNotAvailableYet` disparaît.
- `--json` : `LiturgicalDay` ou `ComposedMass` sérialisés (dates en `AAAA-MM-JJ`).
- `--structure` : sans les textes (en-tête et sources).
- Parties ajoutées (23 décembre 2026) : `mass` les annonce dans l'en-tête et les montre à leur place,
  `[Prelude]` avant les propres, `[Post Missam]` après, avec leurs sources ; `--json` :
  `composed[].prelude` et `composed[].postMissam`.
- Textes : ceux de la base, jamais réécrits ; jetons `$…` montrés tels quels ; `⟦manquant …⟧` montré.
- Hors 2020-2050 : ligne « Non comparé à Divinum Officium pour cette année ».
- Un jour où les options d'une décision non décidée divergent : bloc « Décision à valider » (entrée
  `provisional`) ou « Décision en attente » (entrée `pending`), avec l'option prise, l'autre issue, les
  règles et les lignes de DO.
- `runCommandLine` reste pure : l'ouverture de la base est injectée.

**Fait au lot P16** (11 décembre 2026), `packages/liturgy-cli` (`README.md` du paquet). Précisions :

- `runCommandLine(args, environment)` : `environment.openEngineData(chemin | null)` rend l'instantané,
  la lecture des textes et `close`, appelée même après une erreur. L'hôte Node (`open-engine.ts`,
  `node:sqlite`) n'est importé que par `cli.ts`. Un chemin relatif de `--db` se lit depuis le dossier de
  l'appelant (`INIT_CWD` de npm, sinon le dossier courant) ; la base par défaut est celle du dépôt, quel
  que soit le dossier courant.
- Code 3 : toute `ContentDatabaseError` (absente, occupée, illisible, autre version de schéma), même levée
  pendant la composition. Code 2 aussi pour une messe que le jour n'a pas (`--mass-number`), connue
  seulement après le plan, et pour une valeur d'option vide (`--db=`, `--db ""` : un chemin vide
  désignerait le dossier courant ; relecture de P16).
- `--json` de `mass` : `{ plan, composed }` (le `MassPlan`, puis une `ComposedMass` par messe
  composée), car la `ComposedMass` seule ne porte ni les clés de l'Ordo ni la couleur. Les `Map` du
  jour (tables de transfert de l'année) deviennent des objets.
- Sans `--mass-number` : la messe que montre le plan ; toutes si le plan les laisse « au choix »
  (`massNumbersShown`).
- Blocs des décisions : montrés avec ou sans `--explain`, pour chaque décision du registre consultée
  dont les options divergent ce jour-là et dont l'état n'est pas `decided` ; une application par issue
  (office et messe réunis). Le titre d'un bloc « Décision à valider » dit le réglage courant du
  registre, sans le dire appliqué : sous une autre politique ou avec `--rubric`, la ligne « Option
  prise » dit l'option de ce calcul (relecture de P16). Une sortie qui cite le Code finit par la note
  des numéros « à vérifier » (décision du propriétaire du 4 décembre 2026) : toujours pour `day`, dont
  la ligne du tableau des préséances cite CR n. 91 ; pour `mass`, dès qu'un bloc ou l'explication le
  cite.
- Cas limites (section 10.3, `test-content/edge-cases.test.ts`) : chaque date du tableau, et chaque
  jour de ses lignes « chaque année » ou comptées (301 cas pour 300 jours, le 27 avril 2038 étant dans
  deux lignes ; et la coquille des trois 3 février). Les
  valeurs de DO y sont écrites sous la forme de la clé de la comparaison (`comparable-day.ts`,
  `commemoration-key.ts` : fichiers normalisés, couleurs ramenées, mémoires sous leur identifiant), pas
  telles que DO les écrit ; la forme de la Propagation (`PlannedMass.propagation`) n'est pas une clé de
  l'oracle (son effet est dans les mémoires et dans `missa.propers.Oratio`). Rangs du Triduum et des
  féries du 17 au 23 décembre, semaine `093` et `11-02oct` ont leurs propres tests (relecture de P16).
- Pas d'option pour `popeName`, `bishopName` ni `papalCoronation` (ni le plan ni cette section ne les
  demandent) : dette notée au `README.md` du paquet.

## 10. Tests

### 10.1 Sans base (`npm test` : ni base, ni réseau, ni Perl)

- Dates : Pâques 2020-2050 en dur ; 1583-4099 contre un second algorithme ; Avent ; lettre
  dominicale ; semaines sur les cas limites ; clé du sanctoral en année bissextile ; Quatre-Temps.
- Transferts : une suite par règle T1-T17.
- Branches : chaque fonction, de part et d'autre de chaque seuil (6, 5, 4.9, 3.9, 2.1, 1.4, 1.1).
- `climit1960` : table de vérité complète.
- Commémoraisons, Gloria, Credo, préface : tables de cas.
- Textes : variantes, conditions, renvois gardés, repli de domaine, `~(`, `⟦manquant`, avec des textes
  de remplissage.
- Registre : tests dans les deux sens et méta-tests (section 7.4). Catalogue des règles.
- Déterminisme : même entrée, même sortie ; égalité avec et sans mémo.
- Fuseaux horaires : `packages/liturgy-cli/test/time-zones.test.ts` pose `process.env.TZ` à
  `Pacific/Kiritimati`, `America/Los_Angeles`, `Europe/Paris`, autour des changements d'heure du
  2026-03-29 et du 2026-10-25. Le résultat ne change pas. (Le moteur n'a pas les types Node : ce test vit
  dans la CLI.)
- Inversions latentes : les n° 1 à 5 impossibles sur 1583-4099 (calcul de dates seulement).
- `tools/reference/test/` : normalisation, clé des commémoraisons, lecture des lignes de l'oracle (zod),
  classement ; fixtures sans texte liturgique.

### 10.2 Avec la base (`npm run test:contenu`)

- La racine lance `test:contenu` de chaque paquet (`--workspaces --if-present`).
- `content-reader/test-content` : ouverture, version, 336 entrées ; en-têtes de tous les fichiers
  comparés, fichier par fichier, à des requêtes directes (sections et variantes dans leur ordre,
  condition, texte, drapeau ; noms triés, sans doublon) ; `findVariants` sur quatre fichiers ; durée de
  `readCalendarData` affichée (`--silent=false`).
- `liturgy-cli/test-content` (le paquet qui dépend du moteur et du lecteur ; le moteur ne dépend pas du
  lecteur, même en test) :
  - fichiers nommés par le moteur présents dans l'instantané ;
  - cas limites (10.3), sous la politique `divinum-officium` : valeurs attendues = sorties de DO,
    notées en dur avec la date de la mesure ; pour les jours où une lecture écrite s'en écarte, aussi
    l'issue sous `written-rubrics`, celle de `current` tant que le registre ne règle pas autrement une
    décision consultée ce jour-là (relecture de la fusion de P15 et P16 : une réponse du propriétaire ne
    demande aucun changement à ces tests) ;
  - exemples des décisions, une fois par option ;
  - invariant n. 91 (section 5.6), sous la politique `divinum-officium` ; test de l'OCC (transcription
    « à vérifier », section 5.6) ;
  - renvois de domaine résolus dans le domaine du lecteur ;
  - messe de chaque jour de 2026 composée sans exception.

### 10.3 Cas limites (dates calculées, vérifiées par calcul civil)

Les issues de DO citées ici se vérifient sous la politique `divinum-officium`. Quand une décision est
nommée, le test vérifie aussi l'issue de son réglage courant.

| Cas | Dates 2020-2050 | Ce qu'on vérifie |
|---|---|---|
| Pâques le 25 mars (la plus précoce de 2020-2050) | 2035-03-25, 2046-03-25 | Annonciation le lundi 2 avril, S. Joseph le mardi 3 (`325` l. 7, 9 ; T11, T12) ; 28 dimanches après la Pentecôte |
| Pâques le 31 mars | 2024-03-31 | Annonciation (Lundi saint) transférée au lundi 8 avril (`331` l. 9) ; S. Joseph gardé le 19 mars (mardi de la Passion) ; 27 dimanches après la Pentecôte |
| Pâques tardive | 2038-04-25 | 23 dimanches après la Pentecôte ; litanies le mardi 27 avril ; T13 |
| Année bissextile | 2024-02-24 à 2024-02-29 ; 2048 | clé du sanctoral ; S. Matthias le 25 |
| Annonciation empêchée | 2024, 2027, 2029, 2032, 2035, 2040, 2043, 2046 | T11 |
| S. Joseph empêché | 2023, 2028, 2034, 2045 (dimanche) ; 2035, 2046 (Semaine sainte) | T12 ; `annunciationAndJosephAfterEaster` |
| 8 décembre un dimanche | 2024, 2030, 2041, 2047 | Immaculée avant le IIe dimanche de l'Avent |
| 2 novembre un dimanche | 2025, 2031, 2036, 2042 | dimanche gardé ; Défunts le 3 (messes 1 à 3) ; `11-02oct` sans effet |
| Dimanches après l'Épiphanie reportés | 2035, 2046 (28 dimanches) ; 2024, 2027, 2029, 2032, 2040, 2043 (27) | `Epi<n>` à l'office, `PentEpi<n>` à la messe ; 2043-11-01 |
| Avent | 1er dimanche du 27 novembre (2022) au 3 décembre (2023) ; 24 décembre un dimanche : 2023, 2028, 2034, 2045 | `12-24s` (T4) ; féries du 17 au 23 à 4.9 |
| Quatre-Temps de septembre | mercredis du 18 au 24 (2026-09-23) ; 13 jours sous S. Matthieu | semaine `093` |
| Christ-Roi | 2026-10-25, 2027-10-31 | T2 |
| Triduum | 2026-04-02 à 2026-04-04 | rang 7 ; « Full text » ; couleurs ; `[Prelude]` et `[Post Missam]` (`added-parts.test.ts`) |
| Saint Nom | dimanche 5 janvier : 2020, 2025, 2031, 2042, 2048 | T1 ; `holyNameSundayJanuary5Commemoration` |
| 13 janvier un dimanche, samedi 12 | 2030, 2036, 2041, 2047 | Sainte Famille sans mémoire ; `saturdayJanuary12Office` |
| Dimanche 29-31 décembre | 12 jours | `christmasOctaveSundayCommemoration` |
| S. Étienne et Saints Innocents | 26 et 28 décembre, chaque année (sauf un dimanche : `Nat1-0` gagne) | Credo sous les deux options de `credoSecondClassFeasts` (CR n. 475d) |
| Missions | 31 dimanches ; 2026-10-18 (S. Luc) ; 2024-10-20 (`Commune/Propaganda` en mémoire, jamais gagnante) | `missionSundayCollect` : messe du dimanche, mémoire de la Propagation |
| Rogations et S. Marc | 8 jours | `rogationsGreaterLitanies` |
| 18 mai | chaque année ; Ascension le 18 mai : 2023, 2034, 2045 | `papalCoronationAnniversary` : DO ajoute l'oraison même ces jours-là ; lecture écrite (CR n. 449-450) : omise le 18, renvoyée au 19 ; tests dans les deux sens |
| 1er mai un dimanche | 2022, 2033, 2039, 2044, 2050 | fête gardée, **pas de transfert** |
| 16 juillet un samedi | 2022, 2033, 2039, 2044, 2050 | T8, `07-16sab` |
| Nativité de S. Jean-Baptiste empêchée | 2022, 2033, 2038, 2044 | T14 |
| 2 février un dimanche de Septuagésime | 2042, 2048 | T10 |
| 6 août, 9 novembre un dimanche | 2023, 2028, 2034, 2045 ; 2025, 2031, 2036, 2042 | T7 ; b2 |
| Toussaint un dimanche | 2026-11-01 | `firstClassFeastOnSundayPreface` |
| Écart de données de DO | 2049-03-09 | `massPrecedenceRanks` ; sous `divinum-officium` : `color` violet, `mass.1.color` blanc ; sous `current` (`office-ranks`) : messe de la férie, `mass.1.color` violet |
| Coquille de titre chez DO | 3 février 2020, 2025, 2031 | `mass.1.color` : vert chez Vigilia, blanc chez DO ; classé `divinum-officium-bug` |

### 10.4 Comparaison (outil, hors `npm test`)

`liturgie:comparer -- --check` sur 2020-2050 : critère de fin (section 8.8).

## 11. Performance

- Mesure : `npm run liturgie:mesurer` (`tools/reference/src/liturgy/measure-engine.ts`).
  - base publique, adaptateur Node, 2020-2050 ;
  - par jour : `computeDay`, `planMass`, `composeMass(1)` ; médiane, 95e centile, maximum ; froid
    (ouverture, `readCalendarData`, premier jour) et chaud ;
  - lectures de `TextLookup` par jour ; tas en fin de série ;
  - horloge injectée (`measureDays(…, now)`) : la fonction se teste sans attendre.
- Sortie : `.cache/reference/liturgy/performance.json` ; résumé dans `docs/calendrier.md` (machine,
  version de Node, date).
- Budget (décision technique) : 5 ms par jour au chaud sous Node ; 20 ms sous `node --jitless`. Ce
  dernier approche un moteur sans compilation à la volée (**supposé** : rapport avec Hermes inconnu).
- Rapport seulement : un temps ne fait jamais échouer la CI.
- Téléphone : phase 3 (AVD `Pixel_9`, puis un vrai téléphone). Rien n'est affirmé avant.
- Leviers si c'est lent : mémo par année ; index des en-têtes préchargé ; motifs compilés une fois ;
  sections composées à la demande.

Fait au lot P17 (23 décembre 2026 ; tableau et réserves : [calendrier.md](../calendrier.md),
« Performance » ; outil : `tools/reference/README.md`) :

- Deux séries au chaud. Avec un seul `TextLookup`, les textes d'un jour servent aux suivants, et la
  médiane dépend de la plage mesurée. Une seconde série relit les textes chaque jour.
- Résultat sur 2020-2050 (Intel Core i5-12400, Windows, Node 22.14.0), textes relus chaque jour,
  médiane et 95e centile : 0,4 et 0,9 ms sous Node, 2,4 et 4,3 ms sous `--jitless` (mesure refaite à la
  relecture ; 0,7 et 1,6, 3,3 et 7,5 ms sur un poste plus chargé). Dans le budget. Départ à froid : 88 ms
  sous les deux modes (156 et 171 ms avant), surtout `readCalendarData`. Sous Node, les jours les plus
  lents changent d'une mesure à l'autre ; sous `--jitless`, le 25 janvier et le 22 février sont vraiment
  plus longs (environ 8 ms de propres).
- Levier pris : une transaction de lecture gardée jusqu'à la fermeture, dans l'adaptateur Node
  (section 4.3). Hors transaction, SQLite prend et rend un verrou de fichier à chaque requête : 0,1
  à 0,2 ms sous Windows, au lieu de moins de 0,01. Sur 2026, textes relus, la médiane passe d'environ
  4 ms à moins de 1 ms (mesure refaite à la relecture, cinq paires alternées).
- Relecture du lot : un 95e centile au-dessus du budget (5,7 ms sur 2024-2027, première mesure) venait de
  la charge du poste, pas de la plage : 1,3 à 1,9 ms à sept mesures refaites. Le processus mesuré dit
  s'il a WebAssembly ; un mode qui n'est pas celui demandé rend la mesure impossible (code 2), pour
  qu'un `--jitless` perdu ne passe pas inaperçu.
- Leviers laissés : ceux de la liste, et le motif de `finishDayOration` (`src/mass/orations.ts`), qui
  relit toute l'oraison. Le moteur n'a pas été changé : le budget est tenu, et chaque changement
  demande une comparaison complète. **Motif corrigé le 1er janvier 2027**, après comparaison complète : aucun texte ne
  change ([performance.md](../performance.md)).
- `node --jitless` n'a pas WebAssembly : Node ne peut pas y retirer les types. La mesure les retire
  avant, et un chargeur sert ces sources aux deux modes (**vérifié**).
- `now` est injecté dans `measureEngine` (hôte de la mesure) ; le nom `measureDays` de cette section
  n'existe pas dans le code.

## 12. Documentation

| Document | Contenu | Lot |
|---|---|---|
| [calendrier.md](../calendrier.md) | une section par règle, avec ses références, **avant** le code ; résumé des décisions de rubriques ; performance | chaque lot du calendrier |
| `docs/messe.md` (nouveau) | règles de la messe, avec références | P12, P13 |
| [decisions-rubriques.md](../decisions-rubriques.md) (nouveau) | registre complet (section 7.1) : question, règles, DO, lecture, options, réglage courant, état, jours ; puis impact | P00 (création), P08, P15, et chaque réponse du propriétaire |
| [validation-des-rubriques.md](../validation-des-rubriques.md) (nouveau) | dossier de validation pour le propriétaire : une section par entrée du registre, avec les jours touchés par chaque option ; tenu à la main (section 7.5) | P15 (création), chaque réponse du propriétaire, chaque changement du registre |
| [fidelite.md](../fidelite.md) | comparaison liturgique : clés, nombres, écarts classés, inversions latentes | P02, P17 |
| [modele-de-donnees.md](../modele-de-donnees.md) | schéma 2, sens élargi de `is_day_dependent` | P04, P06 |
| [architecture.md](../architecture.md) | paquets, dépendances, contrat de données | P05, P17 |
| `THIRD_PARTY_LICENSES.md` | fichiers portés de DO | chaque lot qui porte |
| `CLAUDE.md`, `CHANGELOG.md` | état, commandes, pièges | P17 |

## 13. Lots

Le détail (fichiers, livrable, vérification) est dans le plan de la phase. Chaque lot finit par
`typecheck`, `lint`, `format:check`, `test`, `verifier-droits` ; s'il touche la base, aussi
`contenu:construire`, `test:contenu`, `contenu:comparer -- --check`, `contenu:non-regression` ; s'il
touche le moteur ou le comparateur, aussi `liturgie:comparer -- --check`.

| Lot | Contenu | Dépend de |
|---|---|---|
| P00 | Documents de conception commités : ADR, `calendrier.md`, `decisions-rubriques.md` (registre transcrit) ; décisions du propriétaire du 4 décembre 2026 reportées | — |
| P01 | Oracle Perl, lanceur, cache, graine, empreintes (annexe), lignes 1960 de `Generale.txt` lues | P00 |
| P02 | Comparateur à deux passes (section 7.5), classement (dont la garde « base au schéma 1 », `pendingR1`), nombres attendus, job « Liturgie » (section 8.9) | P01 |
| P03 | Garde-fous ESLint ; substitutions Perl déplacées dans le moteur | P00 |
| P04 | Corrections de contenu (renvois de domaine, `~(`) ; copie `public-p04.sqlite` à la fin | P03 |
| P05 | Contrat `engine-data`, `content-reader` (`TextLookup`, deux tsconfig) | P03 |
| P06 | Schéma 2 (`temporal_substitutions`), fiche `do-latin` étendue (R1 accordée) ; non-régression contre `public-p04.sqlite` | P04, P05 |
| P07 | Dates ; clé `temporal` à 0 écart ; `tools/reference` dépend du moteur | P02, P03 |
| P08 | Registre (transcrit de `decisions-rubriques.md`, états `provisional` et `pending`), politiques, explication, attribution dans le comparateur | P02, P03, P07 |
| P09 | Transferts, temporal, sanctoral, officestring, fichiers spéciaux ; `liturgy-cli` prend `test-content` | P05, P06, P07, P08 |
| P10 | Occurrence, préséance, classe, n. 91, inversions latentes, test de l'OCC (transcription « à vérifier ») | P09 |
| P11 | Commémoraisons (Laudes, messe) | P10 |
| P12 | Plan de la messe (clés, gagnant de la messe) | P11 |
| P13 | Composition des propres ; point de décision `nonRubrica1960Condition` | P12, P04 |
| P14 | Couleur : `color` (office) et `mass.<n>.color` | P12 |
| P15 | Options qui manquent encore, rapports d'impact, dossier de validation pour le propriétaire (point par point) | P11 à P14 |
| P16 | CLI | P13, P14, P08 |
| P17 | Performance, CI, documentation, PR finale, tag `phase-2` | tous ; `pendingR1` = 0 |

PR :

- PR 1 : P00 à P06.
- PR 2 : P07 à P12.
- PR 3 : P13 à P17.
- Merge seulement avec la CI verte (`gh pr checks`). PR 2 et PR 3 portent du code de DO : la réponse
  R2 (4 décembre 2026) l'accepte avec la pratique de la phase 1 ; les merges n'attendent rien d'autre.

## 14. Risques

| Risque | Parade |
|---|---|
| Oracle lent en CI (cache manqué) | cache par manifeste ; `timeout-minutes: 60` ; sauvegarde du cache avant la comparaison |
| Sortie de l'oracle différente sous Linux | procédure de la section 8.9 : empreintes par (domaine, année), `--compare-fingerprints`, jours expliqués et notés dans `platformDependentDays` ; la CI Linux fait foi |
| Ordre des clés Perl | `PERL_HASH_SEED=0`, `PERL_PERTURB_KEYS=0` ; diagnostic `transfered-tempora-return` |
| Port trop gros pour une fonction | `max-lines-per-function` à 40 ; une branche = une fonction |
| Lignes de DO citées décalées | relire avant chaque port ; citer le nom de la fonction avec la ligne |
| Base au schéma 1 lue par le comparateur (lot du moteur avant P06) | garde bornée et comptée (`pendingR1`, section 4.4) ; P06 passe avant P09 ; `pendingR1` = 0 exigé à la fin |
| Lecture écrite appliquée puis refusée par le propriétaire | réglage par entrée : `status` change, le moteur n'est pas réécrit ; l'option `do` reste testée et comparée (passe de fidélité) |
| Écart caché derrière une décision | deux passes (section 7.5) : le port se mesure sous `divinum-officium` ; sous `current`, un écart sans décision fait échouer |
| Validations du propriétaire tardives | les réglages provisoires restent, marqués « à valider » partout (registre, CLI, rapports) ; aucune ne bloque le code |
| Registre perdu avec le dossier de conception | transcrit dans `docs/decisions-rubriques.md` dès P00, avant tout autre lot |
| Bizarrerie de DO portée par erreur comme règle | `isDoOnly` ; liste dans `docs/fidelite.md` (« Règles propres à DO »), tenue égale au catalogue par un test |
| Lecture synchrone impossible dans l'app | repli C ou D de la section 4.2 |

## 15. Corrections apportées aux propositions

Vérifiées le 4 décembre 2026, dans la copie de DO.

| Erreur | Correction |
|---|---|
| `getproprium` et `getfromcommune` portés pour la messe | Définis (`pr` l. 571, 627), jamais appelés : `proper-items.ts` = `getitem` seulement |
| « 1er mai un dimanche → T13 » | T13 ne joue qu'en 2038 ; un 1er mai un dimanche garde la fête, sans transfert |
| 9 renvois de domaine à garder | 2 textes (`C10b`, `C10n` `[Oratio]`) ; « 55 » compte des oraisons. Corrigé au lot P04 : la règle, appliquée à tout texte de l'office que la messe lit, en garde 24 ; à la relecture, 138 sections héritées s'y ajoutent (section 4.5) |
| Rose : violet supposé chez DO | DO met `deeppink` 62 jours : l'option `do` est rose |
| `massPrecedenceRanks` : option `do` = rangs de l'office | Option `do` = rangs `missa` (Ste Françoise gagne la messe du 2049-03-09) ; `office-ranks` est la lecture écrite |
| RM n. 453 douteux | Existe ; RM n. 444-446 cités aussi |
| Ordre des commémoraisons : CR n. 109 | CR n. 113-114 (n. 109 manque dans la traduction) |
| `dedicationFeasts` confirmation | Désaccord : DO ne marque pas `11-18r` en 1960 |
| Sortie de l'oracle : 14 Mo par année | 24 Mo pour les 31 années |
| `max-lines-per-function` sur tout le code | Sur `src` seulement (tests : 30 dépassements) |
| Contrôle n. 91 « 0 inversion » | Il tolérait T28 × S28, oubliait les 4 samedis 12 janvier, comparait les dimanches de l'octave de Noël au saint d'avant le remplacement |
| Dernier Évangile toujours l'Initium | Exceptions `no Ultima Evangelium` (Noël 3e messe, `Quad6-0r`, `Quad6-4rm2`) |
| n. 91 codé comme règle | Étiquettes et test d'invariant seulement |
| Ordre des clés Perl ignoré | `PERL_HASH_SEED=0`, `PERL_PERTURB_KEYS=0` |
| « non rubrica 1960 » : désaccord | Avec le contexte complet du jour, `evaluateCondition` rend faux, comme DO : confirmation, à proposer de clore |
| Couronnement : chaque 18 mai, sans autre lecture | CR n. 449-450 : omise les jours des n° 1, 2, 3 et 8 du n. 91, renvoyée au jour libre suivant ; 18 mai à l'Ascension en 2023, 2034, 2045 ; trois options |
| Lectures non explicites avec une `writtenRubricsOption` | Règle : non nulle seulement si `readingIsExplicit` ; 8 entrées passent à `null` (dont Saint Nom, fêtes du Seigneur, Rameaux, préface des samedis de Noël), 26 en tout ; méta-test |
| Missions : « messe votive » de la Propagation | Messe du dimanche ; la Propagation en mémoire (`Commune/Propaganda`, jamais gagnante) |
| Option `do` de la couleur : « la couleur de la messe » | DO : une couleur par domaine, tirée du titre du gagnant ; couleur du jour = office ; 2049-03-09 et 3 février (coquille) |
| Samedi 12 janvier : « VAR n. 24 dit l'office de la Vierge » | VAR n. 24 et CR n. 213 placent le début de 1 Co ce samedi ; l'office de la Vierge (office ordinaire, CR n. 169) lit l'Écriture occurrente aux deux premières leçons (CR n. 221a) : lecture explicite, à valider |
| Branche `epiphany-week-commune` sans portée | Féries après le Ier dimanche après l'Épiphanie, avant le 13 janvier (VAR n. 23 ; `hc` l. 1766-1777) |
| « 10 sur 70 sans la règle de DO » | 10 sur 70 avec la règle écrite (CR n. 453) ; les 60 autres ne diffèrent que par le dimanche des Missions |
| R1 en attente : « P06 seul attend » | Les jours à cible de `Generale.txt` (425) feraient échouer `--check` : classement automatique borné (section 4.4) |
| Registre hors du dépôt jusqu'à P08 | `docs/decisions-rubriques.md` dès P00 ; empreintes des prototypes en annexe pour P01 |
| `knownDays` mêlant règle et désaccord | `appliesOn` et `disagreesOn` séparés ; contrat de `decisionDisagreements` (section 8.7) |
| Couleur comparée sans le gagnant de la messe | Clés `color` (office) et `mass.<n>.color` ; P14 dépend de P12 |
| P08 modifiait des fichiers de P02 sans en dépendre | P08 dépend de P02, P03, P07 ; dépendances de `tools/reference` ajoutées en P07 (moteur) et P09 (lecteur) |
| Non-régression de P06 contre la base de la phase 1 | Contre `public-p04.sqlite` (copie après P04) |
| `TextSource`, `TextDomain` en double | `TextLookup` ; `TextDomain` importé de `database-schema.ts` |
| Méta-tests de fichiers dans le moteur | Moteur : méta-tests purs ; lecture de fichiers dans `tools/reference` |
| `nonRubrica1960Condition` sans lot | P13 |
| Oracle Linux différent : pas de plan | Section 8.9 : diagnostic, empreintes, procédure de première CI, `platformDependentDays` |
| `test-content` hors des tsconfig | `content-reader` : `tsconfig.node.json` ; `liturgy-cli` : `include` étendu en P09 |

Corrections du lot P00 (relecture avant le commit, 4 décembre 2026) :

| Erreur | Correction |
|---|---|
| Section 10.3 : années à 27 dimanches après la Pentecôte sans 2029 | 2029 ajoutée. Preuves : calcul civil (Pâques le 1er avril 2029, Ier dimanche de l'Avent le 2 décembre) ; semaines `PentEpi4` à `PentEpi6` dans la sortie de l'oracle de 2029, comme en 2024, 2027, 2032, 2040 et 2043 |
| Comparaison sous `current` seule, alors que la politique A écarte `current` de DO | Deux passes : fidélité sous `divinum-officium`, réglages sous `current` (section 7.5) |
| Réglage provisoire `do` partout, questions R1 à R3 ouvertes | Décisions du propriétaire du 4 décembre 2026 reportées (section « Décisions du propriétaire ») |

Corrections de la relecture adverse de P00 (9 décembre 2026, vérifiées dans la copie de DO et la
sortie des prototypes) :

| Erreur | Correction |
|---|---|
| `credoSecondClassFeasts` : lecture et option `listed-feasts-only` sans CR n. 475d ; le réglage courant ôtait le Credo les 26 et 28 décembre | n. 475a et 475d ajoutés (Credo le dimanche et dans les octaves de Noël, de Pâques et de la Pentecôte, même aux fêtes qui y tombent). DO dit le Credo ces jours-là chaque année de 2020 à 2050. Cas limite et test (section 10.3, lot P12) |
| `vigilsOmitted` : 10 jours | 19 : 10 par la branche c3 (28 juin, 9 août), 9 par les tables (`f.txt` l. 11 : 23 juin ; `b.txt` l. 27 : 14 août). Le nombre 10 de la section 5.4 reste juste pour c3 |
| Section 10.3 : 2024 avec 2035 et 2046 (« Annonciation et S. Joseph transférés ; 28 dimanches ») | En 2024 (Pâques le 31 mars), seule l'Annonciation est transférée (au 8 avril) et l'année a 27 dimanches après la Pentecôte : deux lignes |
| Branche c5 en `hc` l. 378-380 ; XXIIIe dimanche en `Date` l. 71-72 | `hc` l. 379-381 (l. 378 ferme c3) ; `Date` l. 69-71 |
| Section 4.4 : « la Semaine sainte, les féries du temps pascal et trois dimanches après la Pentecôte » | Liste des 25 remplacements par période (vendredi de la Passion, dimanche `Pasc3-0`, féries après la Pentecôte compris) |
| `annunciationAndJosephAfterEaster` : CR n. 96a cité sans être rendu | Lecture complétée : n. 96a (place propre de l'Annonciation, comme DO), ou n. 98 (office empêché le premier) étendu à deux fêtes qui ne tombent pas à des jours successifs (formulation de la seconde relecture, ci-dessous) ; question reformulée, réglage `do` inchangé |
| « 17 entrées qui écartent Vigilia de DO » | 17 réglées sur une autre option que `do`, dont 3 sans effet en 2020-2050 en phase 2 |
| Registre : `disagreement` à une seule option, contre la convention « au moins deux options » | Règle de la section 7.1 recopiée dans les conventions du registre ; sorte provisoire notée pour 5 entrées de phase 5 |
| « CR, rubriques du bréviaire » cité comme un numéro | « — », numéros à relever en phase 5 (CR n. 138-268) |

Corrections de la seconde relecture adverse de P00 (9 décembre 2026, vérifiées dans la traduction de
l'aide de DO et dans le registre) :

| Erreur | Correction |
|---|---|
| `annunciationAndJosephAfterEaster` : CR n. 98 rendu comme s'il visait toute fête transférée à des jours successifs ; « le texte ne dit pas laquelle des deux règles l'emporte » | N. 98 vise plusieurs fêtes de Ire classe qui **tombent** à des jours successifs et doivent être transférées. Le 19 et le 25 mars ne se suivent pas : n. 98 ne s'appliquerait que par extension. Question : n. 96a (comme DO) ou n. 98 étendu. Réglage `do`, état `pending` et `readingIsExplicit` inchangés |
| « Deux options et une recommandation » pour chacune des 26 questions ouvertes : 12 seulement avaient deux options, 4 une recommandation | Une recommandation dans les notes de chacune des 16 questions de la phase 2 (réglages et états inchangés) ; pour les 5 à une seule option, les deux réponses possibles. Hors de la phase 2 (10 entrées) : options et recommandation dans leur phase. Section 7.1, « Points laissés au propriétaire », `calendrier.md` et registre mis d'accord |
| `calendrier.md` : nombres de la colonne « Comportement de DO » donnés pour ceux de `disagreesOn` | 4 nombres sont ceux d'`appliesOn` (`disagreesOn` nul : `holyFamilyJanuary13Sunday`, `vigilsOmitted`, `saturdayOfficeClass`, `septemberEmberUnderMatthew`), et 1 celui d'un désaccord « à mesurer » (`dayColorSource`) : phrase corrigée, entrées nommées |

## Conséquences

- Le moteur reproduit DO par construction sous la politique `divinum-officium`. Par défaut (`current`),
  il applique en plus les lectures écrites explicites, à titre provisoire ; chaque différence passe par
  le registre, et chaque écart avec DO est attribué à sa décision.
- La comparaison 2020-2050 tourne en CI dès P02, avec des clés activées lot par lot.
- La base passe au schéma 2 (R1 accordée) ; la non-régression lit les versions 0, 1 et 2.
- 25 textes changent en P04 (3 attendus), puis 138 à sa relecture (héritage de domaine) ;
  `expected-counts.json` de la phase 1 change (23 clés, puis 138), justifié aux commits.
- `liturgy-cli` devient utilisable ; son code 1 change de sens (erreur du calcul).
- La CI gagne un job d'environ 60 minutes au plus.
- Le français reste hors de la phase (phase 7).

## Vérifié, supposé, non testé

- **Vérifié** : mesures du tableau du début ; lignes de DO citées dans les sections 5 et 6 (lecture du
  4 décembre) ; existence de CR n. 113, 114, 453 dans la traduction ; absence de n. 109 ; appels de
  `getproprium` et `getfromcommune` ; dates des cas limites (calcul civil) ; état d'ESLint ; empreintes
  de l'annexe (sorties des prototypes de 2026) ; jours de `disagreesOn` listés (calcul civil, contrôlés
  par l'oracle pour le rose et les Rameaux) ; CR n. 449-450, 501, 509-510 dans la traduction.
  Relu au lot P00 : lignes des fonctions de DO de la section « Sigles » ; fichiers de l'aide cités
  (dont les deux images de l'OCC) ; cohérence des 54 entrées entre cette note, `calendrier.md` et le
  registre ; dates des cas limites de la section 10.3 (une correction, section 15). Relu à la
  relecture adverse de P00 (9 décembre 2026) : CR n. 475-476 et 96-98 dans la traduction ; Credo
  des 26 et 28 décembre et vigiles omises un dimanche (19 jours) dans la sortie des prototypes ;
  lignes de `hc` de la section 5.4 et de `Date` l. 60-72 ; lignes de `Generale.txt` valables en 1960.
  Relu à la seconde relecture (même jour) : texte de CR n. 98 ; jours empêchés de S. Joseph et de
  l'Annonciation en 2035 et 2046 (sortie des prototypes : 19 et 25 mars) ; CR n. 16, 17, 19, 69, 78, 91, 108, 111-113 et
  482-498, lus pour les recommandations du registre ; `Date` l. 195-250 et `SS` l. 885.
  Au lot P01 (9 décembre 2026) : empreintes de l'annexe retrouvées par l'oracle réécrit (35 sur 35) ;
  second parcours de `%transfer` dans `transfered()` jamais pris sur 2020-2050 (section 8.9) ;
  sorties de l'oracle identiques d'une exécution à l'autre sous Windows.
  À la relecture de P02 (10 décembre 2026) : séparateurs des oraisons dans l'oracle réel (section
  8.5) ; `prayer('Oremus')`, `$oremusflag`, `expand` ; vigile de la messe en 1960 (`pr` l. 266-279,
  section 8.4) ; manifeste de l'oracle identique à l'octet après une exécution sans recalcul.
  À la relecture de P06 (10 décembre 2026) : les trois lecteurs de la table de `Generale.txt` chez DO
  (section 4.4) ; les deux lectures de Vigilia rendent les valeurs de `get_from_directorium`, sur un
  fichier factice et sur la copie (`test-oracle/temporal-substitutions.test.ts`).
  Au lot P09 (10 décembre 2026) : 70 tables de transfert sur 70 reproduites par règles ; jours de
  consultation des douze décisions du lot sur 2020-2050, les mêmes à l'office et à la messe, égaux aux
  dates du registre (`vigilsOmitted` : les 9 jours des tables sur 19, la branche c3 au lot P10).
  Relecture de P09 : trois `appliesOn` mesurés comptaient des années, corrigés en jours
  (`leapYearFeasts` 48, `twentyThreeSundaysAfterPentecost` 7, `septemberEmberDays` 93) ;
  `annunciationAndJosephAfterEaster` consultée 8 jours (19 et 25 mars ajoutés) ; aucune clé écrite
  deux fois dans les 70 tables de transfert (copie instrumentée) ; samedi des Quatre-Temps de l'Avent
  (`Adv3-6`) : DO laisse la messe à 2.1, avec le même gagnant, la même classe et les mêmes
  commémoraisons aux deux domaines (oracle, 31 jours ; `docs/calendrier.md`) ; textes
  de CR n. 24, 25, 71-77 et 111 dans la traduction ; `hc` l. 101-266, `SS` l. 334-347, 551-576,
  845-849, 860-917, 961-982, `Dir` l. 233-290 ; fichiers spéciaux présents dans la base (test avec
  base de `liturgy-cli`).
  Second tour de la relecture de P09 : jours de consultation des douze décisions gardés par un test
  avec base (`liturgy-cli/test-content/decision-days.test.ts` : 2020-2050, office et messe, trois
  réglages, égaux à `appliesOn`), qui vérifie aussi les paramètres des modèles de phrase ; mutations
  du moteur (jours d'arrivée de T12 à T16, vendredi et samedi des Quatre-Temps, bornes du Carême de
  l'octave ôtée, `carmelOnSaturday`, dimanche des Missions) toutes détectées par les tests ; trois
  modèles de l'explication corrigés (vigile omise d'une fête transférée, règle à part ; T11 sans
  « lundi après le dimanche in Albis » ; férie de l'Avent du 24 décembre, règle propre à DO).
  Au lot P10 (10 décembre 2026) : `hc` l. 239, 364-514, 1589-1633, 1682-1870 et 2039-2142 relus ;
  gagnant, numéro et libellé de la classe de l'office identiques à l'oracle sur 2020-2050, à la messe
  aussi (script jetable) ; jours de consultation des neuf décisions du lot et de la branche c3 égaux à
  `appliesOn` (test avec base, trois réglages) ; invariant n. 91 sur les 69 types d'année ; OCC face
  aux gagnants de DO ; inversions latentes n° 1 à 5 impossibles de 1583 à 4099 (test sans base) ;
  vigile de l'Ascension un 11 ou un 31 mai : 109 années de 1583 à 4099, aucune en 2020-2050.
  Relecture de P10 : garde de la l. 239 (`hc` l. 146-157 relues ; aucune clé du temporal dans les
  tables de transfert du calendrier général) ; listes de la marque « Festum Domini » par domaine
  (copie) ; branche du dimanche dans l'octave de Noël jamais en semaine du 29 au 31 décembre de 1583 à
  4099 ; légende de l'OCC (codes 1 à 9) ; lignes `hc` 440, 508-511, 1866-1870 ; perdants ôtés face au
  n. 91, sans écart.
  Second tour de la relecture de P10 : `hc` l. 189, 201-292, 2095-2096 relues (citations du bloc du
  sanctoral corrigées) ; la branche du commun C10 de `rankname` donne 364 jours en 2020-2050 (359
  `Commune/C10x`, 5 `07-16sab`), aux deux domaines (script jetable, puis test avec base) ; lignes de
  T3 pour 1960 lues dans `Transfer/a.txt` à `g.txt` ; test « Festum Domini » du gagnant à la l. 492 ;
  mutations du moteur (clause de l'octave ôtée, ancienne portée de `saturdayOfficeClass`, 28 décembre,
  bornes 4.9 et 6 de la vigile de l'Ascension) toutes détectées par les tests sans base.
  Au lot P11 (10 décembre 2026) : `hc` l. 534-550, 670-778, 1993-2018, `or` l. 248-625, 651-889,
  954-1146, `pr` l. 249-344, 379-565 et `SS` l. 860-917 relus (bornes corrigées au second tour de la
  relecture) ; mémoires de Laudes et de chaque messe
  identiques à l'oracle sur 2020-2050 (11 323 jours, 11 592 messes) ; jours de consultation des cinq
  décisions du lot égaux à `appliesOn` (test avec base, Laudes et messe 1, deux réglages) ;
  répartition des mémoires de Laudes (7 903, 3 286, 134).
  Relecture de P11 : branches sans cas en 2020-2050 gardées par des tests sans base (paire « Festum
  Domini », 28 juin un dimanche, Épiphanie à Laudes, seuils de `climit1960` dont le 16 juillet sous
  C10, vigile à Laudes, clés triées en chaînes, code 22, plafond 3, clé de 999 ou moins, règle « no
  Sancti commemoratio », Ire classe à Laudes, dispense de l'octave de Noël, grandes litanies un
  dimanche de IIe classe, champ `laudesCommemorations`) ; 28 mutations du moteur (les 23 de la
  relecture et 5 de la correction) toutes détectées par les tests sans base ; 2021-04-25, messe 1,
  sous les deux réglages (test avec base) ; `or` l. 975-1146 et `pr` l. 293-333, 461-509 relus
  (lignes citées corrigées en partie : le second tour en a trouvé d'autres) ; renvois des sections
  `[Commemoratio…]` de l'office qui ne visent pas une oraison : seulement des offices d'autres
  rubriques et de Passau (relevé sur la copie).
  Second tour de la relecture de P11 : lignes de DO citées par le lot revues une à une dans la copie
  (`hc`, `or`, `pr`, `SS`) et corrigées dans le code, les tests, le catalogue des règles,
  `docs/calendrier.md` et cet ADR ; tests sans base des 29 branches que la relecture a trouvées sans
  garde (textes inclus du gagnant à la messe, règles du jour, clés du 5 janvier et reprise, vigile
  et commun C1v, antiennes, communs, oraisons, renvois de `getrefs`, exceptions du temporal sous un
  saint, temporal gagnant), des 8 autres mutations survivantes de la relecture (vues par la seule
  comparaison, ou par rien : grandes litanies déjà incluses, codes 1 et 11 de `setcc`,
  `formatPerlNumber`) et de `Comex=` sous la IIe classe ; mutations refaites avec le jeu de la
  relecture (`r2/mutations-list.mjs` : les 28 de la correction et 71 nouvelles) sur une copie du
  moteur : 98 détectées sur 98 appliquées (N68 sans objet : motif absent du code) ; égalité de n. 91
  mesurée sur 1900-2300 (section 6.2 ; test avec base du 14 avril 2079) ; clés de l'office exactes
  en JavaScript pour tout rang de 0 à 8 au millième (balayage, `formatPerlNumber`).
  Lot P12 : clés de la messe identiques à l'oracle sur 2020-2050 (section 6.3) ; douze points de
  décision testés dans les deux sens sans base ; avec la base, jours de consultation égaux au
  registre sous `divinum-officium` (et listes de dates sous les deux politiques), couronnement des
  18 et 19 mai 2023, Credo des 26 et 28 décembre sous les deux options de
  `credoSecondClassFeasts`, 9 mars 2049 (`liturgy-cli/test-content/mass-plan.test.ts`) ; relevé des
  fêtes de IIe classe consultées pour le Credo (seule S. Laurent change de réponse).
  Lot P14 : clés `color` et `mass.<n>.color` identiques à l'oracle sur 2020-2050, sauf les 3
  messes du 3 février classées `divinum-officium-bug` (section 6.5) ; sous `current`, chaque autre
  écart de couleur attribué (après sa relecture : office 170, messe 63 ; les 3 du 3 février y
  restent classés, sans décision) ; quatre points de décision testés dans les deux sens sans
  base ; avec la base, jours de consultation égaux au registre
  (`liturgy-cli/test-content/color-days.test.ts`) ; lignes `Main.pm` l. 26-58 relues. Relecture de
  P14 : huit points de décision, testés de même ; règles citées relevées par office et par messe
  sur 2020-2050 sous les deux politiques, avant et après (seules les règles voulues changent) ;
  titres de DO des sept commémoraisons à commun de martyrs lus.
  Lot P13 : dix sections des propres identiques à l'oracle sur 2020-2050 (11 592 messes ; 273 sections
  aux lignes vides près), Quatre-Temps, Mandatum, Propagation et couronnement compris ; à la relecture,
  1960-1985 et 2051-2075 de même ; chaque messe de 2026 composée sous les deux politiques
  (`liturgy-cli/test-content/compose-mass.test.ts` ; `docs/messe.md`).
  Lot P15 : chaque option des 34 entrées de la phase 2 à deux options ou plus exercée sans base, et une
  fois sur un vrai jour (`liturgy-cli/test-content/rubric-decisions.test.ts` ; `lordsFeastsList`,
  jamais consultée, a son test à part) ; 35 options et la politique `written-rubrics` mesurées sur
  2020-2050 (section 7.5 ; tableau d'impact du registre) ; aucun « à mesurer » ne reste en phase 2.
  Lot P16 : `day` et `mass` sur chaque jour de 2026 ; cas limites (section 10.3) face aux valeurs de
  DO ; sorties égales sous quatre fuseaux horaires. Relecture de la fusion de P15 et P16 : en-têtes de
  `day` et de `mass` comparés ligne par ligne, sans base (chaque champ à une valeur à lui) et avec la
  base (9 messes, 5 offices, valeurs confrontées à l'oracle) ; blocs des décisions sous chaque état
  d'entrée ; `--db` relatif lu depuis `INIT_CWD` ; mutations du rendu toutes détectées.
  Lot P17 (23 décembre 2026) : critère de fin (section 8.8) atteint sous Windows : 33 clés actives,
  soit toutes les clés bloquantes ; passe de fidélité, 3 écarts, tous classés, aucun `vigilia-bug` ;
  passe des réglages, 2 234 écarts de plus, tous attribués ; `pendingR1` 0 ; 70 tables sur 70 ; 25
  remplacements sur 25 ; `calendar_entries` égal au calendrier fusionné de DO (script jetable : 280
  clés, 336 fichiers). Bases reconstruites, mêmes empreintes, 0 `changed` face à P04. Durées sous
  Node et `--jitless` (section 11). Chaque fichier qui porte l'avis de DO est dans
  `THIRD_PARTY_LICENSES.md`.
  Parties ajoutées (23 décembre 2026) : `[Prelude]` et `[Post Missam]` rendues par l'oracle et par le
  moteur, 217 textes sur 217 identiques ; 39 clés actives, 0 écart de fidélité hors des 3 classés ;
  2 252 écarts des réglages hors fidélité, tous attribués (titre et rang : 18 de plus). L'appel d'`ordo`
  par l'oracle, avec un Ordo d'une ligne, donne les mêmes parties que le vrai Ordo de DO
  (`getordinarium`, `specials`) sur les 11 592 messes (script jetable). Impact des 35 options remesuré.
- **Supposé** :
  - API synchrone d'`expo-sqlite` ;
  - durée de l'oracle sur un exécuteur de CI à 2 cœurs ;
  - sortie `cache-matched-key` de `actions/cache/restore` (cache de l'oracle, section 8.9) ;
  - rapport entre `node --jitless` et un téléphone ;
  - lectures des rubriques marquées « supposée » (T7, T8) ;
  - rattachement des candidats aux numéros du tableau n. 91, et aux lignes et colonnes de l'OCC (lot
    P10) ;
  - numéros du Code (« à vérifier »), jusqu'au choix de l'édition latine ;
  - lot P12 : identification mécanique des fêtes listées par n. 475c et 475e (marque
    `Festum Domini`, commun C11 ou titre, apôtres et évangélistes par le titre) ; correspondance des
    n° 1, 2, 3 et 8 de n. 449 avec les étiquettes du tableau n. 91 ; renvoi du couronnement examiné
    sur 7 jours ;
  - lot P14 : rattachement de chaque fichier du sanctoral à son genre (commun du gagnant, 21
    exceptions) hors des gagnants de 2020-2050 ; lecture littérale de n. 119b, 122, 123, 128b pour
    l'office des Jeudi et Vendredi saints et de la vigile de la Pentecôte, et pour les parties ;
  - chaque lecture écrite appliquée à titre provisoire, jusqu'à sa validation par le propriétaire.
- **Non testé** : lots P13 à P17 et parties ajoutées en CI, donc sous Linux (job « Liturgie » vert à la PR 2, état du lot
  P12, rapporté, non revérifié : section 8.9) ; port hors des jours de 2020-2050 et des branches
  gardées par les tests sans base (sauf l'oracle de 1960-1985 et 2051-2075, lu à la relecture de P13) ;
  issue des options autres que `do` face à une source extérieure (DO ne les rend pas : seuls nos tests
  les gardent) ; lectures non codées que le registre décrit : jour du renvoi (b) de
  `papalCoronationAnniversary`, forme (b) de `sub-unica` ; messe solennelle (`$solemn`,
  `docs/messe.md`) ; inversions latentes hors 2020-2050, sauf sur
  les 69 années types du lot P10 ; durée du calcul sur un téléphone ; transcription de l'OCC (relecture humaine
  demandée) ; parties de la couleur (non comparées : DO n'en a pas) et processions des litanies
  (n. 130a, non modélisées : `litaniesProcession`, hors phase).

## Points laissés au propriétaire

Réglé le 4 décembre 2026 (section « Décisions du propriétaire ») : politique générale (A), R1, R2, R3,
discipline du jeûne et de l'abstinence (Q-D1), origine des numéros du Code en attendant l'édition latine.

Reste (dossier de validation du lot P15 : [validation-des-rubriques.md](../validation-des-rubriques.md),
une section par entrée du registre, dans l'ordre ci-dessous, avec les jours touchés par chaque option) :

- **Valider, point par point, les 36 lectures écrites appliquées à titre provisoire** (état
  `provisional` du registre). D'abord les 22 réglées sur une autre option que `do` (tableau de la
  section 7.6), avec leurs rapports d'impact (lots P15 et L7) : sept d'entre elles ne changent aucun jour
  de 2020-2050 (mesuré) : `ascensionVigilMassRank`, `secondClassFeastBeforeFirstClass` et `holyWeekAntiphonAlleluia`
  (latentes), `commemorationCountLowerClasses` (jamais consultée), `sungMassCommemorations` (hors
  phase), `commemorationOrder` et `massCommemorationLimitChoice` (consultées, options aux mêmes
  issues) ; `dedicationFeasts` ne change que la règle citée, pas la couleur (27 jours, mesuré au lot
  P14) ; puis les 14 où le Code dit la même chose que DO. Pour
  `papalCoronationAnniversary`, le choix porte aussi entre `configured` (réglage courant) et `may-18-with-impediments`.
- **Répondre aux 49 questions ouvertes** (état `pending`, réglage `do`). Les 21 de la phase 2 ont
  chacune une recommandation dans les notes du registre : 16 ont deux options ; 5 n'en ont qu'une
  (quatre confirmations et un affichage) et leurs notes décrivent les deux réponses possibles
  (confirmer DO, ou l'autre lecture). Les 28 hors de la phase 2 (phases 3 et 5, hors phase, propres
  locaux) recevront options et recommandation dans leur phase, sauf les neuf de l'ordinaire de la messe
  (phase 3 ; [messe.md](../messe.md), « Ordinaire de la messe »), les onze du lot L1 (phase 5 ;
  [office.md](../office.md), « Questions ouvertes ») et les quatre autres que le lot L7 laisse ouvertes. (Le même
  lot a lu VAR n. 38 et 39 : `monthWeeksOctoberNovember` n'est plus ouverte, mais à valider sur `do`.) En phase 2 : `holyNameSundayJanuary5Commemoration`,
  `christmasOctaveSundayCommemoration`, `annunciationAndJosephAfterEaster`, `septemberEmberDays`,
  `lordsFeastsList`, `lordsFeastOnSundayCommemoration`, `carmelOnSaturday`, `saturdayOfficeClass`,
  `seasonCommemoration`, `dataPrefaces`, `firstClassFeastOnSundayPreface`,
  `saturdayOfOurLadyChristmastidePreface`, `palmSundayLastGospel`, `pentecostVigilHancIgitur`,
  `massNumbersShown`, `nonRubrica1960Condition` (proposition de clore),
  `coronationOnMissionSunday` (latente) et `secretPostcommunionCommemorations` (relecture de P13,
  second tour ; voir le point du lot P13 ci-dessous), `easterVigilMassColor`,
  `trinityAndCorpusChristiColor` (relecture de P14), `sacredHeartColor` (seconde relecture). Pour
  `annunciationAndJosephAfterEaster`, le choix porte entre la place propre de l'Annonciation
  (CR n. 96a, comme DO) et CR n. 98 étendu (office empêché le premier : S. Joseph). N. 98 vise
  plusieurs fêtes de Ire classe qui tombent à des jours successifs et doivent être transférées ; le
  19 et le 25 mars ne se suivent pas : il ne s'appliquerait ici que par extension. Recommandation :
  `do` (n. 96a).
- Égalité de n. 91 sous `precedence-table` (`commemorationOrder`, second tour de la relecture de
  P11 ; section 6.2) : (1) clés de DO de chaque domaine (réglage courant ; Laudes et messe peuvent
  omettre des mémoires différentes, 6 jours sur 1900-2300, tous des 14 avril, aucun en 2020-2050) ou
  (2) un même départage aux deux domaines (l'ordre de l'office, par exemple). Recommandation : (1) ;
  aucune règle citée au registre ne règle l'égalité (à vérifier), et la politique A garde DO là où le
  Code n'est pas explicite.
- Lot P12 (10 décembre 2026), en plus des entrées déjà listées : (1) l'identification mécanique des
  fêtes listées du Credo (`credoSecondClassFeasts`, notes du registre ; seule S. Laurent change
  de réponse en 2020-2050) ; (2) pour `papalCoronationAnniversary` sous `configured`, la date à
  mettre dans les réglages (`papalCoronation` ; sans elle, l'oraison est omise) et le nom du pape
  (réglage `popeName`, à part depuis le second tour de la relecture de P13 ; il sert sous chaque
  option, « N. » sans lui, là où DO rend par défaut « Leonem ») ;
  (3) `firstClassFeastOnSundayPreface` est aussi consultée sous `current` à la vigile de Noël un
  dimanche (4 jours), parce que `adventPreface` ôte la préface de l'Avent : à trancher avec
  `adventPreface` ; (4) relecture de P12 : jour du renvoi de l'oraison du couronnement empêchée,
  (a) n. 450 à la lettre (premier jour suivant qui n'est pas aux n° 1, 2, 3 ou 8 ; seule codée) ou
  (b) n. 363b, auquel n. 450 renvoie (premier jour suivant qui n'est pas de Ire classe).
  Elles diffèrent dès qu'un jour qui suit l'empêchement est de Ire classe sans être aux n° 1, 2, 3
  ou 8 (second tour de la relecture : Christ-Roi le 31 octobre 2021, 2027, 2032, (a) 1er novembre,
  (b) 3 novembre ; Sacré-Cœur le 23 juin 2028 et le 28 juin 2030) ; sous (b), jusqu'à 13 jours de
  renvoi. Recommandation : (b), à relire sur l'édition latine (Q-E1). Exemple : anniversaire le
  20 avril, Pâques le 20 avril (2025) : (a) le 21 avril, lundi de Pâques (n° 10), (b) le 28 avril, lundi
  après le dimanche *in albis* (n° 6) ; **vérifié** sur la base publique (numéros n. 91 du moteur) ;
  (5) même relecture, écrit au registre le 23 décembre 2026 : anniversaire du couronnement un
  29 février, que le réglage refuse ; n. 449 ne dit pas où le mettre les années communes. Recommandation :
  garder le refus tant qu'aucun pape régnant n'a été couronné ce jour-là.
  Registre, notes de `papalCoronationAnniversary`.
- Lot P13 (relecture, 11 décembre 2026) : (1) forme de l'option `sub-unica` de
  `missionSundayCollect` (notes du registre) : Propagation jointe juste après l'oraison du jour, sans
  « _ » ni `$Oremus`, titre gardé, sa conclusion concluant les deux (forme codée, chemin *sub unica* de
  DO d'avant 1960), ou forme que DO donne à l'autre oraison *sub unica*, celle du pape (« _ » et un titre
  avant elle) ; recommandation : la forme codée. (2) Couronnement réglé un dimanche des Missions sous
  `sub-unica` : entrée `coronationOnMissionSunday` du registre (second tour ; latente, réglée sur
  `do`, la forme de DO : oraison du pape jointe, Propagation dite en mémoire). L'autre option,
  `coronation-only`, omet la Propagation (n. 445 et ordre de n. 444c, le c) citant 449 avant 453 sans
  dire si cet ordre compte) ; recommandation : `coronation-only`. Avant le second tour, le moteur
  joignait les trois oraisons sous une seule conclusion (contraire à n. 445, ni DO ni une lecture).
  (3) Noms : saisir le nom du pape (réglage `popeName`) et celui de l'évêque (réglage `bishopName`),
  chacun sous deux formes (accusatif, ablatif), sans date (section 6.4). (4) Secrète et postcommunion
  quand une mémoire de la collecte n'a pas de texte pour elles : entrée
  `secretPostcommunionCommemorations` (second tour ; 4 jours en 2020-2050 : 20 mai 2020, 17 mai 2023,
  2034, 2045, où DO ne dit aucune mémoire à la secrète ni à la postcommunion ; hors de la fenêtre,
  10 mai 1961, 1972, 2051, 2056, où une autre mémoire prend la place), `do` (DO refait la liste
  pour chaque oraison, une autre mémoire peut prendre la place) ou `same-as-collect` (n. 480 et 505 :
  mêmes mémoires, texte absent marqué absent) ;
  recommandation : `same-as-collect`.
- Lot P14 (11 décembre 2026) et sa relecture : chaque lecture de la couleur a son entrée au
  registre, à valider une à une. (1) `triduumOfficeColor` : office des Jeudi et Vendredi saints
  violet (n. 128b ; DO : blanc, noir), lecture écrite ; (2) `pentecostVigilOfficeColor` : office de
  la vigile de la Pentecôte blanc avant la messe, rouge depuis (n. 119b, 123 ; DO : rouge), lecture
  écrite ; (3) `easterVigilMassColor` : couleur principale de la messe du Samedi saint, violet (DO,
  réglage courant) ou blanc (n. 119b) ; question ouverte, recommandation `do` ; (4)
  `litaniesProcession` (hors phase) : procession et messe des Rogations, violettes (n. 130a), quand
  une autre messe est celle du jour ; non modélisées ; (5) `trinityAndCorpusChristiColor` : blanc de
  la Sainte Trinité et de la Fête-Dieu tiré de n. 120a (fêtes du Seigneur) ou de la règle propre à DO ;
  question ouverte, liée à `lordsFeastsList`, recommandation `lords-feast` (Trinité « à vérifier ») ;
  (6) `sacredHeartColor` (seconde relecture) : la même question pour la messe du Sacré-Cœur, que DO
  ne marque pas (l'office l'est) ; question ouverte, recommandation `lords-feast`. Les recommandations
  de (5) et (6) s'opposent à celle de `lordsFeastsList` (`do`) : suivies ensemble, elles font de
  ces fêtes des fêtes du Seigneur pour la couleur seulement, sans effet sur un gagnant ni sur une
  couleur (notes de `lordsFeastsList` au registre).
  Sans entrée : sept commémoraisons de rang 1.1, jamais gagnantes, à commun de martyrs (`01-18r`,
  `02-15`, `05-03r`, `07-20o`, `09-01cc`, `10-21cc`, `11-04cc`). Le moteur suit le commun, rouge
  (n. 124e, explicite). Le titre de DO donnerait blanc à la messe pour les sept, et à l'office pour
  `02-15`, `05-03r`, `09-01cc`, `10-21cc` (rouge pour les trois autres) : heuristique du titre,
  sans effet tant qu'elles ne gagnent pas.
- Q-E1. Désigner l'édition latine de référence du Code des rubriques : les numéros restent « à
  vérifier » jusque-là, et le n. 109 manque.
- Jeûne et abstinence : fournir ou désigner la source des normes (Code de 1983, can. 1249-1253 ; normes
  de la Conférence des évêques de France ; discipline de 1962 pour l'option). Rien n'est dans le dépôt,
  rien n'est téléchargé sans accord. Phase 4.
- Déjà ouvertes : condition « (196) » ; Passau ; livres imprimés de contrôle (missel et bréviaire de
  1962) ; relecture humaine de la transcription de l'OCC, à faire (marquée « à vérifier »). La
  transcription a été faite au lot P10 par l'agent, sans case illisible (données :
  `liturgy-cli/test-content/occurrence-table-1960.ts` ; test : `occurrence-table.test.ts`) ; le sens
  du code 0 est supposé (absent de la légende) ; le début de l'en-tête de la colonne 1 est coupé dans
  les deux images et reste à lire sur une autre source.

## Annexe. Empreintes de contrôle (sorties des prototypes, 2026)

Elles permettent à P01 de vérifier l'oracle réécrit sans les fichiers du dossier de conception (qui peut
disparaître). Elles ne contiennent aucun texte.

- Unités : un jour (`horas`, `missa` : messe 1, champ `laudes` ou `missa` du prototype) ; une messe
  (`propers` : clé `date|missaNumber`).
- Forme canonique d'un champ : une ligne `${date}|${messe}\t${JSON.stringify(valeur ?? null)}` par
  unité ; lignes triées (ordre des chaînes JavaScript) ; jointes par « \n », plus un « \n » final ;
  sha256 en hexadécimal, 16 premiers caractères.
- Commémoraisons : liste des chaînes `source` de DO, dans l'ordre dit.
- Sections des propres : texte brut avant affichage, comme le prototype `c1-oracle-propers.pl`.
- P01 calcule les mêmes empreintes depuis sa sortie, après correspondance des noms de champs. Un écart
  est un défaut de l'oracle réécrit, ou une différence de forme à expliquer avant de continuer.

| Unité | Champ | Unités | Empreinte |
|---|---|---|---|
| `horas-2026` | `winner` | 365 | `09bc38e6b6f4c354` |
| `horas-2026` | `rank` | 365 | `54802fa3ae456d2a` |
| `horas-2026` | `class` | 365 | `10458665b7c4c197` |
| `horas-2026` | `color` | 365 | `55c9f7fb83d72779` |
| `horas-2026` | `commemorations` | 365 | `a449d822964931e2` |
| `horas-2026` | `title` | 365 | `b5bedd4a9f9f323e` |
| `horas-2026` | `week` | 365 | `18a8a1e0bc05e72f` |
| `missa-2026` | `winner` | 365 | `4fb826a563918164` |
| `missa-2026` | `rank` | 365 | `54cf55714e93ad2b` |
| `missa-2026` | `class` | 365 | `10458665b7c4c197` |
| `missa-2026` | `color` | 365 | `efae9eced5503944` |
| `missa-2026` | `commemorations` | 365 | `993923ad264b51fe` |
| `missa-2026` | `gloria` | 365 | `d54bc771a3e828a2` |
| `missa-2026` | `credo` | 365 | `98fba7f94f7ac1eb` |
| `missa-2026` | `prefatio` | 365 | `1d7a23dc3b8494d9` |
| `missa-2026` | `title` | 365 | `c8f0afe6ea158e7c` |
| `missa-2026` | `week` | 365 | `54cc776a6ab82fb8` |
| `propers-2026` | `winner` | 374 | `fc2bcea7c8241be5` |
| `propers-2026` | `gloria` | 374 | `be7376c6cfbd8eb9` |
| `propers-2026` | `credo` | 374 | `2c6d0d8201fda8bf` |
| `propers-2026` | `prefatioKey` | 374 | `026577a0dd77ae14` |
| `propers-2026` | `communicantesKey` | 374 | `a9a93ef77d324ada` |
| `propers-2026` | `sections.Communio` | 374 | `a5cc74994a970acf` |
| `propers-2026` | `sections.Evangelium` | 374 | `70c5e0c8e8e279c4` |
| `propers-2026` | `sections.Graduale` | 374 | `1c324051b8e8b42e` |
| `propers-2026` | `sections.HancIgitur` | 374 | `9f188cdde535eb77` |
| `propers-2026` | `sections.Introitus` | 374 | `cd4259b86a69c75c` |
| `propers-2026` | `sections.IteMissa` | 374 | `6edb20c8b59e881b` |
| `propers-2026` | `sections.Lectio` | 374 | `150f0390b8ddbea4` |
| `propers-2026` | `sections.Offertorium` | 374 | `5cb9150ddf0d1052` |
| `propers-2026` | `sections.Oratio` | 374 | `73e83817202ee563` |
| `propers-2026` | `sections.Postcommunio` | 374 | `122981231c299e34` |
| `propers-2026` | `sections.Prefatio` | 374 | `45774a2c426f210f` |
| `propers-2026` | `sections.Secreta` | 374 | `60895e24937ab234` |
| `propers-2026` | `sections.UltimaEvangelium` | 374 | `0556082c8df9c014` |

### Après la correction de P01 (10 décembre 2026)

Le tableau ci-dessus reste celui des prototypes : l'oracle du lot P01, avant sa correction, le
retrouvait 35 fois sur 35. Les prototypes appelaient `prefatio` deux fois et ignoraient les branches
de l'Ordo (section 6.3). L'oracle corrigé suit l'Ordo : 19 empreintes sont inchangées (tout l'office,
et pour la messe `winner`, `rank`, `class`, `color`, `commemorations`, `gloria`, `credo`, `title`,
`week`, plus `winner`, `gloria` et `credo` des propres). Les 16 autres changent, et seulement sur ces
unités de 2026 (vérifié unité par unité, ancienne sortie face à la nouvelle) :

- 29 mars (Rameaux) et 25 décembre, messe 3 : `CheckUltimaEv` vrai, dernier Évangile `null` ;
- 2 avril, messe 2 (Jeudi saint) : règle « Communicantes », `communicantes` vaut
  `winner:Communicantes`, `HancIgitur` `null`, dernier Évangile `null` ;
- 3 et 4 avril (vendredi et samedi saints) : « Full text », préface et les 14 sections de l'Ordo
  `null` (`Prelude` et `PostMissam`, ajoutées le 23 décembre 2026, ne sont pas dans ces tableaux) ;
- 16 juillet (Notre-Dame du Mont-Carmel) : texte de la préface lu en un seul appel.

Depuis le 23 décembre 2026, Gloria et Credo valent `null` les 3 et 4 avril 2026 (« Full text », section
6.3). Quatre des 19 empreintes inchangées changent donc, par ces deux jours seulement (**vérifié** : la même
forme canonique redonne les anciennes valeurs sur l'ancienne sortie) : `missa-2026` `gloria`
`ed0e978ed230e511` et `credo` `0378ef5e709ee192` ; `propers-2026` `gloria` `a508cffb655a5410` et `credo`
`ad3964c6201d5dcb` (lus dans les lignes de la messe, 374 unités).

Même forme canonique et même correspondance des noms de champs que plus haut. Ces valeurs sont
celles à retrouver désormais.

| Unité | Champ | Unités | Avant (prototypes) | Après la correction |
|---|---|---|---|---|
| `missa-2026` | `prefatio` | 365 | `1d7a23dc3b8494d9` | `996ecd485e7dba5f` |
| `propers-2026` | `prefatioKey` | 374 | `026577a0dd77ae14` | `0e28d0b067ade124` |
| `propers-2026` | `communicantesKey` | 374 | `a9a93ef77d324ada` | `c7d22833558951ed` |
| `propers-2026` | `sections.Communio` | 374 | `a5cc74994a970acf` | `569885c0b989ac5c` |
| `propers-2026` | `sections.Evangelium` | 374 | `70c5e0c8e8e279c4` | `48b51ffde24e4e46` |
| `propers-2026` | `sections.Graduale` | 374 | `1c324051b8e8b42e` | `49c8e34a6341be38` |
| `propers-2026` | `sections.HancIgitur` | 374 | `9f188cdde535eb77` | `f418f9dafdf5c9fd` |
| `propers-2026` | `sections.Introitus` | 374 | `cd4259b86a69c75c` | `a110d46d41fa1664` |
| `propers-2026` | `sections.IteMissa` | 374 | `6edb20c8b59e881b` | `b5047927d88e83d7` |
| `propers-2026` | `sections.Lectio` | 374 | `150f0390b8ddbea4` | `aeb8a4bd3c73717e` |
| `propers-2026` | `sections.Offertorium` | 374 | `5cb9150ddf0d1052` | `aec9ba1e93ca0043` |
| `propers-2026` | `sections.Oratio` | 374 | `73e83817202ee563` | `246268b43dec20e2` |
| `propers-2026` | `sections.Postcommunio` | 374 | `122981231c299e34` | `2b7ffcf42c131c67` |
| `propers-2026` | `sections.Prefatio` | 374 | `45774a2c426f210f` | `55aae6e36c0f9342` |
| `propers-2026` | `sections.Secreta` | 374 | `60895e24937ab234` | `5faa76afeeea7b80` |
| `propers-2026` | `sections.UltimaEvangelium` | 374 | `0556082c8df9c014` | `de4e912fd44531fd` |
