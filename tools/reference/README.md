# @vigilia/reference-comparison (`tools/reference`)

Compare les textes de la base de Vigilia à ceux du moteur Perl de Divinum Officium. Compare aussi deux
bases entre elles (non-régression). Node et Perl, en local et dans le job « Contenu » de la CI.
Décision : `docs/decisions/0007-schema-definitif-du-contenu.md`, sections 6 et 7. Résultats :
`docs/fidelite.md`.

Depuis la phase 2, il produit aussi l'oracle du calendrier et de la messe : ce que Divinum Officium
calcule, jour par jour (section « Oracle du calendrier et de la messe » plus bas ; ADR 0008,
section 8). Il compare Vigilia à cet oracle, clé par clé (section « Comparaison liturgique »), et mesure
la durée du calcul d'un jour (section « Mesure de performance »).

Depuis la phase 5, il produit aussi l'oracle des huit heures de l'office et leur comparaison (sections « Oracle
des heures » et « Comparaison des heures »).

## Commandes (à la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run contenu:comparer` | Compare `content/build/public.sqlite` au moteur Perl, version « Rubrics 1960 - 1960 », au commit épinglé. Rapports dans `.cache/reference/fidelity`. |
| `npm run contenu:comparer -- --base <base> --output <dossier>` | Une autre base (schéma 0 de la phase 0, ou 1), un autre dossier de sortie. |
| `npm run contenu:comparer -- --check` | N'écrit que `summary.json` (`report.md` et `differences.json` du dossier restent ceux de la mesure précédente). Échoue s'il reste un écart non classé, un classement périmé, si un nombre diffère de `expected-counts.json`, ou si la liste des textes non comparés avec la marque « ⟦manquant » (texte et statut) en diffère. C'est l'étape de la CI. |
| `npm run contenu:comparer -- --update-expected-counts` | Réécrit `expected-counts.json` à partir de la mesure de la base publique. Relire le diff avant de le versionner. |
| `npm run contenu:non-regression` | Compare la base publique à `.cache/reference/public-phase-0.sqlite`, texte par texte. Options `--reference`, `--candidate`, `--output`. |
| `npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary` | Oracle du calendrier et de la messe, propres et ordinaire compris, jour par jour (section plus bas) : les deux options sont exigées par `liturgie:comparer`. Sorties dans `.cache/reference/liturgy/oracle`. |
| `npm run liturgie:comparer -- --check` | Vigilia face à l'oracle, jour par jour, clé par clé (section « Comparaison liturgique »). Rapports dans `.cache/reference/liturgy`. |
| `npm run liturgie:oracle -- --hours` | Oracle des heures de l'office, l'année courante par défaut (section « Oracle des heures »). Sorties dans `.cache/reference/liturgy/hours`. |
| `npm run liturgie:oracle -- --hours --votive C12` | Le Petit Office de la Sainte Vierge, 2028, 2035 et 2038 par défaut (section « Petit Office », dans « Oracle des heures »). Sorties dans `.cache/reference/liturgy/little-office`. |
| `npm run liturgie:comparer -- --hours --check` | Les heures de Vigilia face à cet oracle (section « Comparaison des heures »). Exige la base. |
| `npm run liturgie:heures -- --hours-oracle <dossier>` | Heures que le moteur compose en entier, face à cet oracle (section « Heures entières »). Rapport `.cache/reference/liturgy/hours/whole-hours.json`. |
| `npm run liturgie:heures -- --votive C12` | Le Petit Office, 2028, 2035 et 2038, face à son oracle (section « Heures entières », « Petit Office »). Rapport `little-office.json`. |
| `npm run liturgie:mesurer` | Durée du calcul d'un jour par le moteur, ou de ses huit heures avec `-- --hours` (section « Mesure de performance »). Rapports `performance.json` et `performance-hours.json` dans `.cache/reference/liturgy/`. |
| `npm run test -w @vigilia/reference-comparison` | Tests unitaires : sans Perl, sans base, sans réseau. Aussi lancés par `npm test`. |

Codes de sortie : 0 succès ; 1 échec (avec `--check` : écart non classé ou périmé, nombre ou texte
marqué différent de `expected-counts.json` ; écart inexpliqué pour la non-régression) ; 2 contrôle
impossible (Perl, base, copie de Divinum Officium ou `expected-counts.json` absents ou invalides ;
sortie de Perl sans section ; diagnostic de Perl absent ou différent de sa valeur attendue).

**Référence de la non-régression.** Par défaut, c'est la base de la phase 0. Depuis les corrections de
la phase 1, la commande sans option rend 1. Mesure du 4 décembre 2026 : 249 textes `changed` (66 de la
correction des substitutions, 188 des renvois gardés et des relectures, 5 textes touchés deux fois),
0 `missing`, 0 `added`. Mesure du 10 décembre 2026, après le lot P04 de la phase 2 et sa relecture :
409 `changed` (249, puis 25 et 138, 3 textes touchés deux fois), 0 `missing`, 0 `added` (détail dans
`docs/fidelite.md`). C'est attendu. Pour vérifier un
changement, copier la base **avant** lui (par exemple dans `.cache/reference/`), puis passer
`--reference <copie>`. Ne jamais supprimer `public-phase-0.sqlite` ni `prive-phase-0.sqlite`.

Mesure du 24 décembre 2026 (base publique, empreinte `d29ade9c…`, avec les six gabarits des heures) :
36 042 identiques sur 36 045 comparables ; autres nombres inchangés ; 29,4 s, dont 27,7 s pour Perl.

Mesure du 10 décembre 2026 (base publique, empreinte `07b7dc18…`, commit `12159e71` de Divinum
Officium) : 36 036 identiques sur 36 039 comparables, dont 25 sous condition ; 3 écarts classés
`vigilia-bug` ; 466 dépendant du jour ; 11 textes non comparés avec la marque « ⟦manquant » ; 25,4 s,
dont 23,7 s pour Perl (10,5 à 13,7 s le 4 décembre ; dossier dans OneDrive). Ces nombres, et la
liste des 11 textes, étaient ceux de `expected-counts.json`. Détail : `docs/fidelite.md`.

Exemples :

```
npm run contenu:comparer -- --base .cache/reference/public-phase-0.sqlite --output .cache/reference/fidelity/phase-0
npm run contenu:non-regression -- --reference .cache/reference/prive-phase-0.sqlite --candidate content/private/prive.sqlite --output .cache/reference/non-regression/prive
```

## Prérequis

- La copie `.cache/divinum-officium` au commit épinglé (`npm run contenu:sources`). Le script Perl
  charge `web/cgi-bin/DivinumOfficium/SetupString.pl`. `web/cgi-bin/horas/` et `web/cgi-bin/missa/`
  sont aussi récupérés (code MIT), pour lire comment Divinum Officium affiche les psaumes et
  l'ordinaire de la messe.
- La base à comparer, construite au même commit. Sinon, code 2.
- Perl 5 : `perl` du PATH (runners Linux de GitHub, Git Bash), ou, sous Windows, celui de Git pour
  Windows (`<Git>\usr\bin\perl.exe`, trouvé par `git --exec-path`). PowerShell n'a pas ce Perl dans
  son PATH : l'outil le trouve seul. Modules du cœur de Perl seulement.

## Fonctionnement

1. `perl/dump-sections.pl` fait résoudre chaque fichier latin des dossiers lus (`includedFolders`) par
   `setupstring`, et écrit une ligne par section. Les fichiers sans en-tête (psaumes, ordinaire)
   donnent leur `__preamble`. Un argument `raw:<domaine>:<dossier>` lit un dossier hors des dossiers de
   langue (`languageIndependentFolders` : gabarits des heures) par `do_read` seul, comme `getordinarium`.
2. `src/reference-dump.ts` lit cette sortie (coupure aux trois premières tabulations). Il refuse une
   sortie sans section, un nombre de sections annoncé autre que celui lu, et un diagnostic de problème
   absent ou différent de sa valeur attendue (`EXPECTED_PERL_PROBLEM_COUNTS` : 0 avertissement de
   Perl, 0 texte qui contient déjà U+001F, `$error` du moteur vide) : code 2.
3. `src/fidelity-comparison.ts` donne un statut à chaque clé `(domaine, fichier, section)`, lignes `la`
   seulement, aux espaces près (`src/normalization.ts`) : `reported-missing-by-reference` (Divinum
   Officium écrit « … is missing! »), `unresolved-by-reference` (il laisse une ligne « @ »), `excluded`,
   `missing-from-vigilia`, `absent-from-reference`, `day-dependent`, `identical`, `different`.
   Périmètres : ordinaire de la messe, prières communes de l'office, gabarits des heures, psautier,
   martyrologe, propres et communs, appendice. Les gabarits sont comparés bruts, bien que dépendant du jour. Sans changer les statuts : le sous-compte des « identiques sous condition »
   (clé `identical` dont la seule variante a une condition : Divinum Officium l'a rendue sans jour, où
   la condition était vraie) et la liste des textes non comparés qui portent la marque « ⟦manquant ».
4. `src/raw-preamble-check.ts` compare aussi chaque `__preamble` au fichier brut, lu comme `do_read`.
5. `src/classifications.ts` rapproche les écarts de `classifications.json`.
6. `src/expected-counts.ts` compare les nombres et les textes marqués de la mesure à
   `expected-counts.json`.
7. `src/fidelity-report.ts` écrit les rapports.

## Sorties (jamais versionnées)

- `summary.json` : date, commit, base lue et ses empreintes, version de Perl, chiffres par périmètre et
  au total (avec et sans `__preamble`), écarts par catégorie, liste des textes non comparés avec la
  marque « ⟦manquant » (clés et renvois visés, sans texte), nombres différents de
  `expected-counts.json`.
- `differences.json` : chaque écart avec les deux textes normalisés, le premier caractère différent
  et un extrait ; listes de clés par statut.
- `report.md` : le même, à lire.

Ils contiennent des textes : ils restent dans `.cache/`. La console n'affiche que des chiffres et des
clés.

## Classement des écarts : `classifications.json`

Chaque écart `different` ou `missing-from-vigilia` y reçoit une catégorie : `vigilia-bug`,
`divinum-officium-bug`, `documented-choice` ou `owner-decision`. L'explication est courte, en
français, sans texte liturgique. Les empreintes SHA-256 des deux textes normalisés lient le classement
à l'écart : si un texte change, le classement est périmé et la CI échoue. Les empreintes se lisent
dans `differences.json`.

Un `vigilia-bug` se corrige dans une PR à part, avec la liste des textes changés
(`contenu:non-regression`). Aucune règle de rubrique n'est tranchée ici.

## Nombres attendus : `expected-counts.json`

Versionné, sans texte liturgique. Pour chaque périmètre : le nombre de clés par statut
(`statusCounts`), le nombre de textes de Vigilia (variantes `la`) par statut de leur clé
(`vigiliaTextCounts`), les « identiques sous condition » (`conditionalIdenticalCount`) et les textes
non comparés avec la marque
« ⟦manquant » (`uncomparedMissingMarkerTexts`) : un objet trié, de la clé du texte
(`domaine/fichier [section]`, suivie de ` (condition)` pour une variante) vers son statut. Un objet,
et non une liste, parce que Prettier garde un objet sur plusieurs lignes : le diff montre le texte qui
entre ou qui sort. Schéma zod strict (`src/expected-counts.ts`) : chaque périmètre et chaque statut,
rien d'autre.

Avec `--check`, un nombre qui change rend le code 1, quel que soit le statut ; de même un texte marqué
qui entre, qui sort ou qui change de statut. Deux textes qui échangent leur marque, à nombre égal, ne
passent donc pas. Les statuts `reported-missing-by-reference` et `unresolved-by-reference` sont
donnés quel que soit notre côté : un texte de Vigilia retiré d'une telle clé ne change aucun statut,
seulement `vigiliaTextCounts`, qui fait donc échouer `--check`. Une sortie de Perl
partielle, un dossier oublié ou un nouveau renvoi introuvable ne passent donc plus en silence. Si le
changement est voulu : `npm run contenu:comparer -- --update-expected-counts` (base publique
seulement), puis relire le diff et dire pourquoi dans le commit. Les nombres sont mesurés sous Windows
(Perl 5.38 de Git pour Windows). Sous `ubuntu-latest` (CI, job « Contenu ») : mêmes nombres, vert à
la PR de la phase 1 (`noasman971/vigilia#2`, même empreinte de base sous Linux) et à la PR 2
(`noasman971/vigilia#4`) ; **rapporté** par les sessions des merges, non revérifié ici (hors ligne ;
`gh pr checks 2` et `gh pr checks 4`).

## Oracle du calendrier et de la messe (`liturgie:oracle`)

Ce que Divinum Officium calcule pour chaque jour, version « Rubrics 1960 - 1960 », au commit épinglé.
C'est la référence du moteur de la phase 2 (comparaison : section « Comparaison liturgique » plus
bas). Décision : ADR 0008, sections 8.1, 8.2 et 8.9.

### Options

| Option | Effet |
|---|---|
| `--from <année>`, `--to <année>` | Années civiles, de 1583 à 9999 (défaut : 2020 à 2050). |
| `--propers` | Calcule aussi les propres de chaque messe. |
| `--ordinary` | Calcule aussi l'ordinaire de chaque messe (depuis la phase 3), dans son propre processus. Demander les deux : `-- --propers --ordinary`. |
| `--jobs <n>` | Processus Perl simultanés (défaut : `os.availableParallelism()`). |
| `--output <dossier>` | Autre dossier de sortie (un chemin relatif part de la racine du dépôt). |
| `--force` | Recalcule tout ce qui est demandé, même ce que le manifeste donne. Le manifeste est lu quand même : les sorties des autres années y restent, avec leurs empreintes. Un manifeste illisible est alors ignoré, et signalé. |
| `--compare-fingerprints <fichier>` | Compare les empreintes par unité du dossier de sortie à un autre `oracle-line-fingerprints.json` (par exemple celui de la CI). Liste les jours qui diffèrent et les sorties d'un seul côté (« Attention… non comparée »). Seule (avec au plus `--output`), cette option ne relance pas l'oracle. |

Codes de sortie (`src/liturgy/oracle-command.ts`) :

- 0 : succès ;
- 1 : diagnostic non nul ; avec `--compare-fingerprints`, jour qui diffère ou sortie présente d'un seul
  côté ;
- 2 : exécution impossible (option, copie de Divinum Officium, Perl, code non nul de Perl, ligne de
  sortie invalide) ; avec `--compare-fingerprints`, fichier absent, empreintes de deux commits de
  Divinum Officium, ou aucune sortie commune.

`npm run test:oracle` (racine ou paquet) lance les tests de `test-oracle/` : l'oracle sur quelques
dates de 2020 (semaine sainte, 16 juillet), et les deux lectures de `Tabulae/Tempora/Generale.txt`
(`temporal-substitutions.test.ts` : celle du constructeur, celle de l'oracle) face à
`get_from_directorium('tempora', …)` de `Directorium.pm`, sur un fichier factice et sur la copie. Depuis
la phase 3, `ordinary-text.test.ts` (section « Ordinaire de la messe ») compare le texte entier de la messe,
28 messes types de 2026, à celui que Divinum Officium affiche. Ils exigent Perl et la copie de Divinum
Officium ; le dernier, aussi la base publique. Depuis la phase 5, trois fichiers `hours-*.test.ts` (section « Oracle
des heures »). `npm test` ne les lance pas, la CI non plus.

### Fonctionnement

1. `perl/liturgy-oracle.pl --domain horas|missa --from AAAA-MM-JJ --to AAAA-MM-JJ [--propers|--ordinary
   [--final-text]]` charge le code de Divinum Officium comme `officium.pl` ou `missa.pl`, sans CGI ;
   office et messe dans des processus séparés (fonctions de même nom). Pour chaque date, et chaque messe
   d'une date, l'état de `main::` est remis comme dans un processus neuf (`$votive` compris, cache de
   `setupstring` vidé),
   puis `precedence` et `setsecondcol`. Office : Laudes (`$hora = 'Laudes'`). Messe lue
   (`$solemn = 0`). Les fonctions de Divinum Officium ne sont enveloppées que pour observer. En mode
   `--propers`, `resolve_refs` rend son texte tel quel et `setfont` rend `<<texte>>` : le texte est
   celui d'avant l'affichage, orthographe comprise (« j » gardés : `docs/messe.md`, « Orthographe »).
   La messe suit l'Ordo (section suivante). Mode `--ordinary` : section « Ordinaire de la messe ».
2. `perl/transfer-tables.pl` rend les 70 tables de transfert de 1960 (35 dates de Pâques, année
   bissextile ou non), lues par `load_transfers`. Les clés parasites `#` des en-têtes sont écartées.
3. `src/liturgy/temporal-substitutions-1960.ts` lit les lignes 1960 de
   `web/www/Tabulae/Tempora/Generale.txt` (filtre de `load_tempora`, sans `\b` ; une version fausse
   pour Perl, « 0 » compris, garde la ligne). La ligne `C05-18=Votive/Coronatio` (clé jamais lue) est
   écartée et notée.
4. `src/liturgy/run-oracle.ts` lance un processus Perl par (année, sortie), au plus `--jobs` à la
   fois, avec `PERL_HASH_SEED=0` et `PERL_PERTURB_KEYS=0` (Divinum Officium parcourt des hachages
   avec `each`). La sortie est lue en flux ; chaque ligne est validée (`src/liturgy/oracle-line.ts`,
   zod strict), puis écrite dans un fichier `.partial`, renommé quand Perl a fini sans erreur.
   Le fichier `.partial` est ôté dans tous les autres cas : code non nul, ligne refusée (Perl est
   alors arrêté), Perl impossible à lancer.
5. `src/liturgy/oracle-manifest.ts` écrit le manifeste (format 2). Clé de cache : commit de Divinum
   Officium, motifs du sparse-checkout de la copie (`.git/info/sparse-checkout`, dans l'ordre),
   empreintes de `liturgy-oracle.pl`, `transfer-tables.pl` et `temporal-substitutions-1960.ts`,
   version de Perl, plateforme. Une sortie notée avec la même clé, dont le fichier a encore la même
   empreinte, n'est pas recalculée. Un manifeste d'un autre format est ignoré : tout est recalculé.
6. `src/liturgy/oracle-fingerprints.ts` écrit les empreintes par unité.

### La messe suit l'Ordo

Divinum Officium affiche une messe en deux passes (`missa/ordo.pl`, `ordo`, l. 16-69). D'abord
`specials` (`missa/propers.pl`, l. 21-113) parcourt `Ordo/Ordo.txt` et évalue les crochets « !*& »
(`GloriaM`, `Credo`, `CheckUltimaEv`…), avec `$solemn = 1` du jeudi au samedi saints (`Quad6-4` à
`Quad6-6` ; `ordo`, l. 19 et 32). Puis l'affichage appelle chaque fonction « & » une fois, dans l'ordre du
texte. L'oracle fait de même, une fonction après l'autre, sans rien appeler deux fois. Un second appel fausse le
texte : `prefatio` ajoute « Prefatio=… » à `$rule` (l. 1101) et ne lit plus alors les commémoraisons
(l. 1094). La clé d'une section de `Ordo/Prefationes.txt` est lue au même appel : une marque
« @@KEY:nom@@ », mise en tête de chaque section le temps de l'appel, est ôtée du texte rendu.

Branches de l'Ordo qui changent ce qui est affiché (champ `source.ordoBranch` des propres) :

| Branche | DO | Messe (`missa-…`) | Propres (`propers-…`) |
|---|---|---|---|
| Règle « Communicantes » (Jeudi saint, messe 2) | `specials`, l. 43-48 : la section `[Communicantes]` du gagnant remplace `&communicantes`, jusqu'à la consécration ; `&hancigitur` n'est pas appelé | `communicantes` et `hancIgitur` : `winner:Communicantes` | `Communicantes` : texte de cette section (`winner-communicantes`) ; `HancIgitur` : texte `null` (`inside-winner-communicantes`) |
| `CheckUltimaEv` vrai (Rameaux, Jeudi saint messe 2, Noël messe 3) | bloc « !*&CheckUltimaEv » sauté, `Ultimaev` non appelé | `lastGospel` : `null` | `UltimaEvangelium` : texte `null` (`skipped-by-check-ultima-ev`) |
| Règle « Full text » (vendredi et samedi saints) | `ordo`, l. 35-39 : seule la section `[Prelude]` du gagnant est affichée ; aucune fonction « & » ; ce que `specials` a rendu, Gloria et Credo compris, est jeté | `isFullText` : vrai ; commémoraisons vides ; `gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel` : `null` | les 14 sections de l'Ordo : texte `null` (`full-text`) ; `PostMissam` : `null` (`part-not-requested`) ; `Prelude` : le texte de `[Prelude]` |
| Règles « Prelude » (`Quad6-0r`, `Quad6-4rm1`, `Quadp3-3`, `Sancti/02-02`, `02-02-quadp`) et « Post Missam » (`Quad6-4rm2`) | `ordo`, l. 41-66 : la section du gagnant est mise avant ou après l'Ordo | — | `Prelude`, `PostMissam` : le texte de la section ; `null` (`part-not-requested`) quand la règle ne la demande pas |

Gloria et Credo d'une messe « Full text » : l'oracle évalue les deux crochets comme `specials`, mais rend
`null`, puisque DO ne montre rien de leur réponse. Il rendait `false` jusqu'au 23 décembre 2026, et le
moteur aussi : 0 écart, et pourtant la Vigile pascale a un Gloria (CR n. 431c), dans le texte de
`[Prelude]`. Taire l'écart dans la comparaison aurait laissé cette valeur dans la référence.

`Prelude` et `PostMissam` viennent d'`ordo` lui-même, appelé avec un Ordo d'une ligne : ce qu'il met
avant est la première, ce qu'il met après la seconde. Le script ne relit pas la règle. Ces textes ne
passent ni par `getitem` ni par `specials` : la source n'a que le fichier, la section et la branche.

Branches relevées sans effet sur les clés ni sur les 16 sections (relu dans le code, 1960, 2020-2050) :

- règles « omit … » : `specials` (l. 90) saute une section de l'Ordo dont le titre suit « omit ». Seul
  « Incipit » est touché (`Quad6-0r`, `Quadp3-3`, `Sancti/02-02`) ; « omit Commemoratio »
  (`Pasc6-6r`) ne correspond à aucun titre de l'Ordo ;
- règle « Passio » (`Quad6-0r`, `Quad6-2`, `Quad6-3`) : `&evangelium` reste appelé une fois ; les blocs
  `!*S`, `!*R`, `!*D`, `!*SnD`, `!*RnD`, `!*nD` en gardent toujours un seul ;
- crochets de l'ordinaire (`Introibo`, `AgnusHook`, `CheckQuiDixisti`, `CheckPax`, `placeattibi`,
  `CheckBlessing`) : ils ne touchent que l'ordinaire (clés `missa.ordinary.*`) ;
- fonctions « & » des parties ajoutées : les sections `[Prelude]` et `[Post Missam]` n'appellent que `&Gloria` (`Quadp3-3`) et `&DominusVobiscum` (`Quad6-6r`, « Full
  text ») : deux fonctions qui ne changent aucune variable ;
- `$absolutio` (`Ultimaev`, l. 1285) : jamais posé par Divinum Officium.

### Ordinaire de la messe (`--ordinary`)

La messe entière, de l'Incipit aux prières de Léon XIII, dans l'ordre où Divinum Officium la montre. Un
processus à part : `$rubrics` y vaut 1 (rubriques montrées, comme l'app), 0 dans les autres. `$solemn`
reste à 0 : `ordo` le met lui-même à 1 aux trois jours saints.

- **Script** : ce que `specials` rend, avec les parties ajoutées : les lignes de l'Ordo gardées ce jour-là,
  appels non développés (« &collect », « $Per Dominum »).
- **Appels** : la valeur de chaque appel du script, « & » et « $ », hors des dix fonctions des propres (déjà
  dans `propers-<année>.jsonl`), lue par `expand`, une fois chacune. `&Gloria` et `&DominusVobiscum` y
  sont toujours : des propres les appellent. Exception : `&evangelium` d'une règle « Maundi » (Jeudi saint),
  seul propre dont le texte change quand les rubriques sont montrées (Mandatum).
- **Prières** : les « $ » de `Ordo/Prayers.txt`, une fois par fichier.

`setfont` rend `<<texte>>`, comme en mode `--propers` ; `setcross` et la mise en forme des versets rendent
leur texte tel quel. Un même texte revient des centaines de fois : il est écrit une fois (ligne
`{define, text}`), puis cité par son empreinte (16 premiers caractères du sha256). Schéma 3 pour ces
lignes ; les trois autres sorties restent au schéma 2.

`--final-text` (avec `--ordinary`, script Perl seulement) ajoute le texte que `resolve_refs` affiche. Le
lanceur ne la passe jamais : elle sert à `test-oracle/ordinary-text.test.ts`, qui vérifie sur 28 messes
types de 2026 (Épiphanie, Chandeleur, Cendres, samedi des Quatre-Temps, temps de la Passion, des Rameaux
au lundi de Pâques, Ascension, Pentecôte, 2 novembre, Noël…) que ce texte égale :

- la référence de `missa.ordinary.text`, refaite en TypeScript depuis le script, les appels, les prières et
  les propres : sans ce contrôle, une erreur de cette reconstruction passerait pour un écart du moteur, ou
  en cacherait un ;
- les morceaux de `composeOrdinary` mis bout à bout.

Marques ôtées des deux textes par ce seul test, parce que `resolve_refs` les consomme : « # », « !! »,
« ! », « v. », « r. » de début de ligne, et `<br/>`. Elles sont comparées par la clé `missa.ordinary.text`.

### Réglages de DO absents de l'oracle

`missa.pl` charge les réglages de l'utilisateur (l. 102-111 : `loadsetup`, puis
`set_runtime_options('general')` et `set_runtime_options('parameters')`). Sans réglage dans l'URL ni
cookie, ce sont ceux de `web/www/missa/missa.setup`. L'oracle n'appelle ni `loadsetup` ni
`set_runtime_options` : il pose lui-même les réglages `general` (version, langues, diocèse, messe
votive : `set_global_options`, dans `liturgy-oracle.pl`), et laisse vides `$pope` et `$bishop`
(relecture de P12, second tour). `replaceNpb` (`propers.pl`, l. 814-831) rend alors « N. » à la place
du nom :

- oraison du couronnement, le 18 mai (`propers.pl`, l. 253) : l'oracle rend « fámulum tuum N. » ; le
  site de DO, avec le défaut de `missa.setup` (`$pope='Leone,Leo'`, l. 2), rend « fámulum tuum
  Leonem » ;
- canon (« N.p » et « N.b » de `Ordo/Ordo.txt`, l. 216 ; `propers.pl`, l. 49-50) : « N. » dans l'ordinaire
  (`--ordinary`) ; le moteur aussi, sans `popeName` ni `bishopName`.

Le « N. » de l'oracle n'est donc pas le rendu par défaut de DO. Depuis le lot P13, des clés comparées
en dépendent : la comparaison des propres lit « N. » dans `[Oratio]`, `[Secreta]` et `[Postcommunio]`
du 18 mai (oraison du couronnement de `Commune/Coronatio`, jointe à chacune). Le moteur rend « N. »
sans le réglage `popeName`, comme l'oracle (`papalCoronation` ne donne que le jour) : la passe de
fidélité, sans réglage, compare donc le même rendu (`docs/messe.md`, « Couronnement » et « Noms du
pape et de l'évêque »). `$solemn` ne vient pas de `missa.setup` mais de l'URL
(`missa.pl` l. 137) : 0 sans elle, comme dans l'oracle.

### Copie partielle de Divinum Officium

L'oracle tourne sur la copie de `npm run contenu:sources` : seulement les dossiers de
`publicSparseCheckoutPaths` (`packages/content-builder/divinum-officium.json`), plus ceux de
`privateSparseCheckoutPaths` (le français) après `-- --prive`. Les `.ini` de `web/cgi-bin/horas/` et
`web/cgi-bin/missa/` y sont. Depuis le 10 décembre 2026 (accord du propriétaire), les fichiers
`web/www/horas/horas.dialog`, `horas.setup`, `web/www/missa/missa.dialog` et `missa.setup` y sont
aussi (14,7 Ko en tout). Une copie plus ancienne ne les a pas : `npm run contenu:sources` les ajoute
(réseau).

Sans eux, `setupstring` rendait une section vide, sans avertissement : `getdialog('communes')` était
vide, et `$dayname[1]` (copie de `$officename[1]`, l. 911) n'avait pas le nom du commun quand le
gagnant est « ex » ou « vide » un commun (`horascommon.pl`, l. 526-532 et 657-662). Sur le chemin de
l'oracle (précédence, Laudes, messe), `$dayname[1]` n'est lu que par des recherches de mots : « duplex » (`horascommon.pl`, l.
1740-1742), « Vigilia » (l. 1836 ; `specials/orationes.pl`, l. 166), « Feria » de la limite de 1960
(`propers.pl`, l. 397 ; `orationes.pl`, l. 597), « Doctor » (`SetupString.pl`, l. 242 : le sujet
« die » des conditions vaut alors « doctorum », avant ses autres valeurs) et le sujet « officio » des
conditions (l. 30). Deux noms de communs contiennent « Doctor » (`C4a`, « Commune Doctorum
Pontificium », et `C5a`, « Commune Doctoris non Pontificis ») : l'hypothèse « aucun » de la version
précédente de cette note était fausse. Mais « die doctorum » et « officio » ne se trouvent, dans les
fichiers romains lus, que hors des rubriques de 1960 (« officio feriali » : sections « rubrica
tridentina » de `Psalterium/Special/Major Special.txt`).

Effet **mesuré** le 10 décembre 2026 : oracle 2020-2050 avec les propres recalculé avec les quatre
fichiers ; les 95 sorties ont la même empreinte sha256 qu'avant, et les 34 696 empreintes d'unités
(`oracle-line-fingerprints.json`) sont identiques. Seuls les motifs de la clé de cache changent.
`liturgie:comparer -- --check` rend 0 ; la base publique garde la même empreinte (le constructeur ne
lit pas ces fichiers). Les motifs du sparse-checkout entrent dans la clé de cache : une copie avec
plus ou moins de dossiers recalcule tout.

### Sorties (jamais versionnées, jamais en artefact de CI)

| Fichier | Contenu |
|---|---|
| `horas-<année>.jsonl` | Office, une ligne par date : `winner`, `rank`, `rankLine`, `classLabel`, `title`, `color`, `commune`, `communeType`, `week`, `temporal`, `dayOfWeek`, `rule`, `commemorations` (clé de `%cc` et origine, dans l'ordre dit), `error`. |
| `missa-<année>.jsonl` | Messe, une ligne par date et par messe (`massNumber`, `massCount`, `massChoice`) : les mêmes champs, puis `gloria` et `credo` (`null` pour une messe « Full text »), `isFullText`, `preface`, `communicantes` et `hancIgitur` (sections de `Ordo/Prefationes.txt` lues, ou `winner:Communicantes`), `dismissal`, `lastGospel`, `coronatio` ; `commemorations` donne l'origine (fichier lu par `getcommemoratio`, `embedded:<fichier>`, `vigilia:<fichier>` pour une vigile transférée) et le code de `setcc`. |
| `propers-<année>.jsonl` | Avec `--propers` : une ligne par date, messe et section (16 : `Prelude`, les 14 sections de l'Ordo, de l'introït au dernier Évangile, dont le Communicantes, puis `PostMissam`) ; texte d'avant l'affichage (`null` si l'Ordo ne l'affiche pas) et sa source : branche de `getitem` ou de `oratio`, fichier, section ; `key` (préface, Communicantes, Hanc igitur) ; `ordoBranch` quand une branche de l'Ordo tient lieu de la fonction. |
| `ordinary-<année>.jsonl` | Avec `--ordinary` : trois sortes de lignes. `{define, text}` : un texte, écrit avant la première messe qui le cite ; `{prayers}` : nom de chaque prière → empreinte, une fois ; une ligne par messe : `date`, `massNumber`, `winner`, `script` (empreinte), `calls` (appel → empreinte), `error`. |
| `transfer-tables.json` | Les 70 tables de transfert. |
| `temporal-substitutions-1960.json` | Les 25 remplacements de fichiers du temporal, et la ligne écartée. |
| `oracle-manifest.json` | Clé de cache, années, et pour chaque sortie : empreinte sha256, nombre d'unités, diagnostics (sans la durée). Sans texte. |
| `oracle-line-fingerprints.json` | Empreinte de chaque unité (date, sortie, messe ; les sections d'une messe forment une unité) : 16 premiers caractères du sha256 de ses lignes. Ordinaire : la ligne des prières, puis celle de la messe, qui citent leurs textes par empreinte ; les lignes `define` n'y entrent pas, car leur place dépend de la première année lue. Sans texte. |

Les valeurs sont celles de Divinum Officium, brutes : fichiers avec `.txt`, rangs en texte. La
normalisation est l'affaire du comparateur (section « Comparaison liturgique »).

Diagnostics de chaque sortie annuelle, attendus à 0 : `error-units` (`$error` de Divinum Officium),
`unknown-commemoration-sources`, `unknown-preface-keys`, `unknown-communicantes-keys`,
`unknown-dismissals` (origine ou clé non reconnue), `warning-count` (avertissements de Perl),
`unexpected-stderr-lines` et `transfered-tempora-return`. Ce dernier compte les appels de
`transfered` (`Directorium.pm`, l. 233-290) où le hachage `%transfer` du paquet n'est pas vide : seule
condition pour que la seconde boucle (l. 283-287) rende une clé. C'est une borne haute, exacte à 0.

Ce que comptent les diagnostics « unknown- » selon la sortie (`horas-` ne compte que le premier ; les
autres y restent à 0) :

| Diagnostic | `horas-` | `missa-` | `propers-` |
|---|---|---|---|
| `unknown-commemoration-sources` | commémoraison sans origine | clé de `%cc` sans origine connue | appel de `setcc` gardé sans origine, dans chacune des trois oraisons |
| `unknown-preface-keys` | — | préface sans section lue | section `Prefatio` sans clé |
| `unknown-communicantes-keys` | — | Communicantes sans section lue | section `Communicantes` sans clé |
| `unknown-dismissals` | — | renvoi non reconnu | texte de `IteMissa` non reconnu |

Une section que l'Ordo n'appelle pas (« Full text ») n'est pas comptée. `ordinary-` a `unknown-calls`
(attendu à 0 : ligne « & » ou « $ » du script sans fonction ni prière) et `definitions` (nombre de textes
définis, une simple mesure), avec `error-units`, `warning-count` et `unexpected-stderr-lines`. Tables de
transfert : `warning-count` et `unexpected-stderr-lines` attendus à 0, et 70 tables.

### Mesures (10 décembre 2026, après la correction de la relecture ; Windows, Perl 5.38.2 de Git pour Windows, 12 processus)

- `--from 2020 --to 2050 --propers`, sans cache : 255 et 254 s (217 s avant la correction, sur une
  machine sans autre charge). 11 323 jours (office), 11 592 messes, 162 288 sections des propres ;
  jours 13,4 Mo, propres 110,2 Mo. Diagnostics tous à 0, dont `transfered-tempora-return` sur
  62 577 appels de `transfered` (office, messe et propres).
- Deux exécutions sans cache : 97 fichiers (sorties, manifeste et empreintes) identiques à l'octet ;
  `--compare-fingerprints` de l'une à l'autre : 93 sorties, 0 jour différent. Une troisième, avec le
  cache : rien recalculé (0,4 s), manifeste et empreintes inchangés.
- Face à la sortie d'avant la correction, unité par unité : office identique ; messe identique sauf
  les 31 messes 2 du Jeudi saint (`winner:Communicantes`) et les 62 messes « Full text » ; propres
  identiques sauf ces messes, les 93 derniers Évangiles ôtés par `CheckUltimaEv` et les 22 préfaces
  du Mont-Carmel commémoré. Les 11 530 préfaces non nulles sont celles d'un seul appel de `prefatio`.
  Clés de la messe et des propres (préface, Communicantes, Hanc igitur, dernier Évangile, « Full
  text ») d'accord sur les 11 592 messes.
- 2026 : des 35 empreintes de contrôle de l'ADR 0008 (annexe), 19 sont retrouvées ; les 16 autres
  changent sur les seules messes ci-dessus (valeurs nouvelles dans l'annexe). Correspondance des
  noms de champs : `class` → `classLabel`, `prefatio` et `prefatioKey` → `preface`,
  `communicantesKey` → `communicantes` ; gagnant des propres sans `.txt`.
- Tables de transfert : 70, 376 lignes. Remplacements du temporal : 25.

Ordinaire (23 décembre 2026, poste chargé) : 2026 seulement, 374 messes, 76 textes définis, 0,8 Mo, 25 s
puis 47 s de Perl, diagnostics à 0. Deux lancements : `horas-`, `missa-`, `propers-` et
`ordinary-2026.jsonl` identiques à l'octet ; les trois premières gardent l'empreinte de
`liturgy-expected-counts.json`.

2020-2050 avec `--propers --ordinary` (même jour, poste partagé avec d'autres calculs) : 11 592 messes, 2 367
textes définis, 24,6 Mo ; diagnostics à 0 ; `horas-`, `missa-` et `propers-` recalculés, aux mêmes empreintes.
Environ 21 min, par lots de trois années et 6 processus : de 72 s à 6 min par lot, selon la charge. Sur un
poste au repos : non mesuré. Un lancement interrompu ne garde rien (le manifeste s'écrit à la fin) :
sur un poste chargé, lancer par lots d'années avec les mêmes options, le manifeste les réunit.

Sous Linux : mêmes sorties, d'après le job « Liturgie » de la PR 2 (`noasman971/vigilia#4`), vert
avec `platformDependentDays` vide (« Mesures », plus bas) ; **rapporté**, non revérifié ici
(ADR 0008, section 8.9 ; `--compare-fingerprints`).

## Oracle des heures (`liturgie:oracle -- --hours`)

Ce que Divinum Officium calcule pour chacune des huit heures de l'office, jour par jour : même version, même
commit épinglé. C'est la référence du moteur de l'office (phase 5, lot L2). Script, sorties et manifeste sont
à part : l'oracle du calendrier et de la messe n'est ni lu, ni recalculé, et sa clé de cache ne change pas.

### Options

| Option | Effet |
|---|---|
| `--hours` | Choisit cet oracle. Les options de l'autre (`--propers`, `--ordinary`…) sont alors refusées. |
| `--votive C12` | Le Petit Office de la Sainte Vierge, au lieu de l'office du jour (« Petit Office », plus bas). Sans `--hours`, ou avec une autre valeur : refusé (code 2). |
| `--from <année ou AAAA-MM>`, `--to <année ou AAAA-MM>` | Mois civils, bornes comprises. Une borne seule vaut pour les deux. Défaut : l'année courante, et non 2020-2050, trop long (« Mesures ») ; avec `--votive C12`, les années 2028, 2035 et 2038. |
| `--jobs <n>` | Processus Perl simultanés (défaut : 4, l'ordinateur peut être partagé). |
| `--output <dossier>` | Autre dossier de sortie (un chemin relatif part de la racine du dépôt). |
| `--force` | Recalcule les mois demandés. Les autres restent au manifeste. |

Codes de sortie : ceux de l'oracle du calendrier (0 succès ; 1 diagnostic non nul ; 2 exécution impossible).

### Gabarits, et parties hors du gabarit

Les six fichiers `web/www/horas/Ordinarium/` (`Completorium`, `Laudes`, `Matutinum`, `Minor`, `Prima`,
`Vespera`) disent l'ordre des parties d'une heure et ses lignes fixes. Ils sont dans la copie depuis le
24 décembre 2026 (lot L0) ; le script les lit par `getordinarium`, comme Divinum Officium. Sans un gabarit
demandé, il s'arrête en le nommant (testé). L'échafaudage qui en tenait lieu n'existe plus.

- Le gabarit décide aussi du **contenu**, pas seulement de l'ordre. `#Preces Feriales` n'est qu'à Laudes et à
  Vêpres ; l'oraison qui suit des prières perd son « Dómine, exáudi » (`$precesferiales`, `specials.pl` puis
  `specials/orationes.pl`, l. 192-206). L'échafaudage mettait des prières à Tierce, Sexte et None : leur oraison
  était fausse ces jours-là. Test : 18 février 2026, `hours-template.test.ts`.
- Divinum Officium ajoute des parties **hors du gabarit** (`specials.pl`) : prélude avant la première étiquette
  (Matines et Laudes de Pâques, Vêpres des Jeudi et Vendredi saints), litanies des saints à la fin de Laudes
  (l. 356-377), conclusion propre (défunts, l. 379-385). `content` les donne : `prelude`, `litany`,
  `ownConclusion`.
- **Aucune ligne ne reste sans clé en silence.** Dans une heure sans section « Special », chaque ligne doit
  venir du gabarit, d'une partie de `content`, ou d'une liste fermée d'appels et de titres (`@ADDED_LINES`).
  Les autres sont comptées (`uncovered-lines`, 0 attendu), et la commande nomme les heures touchées.

### Fonctionnement

1. `perl/hours-oracle.pl --from AAAA-MM-JJ --to AAAA-MM-JJ [--hours Laudes,Vespera]` charge le code de Divinum
   Officium comme `officium.pl`, sans CGI. Pour **chaque heure**, l'état est remis comme dans un processus neuf :
   variables de `main::`, cache de `setupstring` vidé, `load_languages_data` relancé après `precedence` (des
   conditions de `Prayers.txt` et de `Rubricae.txt` dépendent du jour). Sans l'une ou l'autre des deux dernières
   étapes, les Complies du 26 décembre 2026 changent (testé ; `--skip-reset` ne sert qu'à cette preuve).
2. Les fonctions de Divinum Officium ne sont enveloppées que pour observer ce qu'elles rendent, avant
   l'affichage. Une partie dite deux fois, une étiquette perdue, une prière absente ou une mémoire d'origine
   inconnue sont comptées ; chaque diagnostic de `HOURS_ZERO_DIAGNOSTICS` (`src/liturgy/hours-run.ts`) doit
   valoir 0. À part, `merged-headings`, les étiquettes au milieu d'un bloc affiché : ce nombre doit égaler
   `separated-headings`, celles que le lecteur a rendues à leur section (0 pour l'office du jour).
3. `src/liturgy/hours-run.ts` lance un processus Perl par **mois**, avec `PERL_HASH_SEED=0` et
   `PERL_PERTURB_KEYS=0`. Chaque ligne est validée (`src/liturgy/hours-line.ts`, zod strict, empreintes
   recalculées). Le manifeste est réécrit après chaque mois : un lancement interrompu reprend où il s'est arrêté.
   Un mois en échec n'arrête pas les autres.
4. Clé de cache (`src/liturgy/hours-manifest.ts`) : celle de l'autre oracle (commit, motifs du sparse-checkout,
   script, Perl, plateforme). Le commit et les motifs disent aussi les gabarits : la copie est refusée si un
   fichier y est modifié ou absent. **Changer `perl/hours-oracle.pl` fait donc tout recalculer**, et la
   comparaison refuse les sorties d'un autre script.

Ne pas lancer deux fois l'oracle en même temps dans le même dossier : le dernier manifeste écrit l'emporte.

### Sorties (jamais versionnées, jamais en artefact de CI)

`.cache/reference/liturgy/hours/` : `hours-AAAA-MM.jsonl` (avec les textes) et `hours-manifest.json` (sans
texte). Deux sortes de lignes (champ `schema` : 5) : `{define, text}`, le texte d'une empreinte, écrit une seule
fois par fichier ; et une ligne par heure :

| Champ | Contenu |
|---|---|
| `isSpecial` | Le gagnant a une section « Special <Heure> », qui remplace le gabarit (Complies du triduum ; Prime, Tierce, Sexte, None et Complies des défunts). `sections` dit tout ; `content` ne donne que ce que cette section appelle : en 2026, le martyrologe de Prime le 2 novembre, rien d'autre. |
| `state` | Après `precedence` : gagnant, rang, titre, classe, couleur, commun, semaine, jour, semaine du mois, côté (1 : Ires Vêpres et leurs Complies ; 2 : de Matines à None ; 3 : IIes), office concurrent et son côté, office en occurrence, Écriture courante, schéma de Laudes, règles. |
| `commemorations` | Mémoires dites : clé de tri, origine, texte. `null` si `oratio` n'est pas appelée. |
| `content` | Chaque partie, avant l'affichage : prélude, invitatoire, hymne, nocturnes, absolutions, bénédictions, leçons et répons, Te Deum, psalmodie (antiennes et appels `&psalm(n)`), capitule, verset (ou verset à la place du capitule), répons bref, cantique, prières, oraison, conclusion commune des mémoires, martyrologe, leçon brève, litanies, conclusion propre, antienne finale. |
| `sections` | L'heure entière, découpée sur ses étiquettes : lignes d'avant l'affichage, texte affiché, balises HTML ôtées (`<br/>`, `<span>` ; une autre est comptée, `html-tags`), appels développés. |

Lire un fichier : `createHoursLineReader()` rend chaque heure avec ses textes.

### Petit Office de la Sainte Vierge (`--votive C12`, lot L16)

La même chose avec l'office votif « Officium parvum Beatae Mariae Virginis » de Divinum Officium : `$votive` vaut
« C12 », sa valeur dans le menu (`horas.dialog`, `[votives]`), au lieu de « Hodie ». Huit heures par jour, mêmes lignes,
mêmes contrôles, mêmes codes de sortie.

- **Sorties** : `.cache/reference/liturgy/little-office/`, mêmes noms de fichiers (`hours-AAAA-MM.jsonl`,
  `hours-manifest.json`). Le manifeste nomme deux scripts au lieu d'un : un dossier ne sert qu'à une passe. La commande
  refuse d'écrire dans le dossier de l'autre, même avec `--force`, et `liturgie:comparer -- --hours` refuse de lire
  celui-ci (code 2).
- **Script** : `perl/little-office-oracle.pl` lance `perl/hours-oracle.pl` tel quel, avec `$votive` liée (`tie`) à
  « C12 ». L'empreinte de `hours-oracle.pl` ne change donc pas, ni l'oracle des heures déjà calculé.
- **Années** : 2028 (bissextile, Pâques le 16 avril), 2035 (Pâques tôt, le 25 mars) et 2038 (Pâques tard, le 25 avril).
  Passe des heures : `src/liturgy/hours-pass.ts` (`findHoursPass`, `LITTLE_OFFICE_YEARS`).
- **L'office demandé est contrôlé** : chaque heure doit avoir pour gagnant `Commune/C12`, `C12A`, `C12N` ou `C12Q`,
  sinon le mois est refusé.

Ce que Divinum Officium lit du jour, lu dans son code puis mesuré sur les trois années (8 768 heures, texte affiché
compris). Sur ces années, rien d'autre ne varie d'un jour à l'autre pour un même formulaire et une même heure :

| Partie | Règle de Divinum Officium |
|---|---|
| Formulaire (`horascommon.pl`, l. 1879-1895), heure par heure, première règle vraie | `C12N` : du 24 décembre à Vêpres au 2 février compris. `C12A` : Avent dès ses premières Vêpres, et Annonciation (jour transféré compris ; premières Vêpres comprises quand elles l'emportent, donc pas le 1er avril 2035, dimanche in albis). `C12Q` : des premières Vêpres de la Septuagésime aux Complies du Samedi saint. `C12` : le reste. |
| Psaumes de Matines | Un nocturne : dimanche, lundi et jeudi ; mardi et vendredi ; mercredi et samedi. Le 24 décembre, un autre verset. |
| *Te Deum* | `C12` : toujours. `C12N` : sauf dès la Septuagésime (2035, du 21 janvier au 1er février). `C12A`, `C12Q` : non. Mais si l'office du jour prend le commun `C11`, toujours (l. 1922) : 25 mars, 2 avril 2035, 8 décembre, 2 février 2035 ; aucun cas sous `C12Q` ces trois années. |
| Oraison de Vêpres sous `C12N` | Premières Vêpres : `[Oratio 1]`, celle du 1er janvier. Secondes : celle du commun `C11`, faute d'`[Oratio 3]`. |
| Antiennes de *Benedictus*, *Magnificat* et *Nunc dimittis* sous `C12` | Une autre au temps pascal. |
| Antienne finale de Complies | Celle du jour. |
| Début de chaque heure (`&Alleluia`) | « Laus tibi » des Complies de la veille de la Septuagésime à celles du Samedi saint. |
| « Allelúja » des antiennes | Ôté de la Septuagésime à Pâques. Entre parenthèses (`C12A`) : dit au temps pascal seulement (2 avril 2035). Aucun autre n'est ajouté au temps pascal (`alleluia_required`, `horas.pl`, l. 740). |
| *Gloria Patri* | Omis aux répons de Matines à partir du dimanche de la Passion, partout du Jeudi au Samedi saint. |
| *Benedicamus Domino* | Avec deux « allelúja » aux Laudes et aux Vêpres de l'octave de Pâques, et aux Vêpres de la veille de la Septuagésime. |
| Conclusion de Laudes | Litanies des saints le lundi des Rogations quand il tombe en avril (30 avril 2035, seul cas). Le 25 avril, non : `specials.pl`, l. 346, ne le demande que sans office votif. |

Ce sont des réponses de Divinum Officium, pas une validation des rubriques (ADR 0010, section 10).

**Champs sans objet.** Sous « C12 », `state.commemorated` et `state.concurrent` répètent l'Écriture courante, que
Divinum Officium y copie (l. 1896-1898). `state.side` reste celui de l'office du jour ; il choisit l'oraison des Vêpres.
Aux Quatre-Temps de la Pentecôte, le renseignement (`comment`) des psaumes de Laudes ajoute « Laudes:1 », sans effet sur
le texte. `commemorations` : liste vide à Matines, Laudes et Vêpres ; `null` aux cinq autres heures, écrites en entier
dans le fichier (`isSpecial`).

**Étiquettes au milieu d'un bloc.** Dans `C12A` et `C12N`, « Oratio » suit le capitule des petites heures sans ligne vide :
Divinum Officium montre les deux dans un même bloc. Dans le fichier brut, le texte affiché et les appels de l'oraison sont
donc sur la ligne « Capitulum », et ceux d'« Oratio » sont vides. `createHoursLineReader()` rend à chaque section les siens
(`separateMergedSections`). Un lecteur qui se passe de lui doit le savoir.

Mesures (28 décembre 2026 ; Windows, Perl 5.38, 4 processus, poste chargé par d'autres travaux) : 36 mois, 8 768 heures ;
février 2028 en 258 s, seul, puis les 35 autres mois en 1 125 s ; 29,1 Mo. Diagnostics à 0 ; `merged-headings` 780, tous
rendus à leur section. Relancée : tout vient du cache, 4 s. Soixante-quatre heures de huit jours, calculées une à une dans
autant de processus : identiques à celles de la série. Sept jours (23 au 26 décembre 2028, 24 au 26 mars 2038) recalculés
avec une copie de `hours-oracle.pl` où la seule ligne `$votive = 'Hodie'` devient « C12 » : mêmes octets.

### Tests

`npm run test:oracle` lance aussi, avec Perl : `hours-isolation.test.ts` (26 décembre 2026 : seul, en série, une
heure seule, et les deux raccourcis faux), `little-office.test.ts` (lot L16, 28 décembre 2026 : Petit Office ;
formulaire selon la date et l'heure, psaumes, *Te Deum*, oraison de Noël, étiquettes séparées, état neuf),
`little-office-whole-hours.test.ts` (lot L16 : ses heures entières, moteur face à DO ; exige aussi la base publique),
`hours-edge-dates.test.ts` (dates limites de la phase 5),
`hours-template.test.ts` (ordre des parties, prières et oraison, balises, gabarit absent),
`commemoration-rule-citations.test.ts` (lot L3 : lignes de Perl citées pour « commemoratio » dans `docs/office.md`,
11.4), `office-psalms.test.ts` (lot L5 : psaumes et prières du moteur, un mois entier et les jours à part),
`office-hour-script.test.ts` (lot L8 : ordre, étiquettes, lignes fixes, heures écrites en entier et exemple du contrat des
fournisseurs, onze jours de 2026 et huit Laudes de litanies ; l'office vient de l'oracle, par
`src/liturgy/hours-oracle-office.ts`), `office-minor-hours.test.ts` (lot L9 : petites heures et Complies du moteur, lues
dans sa table de fournisseurs par `minor-hours-reading.ts`, jours à part et 2 février 2042 et 2048),
`office-lauds-vespers.test.ts` (lot L10 : Laudes et Vêpres du moteur, lues par `lauds-vespers-reading.ts`, 44 jours dont six
de 2008, 2095 et 2285 ; puis l'heure entière), `office-matins.test.ts` (lots L12 et L13 : Matines, leçons comprises, lues par
`matins-reading.ts` et jugées par `test-oracle/support/matins-comparison.ts`, qui compare aussi le script des trois sections
et tout le texte affiché, oraison comprise, l'office pris dans l'oracle, et l'explication de chaque leçon, égale au livre lu ; jours à
part de 2020 à 2030, 1989, 2008 et 2011), `office-prime.test.ts` (lot L14 : ce que Prime a en propre, 60 jours, l'heure
entière, et la lune du martyrologe, son nom et l'année confrontés au Perl de Divinum Officium, chaque jour de 1583 à 4099),
`office-orations.test.ts` (lot L11 : oraison, mémoires, conclusion et litanies, jours à part ; mémoire d'une vigile face à
`vigilia_commemoratio` appelée seule) et `office-whole-hours.test.ts` (heures entières, 34 jours : section « Heures
entières ») ; ces huit derniers exigent aussi la base publique. `minor-hour-rule-citations.test.ts`,
`prime-rule-citations.test.ts`, `oration-rule-citations.test.ts` et `matins-rule-citations.test.ts` (lots L9, L14, L11 et L13,
par `support/rule-citations.ts`), `lauds-vespers-rule-citations.test.ts` (lot L10) et
`little-office-rule-citations.test.ts` (lot L16) : lignes de Perl que citent leurs règles ;
`omitted-antiphon-years.test.ts` (lot L10) : années où DO reprend une antienne d'avant le Carême (`getseant`), et
documents qui les disent. Ces sept-là n'exigent que la copie. Les dates limites gardent les réponses de Divinum Officium, dont
ses défauts probables (2 mai 2021) : ce n'est pas une validation des rubriques.

### Mesures (24 décembre 2026 ; Windows, Perl 5.38.2, poste partagé)

- 2026, 2 920 heures : 225 s avec 3 processus, 36,5 Mo, tous les diagnostics à 0, dont `uncovered-lines` et
  `html-tags`. Le même calcul avec le script d'avant (7 processus, 64 s, 37,5 Mo) : état, mémoires, contenu,
  étiquettes, lignes et appels identiques, heure par heure ; seules changent les trois parties ajoutées et les
  balises ôtées.
- 2020-2050 : **pas lancé**. Extrapolation : environ 35 min avec 7 processus, 2 h avec 3, et 1,1 Go.
- Le texte affiché de 96 heures (12 dates) était identique à celui du prototype sans observateur (avant les
  gabarits ; pas refait).
- Pas testés : Linux, les offices votifs autres que le Petit Office, `uncovered-lines` hors de 2026 et des dates limites.

## Comparaison liturgique (`liturgie:comparer`)

Compare, jour par jour, le calendrier et la messe de Vigilia à l'oracle, clé par clé, sur les années de
`liturgy-expected-counts.json` (2020-2050). ADR 0008, sections 7.5 et 8.3 à 8.9. Point d'entrée :
`src/compare-liturgy.ts` ; code : `src/liturgy/`.

### Commandes

| Commande | Effet |
|---|---|
| `npm run liturgie:comparer` | Les deux passes, rapports complets ; code 0 sauf comparaison impossible. |
| `npm run liturgie:comparer -- --check` | Le même ; code 1 au moindre problème (liste plus bas). Écrit aussi les empreintes de l'oracle. C'est l'étape de la CI (job « Liturgie »). |
| `npm run liturgie:comparer -- --update-expected-counts` | Réécrit `liturgy-expected-counts.json` à partir de la mesure (base publique et oracle par défaut seulement). Relire le diff, le justifier au commit. Refusé hors de la plateforme de référence quand des jours dépendent de la plateforme (voir plus bas). |
| `npm run liturgie:comparer -- --policy <politique>` | Passe sous `divinum-officium`, `written-rubrics` ou `current`, comparée à DO et à `current` : rapport d'impact `impact/impact-policy-<politique>.json`. Sans jugement. Réécrit aussi `summary.json` et `report.md` : relancer `--check` après. |
| `npm run liturgie:comparer -- --decision <id>=<option>` | Passe sous `current` avec cette option imposée : rapport d'impact `impact/impact-<id>-<option>.json` (un fichier par option essayée, depuis le lot P15). Sans jugement ; même remarque. Refusé (code 2) pour une décision ou une option absente du registre, et pour une décision dont le point de décision n'est pas encore écrit. Les nombres de chaque option sont dans `docs/validation-des-rubriques.md`. |
| `--output <dossier>`, `--base <base>`, `--oracle <dossier>` | Autres chemins (par défaut `.cache/reference/liturgy`, `content/build/public.sqlite`, `.cache/reference/liturgy/oracle`). |

Codes de sortie : 0 succès ; 1 (avec `--check`) problème ; 2 comparaison impossible (option, oracle
absent, incomplet, modifié ou d'un autre commit, diagnostic non nul, base absente ou d'un autre commit,
fichier versionné invalide, clé active que le côté Vigilia ne rend pas).

### Fonctionnement

1. **Oracle contrôlé** (`oracle-outputs.ts`) : manifeste au commit épinglé ; pour chaque année, les
   sorties `horas`, `missa` et `propers` présentes, à l'empreinte notée, diagnostics à 0. La sortie
   `ordinary` n'est exigée et lue que si une clé `missa.ordinary.*` est active ; si elle manque alors, code 2.
2. **Base** (`r1-pending.ts`) : commit de `metadata` égal au commit épinglé ; version et présence de
   `temporal_substitutions` lues directement (la garde R1 en dépend). Contrôle croisé
   (`check-temporal-substitutions.ts`, depuis le lot P06) : les lignes de la table égalent celles de
   `temporal-substitutions-1960.json`, fichier remplacé par fichier remplacé. Un écart fait échouer
   `--check` (code 1). Résultat dans `summary.json` (`temporalSubstitutions`) et `report.md`. Sans
   la table (schéma 1), rien n'est contrôlé : la garde R1 joue. Les deux lectures suivent le même
   algorithme, écrit deux fois : ce contrôle vérifie que la table égale la copie, pas que la lecture
   est fidèle à Divinum Officium (`test:oracle` le teste).
3. **Jour comparable** (`comparable-day.ts`, `normalize-liturgy.ts`, `commemoration-key.ts`) : les
   lignes de l'oracle mises dans la forme commune (ADR 0008, sections 8.3 à 8.5). 42 familles de
   clés : `horas.<clé>` (8), `missa.<clé>` (19), `missa.propers.<section>` (12 : les dix de l'Ordo,
   `Prelude`, `PostMissam`), `missa.ordinary.<clé>` (3, phase 3 : « Clés de l'ordinaire »,
   plus bas). Les quatre clés du formulaire de la messe (`massChoice`, `rankLine`,
   `rule`, `commune` ; commun sans « .txt ») sont venues à la relecture de P12. Unité :
   `<date>|horas|<clé>`, `<date>|missa:<n>|<clé>`, `<date>|missa:<n>|propers.<section>`,
   `<date>|missa:<n>|ordinary.<clé>`.
4. **Côté Vigilia** (`vigilia-side.ts`) : une interface (`computeDay`, `planMass`, `composeMass`,
   avec les réglages : politique et options imposées). Au lot P02, l'adaptateur d'amorçage ne rend
   rien ; les lots du moteur le remplissent. Seules les familles de `comparedKeys` sont demandées ;
   les autres sont « non comparées » (`notCompared` de `summary.json`), jamais en écart. Depuis le
   lot P07, `liturgie:comparer` prend le côté du moteur (`engine-vigilia-side.ts`) : clé `temporal`
   calculée par `@vigilia/liturgy-engine`. Du lot P07 au lot P11, les numéros de messe venaient de
   l'oracle (`borrowsMassNumbers`) ; depuis le lot P12, `planMass` les calcule (règles « multiple »
   et « celebranda aut ») et l'emprunt est retiré, avec la liste des familles qui l'admettaient.
   Depuis le lot P09, ce côté ouvre la base (`--base`, par `@vigilia/content-reader`), calcule les
   candidats du calendrier de chaque jour et rend les traces des décisions consultées (passées à
   `decision-disagreements.ts`) : à l'office par `computeDay`, à la messe avec la première messe.
   Depuis le lot P10, ce côté calcule le jour complet (`computeDayInDomain` : occurrence, préséance,
   classe) et rend les clés `winner`, `classNumber` et `classLabel` de l'office ; à la messe, seules
   les traces des décisions de l'occurrence servent. Depuis le lot P11, il rend aussi
   `laudesCommemorations` (office) et `commemorations` de chaque messe
   (`computeLaudesCommemorations`, `computeMassCommemorations`). Depuis le lot P12, la messe passe
   par `planMass` : gagnant de chaque messe (`winner`, formulaire `…m<n>` compris), `gloria`,
   `credo`, `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`,
   `coronatio` et `commemorations` ; depuis sa relecture, le formulaire de chaque messe :
   `massChoice` (nom de la messe), `rankLine`, `rule` (lignes jugées pour la messe n), `commune`,
   que la composition (lot P13) lit. Les décisions du jour (occurrence, `massPrecedenceRanks`,
   `massNumbersShown`) vont à la première messe, celles d'une messe à cette messe. Messe « Full text » :
   `null` pour chaque clé de l'Ordo, de `gloria` à `lastGospel`, comme l'oracle. Depuis le lot
   P13, les propres de chaque messe passent par `composeMass`, sur les textes de la base comparée
   (`createTextLookup`) ; le plan du jour est gardé pour composer ses messes ; une messe « Full text »
   rend `null` pour chaque section de l'Ordo, comme l'oracle, et son texte par `Prelude`. Depuis le
   23 décembre 2026, `Prelude` et `PostMissam` (parties ajoutées, `null` quand la règle ne les demande
   pas), et `rank` et `title` à l'office et à chaque messe. Depuis le second tour de la relecture de P13,
   `composeMass` rend aussi les traces des décisions de la composition (`VigiliaComposedMass` :
   `secretPostcommunionCommemorations`, et les confirmations relues par la composition), jointes à
   celles de la messe : sans elles, une option de cette décision donnerait des écarts inexpliqués.
   Depuis le lot P14, il rend la couleur de l'office (`color`, `computeOfficeColor`) et de chaque
   messe (`color` du plan), sous la forme de `formatVestmentColor` (`violet-or-rose` quand le rose
   est permis), comparée à la couleur normalisée de DO. Depuis la phase 3, `composeOrdinary` rend
   l'ordinaire de chaque messe (`engine-ordinary.ts`) et les décisions de sa composition.
5. **Comparaison** (`compare-days.ts`, `compare-propers.ts`) : `identical`, `identicalModuloBlankLines`
   (textes des propres seulement : seules les lignes vides n'y comptent pas), `different`. Une valeur
   d'un seul côté est un écart ; `null` des deux côtés est identique. Avant de comparer, les deux
   textes passent par `normalizeProperText` (ADR 0008, section 8.5) : dans les trois oraisons, la
   ligne « v. Orémus. », que Divinum Officium ajoute déjà développée (en tête, et après « _ » avant
   la première commémoraison), devient le jeton `$Oremus`, que garde le moteur. Les `$Oremus` de la
   sortie de DO sont du texte des données (leçons des Quatre-Temps) : gardés. Aucune ligne n'est
   ôtée : un `$Oremus` ou un « _ » d'un seul côté reste un écart.
6. **Deux passes** (`liturgy-comparison.ts`) : fidélité (`divinum-officium`) et réglages (`current`).
   Une année de l'oracle est lue à la fois.
7. **Jugement** (`liturgy-check.ts`) : classement des écarts de la passe de fidélité, garde R1,
   attribution des écarts de la passe des réglages, nombres mesurés, raisons d'échec.

`--check` échoue (code 1) sur : écart non classé de la passe de fidélité ; classement périmé ; écart
de la passe des réglages absent de la passe de fidélité et attribué à aucune décision ; trace d'une
décision ou d'une option inconnue, dont les issues ne sont pas une par option du registre ou dont
`optionsDisagree` ne suit pas les issues, d'une décision sans point de décision écrit, ou d'une
option autre que celle de la passe ; jour de `disagreesOn` absent ou en trop ; confirmation qui diverge ;
`decisionId` inconnu ou `owner-decision` sur une décision prise dans les classements ; classement de
la garde R1 avec une base qui a la table des remplacements ; nombre ou empreinte différent de
`liturgy-expected-counts.json`. Toutes les clés actives sont bloquantes, `rank` et `title` compris
depuis le 23 décembre 2026.

### Clés de l'ordinaire (phase 3)

| Clé | Divinum Officium | Vigilia |
|---|---|---|
| `missa.ordinary.script` | Lignes gardées par `specials`, appels non développés, parties ajoutées comprises | `assembleOrdinaryScript`, et les parties ajoutées de `composeMass` |
| `missa.ordinary.calls` | Valeur de chaque appel du script, hors des dix propres | `readOrdinaryCalls` sur les appels de son propre script |
| `missa.ordinary.text` | Script, chaque appel remplacé par sa valeur : appels, prières, propres | Morceaux de `composeOrdinary` mis bout à bout : ce que l'app montre |

La troisième clé est la plus forte : un morceau perdu, répété, déplacé ou changé après l'assemblage du
script ne se verrait pas dans les deux autres. Celles-ci disent où chercher.

Une valeur est comparée entière, puis réduite dans les rapports à son empreinte et à un extrait autour de la
première différence. Normalisation, la même des deux côtés (`compare-ordinary.ts`), rien d'autre n'est ôté :

- script : lignes vides et espaces de fin ôtés ; « <<N.>> » et « <<…>> » de `specials` remis en « N. » et
  « (…) » ; une ligne d'appel ramenée à son jeton ;
- appels et texte : une suite de blancs vaut un blanc, et aucun ne compte après la marque d'un titre
  (« !! Gloria », « !!Secreta ») ; « _ » et « ~ » de fin de ligne ôtés ; `<<…>>` (`setfont`) vaut « (…) »,
  `<<N.>>` vaut « N. » ; lien « Communio » du site ôté ; « N.p » et « N.b » valent « N. » (Divinum Officium
  les laisse dans le `[Prelude]` de la Vigile pascale, le moteur les remplace). Un blanc perdu entre deux
  mots, une parenthèse ôtée ou déplacée restent des écarts : cette forme a été **resserrée** le 23 décembre
  2026 (tous les blancs et toutes les parenthèses étaient ôtés), sans qu'aucun écart n'apparaisse.

Le moteur note une omission avec sa raison ; Divinum Officium n'écrit une ligne que pour trois :
« !omit. psalm », et « !omit. » sous le Gloria et le Credo. `engine-ordinary.ts` remet ces lignes, et les
titres. **Non comparé**, faute de référence : les autres omissions (baiser de paix, bénédiction, communion
des fidèles…), la raison et les numéros du Code de chacune, le sens des parenthèses (`parentheses`), la
nature et les sources d'un morceau, la coupe en paragraphes. C'est l'affaire des tests du moteur.

**État** (23 décembre 2026) : les trois clés sont actives et bloquantes (42 clés en tout) ; 0 écart de fidélité
sur 11 592 messes (« Mesures », plus bas). L'étape de la CI qui calcule l'oracle passe `--ordinary` : sans
cette sortie, `liturgie:comparer` rend 2.

### Classement : `liturgy-classifications.json`

Objet, de l'unité vers `{ category, decisionId?, reason, evidence, vigiliaValue, referenceValue }`.
Catégories de `classifications.ts`. Un texte des propres y est noté par `sha256:<hex>` du texte
normalisé, jamais en clair. Un classement dont l'unité n'est plus en écart, ou dont une valeur a changé,
est périmé (sauf sur un jour ôté hors de la plateforme de référence, plus bas). Seuls les écarts de la
passe de fidélité s'y classent ; un écart dû à un réglage est attribué à sa décision. Vide au lot P02.

### Garde « base au schéma 1 » (R1)

Tant que la base n'a pas `temporal_substitutions` (schéma 1, avant P06), un écart de la passe de
fidélité est classé automatiquement (`vigilia-bug`, raison `r1-pending-temporal-substitutions`) si la
ligne de l'oracle de son unité (office, ou messe de ce numéro) cite la cible d'un remplacement de
`temporal-substitutions-1960.json` (nom de fichier entier, avec ou sans `m<n>` et `.txt`). Preuve : la
ligne de `Generale.txt`. Compté dans `pendingR1`. La raison est refusée dans le fichier des
classements. Avec la table, la garde ne joue plus.

### Passe des réglages, décisions, impact

`decision-disagreements.ts` : un écart de la passe des réglages qui n'est pas, avec la même valeur de
Vigilia, dans la passe de fidélité est attribué aux décisions du jour dont l'issue de l'option prise
diffère de celle de `do` (traces `AppliedDecision` du moteur, passées telles quelles : option prise,
issue décrite de chaque option, `optionsDisagree`). Ce critère vaut aussi pour une décision à trois
options (`papalCoronationAnniversary`), où une option non prise peut diverger alors que l'option prise
rend l'issue de `do`. `decision-checks.ts` (lot P08) lit le registre
du moteur (`decision-register-view.ts`) : catégorie de l'écart (`owner-decision` tant qu'une de ses
décisions n'est pas prise, `documented-choice` sinon), `decisionDisagreements` (décisions à
`disagreesOn` non nul dont le point de décision est écrit), décisions « non mesurées » (`disagreesOn`
non nul, point pas encore écrit, listées au rapport, sans échec), contrôle des jours de `disagreesOn`.
Les jours de désaccord se mesurent sur la passe de fidélité, comme le registre (sous `current`, les
réglages des autres décisions changent le chemin du calcul) ; des jours différents sous `current` sont
un avertissement. Un nombre mesuré qui diffère de celui du registre est un avertissement. `decision-register-markdown.ts` lit
`docs/decisions-rubriques.md` pour le méta-test `test/liturgy/decision-register-files.test.ts`.
Ce méta-test exige aussi, depuis le lot P15 : le fichier des exemples avec la base
(`packages/liturgy-cli/test-content/rubric-decisions.test.ts`), un exemple de chaque entrée de la
phase 2 à deux options ou plus, chaque option exercée par le test sans base de son entrée (imposée,
trace attendue, ou prise par sa politique ; ni son seul nom, ni une valeur du même nom, ni une
politique citée dans un type ne suffisent), `decisionDisagreements` égal aux entrées à point écrit et à
`disagreesOn` non nul (aucune « non mesurée »), et chaque nombre du registre égal au sien.
`test/liturgy/validation-dossier-files.test.ts` (contrôles dans `validation-dossier.ts`) confronte
`docs/validation-des-rubriques.md` au registre (champs, notes, tableau d'impact) et à
`decisionDisagreements`. **Le dossier se tient à la main** : toute réponse du propriétaire, toute
correction du registre, tout nombre d'écarts qui bouge s'y reporte dans le même commit, sinon
`npm test` échoue ; le message cite la ligne attendue. Étapes : `docs/decisions-rubriques.md`,
« Modifier ce registre ».
`test/liturgy/do-only-rules-files.test.ts` tient la liste « Règles propres à DO » de `docs/fidelite.md`
égale au catalogue du moteur (`isDoOnly`) : règles, lignes de DO, décisions.
`impact-report.ts` : unités où une variante change la valeur de `current`, et jours touchés
(schéma 2 depuis le lot P15 : `dates`, fichier nommé avec l'option).
`check-transfer-tables.ts` : lit les 70 tables et les confronte aux tables que le moteur calcule
par règles (lot P09, options `do` : `DIVINUM_OFFICIUM_TRANSFER_CHOICES`). Deux écarts de forme
n'en sont pas : les clés `C…` (couronnement, lot P12) sont hors du contrôle, et `11-02oct` de DO
vaut `X-X` du moteur (même effet). Un écart s'écrit « Pâques 04-05 : 06-30 DO=06-29, moteur=— ».

### Nombres attendus : `liturgy-expected-counts.json`

Sans texte ; des objets, jamais de tableau (Prettier). Champs : `range` (dates, jours, messes,
`properSections` : sections des propres **lues dans l'oracle**, seize par messe, dont douze sont
comparées texte à texte), `policies`, `comparedKeys` (famille → `active`), `keys` (par famille active,
passe de fidélité : `identical`, `identicalModuloBlankLines`, `different`, `classified`),
`oracleConsistency.laudesEqualsMass`, `decisionDisagreements`, `pendingR1`, `oracleFingerprints`
(plateforme de référence, commit, empreinte de chaque sortie), `platformDependentDays` (date →
explication), `transferTables`. `--update-expected-counts` garde `comparedKeys` et
`platformDependentDays` tels quels : chaque lot active ses clés à la main.

Empreinte d'une sortie : sha256 de ses lignes hors des jours de `platformDependentDays` (sans tel jour,
celle du fichier). Sur une plateforme autre que la référence, ces jours sont ôtés de la comparaison ;
un nombre qui dépend des jours devient alors un avertissement, et un classement d'un de ces jours
aussi (laissé de côté, pas « périmé » ; contrôlé sur la référence). Empreintes, tables de transfert et
classements des autres jours restent contrôlés. `--update-expected-counts` y est refusé : quand la
référence est la CI Linux, on recopie les nombres mesurés que le job écrit dans son journal en cas
d'échec (`liturgy-expected-counts.measured.json`). Procédure : ADR 0008, section 8.9.

### Sorties (jamais versionnées)

`.cache/reference/liturgy/` : `summary.json` (chiffres, sans texte), `differences.json` et
`report.md` (écarts ; les textes des propres y figurent), `impact/`, et
`liturgy-expected-counts.measured.json` (nombres mesurés au format du fichier versionné, sans texte ;
écrit à chaque jugement, ôté après une variante). La console n'affiche que des chiffres, des unités et
des empreintes.

### CI (job « Liturgie »)

Le cache d'Actions de l'oracle est restauré par préfixe (`liturgy-oracle-<os>-<arch>-`) : le
manifeste décide de ce qui est recalculé. L'oracle est sauvé aussitôt sous l'empreinte de son
manifeste, si elle n'est pas la clé restaurée : chaque recalcul (scripts, copie, version de Perl) donne
une nouvelle clé. En cas d'échec de la comparaison, le journal montre les empreintes de chaque unité et
les nombres mesurés (ADR 0008, section 8.9). Passé à la PR 2 (`noasman971/vigilia#4`) : **rapporté**
par la session du merge, non revérifié ici (« Mesures », plus bas).

### Mesures (10 décembre 2026 ; Windows, base publique au schéma 1, puis 2)

- `--check` : code 0 avec `comparedKeys` vide ; 1,2 s de comparaison, 2,8 s pour la commande.
  11 323 jours, 11 592 messes, 162 288 sections des propres lues dans l'oracle ; `laudesEqualsMass` 11 273 ;
  `pendingR1` 0 ; 70 tables.
- Laudes = messe 1 : 11 273 jours. Les 50 autres : 26 Propagation et 23 grandes litanies (messe
  seulement), 2049-03-09 (gagnants différents). L'ADR notait 11 272 : mesure des prototypes, sans la
  règle `PentEpi` → `Epi` (2043-11-01).
- Lot P07 : `horas.temporal` et `missa.temporal` actives ; 11 323 et 11 592 identiques, 0 écart dans
  les deux passes ; `--check` : code 0, 1,4 s de comparaison.
- Garde R1 : une cible de `Generale.txt` est citée par la ligne de 430 jours (office) et 430 (messe 1),
  dont 425 comme gagnant.
- `laudesEqualsMass` changé à la main dans le fichier : code 1 ; rétabli : code 0.
- Après la fusion des pistes (10 décembre 2026), dans le dépôt principal : base publique du lot P04
  (empreinte `07b7dc18…`, au lieu de `1f7470f6…`) ; oracle recalculé sans cache en 225 s, 97
  fichiers identiques à l'octet à ceux de la piste ; `--check` : code 0, mêmes nombres (nombres
  mesurés égaux au fichier versionné).
- Lot P06, base publique au schéma 2 (empreinte `836bc43e…`) : oracle repris du cache ; `--check` :
  code 0, mêmes nombres, `pendingR1` 0 ; remplacements du temporal : 25 en base, 25 lus par
  l'oracle, 25 identiques.
- Relecture de P06 (version « 0 » gardée par la lecture de l'oracle) : clé de cache changée, oracle
  recalculé sans cache en 207 s ; manifeste identique sauf l'empreinte de
  `temporal-substitutions-1960.ts`, sorties, empreintes par unité, remplacements et tables de
  transfert identiques à l'octet ; `--check` : code 0, mêmes nombres ; `test:oracle` : 8 tests.

- Lot P09 : oracle repris du cache (95 sorties, 0,5 s) ; `transferTables` 70, 70, 70 ;
  `decisionDisagreements` : `annunciationAndJosephAfterEaster` 4 jours, `missionSundayCollect` 31,
  0 écart attribué ; `--check` : code 0, deux fois, 4,4 s pour la commande. Sous
  `--decision annunciationAndJosephAfterEaster=joseph-first` et `--policy written-rubrics` : code 0.
- Relecture de P09 : `annunciationAndJosephAfterEaster` consultée aussi les 19 et 25 mars de 2035 et
  2046 (jour d'arrivée noté par l'explication) : `decisionDisagreements` 8 jours (4 au lot),
  `missionSundayCollect` 31, 0 écart attribué ; `liturgy-expected-counts.json` mis à jour ;
  `--check` : code 0. Second tour (règles de l'explication seulement, aucune issue changée) :
  `--check` : code 0, mêmes nombres.
- Lot P10 : `horas.winner`, `horas.classNumber`, `horas.classLabel` actives : 11 323 identiques
  chacune, 0 écart dans la passe de fidélité ; passe des réglages : 4 écarts attribués à
  `saturdayJanuary12Office` (samedis 12 janvier 2030, 2036, 2041, 2047) ; `decisionDisagreements` :
  `holyNameSundayJanuary5Commemoration` 5, `saturdayJanuary12Office` 4 (4 attribués),
  `christmasOctaveSundayCommemoration` 12, `lordsFeastsList` 0, `ascensionVigilMassRank` 0,
  `annunciationAndJosephAfterEaster` 8, `missionSundayCollect` 31 ; `--check` : code 0.
- Lot P11 : `horas.laudesCommemorations` et `missa.commemorations` actives (numéros de messe de
  l'oracle) : 11 323 jours et 11 592 messes identiques, 0 écart dans la passe de fidélité ; Laudes
  7 903 / 3 286 / 134 jours (aucune, une, deux mémoires) ; passe des réglages : 38 écarts attribués,
  dont 34 à la messe (`missionSundayCollect` 26, `rogationsGreaterLitanies` 8) ; `decisionDisagreements` :
  `missionSundayCollect` 31, `rogationsGreaterLitanies` 8, les quatre autres décisions du lot 0 ;
  `--check` : code 0. Relecture (deux tours) : mêmes nombres, code 0.
- Lot P12 : numéros de messe calculés, emprunt retiré ; `missa.winner`, `gloria`, `credo`,
  `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronatio`
  actives, puis à la relecture `massChoice`, `rankLine`, `rule`, `commune` : 11 592 messes
  identiques pour chacune, 0 écart dans la passe de fidélité ; passe des réglages : 953 écarts, puis
  968, tous attribués ; `decisionDisagreements` des décisions de la messe : `docs/fidelite.md`,
  « Lot P12 » ; avertissement attendu sur `firstClassFeastOnSundayPreface` (4 jours de plus sous
  `current`, premier le 24 décembre 2023) ; `--check` : code 0. Second tour de la relecture
  (11 décembre 2026) : oracle repris du cache, `--check` : code 0, mêmes nombres, 11,1 s de
  comparaison.
- Lot P13 (11 décembre 2026, piste « propres », partie de `f51a869`, avant la relecture de P12) :
  les dix sections des propres actives (`missa.propers.Introitus` à `Postcommunio`), 27 clés en
  tout. Passe de fidélité : 0 écart (11 592 messes) ; 273 sections identiques aux lignes vides
  près (`Lectio` 103, `Evangelium` 168, `Postcommunio` 2 : dernière section d'un fichier de DO,
  sans ligne vide finale ; `docs/messe.md`, « Composition des propres », règle 3). Passe des
  réglages : 1 986 écarts, tous attribués : 953 du plan de la messe et 1 033 des propres
  (`Prefatio` 800, `Oratio` et `Postcommunio` 75 chacune, `Secreta` 53, les six autres sections 5
  chacune). `--check` : code 0, 26,4 s. Relecture (deux tours) : `nonRubrica1960Condition`
  consultée 31 jours ; `decisionDisagreements` : `secretPostcommunionCommemorations` 4 jours et 0
  écart attribué, `coronationOnMissionSunday` 0 ; sous
  `--decision secretPostcommunionCommemorations=same-as-collect`, 8 unités changent ; oracle de la
  relecture hors de la fenêtre (1960-1985 et 2051-2075, passe de fidélité) : 0 écart sur les dix
  sections (8 avant le second tour) ; mêmes nombres, `--check` : code 0.
- Lot P14 (11 décembre 2026, piste « couleur », partie de `f51a869` comme P13) : `horas.color` et
  `missa.color` actives (valeur comparée `violet-or-rose` quand le rose est permis). Passe de
  fidélité : `horas.color` 11 323 identiques ; `missa.color` 11 589 identiques et 3 écarts classés
  `divinum-officium-bug` (`missa:1|color` des 3 février 2020, 2025 et 2031 : coquille
  « Epiiphaniam » du titre, `missa/Latin/Tempora/Epi4-1.txt` l. 2 ; `liturgical_color` de DO,
  `Main.pm` l. 26-58, ne trouve alors aucune règle et rend blanc ; le moteur rend vert, n. 127a).
  Passe des réglages : `horas.color` 170, tous attribués ; `missa.color` 97 au lot, 66 après sa
  relecture, dont 63 attribués (`roseVestments` 62, `massPrecedenceRanks` 1) et les 3 écarts de
  fidélité du 3 février (classés `divinum-officium-bug`) ; 1 186 écarts hors fidélité, piste seule,
  tous attribués (953 du plan, 170 et 63 de la couleur). `decisionDisagreements` après les deux tours
  (jours, écarts attribués) : `dayColorSource` 108 et 46, `triduumOfficeColor` 62 et 62,
  `pentecostVigilOfficeColor` 31 et 32, `easterVigilMassColor` 31 et 0,
  `trinityAndCorpusChristiColor` 62 et 0, `roseVestments` 62 et 155, `dedicationFeasts` 27 et 0,
  `sacredHeartColor` 31 et 0. `--check` : code 0, 15 s environ (la première mesure a duré 13 h : le
  poste s'était mis en veille, **supposé**).
- Fusion des pistes P13 et P14 (11 décembre 2026, `feature/phase-2-messe`, base publique
  `836bc43e…`) : 33 clés comparées ; oracle repris du cache (95 sorties). Passe de fidélité : les 3
  écarts `missa.color` classés, 0 non classé. Passe des réglages : 2 237 écarts, dont 2 234 hors
  fidélité, tous attribués (`owner-decision` 2 234, non attribués 0) : préface et `Prefatio` 800
  chacune, `horas.color` 170, Credo 77, `Oratio` et `Postcommunio` 75 chacune, `missa.color` 66,
  `Secreta` 53, mémoires 35, couronnement 31, gagnant, rang, règle et commun de la messe et six
  sections des propres 5 chacun, gagnant de l'office 4, Gloria 1. Six nombres de
  `decisionDisagreements` recalculés (`8e772dd`) : un écart compte une fois par clé active, pour
  chaque décision dont les options divergent ce jour-là ; aucun jour de désaccord ne change.
  `adventPreface` 1 532 (735 préface, 735 `Prefatio`, 31 `horas.color` et 31 `missa.color` des
  dimanches Gaudete), `roseVestments` 186 (124 de la couleur, 31 préface, 31 `Prefatio`),
  `massPrecedenceRanks` 16 (16 clés le 2049-03-09), `saturdayJanuary12Office` 64 (16 clés sur 4
  jours), `papalCoronationAnniversary` 125 (31 jours de `coronatio`, `Oratio`, `Secreta`,
  `Postcommunio`, et `horas.color` du 18 mai 2024), `pentecostVigilOfficeColor` 35 (31 `horas.color`,
  et `coronatio`, `Oratio`, `Secreta`, `Postcommunio` du 18 mai 2024). `--check` : code 0, 25,6 s ;
  avertissement attendu sur `firstClassFeastOnSundayPreface`.
- Lot P15 (11 décembre 2026, piste « options », même base) : rapports d'impact de
  `--policy written-rubrics` (aucun jour) et des 35 options autres que le réglage courant des 34
  entrées à point de décision et à deux options ou plus, l'une après l'autre, toutes code 0 (de 20 s à
  217 s chacune, d'autres calculs tournant en même temps) ; 11 options ne changent aucun jour. Les
  plus larges : `adventPreface=do` 708 jours (1 470 unités), `dataPrefaces=ignore-data-prefaces` 120
  jours (240), `roseVestments=do` et `triduumOfficeColor=do` 62 jours. Tableau : registre, « Impact
  mesuré de chaque option » ; détail : `docs/validation-des-rubriques.md`. Puis `--check` : code 0,
  mêmes nombres (`lordsFeastsList` passe de « à mesurer » à 0 au registre, sans avertissement),
  79 s (poste chargé).
- Fusion des pistes P15 et P16 (22 décembre 2026, `feature/phase-2-messe`, même base, reconstruite) :
  oracle repris du cache (95 sorties), `--check` à 0 en 43 s, nombres attendus inchangés (3 écarts de
  fidélité classés ; 2 237 écarts des réglages, 2 234 hors fidélité, tous attribués).

- Lot P17 (23 décembre 2026, même base, reconstruite) : lecteur Node dans une transaction de lecture ;
  oracle repris du cache, `--check` à 0 en 21 s, nombres attendus inchangés ; `test:oracle` à 0
  (8 tests).
- Parties ajoutées (23 décembre 2026, même base) : oracle recalculé, 95 sorties en 183 s, diagnostics à
  0 ; jours identiques à l'octet, propres identiques une fois ôtées les 23 184 lignes ajoutées
  (`Prelude` : 186 textes ; `PostMissam` : 31 ; `null` ailleurs) ; propres 119,9 Mo. 39 clés comparées ;
  `missa.propers.Prelude`, `missa.propers.PostMissam`, `horas.rank`, `horas.title`, `missa.rank`,
  `missa.title` : 0 écart de fidélité. Passe des réglages : 2 255 écarts, dont 2 252 hors fidélité, tous
  attribués ; `massPrecedenceRanks` 18 (18 clés le 2049-03-09), `saturdayJanuary12Office` 80 (20 clés
  sur 4 jours). Rapports d'impact des 35 options refaits, code 0 chacun ; `test:oracle` à 0 (9 tests).
- Gloria et Credo des messes « Full text » (23 décembre 2026, même base) : oracle recalculé, 95 sorties en
  189 s, diagnostics à 0. Face à l'ancienne sortie : 62 sorties `horas-` et `propers-` identiques à l'octet ;
  62 lignes `missa-` sur 11 592 changent (`gloria` et `credo`, `false` → `null`, vendredi et samedi
  saints), rien d'autre. Sommes : Gloria 7 836 oui, 3 694 non, 62 `null` ; Credo 3 394, 8 136, 62. Nombres
  attendus : 31 empreintes, aucun compte ; `--check` à 0, `test:oracle` à 0 (9 tests).
- Ordinaire de la messe (23 décembre 2026, base `836bc43e…`, oracle 2020-2050 avec `--ordinary`) : trois clés
  actives, 42 en tout. Passe de fidélité : 11 592 messes identiques sur 11 592 pour chacune des trois ; les 3
  écarts `missa.color` classés restent seuls. Passe des réglages : 3 278 écarts, dont 3 275 hors fidélité, tous
  attribués ; les 1 023 de plus sont `script` 78, `text` 945, `calls` 0. Chacun a été rejoué avec ses décisions
  remises à `do` : le moteur rend alors la valeur de DO, 1 023 fois sur 1 023 (script jetable). Nombres attendus : les
  39 autres clés, les 95 empreintes déjà notées et les jours de désaccord inchangés ; 11 nombres d'écarts
  attribués montent (`adventPreface` 1 532 → 2 267 ; liste : `docs/fidelite.md`, « Journal des lots »).
  `--check` : code 0, 290 s sur un poste chargé (59 s le même jour pour les 39 clés d'avant).
  Impact des 36 options sur les 42 clés : calculé par un script jetable, le moteur face à lui-même les jours
  où la décision est consultée ; il redonne les 35 lignes déjà mesurées pour les 39 autres clés, et à l'octet
  les rapports de la commande pour `lowMassIncensation` et `palmSundayLastGospel`.
  Fautes injectées, pendant l'écriture du moteur, dans cinq messes composées (partie ou morceau ôté, doublé,
  déplacé, dernière lettre changée) : toutes vues, sauf ce qui ne porte aucun texte (omissions notées plus haut). La clé `text` a montré, pendant l'écriture
  du moteur, une partie « Incensatio » vide à 367 messes basses, que les deux autres clés ne voyaient pas.

Sous Linux (CI, job « Liturgie », `ubuntu-latest`) : vert à la PR 2 (`noasman971/vigilia#4`), mêmes
nombres que sous Windows (0 écart de fidélité, 968 écarts des réglages, tous attribués),
`platformDependentDays` vide, donc mêmes empreintes (`--check` les contrôle). **Rapporté** par la
session du merge, non revérifié ici (hors ligne ; à confirmer par `gh pr checks 4`). Les lots P13 à
P17, les parties ajoutées et l'ordinaire n'ont pas encore passé la CI.

## Comparaison des heures (`liturgie:comparer -- --hours`)

Vigilia face à l'oracle des heures, clé par clé. À part de la comparaison du calendrier et de la messe : autre
fichier de nombres attendus, autres rapports, et l'une ne lance pas l'autre. Elle exige l'oracle des heures
**et** celui du calendrier (`horas-<année>.jsonl`, contrôle croisé), sur les mêmes années.

**État (réunion des lots L6 à L14)** : 156 clés actives sur 167. Des 11 autres, la commande ne mesure que ce que
l'oracle en dit (liste confrontée à `comparedKeys` par `test/liturgy/hours-keys.test.ts`) :

- inactives à Prime, à Tierce, à Sexte, à None, à Complies (5) : `preces`. Toujours vides en 1960 ;
- inactives à Matines, à Laudes, à Vêpres (6) : `prelude`, `ownConclusion`. Pas vides : rubrique de tête (Matines et Laudes
  de Pâques, Vêpres des Jeudi et Vendredi saints), conclusion du jour des défunts. Le moteur les compose, sans les rendre à
  part. `script` et `text`, actives, les comparent : dans l'oracle 2020-2050, `script` contient chacune, mot pour mot, les
  213 fois où elle existe (31 et 31 à Matines comme à Laudes, 62 et 27 à Vêpres).

Clés actives :

- Choix de l'office à chaque heure (48) : `winner`, `rank`, `side`, `commune`, `dayOfWeek`, `laudsScheme`.
- Couleur, `week` et `monthWeek` à chaque heure ; `scripture` à Matines ; `concurrent` à Vêpres et à Complies ;
  `commemorations` à Laudes et à Vêpres (29).
- Complies, toutes leurs parties (9) : `hymn`, `psalmody`, `chapter`, `shortResponsory`, `canticle`, `shortLesson`,
  `finalAntiphon`, et l'heure entière, `script` et `text`. Sauf `preces`, toujours vide.
- Tierce, Sexte, None (15) : `hymn`, `psalmody`, `chapter`, `versicleInPlaceOfChapter`, `shortResponsory`. Prime (7) : les
  mêmes, `martyrology` et `shortLesson`.
- Laudes et Vêpres (14) : `psalmody`, `chapter`, `versicleInPlaceOfChapter`, `hymn`, `versicle`, `canticle`, `preces`.
- Oraison (11, `readOrationContent`) : `collect` à toute heure de Laudes à Vêpres ; `commemorationTexts` et
  `commonConclusion` à Laudes et à Vêpres ; `litany` à Laudes.
- Matines, chaque partie (9) : `invitatory`, `hymn`, `nocturns`, `absolutions`, `benedictions`, `lessons`, `responsories`,
  `teDeum`, `collect`.
- Heure entière, `script` et `text`, de Matines à Vêpres (14) : avec celles de Complies, les huit heures.

Le moteur choisit l'office, puis compose : rien n'est pris dans l'oracle.

| Option | Effet |
|---|---|
| (aucune) | Rapport sur la plage de `hours-expected-counts.json`. |
| `--check` | Code 1 : écart inexpliqué, clé active sans moteur, contrôle croisé en désaccord, partie sans clé, nombre ou empreinte différents. Code 2 : comparaison impossible (oracle absent, modifié, d'un autre commit, d'un autre `hours-oracle.pl`, ou de diagnostic non nul). La version de Perl n'est pas exigée. |
| `--update-expected-counts` | Réécrit les nombres mesurés, garde `comparedKeys`. Relire le diff. |
| `--from`, `--to` | Autre plage (année ou `AAAA-MM`) ; ses nombres ne sont pas jugés. Refusé avec `--check`. |
| `--hours-oracle`, `--oracle`, `--output` | Dossiers de l'oracle des heures, de celui du calendrier, des rapports. |
| `--base` | Base de contenu que lit le moteur (`content/build/public.sqlite` par défaut), du même commit de Divinum Officium. Sinon, code 2. |

### Clés

`hours.<heure>.<clé>`, heures sous le nom du moteur (`matins`, `lauds`, `prime`, `terce`, `sext`, `none`,
`vespers`, `compline`) : 167 familles, définies dans `src/liturgy/hours-keys.ts`. Trois sources :

- **`state`** : `winner`, `rank`, `side`, `color`, `commune`, `week`, `dayOfWeek`, `laudsScheme`, `monthWeek` à
  chaque heure ; `scripture` à Matines ; `concurrent` à Vêpres et à Complies ;
- **`content`** : une clé par partie rendue, et `commemorations` (identifiants, comme
  `horas.laudesCommemorations`) et `commemorationTexts` à Laudes et à Vêpres ;
- **`whole`** : l'heure entière, `script` (étiquettes et lignes d'avant l'affichage) et `text` (texte affiché, mise en
  page, blancs et étiquettes ôtés des deux côtés : `hours-display.ts`), aux huit heures.

`preces` existe à chaque heure sauf Matines. Elle est toujours vide à Prime, aux petites heures et à Complies
(lus en 1960, les gabarits de ces heures n'ont pas de prières) : elle ne peut y montrer que des prières que Vigilia dirait de trop.

Chaque unité (une clé, une heure, un jour) reçoit un statut :

| Statut | Sens |
|---|---|
| `identical` | Même valeur, non vide. |
| `identicalModuloBlankLines` | Même texte, aux lignes vides près. |
| `different` | Écart. Aucun classement n'existe encore pour les heures : un écart de fidélité fait échouer `--check`. |
| `bothEmpty` | Rien des deux côtés. **Compté à part, jamais comme identique : cela ne prouve rien.** |
| `special` | Partie que l'oracle laisse vide dans une heure « Special » : non comparée. Une partie qu'il y donne (martyrologe du 2 novembre) l'est, comme `state`, `script` et `text`. |

`summary.json` donne aussi la couverture de l'oracle : pour chaque clé, active ou non, le nombre d'heures avec une
valeur, vides, « Special ». La consulter avant d'activer une clé (mémoires à Vêpres : 22 jours sur 365 en 2026 ;
office concurrent : 8). Une partie que l'oracle rend et qu'aucune clé ne lit est un problème.

### Deux passes, et le lendemain

Comme pour la messe : passe de fidélité (`divinum-officium`), puis passe des réglages (`current`) ; un écart qui
n'est que dans la seconde doit être attribué à une décision du registre. Différence : les Vêpres et les Complies
peuvent être celles du lendemain. Un écart du soir est donc attribué aux décisions du jour **et du lendemain**
réunies ; un écart d'une autre heure, à celles du jour seulement. Les décisions d'un jour sont celles de son office à
Laudes (`listDayDecisions`). S'y joignent celles que l'heure comparée consulte d'elle-même (`listHourDecisions`,
`isDecisionOfTheHours` ; lot L7), pour son office ou pour ses textes : elles n'expliquent ni une autre heure de ce jour, ni le soir de la veille. Ainsi,
`sameClassConcurrence` peut expliquer les Vêpres et les Complies du 1er juillet 2038, pas ses Matines. La commande
ne force pas une option avec `--hours` : `test-oracle/hour-decision-impact.test.ts` mesure l'effet de chaque option des
heures sur les clés actives (2020-2050, sans Perl) et le confronte au registre (tableau d'impact, lignes
`hours.…`). Une clé activée le fait échouer tant que ces lignes ne sont pas refaites.

### Contrôle croisé

À Laudes, les deux oracles lisent le même état, par deux scripts. Doivent être égaux : le gagnant, les mémoires
(clé, origine, ordre), et onze autres champs (rang, ligne de rang, titre, classe, couleur, commun et son type,
semaine, clé du temporal, jour, règles). Les Vêpres n'ont pas ce contrôle : l'oracle du calendrier ne les calcule pas.

### Activer une clé (lots L3 et suivants)

1. Rendre sa valeur dans `src/liturgy/hours-engine-side.ts`, par une fonction de lecture propre au lot, sous le nom
   court de `hours-keys.ts` et dans la forme que son `read` donne à l'oracle. Les textes passent par
   `normalizeHourText`. Une fonction qui lit des textes s'inscrit à son heure dans `TEXT_READERS`. Un test exige
   que chaque clé active soit rendue, et elle seule (`hours-engine-side.test.ts`).
2. Déclarer la clé dans `comparedKeys` de `hours-expected-counts.json` (`"hours.lauds.winner": "active"`).
3. `npm run liturgie:comparer -- --hours --update-expected-counts`, puis relire le diff.

Clé `script` : `readHourScriptValue` (`src/liturgy/hours-script.ts`, lot L8) lit le script de `buildHourScript` dans la
forme de l'oracle ; `null` tant qu'une partie n'est pas assemblée. Elle s'active heure par heure, avec `text`, quand
toutes les parties de l'heure ont un fournisseur (`readWholeHour` ; et `ASSEMBLED_HOURS`, plus bas).
L'oracle ne garde pas une ligne vide que Divinum Officium pousse seule : à Complies,
« identique aux lignes vides près » est attendu chaque jour.

`hours-expected-counts.json` : des objets, jamais de tableau (Prettier). Plage 2026 ; empreintes de `win32-x64`. La
CI ne lance pas cette commande : l'y ajouter demande un job ou une étape, avec le temps de calcul de l'oracle.

### Mesures (24 décembre 2026)

`--check` : code 0 ; 365 jours, 2 920 heures, 4,5 s ; contrôle croisé 365 sur 365 pour le gagnant, les autres
champs et les mémoires ; aucune partie sans clé.

Mesure du 25 décembre 2026, lot L6, 48 clés : `--check`, code 0, sur 2026. 16 114 unités identiques, 0 différente, 1 406
vides des deux côtés (heures sans commun), 0 écart des réglages. Environ 45 s, poste chargé.
Même jour, 2020-2050 (oracle de la plage entière) : code 0, 11 323 jours, 90 584 heures, 0 différente ; contrôle croisé de
Laudes, 11 323 jours sur 11 323. 2 min 23 s. Les nombres attendus suivis par Git restent ceux de 2026.

Mesure du 25 décembre 2026, lot L7, 77 clés (29 de plus : `color`, `week` et `monthWeek` à chaque heure ; `scripture` ;
`concurrent` ; `commemorations`). Contrôle croisé de Laudes complet dans les deux cas.

| Plage | Unités | Identiques | Différentes | Vides des deux côtés | Écarts des réglages |
|---|---|---|---|---|---|
| 2026 (`--check`, code 0) | 28 105 | 23 229 | 0 | 4 876 | 42, tous attribués |
| 2020-2050 (code 0, 4 min) | 871 871 | 720 399 | 0 | 151 472 | 1 494, tous attribués |

Les vides ne prouvent rien : `concurrent` a une valeur 224 soirs sur 11 323, `commemorations` 642 soirs à Vêpres et 3 420
jours à Laudes, `monthWeek` 3 667 soirs. Écarts des réglages, 2020-2050 : `roseVestments` 614, `triduumOfficeColor` 496,
`pentecostVigilOfficeColor` 186, `dayColorSource` 120, `saturdayJanuary12Office` 72, `sameClassConcurrence` 6.

Mesure du 25 décembre 2026, 75 clés (réunion des lots L6, L8 et L9), poste chargé. Les 27 clés de texte seulement ; les
48 autres n'ont pas bougé :

| Plage | Identiques | Aux lignes vides près | Différentes | Vides des deux côtés | « Special » | Écarts des réglages | Durée |
|---|---|---|---|---|---|---|---|
| 2026 (`--check`) | 7 702 | 561 | 0 | 1 546 | 46 | 0 | 59 s |
| 2020-2050 | 238 966 | 17 399 | 0 | 47 958 | 1 398 | 96, tous attribués | 9 min 15 s |

- **Aux lignes vides près** : `script` de Complies, chaque jour ; répons bref du temps pascal, après l'octave de
  Pâques (49 jours par an, à chaque heure).
- **Vides des deux côtés**, donc sans preuve : le verset à la place du capitule, hors de l'octave de Pâques (sept jours par an
  en ont un) ; hymne, capitule et répons du Jeudi saint au samedi de Pâques (dix jours par an ; à
  Complies, les six premiers jours de Pâques).
- **Écarts des réglages** : quatre samedis 12 janvier (2030, 2036, 2041, 2047), de Matines à None, décision
  `saturdayJanuary12Office` : 72 sur le choix de l'office, 24 sur les textes. Aucun à Complies.

Mesure du 25 décembre 2026, 93 clés (réunion des lots L10 et L14), l'office choisi par le moteur. Les 18 clés nouvelles
seulement, Laudes, Vêpres et Prime ; les 75 autres n'ont pas bougé :

| Plage | Identiques | Aux lignes vides près | Différentes | Vides des deux côtés | « Special » | Écarts des réglages | Durée |
|---|---|---|---|---|---|---|---|
| 2026 (`--check`) | 3 433 | 1 641 | 0 | 1 493 | 3 | 0 | 22 s |
| 2020-2050 | 106 707 | 50 699 | 0 | 46 315 | 93 | 20, tous attribués | 7 min |

- **Aux lignes vides près** : la psalmodie de Laudes et de Vêpres, chaque jour (deux lignes vides entre deux psaumes, que
  l'oracle ne garde pas dans cette clé) ; capitule et leçon brève de Prime, chaque jour ; verset au temps pascal ; répons
  bref de Prime quand son verset change. Une ligne vide en trop ou en moins ne s'y voit pas.
- **Vides des deux côtés**, donc sans preuve : 22 092 unités du verset à la place du capitule et 21 476 des preces, qui ne
  se disent que quelques jours (554 et 1 170 heures en ont) ; à Laudes, capitule, hymne et verset, 341 jours (triduum, octave
  de Pâques, 2 novembre), à Vêpres 306 ; à Prime, capitule et répons 310, leçon et martyrologe 93.
- **Écarts des réglages** : les mêmes quatre samedis, même décision.

Mesure du 25 décembre 2026, 145 clés (réunion des lots L7 et L11), office, mémoires et textes du moteur. Contrôle croisé de
Laudes complet, mémoires comprises. Poste chargé.

| Plage | Clés | Identiques | Aux lignes vides près | Différentes | Vides des deux côtés | « Special » | Écarts des réglages | Durée |
|---|---|---|---|---|---|---|---|---|
| 2026 (`--check`, code 0) | 145 | 40 236 | 2 800 | 0 | 9 836 | 53 | 42, tous attribués | 28 s |
| 2020-2050 (code 0) | 145 | 1 248 187 | 86 631 | 0 | 305 402 | 1 615 | 1 602, tous attribués | 13 min |
| 2020-2050 | les 23 nouvelles | 182 115 | 18 533 | 0 | 59 657 | 124 | — | — |

- **Aux lignes vides près** : `script`, quand une de ses parties l'est ; texte d'une mémoire, 248 fois (verset du temps
  pascal, mémoire des Sept Douleurs).
- **Vides des deux côtés**, donc sans preuve : mémoires et leur conclusion, 7 903 Laudes et 10 681 Vêpres sans mémoire ;
  litanies, dites 33 fois ; oraison de Prime, hors du triduum (elle est dans le gabarit : c'est `script` et `text` qui la
  prouvent). `text` a une valeur à chaque heure de chaque jour, et n'est jamais « aux lignes vides près ».
- **Écarts des réglages** : `roseVestments` 614, `triduumOfficeColor` 496, `pentecostVigilOfficeColor` 186,
  `saturdayJanuary12Office` 172, `dayColorSource` 120, `sameClassConcurrence` 14. Mêmes décisions qu'au lot L7. Un écart
  se compte une fois par clé : `saturdayJanuary12Office`, ce sont quatre samedis ; `sameClassConcurrence`, le seul
  1er juillet 2038. Les quatre autres ne touchent que la couleur.

Mesure du 25 décembre 2026, 156 clés (réunion des huit heures), rien n'étant pris dans l'oracle. Contrôle croisé de Laudes
complet. Poste partagé.

| Plage | Clés | Identiques | Aux lignes vides près | Différentes | Vides des deux côtés | « Special » | Écarts des réglages | Durée |
|---|---|---|---|---|---|---|---|---|
| 2026 (`--check`, code 0) | 156 | 44 227 | 2 800 | 0 | 9 860 | 53 | 42, tous attribués | 18 s |
| 2020-2050 (code 0) | 156 | 1 371 996 | 86 631 | 0 | 306 146 | 1 615 | 1 638, tous attribués | 9 min |
| 2020-2050 | les 11 de Matines | 123 809 | 0 | 0 | 744 | 0 | — | — |

- **Vides des deux côtés** : invitatoire 124 jours (triduum, Épiphanie), absolutions et bénédictions 124 (triduum,
  2 novembre), hymne 372 (ces jours et l'octave de Pâques). Nocturnes, leçons, répons, oraison, `script` et `text` ont une valeur chaque jour.
- **Écarts des réglages** : 36 de plus, tous à Matines des quatre samedis 12 janvier (`saturdayJanuary12Office`, 208). Les
  options des sept décisions que consultent les textes ne s'y voient pas : leur réglage courant est `do`.
- **La comparaison voit un défaut de Matines.** Une faute mise au chargement du moteur, 2026, script jetable ; Matines
  différentes, sur 365 :

| Faute | Clés qui la voient | Matines entières |
|---|---|---|
| Dernière leçon de chaque nocturne ôtée | `lessons`, `responsories`, `script`, `text` 365 ; `teDeum` 251 | 365 |
| Dernier mot de chaque leçon ôté, là où « Tu autem » suit (361 jours) | `lessons`, `text` 361 | 361 |
| Répons de la première leçon ôté | `responsories`, `text` 365 | 365 |
| Dernière bénédiction de chaque nocturne ôtée (361 jours en ont) | `benedictions`, `script`, `text` 361 | 361 |
| *Te Deum* remplacé par un répons (251 jours l'ont) | `teDeum`, `responsories`, `text` 251 | 251 |
| Plan juste, deuxième leçon oubliée par le fournisseur | `script`, `text` 365 ; `lessons` ne la voit pas | 365 |
| Parenthèses d'une leçon marquées rubrique | **aucune** : tests seuls (`lessons.test.ts`, `compute-hour.test.ts`) | 0 |

## Heures entières (`liturgie:heures`)

Une heure peut avoir chaque partie juste et rester fausse : une partie oubliée, déplacée, un appel non développé. Cette
commande compose l'heure **entière** (`composeHour`) et la compare à Divinum Officium : étiquettes dans l'ordre, lignes de
chaque section avant l'affichage, puis tout le texte affiché, mise en page ôtée des deux côtés (`hours-display.ts`). DO met une majuscule à
chaque verset numéroté d'une leçon de Matines : `displayLesson` la refait, le moteur garde le texte de la base.

```
npm run liturgie:heures -- [--office engine|oracle] [--from <année|AAAA-MM>] [--to <année|AAAA-MM>] [--hours-oracle <dossier>] [--base <base>] [--output <dossier>]
```

- **Heures comparées** : `ASSEMBLED_HOURS` (`whole-hours.ts`), les huit depuis le 25 décembre 2026.
- **Office** (`--office`) : `engine`, par défaut, le moteur le choisit et l'oracle ne lui donne que la date et l'heure ;
  `oracle`, il est pris dans l'état de Divinum Officium (`hours-oracle-office.ts`), et seule la composition est jugée. Une
  différence qui disparaît sous `oracle` vient du choix de l'office. Exception : les mémoires de Laudes et de Vêpres viennent
  du moteur dans les deux cas ; leur liste a sa propre clé, `commemorations`. Politique : `divinum-officium`.
- **Sans preuve** : une section vide des deux côtés se compte à part ; une heure sans aucun texte est une différence ; une
  partie que personne n'écrit est « pas assemblée », donc une différence ; un jour sans son heure aussi.
- **Oracle** : exigé, jamais calculé ici (`liturgie:oracle -- --hours`) ; plage par défaut, celle de
  `hours-expected-counts.json`. Le commit de la base et celui de l'oracle sont contrôlés.
- **Codes** : 0 tout est égal ; 1 une différence ou une heure absente ; 2 comparaison impossible.
- **Rapport** `whole-hours.json` : nombres, et 200 différences au plus **avec leurs textes** ; jamais versionné ni publié. La
  console n'écrit que des nombres, des dates et des noms de sections.

Mesure du 25 décembre 2026 (Windows, 2020-2050, 2 min 55 s, poste partagé), office `engine` : office, mémoires et textes du
moteur. Code 0, aucune partie pas assemblée. Une section vide des deux côtés ne prouve rien :

| Heure | Égales, sur 11 323 | Écrites en entier par l'office | Sections vides des deux côtés |
|---|---|---|---|
| Matines | 11 323 | 0 | début 155, invitatoire 124, hymne 372, conclusion 93 |
| Laudes | 11 323 | 0 | début 124, conclusion 93 ; preces 10 688 (dites 635) |
| Prime | 11 323 | 31 | début, capitule, martyrologe, *De Officio Capituli*, leçon et conclusion 93 ; hymne 310 |
| Tierce, Sexte, None | 11 323 chacune | 31 chacune | début, capitule et conclusion 93 ; hymne 310 |
| Vêpres | 11 323 | 0 | début 120, capitule 93, conclusion 93 ; preces 10 788 (dites 535) |
| Complies | 11 323 | 120 | hymne 186 (octave de Pâques) |

Soit 90 584 heures sur 90 584. 93 jours : le triduum. Oraison, cantique et leçons ont un texte à chaque heure qui les a,
psaumes aussi. Aux lignes vides près :
leçon brève de Prime et de Complies, capitule et répons, oraison des jours de mémoire au temps pascal, heures écrites en
entier. Avec une faute mise dans l'office de 2026 (script jetable) : la dernière mémoire ôtée, vue 110 fois sur 110 à Laudes
et 22 sur 22 à Vêpres ; deux mémoires échangées, 6 sur 6 ; à Matines, tableau plus haut. Hors de la CI, comme l'oracle des heures. Échantillon de 34 jours :
`npm run test:oracle` (`office-whole-hours.test.ts`). Sans la base ni Perl : `test/liturgy/whole-hours.test.ts`.

Hors de ces années, une fois, à la main (lot L15) : une année entière de chacun des 45 types d'année qu'elles n'ont pas,
131 601 heures égales sur 131 608 (`docs/office.md`, 10.3, avec les commandes ; environ une minute et 35 Mo par année).

### Petit Office (`--votive C12`, lot L16)

La même comparaison, avec l'oracle du Petit Office (`liturgie:oracle -- --hours --votive C12`, à lancer avant).

- **Le moteur calcule tout** : l'office du jour, puis le formulaire et l'heure (`createLittleOfficeOpener`). L'oracle ne lui donne
  que la date et l'heure. `--votive` ne se combine donc pas avec `--office oracle` : code 2.
- **L'office choisi se compare ici**, et non par `liturgie:comparer -- --hours` : formulaire, rang, côté, commun, semaine, férie,
  schéma de Laudes, [Rule] (`src/liturgy/little-office-choice.ts`). Ni l'office en concurrence, ni la mémoire que l'oracle
  nomme : ce n'est que l'Écriture courante. La ligne du *Te Deum* de la [Rule] ne compte qu'à Matines.
- **Titres d'une heure écrite en entier** (Prime à None, Complies) : des étiquettes des deux côtés, ôtées du texte affiché et
  comparées à part (`displayHour`).
- **Plages** : 2028, 2035 et 2038 par défaut ; `--from` et `--to` pour une autre, si l'oracle l'a.
- **Rapport** : `little-office.json` dans `--output`, à côté de `whole-hours.json` ; avec des textes, jamais versionné.

Mesure (29 décembre 2026) : 8 768 heures égales sur 8 768, 1 096 à chacune des huit heures, aucune différence ; 14 s par année,
les trois lancées ensemble.

## Mesure de performance (`liturgie:mesurer`)

Mesure la durée du calcul d'un jour par le moteur : office (`computeLiturgicalDay`), plan de la messe
(`planMass`), propres de la première messe (`composeMass`), sous les réglages par défaut. ADR 0008,
section 11 (lot P17). Ni Perl ni oracle : la base suffit. Avec `--hours` : les huit heures de l'office de chaque jour
(`computeHour` ; ADR 0010, lot L17).

| Option | Effet |
|---|---|
| `--hours` | Les huit heures de l'office, au lieu du jour et de sa messe |
| `--from <année>`, `--to <année>` | Années mesurées (2020 et 2050 par défaut) |
| `--base <base>` | Base de contenu (`content/build/public.sqlite` par défaut) |
| `--output <dossier>` | Dossier du rapport (`.cache/reference/liturgy` par défaut) |

Codes de sortie : 0 mesure faite ; 2 mesure impossible (option, base, calcul, mode non appliqué). Un
temps au-dessus du budget est écrit, jamais un échec.

Le processus mesuré dit s'il a WebAssembly (`hasWebAssembly` du rapport), que `--jitless` ôte. S'il ne
répond pas au mode demandé, la mesure est refusée : sinon, un `--jitless` perdu donnerait les durées de
Node ordinaire sous le nom de l'autre mode.

### Ce qui est mesuré

- **À froid** : ouverture de la base, `readCalendarData`, premier jour. Un processus neuf par mode.
- **Au chaud, textes gardés** : les autres jours, avec un seul `TextLookup`, qui garde ses réponses. La
  durée dépend donc de la plage : plus elle est longue, plus les textes sont déjà lus.
- **Au chaud, textes relus chaque jour** : un `TextLookup` neuf par jour. Plus près d'une app qui
  affiche un jour, ici ou là.
- Médiane, 95e centile (rang le plus proche), maximum ; les cinq jours les plus lents ; lectures par
  jour (`TextLookup`, requêtes SQL) ; tas après un ramassage de la mémoire, en fin de série.
- **Deux modes** : Node, budget de 5 ms par jour au chaud ; `node --jitless`, budget de 20 ms. Le second
  n'a pas de compilation à la volée : il approche un téléphone (**supposé**).

- **Charge du processeur** pendant chaque mode (`os.cpus()`, avant et après), écrite à côté des durées et au rapport
  (`processorLoad`). Une fois ôté le processeur logique de la mesure, au-delà d'un quart pris par d'autres programmes,
  la ligne dit « POSTE CHARGÉ : mesure à refaire au repos ». Ce seuil est un choix, pas une mesure.

Avec `--hours` : à froid, puis au chaud, textes relus chaque jour et gardés d'une heure à l'autre du même jour, comme une
app qui prépare une journée. Durée du jour et de chaque heure, et **nombre de jours où l'heure est entière**, lu dans l'heure
rendue : une heure que le moteur ne compose pas encore en entier va plus vite qu'elle n'ira, et le total est dit partiel.
Repère affiché : 50 ms par jour, l'objectif de la spécification pour un téléphone. Aucun des deux modes n'est un téléphone.

### Code

| Fichier | Rôle |
|---|---|
| `src/measure-liturgy.ts` | Commande : lance un processus par mode, écrit le rapport |
| `src/liturgy/measure-engine.ts` | Mesure pure : horloge injectée, compteurs de lectures, résumés |
| `src/liturgy/measure-hours.ts` | La même chose pour les huit heures d'un jour (`--hours`) |
| `src/liturgy/processor-load.ts` | Charge du processeur entre deux relevés, et ce qu'elle dit de la mesure |
| `src/liturgy/measure-command.ts` | Options, modes et budgets, arguments et résultat du processus mesuré, lignes affichées |
| `src/liturgy/measure-worker.ts` | Processus mesuré : base, moteur, résultat en JSON |
| `src/liturgy/stripped-sources.ts`, `stripped-sources-loader.mjs` | Sources sans types, et le chargeur qui les sert |

`--jitless` ôte aussi WebAssembly, dont Node 22 se sert pour retirer les types (« WebAssembly is not
defined », **vérifié**). Les types sont donc retirés avant, dans le processus normal, et le chargeur
sert ces sources aux deux modes : ils exécutent le même code. Rien n'est écrit dans le dépôt : le
fichier des sources est temporaire, et ôté à la fin.

### Résultats

Chiffres et réserves : `docs/calendrier.md`, « Performance » (23 décembre 2026) ; heures : `docs/office.md`, 14.1. Une mesure complète
prend 1 à 2 min ; la lancer sur un poste au repos. Avant de conclure d'un temps élevé, regarder le
départ à froid : plus de 180 ms, le processeur est sans doute saturé (80 à 160 ms d'ordinaire).

Tests (`npm test`) : `test/liturgy/measure-command.test.ts` (chaque ligne du rapport, arguments du
processus, refus) ; `measure-hours.test.ts` et `processor-load.test.ts` (horloge et relevés factices) ;
`measure-liturgy.test.ts` lance la vraie commande, sous les deux modes, sur une base sans aucun texte écrite dans un
dossier temporaire, et sur une base d'une fête fictive par jour pour les heures.

En CI, dernière étape du job « Liturgie » : quatre années (2024-2027), pour ménager les minutes. Pas
encore passée sous Linux.

Levier connu, non pris : `finishDayOration` (`liturgy-engine/src/mass/orations.ts`), dont un motif
relit toute l'oraison ; environ 18 % du temps sous `--jitless` avant la transaction de lecture. Il
serait aussi la cause des deux jours les plus longs de ce mode, 25 janvier et 22 février (**supposé**).

## Licences

Le code de ce dossier est sous MPL-2.0. `perl/dump-sections.pl`, `perl/liturgy-oracle.pl`,
`perl/hours-oracle.pl` et `perl/transfer-tables.pl` chargent et appellent le code de Divinum Officium (MIT), lu dans la copie,
sans le recopier. `perl/liturgy-oracle.pl` en reproduit la logique de quelques passages (liste en tête
du fichier : `setmissanumber`, tests de `getitem` et de `oratio`, versement d'`officestring`, ordre et
branches de l'Ordo, renvois d'`itemissaest`, lecture d'un appel par `resolve_refs`, boucle de
`print_content`). `perl/hours-oracle.pl` fait de même pour les heures (liste en tête du fichier) ; `perl/little-office-oracle.pl`
ne fait que le lancer.
`src/liturgy/temporal-substitutions-1960.ts` reproduit le filtre de `load_tempora`, et
`src/liturgy/compare-ordinary.ts` la lecture d'un appel. Avis MIT en tête de ces fichiers ; avis complet :
`THIRD_PARTY_LICENSES.md`.
