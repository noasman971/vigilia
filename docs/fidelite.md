# Fidélité des textes

Ce document dit ce qui a été comparé, à quoi, et les écarts restants.

« Fidèle » veut dire ici **fidèle à Divinum Officium**, pas encore au livre imprimé de 1962.

## Outil : `tools/reference`

`npm run contenu:comparer` fait résoudre chaque fichier latin par le moteur Perl de Divinum Officium
(`setupstring`, version « Rubrics 1960 - 1960 », commit épinglé), puis compare chaque section à la
base, aux espaces près. Mode d'emploi : `tools/reference/README.md`. Règles : ADR 0007, section 6.
La CI lance `npm run contenu:comparer -- --check` à la fin du job « Contenu ».

Statuts : identiques, différents, dépendant du jour (non comparés), introuvables pour Divinum Officium
(« … is missing! », non comparés), renvois non résolus par Divinum Officium (ligne « @ », non
comparés), absents de Vigilia, exclus par une règle de tri, absents de Divinum Officium.
« Comparables » = identiques + différents.

Deux sous-comptes, qui ne changent aucun statut :

- **identiques sous condition** : clé `identical` dont la seule variante a une condition. Divinum
  Officium, appelé sans jour, l'a rendue parce que la condition y était vraie ; elle peut être fausse le
  jour où le texte s'affiche ;
- **textes non comparés avec la marque « ⟦manquant »** : textes de la base qui portent la marque d'un
  renvoi introuvable, dans une clé non comparée. Ils sont listés dans `summary.json`.

`--check` échoue (code 1) s'il reste un écart non classé, un classement périmé, ou si la mesure
diffère de `tools/reference/expected-counts.json`, pour chaque périmètre : nombre de clés par statut,
nombre de textes de Vigilia par statut de leur clé (`vigiliaTextCounts`), nombre d'identiques sous
condition, et **liste** des textes non comparés avec la marque (clé, condition et statut, sans le
texte). Une marque qui passe d'un texte à un autre fait donc échouer, même si leur nombre ne change pas.
Un texte retiré d'une clé `reported-missing-by-reference` ou `unresolved-by-reference` ne change aucun
statut (ces statuts sont donnés quel que soit notre côté) : seul `vigiliaTextCounts` le voit, et
`--check` échoue (seconde relecture des corrections). Il rend le code 2 si Perl ne
rend aucune section, si le nombre de sections annoncé n'est pas celui lu, ou si un diagnostic de Perl
(avertissements, U+001F déjà présent, erreur du moteur) manque ou ne vaut pas 0. Un changement voulu se
note par `npm run contenu:comparer -- --update-expected-counts`, puis la relecture du diff.

## Mesure du 24 décembre 2026 (gabarits des heures, lot L0 de la phase 5)

Seul changement depuis la mesure du 10 décembre, plus bas : les six gabarits
`web/www/horas/Ordinarium/*.txt` (accord du propriétaire, 24 décembre 2026) entrent dans la copie, dans la
base et dans la comparaison.

- Base `content/build/public.sqlite`, schéma 2, empreinte
  `sha256:d29ade9ce16beb8db7491a3e12d527875db5841c8b84b2c567c01be96de77104`. Même commit de Divinum
  Officium, même version des rubriques.
- Périmètre nouveau, **« Gabarits des heures »** (`hour-templates`, `horas/Ordinarium/`) : 6 identiques sur 6.
  Il est à part de « Prières communes de l'office » : ces fichiers se lisent autrement (ci-dessous).
- **Total : 36 042 identiques sur 36 045 comparables**, dont 25 sous condition ; 3 écarts, les mêmes. Chaque
  autre nombre du tableau du 10 décembre est inchangé : le diff de `expected-counts.json` n'ajoute que ce
  périmètre. Identiques à l'octet : 35 676.
- Textes de Vigilia par statut : 36 667 au total. Perl : 3 288 fichiers, 36 910 sections, 222 préambules,
  0 avertissement ; 29,4 s, dont 27,7 s pour Perl.

Comment ces six fichiers sont comparés :

- Côté Divinum Officium : `do_read`, sans `setupstring` (argument `raw:horas:Ordinarium` de
  `dump-sections.pl`), comme `getordinarium` (`horas/horas.pl`, l. 587-610). Les deux côtés donnent le texte
  brut, conditions comprises. Ils se comparent donc, alors qu'un autre texte dépendant du jour ne l'est pas.
- Ce qu'en font les conditions de 1960 : « Gabarits des heures », plus bas.

## Mesure du 10 décembre 2026 (lot P04, après sa relecture)

- Commit de Divinum Officium `12159e7156102b5c1aad29c612beab281ea96ec5`, version « Rubrics 1960 -
  1960 ».
- Commit de Vigilia : `8c10aee146cbc82dc9e6f1140ed0d83a0846bf50+modified` (valeur `vigilia_commit` de
  la base) : la branche `feature/phase-2-calendrier-messe`, plus les corrections de la relecture du
  lot P04, pas encore committées au moment de la mesure.
- Base `content/build/public.sqlite`, schéma 1, empreinte du contenu
  `sha256:07b7dc1868ccb779d3bfe4c9c37e798b409eaf4eda4e726d6a4bd2d683453d05` (après les renvois gardés,
  les deux règles de `getrefs`, le développement des cibles hors de la base, les renvois de domaine
  et les parenthèses échappées, puis les héritages de domaine, plus bas). Cette empreinte ne
  dépend pas du commit : une autre construction des mêmes entrées la redonne.
- Perl 5.38.2 de Git pour Windows. Durée : 25,4 s, dont 23,7 s pour Perl (13,7 et 12,5 s le
  4 décembre ; dossier dans OneDrive, durée non significative). 3 282 fichiers, 36 904 sections,
  216 préambules. Diagnostics de Perl : 0 avertissement, 0 texte qui contenait déjà U+001F,
  erreur du moteur vide.
- Tous les nombres, et la liste des textes marqués, sont ceux de `tools/reference/expected-counts.json` :
  `--check` rend 0. Textes de Vigilia par statut (`vigiliaTextCounts`) : 36 661 au total, dont 35 dans
  les clés `reported-missing-by-reference` et 44 dans les clés `unresolved-by-reference` ; 515 dans les
  clés dépendant du jour (une clé peut avoir plusieurs variantes).

| Périmètre | Identiques / comparables | dont sous condition | Différents | Dépendant du jour | Introuvables pour DO | Renvois non résolus par DO | Exclus | Absents de DO |
|---|---|---|---|---|---|---|---|---|
| Ordinaire de la messe (`missa/Ordo`) | 106 / 106 | 0 | 0 | 3 | 0 | 0 | 6 | 0 |
| Prières communes de l'office (`Psalterium/Common`) | 266 / 266 | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| Psautier (reste de `Psalterium`) | 823 / 823 | 0 | 0 | 66 | 0 | 0 | 2 | 2 |
| Martyrologe | 3 995 / 3 995 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| Propres et communs | 30 823 / 30 826 | 25 | 3 | 381 | 35 | 44 | 312 | 26 |
| Appendice | 23 / 23 | 0 | 0 | 11 | 0 | 0 | 0 | 0 |
| **Total** | **36 036 / 36 039** | 25 | **3** | 466 | 35 | 44 | 320 | 28 |

- Absents de Vigilia : 0.
- 25 identiques sous condition, tous des propres et communs : 23 clés de `horas/Commune/Votiva/V4`
  (« nisi tempore paschali »), `horas/Sancti/aliquibus locis/10-11 [Lectio8]` et
  `horas/Sancti/Bavaria/Monacensis/02-08 [Versum 3]` (« feria 1 »). Les 24 premières sont des clés
  masquées par une section propre conditionnelle (plus bas). La dernière ne masque rien : son parent,
  `Sancti/02-08`, n'a pas de `[Versum 3]`.
- 11 textes non comparés portent la marque « ⟦manquant » : 9 `reported-missing-by-reference`
  (`missa/Sancti/09-07pl [Lectio in 3 loco]`, `horas/Commune/C2a-1 [Lectio in 3 loco]`,
  `horas/Commune/C6a-1 [Evangelium in 2 loco]`, `horas/Sancti/Bavaria/05-SPr [Rank]`,
  `horas/Sancti/Urbis/08-02o [Lectio4]`, `[Lectio5]`, `[Lectio6]`,
  `horas/Sancti/Urbis/11-13-NicolausI [Oratio 3]`, `horas/Sancti/Urbis/11-19o [Lectio4]`) et 2
  `day-dependent` (`horas/Commune/C12`, `C12Q [Special Completorium]`).
- Identiques à l'octet : 35 670. Les 366 autres identiques (363 du martyrologe, 2 communs, 1 de
  l'appendice) ne diffèrent **que par des lignes vides**, toujours plus nombreuses chez nous (vérifié
  ligne à ligne sur la sortie de Perl). Cause : l'expression `$InclusionRegex` de `SetupString.pl`
  (ligne 305) commence par `^\s*\@` avec `/m`. `\s*` prend aussi la ligne vide qui précède un renvoi.
  Vérifié avec Perl : `"x\n\n@:A\n"` devient `"x\n<A>"`. Nous gardons la ligne vide. Pas corrigé : la
  comparaison se fait aux espaces près, et l'identité à l'octet n'est pas un but.
- Les 3 écarts restants sont classés dans `tools/reference/classifications.json` (voir plus bas).
- 320 clés exclues pour 321 lignes exclues à la construction : la section `[Comment]` de
  `horas/Sancti/Bavaria/Ratisbonensis/10-12-Wolfgangus` ne contient qu'une condition, vide chez
  Divinum Officium, donc absente de sa sortie.
- Les 28 clés absentes de Divinum Officium sont toutes conditionnelles chez nous (vérifié) : 10
  « non rubrica 1960 », 8 « tempore paschali », 4 « feria 4 » ou « feria 7 », 3 « dioecesis
  ratisbonensis », 1 « ad missam », 2 à lignes conditionnelles. Divinum Officium, appelé sans jour,
  ne les rend pas. « non rubrica 1960 » : notre moteur la garde comme dépendant du jour, Divinum
  Officium la lit comme toujours fausse. Point à examiner avec le propriétaire, sans décision ici.
- 44 renvois non résolus : `setupstring` laisse une ligne « @ » dans les renvois des sections
  `Commemoratio`, et dans ceux de `LectioE` ou `Evangelium` sans « Commune » (`SetupString.pl`,
  l. 815) ; Divinum Officium les résout à l'affichage. Ce statut est donné quel que soit notre côté.
  Il cachait deux défauts, corrigés par les règles de `getrefs` (plus bas) : 7 textes de
  `horas/Tempora/Bavaria/Passaviensis` que la base marquait « ⟦manquant » (un 8e est
  `absent-from-reference`), et 12 commémoraisons dont la base ne gardait que l'oraison, en texte fixe,
  sans l'antienne ni le verset que `getrefs` y ajoute. Ces 19 textes gardent maintenant leur renvoi,
  comme la sortie de `setupstring` (vérifié aux espaces près pour les 12). La liste des marques non
  comparées (`summary.json`, `expected-counts.json`) rend visible le premier genre de cas ; le second
  n'a pas de marque, aucun contrôle automatique ne le verrait. À la messe (**mesuré**, 2020-2050), une
  seule de ces 44 clés est lue, `horas/Commune/C10b [Evangelium]` (mêmes 50 messes que ci-dessous),
  identique jour par jour ; reste l'office (phase 5).
- 35 introuvables : Divinum Officium écrit « Fichier:Section is missing! », car il ne cherche la cible
  que dans son domaine. Notre construction, elle, essaie aussi l'autre domaine (repli messe ↔ office,
  `findInclusionTarget` dans `divinum-officium-corpus.ts`) : 26 de ces textes sont remplis ainsi
  (ex. `missa/Commune/Coronatio [Lectio7]` prend la leçon de `horas/Sancti/03-12`), 9 gardent la marque
  `⟦manquant …⟧`. Ce repli n'est pas comparé ici. À la messe (**mesuré**, 2020-2050) : une seule de ces
  35 sections est lue, `horas/Commune/C10b [Lectio]` (messe de la Vierge le samedi, 50 messes sous la
  politique de fidélité), et la comparaison jour par jour la trouve identique. La messe ne lit aucune
  des autres. Reste l'office (phase 5).

Mesures précédentes :

- Avant les héritages de domaine (lot P04, 10 décembre, empreinte `sha256:042250aa…`) : 36 174 / 36 177
  identiques (propres et communs : 30 961 / 30 964), 328 clés et 377 textes dépendant du jour
  (propres et communs : 243 et 269), 35 808 identiques à l'octet. 138 clés des propres et communs
  sont passées d'« identiques » à « dépendant du jour » : voir « Héritages de domaine » plus bas.
- Avant les renvois de domaine et les parenthèses échappées (4 décembre, empreinte `sha256:1f7470f6…`) :
  36 197 / 36 200 identiques (propres et communs : 30 984 / 30 987), 305 clés et 354 textes dépendant
  du jour (propres et communs : 220 et 246), 35 831 identiques à l'octet. 23 clés des propres et
  communs sont passées d'« identiques » à « dépendant du jour » : voir « Renvois de domaine et
  parenthèses échappées » plus bas.
- Avant les renvois gardés (mesure du 3 décembre, empreinte `sha256:0820722c…`) : 36 274 / 36 277
  identiques, 228 dépendant du jour, 79 non résolus (35 et 44 n'étaient pas séparés). 77 clés sont
  passées de « comparables » à « dépendant du jour » (76 propres et communs, 1 du psautier) : voir
  « Renvois gardés » plus bas.
- Après les renvois gardés, avant les règles de `getrefs` (4 décembre, empreinte `sha256:67dae89f…`) :
  les mêmes nombres par statut qu'aujourd'hui. Les 8 textes de Passau étaient déjà non comparés, et
  `horas/Sancti/01-06 [Ant Matutinum]` déjà « dépendant du jour ». Seul nombre changé : 19 textes non
  comparés avec la marque « ⟦manquant », au lieu de 11.
- Après la règle `Octava` de `getrefs`, avant la règle `…:Oratio` (4 décembre, empreinte
  `sha256:597321c5…`) : les mêmes nombres par statut et la même liste de marques. Les 12 textes
  changés ensuite étaient déjà `unresolved-by-reference`.

### Mesure du 1er décembre refaite sur la base de la phase 0

`npm run contenu:comparer -- --base .cache/reference/public-phase-0.sqlite --output .cache/reference/fidelity/phase-0`,
le 3 décembre 2026, 17,4 s.

| Mesure | 1er décembre (prototype) | 3 décembre (outil) |
|---|---|---|
| Propres et communs, hors `__preamble` : identiques / comparables | 31 366 / 31 374 | **31 366 / 31 374** |
| Écarts | 8 : 6 dans des propres locaux, 2 de mise en forme | 8, les mêmes (voir plus bas) |
| Dépendant du jour, non comparés | 144 | 144 |
| Non résolus par Divinum Officium | 79 | 79 (depuis : 35 introuvables + 44 renvois « @ ») |
| Renvois introuvables à la construction | 21 | 21 |

Sur la même base, autres périmètres : psautier 824 / 826 (2 écarts), martyrologe 3 995 / 3 995,
ordinaire de la messe 108 / 108, prières communes 266 / 266, appendice 23 / 23.

## Écarts et classement

Dix écarts sur la base de la phase 0 et sur la nouvelle base avant correction. Sept venaient de notre
lecture des substitutions de renvoi (`@Fichier:Section:s/…/…/`), qui ne suivait pas Perl. Ils ont été
corrigés dans `packages/content-builder/src/divinum-officium-corpus.ts`, avec des tests. Depuis le lot
P03 de la phase 2, ce code et ses tests de la sémantique de Perl sont dans le moteur :
`packages/liturgy-engine/src/text/perl-substitution.ts` et
`packages/liturgy-engine/test/text/perl-substitution.test.ts` (le constructeur les importe).

| Clé | Cause | Classement | État |
|---|---|---|---|
| `horas/Commune/C10b [Tractus]` | Saut de ligne final : Perl le garde ; « `s/…//s` » l'ôte, la ligne suivante se colle | bug chez nous | corrigé |
| `horas/Sancti/08-01 [Ant Vespera 3]` | « `s/$/_/gm` » sur un texte qui finit par un saut de ligne : une ligne de plus en Perl | bug chez nous | corrigé |
| `horas/Psalterium/Mariaant [Ant Finalis Cist]` | « `$` » sans `/m` vaut aussi avant le saut de ligne final | bug chez nous | corrigé |
| `horas/Sancti/aliquibus locis/10-24 [Ant 1]` | Motif « `\s$` » : il lui faut le saut de ligne final ; un mot n'était pas retiré | bug chez nous | corrigé |
| `horas/Sancti/aliquibus locis/Quad1-5-LanceaDNJC [Lectio8]` | « `s/…//s` » ôte le saut de ligne, Perl colle le renvoi suivant | bug chez nous | corrigé |
| `horas/Sancti/Urbis/07-29cc [Oratio]` | « `\w` » de JavaScript limité à l'ASCII : un nom accentué n'était pas retiré | bug chez nous | corrigé |
| `horas/Psalterium/Special/Minor Special [Responsory breve Quad5 SextaOP]` | Remplacement « `\l` » non pris en charge | bug chez nous | corrigé |
| `horas/Sancti/Bavaria/06-05 [Officium]` | Une section propre sous condition (« dioecesis ratisbonensis ») masque la section héritée ; il manque la variante sans condition | bug chez nous | classé, non corrigé |
| `horas/Sancti/Bavaria/06-05 [Rank]` | Suite du précédent (titre de `[Officium]` dans `[Rank]`) | bug chez nous | classé, non corrigé |
| `horas/Sancti/Brasilia/07-09-ReginaPacis [Rank]` | Seul `[Rank]` sous « (196) », sans sujet : Divinum Officium le lit toujours faux et garde un `[Rank]` fait du titre ; chez nous, pas de `[Rank]` de repli | bug chez nous | classé, non corrigé |

- Les deux écarts « de mise en forme » du 1er décembre sont `C10b [Tractus]` et `08-01 [Ant Vespera 3]`.
  Le texte de Divinum Officium y garde un « _ » collé ou en plus : c'est ce que produit son moteur,
  reproduit tel quel. Aucun texte n'est corrigé.
- Les trois écarts non corrigés demandent d'ajouter des lignes à la base (variante de repli sans
  condition) : PR à part (ADR 0007, section 1.1), après accord.

### Section propre sous condition qui masque la section héritée : 26 clés

Le défaut de `horas/Sancti/Bavaria/06-05 [Officium]` touche **26 clés** en tout (relecture du
4 décembre, vérifié par requête sur la base et lecture des fichiers bruts). Une section propre qui
n'existe que sous condition cache la section du fichier parent (`@Parent` en tête), qui, elle, n'a pas
de condition. Divinum Officium garde la section héritée quand la condition est fausse (`||=` dans
`SetupString.pl`) ; la base, elle, n'a pas de variante sans condition. Selon l'algorithme de la
phase 2, l'app n'aurait aucun texte ces jours-là.

| Fichier | Sections | Condition propre | Parent |
|---|---|---|---|
| `horas/Commune/Votiva/V4` | 24 : `Ant 1` à `Ant 3`, `Ant Vespera`, `Invit`, `Nocturn 1 Versum` à `Nocturn 3 Versum`, `Responsory Breve Tertia`, `Sexta`, `Nona`, `Responsory1` à `Responsory8`, `Versum 2`, `Versum 3`, `Versum Tertia`, `Sexta`, `Nona` | « nisi tempore paschali » | `Tempora/Pasc2-3` |
| `horas/Sancti/Bavaria/06-05` | `Officium` | « dioecesis ratisbonensis » | `Sancti/06-05` |
| `horas/Sancti/aliquibus locis/10-11` | `Lectio8` | « feria 1 » | `Sancti/10-11` |

- Correction : la même PR que les 3 écarts non corrigés du tableau précédent (variante héritée ajoutée
  comme repli sans condition).
- Statuts de ces 26 clés (vérifié le 4 décembre 2026 sur `differences.json` et la base) :
  - 24 sont `identical` : 23 de `V4` et `aliquibus locis/10-11 [Lectio8]`. Divinum Officium, appelé
    sans jour, a rendu la section propre, car « nisi tempore paschali » et « feria 1 » y sont vraies.
    Elles comptent dans les 36 036 identiques, et dans les 25 « identiques sous condition ». La
    comparaison sans jour ne voit pas le défaut : en temps pascal, la base n'a pas de texte là où
    Divinum Officium en rend un ;
  - 1 est `day-dependent` : `V4 [Versum Tertia]`, la seule avec `is_day_dependent = 1` ;
  - 1 est `different` et classée : `Bavaria/06-05 [Officium]`.
- Seule `Bavaria/06-05 [Officium]` est dans `classifications.json`, car seuls les écarts `different` ou
  `missing-from-vigilia` s'y classent. Les 25 autres ne sont pas des écarts pour l'outil : il applique
  la règle 4 de l'ADR 0007, section 6.4 (plusieurs variantes, ou `is_day_dependent`), sans regarder
  `variant_condition`. Elles sont donc listées ici et dans la dette de `CLAUDE.md`, et le sous-compte
  « identiques sous condition » de `expected-counts.json` surveille leur nombre.

### Textes changés par la correction des substitutions

`npm run contenu:non-regression -- --reference <base avant correction> --candidate content/build/public.sqlite` :

- 66 textes latins changés, aucun ajouté ni retiré. 36 661 textes, 200 dépendant du jour : inchangés.
- 11 changés dans leur contenu : les 7 clés ci-dessus, et `[Special Completorium]` de `Commune/C12`,
  `C12A`, `C12N`, `C12Q`, qui renvoient à `Mariaant`.
- 55 changés seulement par des espaces de fin de ligne (53 du martyrologe, 2 du sanctoral) : Divinum
  Officium les garde dans un texte inclus ; l'ancien code les retirait.
- Base privée : 19 730 textes français, 0 changé. 0 substitution refusée dans les deux bases.

### Sélection de lignes (relecture du lot P03, 9 décembre 2026)

Une sélection de lignes (`@Fichier:Section:2-4`) s'écartait de Perl (`do_inclusion_substitutions`,
`SetupString.pl` l. 494-500) dans trois formes :

| Forme | Perl | Ancien code | Maintenant |
|---|---|---|---|
| Longueur négative (« 4-2 », « 3-1 ») | `splice` laisse autant de lignes à la fin : « 4-2 » sur 5 lignes donne la 4e | rien | comme Perl |
| Fin « 0 » (« 2-0 ») | « 0 » est faux : une seule ligne | rien | comme Perl |
| Début « 0 » (« 0 », « !0 », « 0-2 ») | « 0 » est faux : branche `s///` sans motif, qui reprend le dernier motif réussi (celui qui lit les substitutions) et ôte le premier nombre du texte | la dernière ligne | refusé, noté dans `rejectedSubstitutions` |

« 00 », vrai pour Perl, vise la dernière ligne (Perl meurt sur un texte vide) : refusé aussi. Un test
par forme dans `perl-substitution.test.ts`.

Vérifié le 9 décembre 2026 (scripts jetables, sous-routine de Perl recopiée, Perl de Git pour
Windows) :

- grille de 480 sélections (début 1 à 14 ; fin absente, « 0 », « 00 », 0 à 14 ; avec et sans « ! »)
  sur 7 textes de 0 à 12 lignes : 3 360 cas, 0 écart avec Perl (l'ancien code : 143) ;
- copie de Divinum Officium (commit `12159e71…`), `horas` et `missa`, toutes langues, renvois cherchés
  partout sur la ligne : 7 732 fichiers, 7 944 renvois à substitutions, 4 020 sélections. Aucune des
  trois formes : l'écart était latent ;
- bases reconstruites : 0 `changed` (36 661 textes publics, 56 391 privés), empreintes inchangées,
  0 substitution refusée.

Vu en passant, non corrigé : `\p{l}` (propriété Unicode en minuscules) est accepté par Perl et refusé
par JavaScript. Seul cas : `horas/Latin/TemporaOP/Pent01-2.txt`, hors des dossiers lus. Sans effet.

### Renvois de domaine et parenthèses échappées (lot P04, 10 décembre 2026)

Deux défauts que la comparaison sans jour, faite domaine par domaine, ne voyait pas (ADR 0008,
section 4.5, points 2 et 3 ; règles exactes : [modele-de-donnees.md](modele-de-donnees.md)) :

1. **Renvoi de domaine.** La messe lit dans `horas` les communs `C\d` et les fichiers absents de
   `missa` (`SetupString.pl` l. 570-573) ; les renvois de ces fichiers repartent ensuite du dossier
   `missa`. Ex. `horas/Commune/C10b [Oratio]` (`@Sancti/01-01`) : pour la messe, l'oraison de
   `missa/Sancti/01-01` ; pour l'office, celle de `horas/Sancti/01-01` (accents différents). La base
   n'avait que la seconde. Correction : renvoi gardé, texte « dépendant du contexte »
   (`is_day_dependent = 1`), le moteur le résout dans le domaine du lecteur.
2. **Parenthèse échappée.** `missa/Tempora/Quad6-6 [Prelude]`, traitée pour 1960 puis devenue
   dépendante du jour par un renvoi gardé, avait perdu le « ~ » de trois lignes `~(…)`. La passe des
   conditions du moteur les aurait lues comme des conditions : sur 622 lignes, elle en ôtait 5, les
   trois parenthèses et les deux prières qui suivent les deux dernières (« Unde et mémores »,
   « Supra quæ ») ; vérifié avec `processConditionalLines` sur la base d'avant. Correction : « ~ »
   remis à la construction ; la passe du moteur l'ôte, comme Divinum Officium, et ne retire plus rien
   (test `test:contenu`, quel que soit le jour).

`npm run contenu:non-regression -- --reference .cache/reference/public-phase-1.sqlite` : code 1,
25 `changed`, 0 `missing`, 0 `added`, 36 636 identiques, calendrier identique. Attendu :

- `missa/Tempora/Quad6-6 [Prelude]` : contenu seul (3 lignes échappées) ;
- 23 textes de l'office deviennent dépendant du contexte, leur oraison (ou `[Rule]`, `[Name]`)
  développée remplacée par une ligne `@Fichier:Section[:substitutions]` ; `C12N [Special
  Completorium]`, déjà dépendant du jour, change de contenu seulement. Liste : 24 textes, dont
  `C10b`, `C10n`, `Sancti/07-16sab [Oratio]`, 13 sections de `C12`, `C12N`, `C12Q` et 8 textes de
  propres locaux ou de transfert ([modele-de-donnees.md](modele-de-donnees.md)) ;
- base privée face à `prive-phase-1.sqlite` : les mêmes 25 latins, 0 français (aucun renvoi de
  domaine ni ligne échappée en français).

`contenu:comparer` : ces 23 clés passent d'`identical` à `day-dependent` (propres et communs :
30 984 → 30 961 identiques, 220 → 243 dépendant du jour ; textes de Vigilia : 246 → 269).
`expected-counts.json` mis à jour par `--update-expected-counts` ; aucun autre nombre ne change ;
les 3 écarts classés sont les mêmes. Elles ne sont plus comparées sans jour : pour l'office, le
moteur rendra le texte qu'elles avaient (13 d'entre elles ne servent qu'à l'office ; phase 5) ; pour la
messe, la comparaison jour par jour voit celles qu'elle lit, depuis le lot P13 (0 écart).

Écart avec le plan, mesuré : l'ADR attendait 2 textes (`C10b`, `C10n`) et environ 3 `changed`. Le
prototype ne cherchait que dans les sections de messe de `horas/Commune`. La règle, appliquée à tout
texte de l'office que la messe lit, en trouve 24 ; `Sancti/07-16sab [Oratio]` sert à la messe du
calendrier général (55 oraisons différentes dans la mesure de compréhension de la phase 2 : gagnant
`Commune/C10b` 50 jours, `Sancti/07-16sab` 5).

### Héritages de domaine (relecture du lot P04, 10 décembre 2026)

La relecture a trouvé le même défaut dans les **héritages** : un fichier de l'office que la messe lit
hérite des sections par son préambule (« @Parent »), et Divinum Officium lit ce parent depuis le
dossier du lecteur (`setupstring($calledlang, …)`, `SetupString.pl` l. 796-802). La construction le
lisait toujours dans `horas`. Exemples, vérifiés avec Perl : `horas/Sancti/Urbis/05-03 [Oratio]`
(« Inventióne passiónis » pour l'office, « Inventióne, passiónis » pour la messe) ;
`Sancti/Bavaria/Monacensis/09-02 [Oratio]` (« cœlis » et « cælis »). Correction : la section est
stockée comme la seule ligne `@Parent:Section`, dépendant du contexte ; règle et limites :
[modele-de-donnees.md](modele-de-donnees.md).

`npm run contenu:non-regression -- --reference <copie de la base d'avant> --candidate content/build/public.sqlite` :
code 1, **138 `changed`**, 0 `missing`, 0 `added`, calendrier identique. Tous passent de fixes à
dépendant du contexte : 64 `[Rule]`, 29 `[Oratio]`, 25 `[Name]`, 13 `[Rank]`, 7 `[Officium]`, dans
89 fichiers. Base privée : 140 (138 latins, 2 français : `horas/Tempora/Quad2-0t [Officium]`,
`[Oratio]`). Face à `public-phase-1.sqlite` : 163 (25 + 138) ; base privée : 165.

Contrôle avec Perl (`dump-sections.pl` lancé pour `missa` et pour `horas` sur les fichiers concernés) :
les 133 clés relevées par la relecture sont dans les 138, et les 5 autres diffèrent aussi entre messe
et office chez Divinum Officium. Aucune ne sert au calendrier général de 1960 (propres locaux,
fichiers d'autres versions, `Tempora/XPRex` que rien ne cite, office votif `Commune/Votiva/V4`).

`contenu:comparer` : ces 138 clés passent d'`identical` à `day-dependent` (propres et communs :
30 961 → 30 823 identiques, 243 → 381 dépendant du jour ; textes de Vigilia : 269 → 407).
`expected-counts.json` mis à jour par `--update-expected-counts` ; aucun autre nombre ne change ; les
3 écarts classés sont les mêmes. Comme pour les renvois de domaine, la comparaison sans jour, qui
appelle Divinum Officium pour l'office, ne pouvait pas voir le défaut : elle compare chaque fichier
dans son domaine.

### Renvois gardés (relecture du 4 décembre)

La relecture a trouvé trois défauts de la construction, que la comparaison sans jour ne pouvait pas
voir :

1. Un renvoi vers une section à plusieurs variantes prenait la première. La variante conditionnelle
   était perdue, et le texte marqué fixe (ex. `missa/Sancti/06-09 [Offertorium]`, `@Commune/C3`).
2. Dans l'office, Divinum Officium remplace `C1`, `C2`, `C3` (et leurs formes à suffixe : `C2a` →
   `C2ap`) par `C1p`, `C2p`, `C3p` dans un renvoi quand le jour est du temps pascal
   (`get_loadtime_inclusion`, `SetupString.pl` l. 521-527 : `s/(C[123][abcd]*)(?![p\d])/$1p/g`). Sauf
   pour les sections `Hymnus`, `Oratio`, `Lectio`, `Secreta`, `Postcommunio`, `Versum`, et sauf si le
   nom du fichier appelant le plus externe contient `C1`, `C2` ou `C3` (`/C[123]/` : `C10` à `C12Q`
   compris). La base résolvait une seule fois, sans le temps pascal (ex. `horas/Sancti/06-09 [Ant 2]`).
3. Dans un texte dépendant du jour, les renvois étaient développés **avant** les lignes conditionnelles.
   Divinum Officium fait l'inverse. Rejouer les conditions sur le texte développé donnait un texte faux
   (ex. `horas/Commune/C10 [Versum 1]`).

Correction : un texte garde son renvoi **non développé**, en ligne `@Fichier:Section[:substitutions]`,
et devient « dépendant du jour », si sa section a des lignes conditionnelles, si la cible a plusieurs
variantes ou une variante conditionnelle, si la cible a des lignes conditionnelles, ou si le commun
pascal change la cible. Détail : [modele-de-donnees.md](modele-de-donnees.md). Seule la forme stockée
doit changer, jamais ce que rend Divinum Officium. Une exception a été trouvée ensuite et corrigée
(`horas/Sancti/01-06 [Ant Matutinum]`, section suivante).

`npm run contenu:non-regression -- --reference <copie de la base d'avant> --candidate content/build/public.sqlite`,
le 4 décembre 2026, avant la section suivante : code 1, 169 `changed`, 0 `missing`, 0 `added`,
calendrier identique. Attendu :

- 85 textes déjà dépendant du jour : seul le contenu change (renvois gardés au lieu de développés).
- 84 textes fixes deviennent dépendant du jour : 35 par le point 1, 49 par le point 2.
- Base publique : 284 textes dépendant du jour (200 avant). Base privée : 169 latins et 12 français
  changés, 45 français dépendant du jour (42 avant).

Contrôle avec Perl : `dump-sections.pl` copié, lancé sans jour puis avec `@dayname` réglé sur
`Pasc2-0`, `Quad2-0` et `Adv1-0`. Clés dont le texte de Divinum Officium change avec le jour : 146,
25 et 13. Avant la correction, 62, 10 et 8 d'entre elles étaient chez nous une seule ligne fixe.
Après : 0. La base dit donc « dépend du jour » partout où Divinum Officium change. Quel texte rendre :
le moteur le dit pour la messe (lot P13) ; reste l'office (phase 5).

### Cibles hors de la base et renvois résolus à l'affichage (seconde relecture du 4 décembre)

Une seconde relecture a trouvé deux défauts des renvois gardés :

1. **Antienne perdue.** 13 renvois gardés, dans 7 textes, visaient `SanctiM/`, hors des dossiers lus.
   L'un d'eux sert en 1960 : `horas/Sancti/01-06 [Ant Matutinum]`, ligne
   `@SanctiM/01-06:AntMatutinumM:2`. Divinum Officium la garde tous les jours sauf l'Épiphanie (Perl,
   le 13 janvier), et la base ne contenait plus cette antienne.
2. **Renvois marqués à tort.** 8 textes de `horas/Tempora/Bavaria/Passaviensis` (`Nat1-0`, `Nat29`,
   `Nat30`, `Nat31`, sections `Commemoratio…`) portaient `⟦manquant Sancti/12-26:Octava⟧` (ou
   `12-25`). Divinum Officium les résout à l'affichage : `getrefs` (`orationes.pl`, l. 997-1002) lit
   `[Octava 1]` à `[Octava 3]`, présentes chez lui comme dans la base. Le statut
   `unresolved-by-reference` (« quel que soit notre côté ») cachait ces marques.

Corrections (règles exactes : [modele-de-donnees.md](modele-de-donnees.md)) :

- une cible hors de la base, fixe et d'une seule ligne non vide (seconde relecture des corrections :
  une ligne vide ou « _ » seul arrêterait un bloc « versus » ou « omittitur »), est développée comme en
  phase 0. Le texte de
  `01-06 [Ant Matutinum]` redevient celui d'avant les renvois gardés. Les 12 autres renvois (cibles de
  plusieurs lignes, dans `Tempora/Nat07` à `Nat12 [Responsory2]`) restent gardés : les développer
  aurait changé la portée de leurs conditions (Perl : 4 lignes de répons pour `Nat07` en 1960 ; notre
  rejeu sur le texte développé : 28). En 1960, `(sed rubrica 1960)` les ôte toujours ; `test:contenu`
  le vérifie pour `feria` 1 à 7 ;
- un renvoi d'une section `Commemoratio…` vers `Octava` ou `Commemoratio` absente, dont le fichier a
  `nom 1`, `nom 2` ou `nom 3`, est gardé tel quel, sans marque : les 8 textes deviennent dépendant du
  jour (10 renvois) ;
- l'outil liste les textes non comparés qui portent la marque, et `expected-counts.json` en garde le
  nombre (11).

Non-régression, le 4 décembre 2026 :

| Référence | `changed` | `missing` | `added` | Détail |
|---|---|---|---|---|
| Base d'avant cette relecture (empreinte `67dae89f…`) | 9 | 0 | 0 | `01-06 [Ant Matutinum]` (contenu) et les 8 textes de Passau (contenu, dépendant du jour) ; base privée : les mêmes 9, aucun texte français |
| Base d'avant les renvois gardés (`0820722c…`) | 176 | 0 | 0 | 169 − 1 (`01-06`, revenu à l'identique) + 8 ; base privée : 176 latins et 12 français |

Base publique : 292 textes dépendant du jour (284 avant cette relecture), 11 textes avec la marque
« ⟦manquant » (19 avant), empreinte `sha256:597321c5…`. Que les commémoraisons de Passau s'appliquent
en 1960 n'est pas tranché (question au propriétaire).

### Commémoraisons construites par `getrefs` (relecture des corrections, 4 décembre)

La relecture des corrections précédentes a trouvé un autre cas de `getrefs`. Dans une section
`[Commemoratio…]` de l'office, un renvoi `@Fichier:…Oratio…` (objet qui contient « oratio », mais ni
« commemoratio » ni « octava ») n'est pas une simple inclusion. Pour l'indice de l'heure `$ind`,
`getrefs` (`orationes.pl`, l. 1026-1135) écrit l'antienne `Ant $ind` et le verset `Versum $ind` du
fichier visé (à défaut, ceux de son commun `ex` ou `vide`, ou du psautier pour un fichier du temps),
puis `$Oremus` et l'oraison (aucune oraison si l'objet contient `proper`). Au temps pascal, il lit
`C2p` ou `C3p` au lieu de `C2` ou `C3` (l. 994). La construction développait la ligne à la lettre :
seule l'oraison restait, en texte fixe. Exemple, `horas/Tempora/Epi1-0 [Commemoratio]` : Divinum
Officium rend un titre, une antienne, le verset et le répons que vise la substitution du renvoi,
`$Oremus` et l'oraison (Perl, `getrefs`, indice 2) ; la base n'avait que l'oraison.

Correction : ce renvoi est gardé tel quel, sans marque, et le texte devient dépendant du jour, si le
fichier visé existe dans l'office (`isOratioBuiltByGetrefs` ; règle exacte :
[modele-de-donnees.md](modele-de-donnees.md)). 12 textes latins : `Sancti/11-03sec [Commemoratio 3]` ;
`Tempora/Epi1-0`, `Epi1-0g`, `Pasc3-0`, `Pasc3-0t`, `Pasc6-0`, `Pent02-0`, `Pent02-0o`,
`Pent03-0 [Commemoratio]` ; `Tempora/Quad5-5Feria`, `Quad5-5Feriarc`, `Quad5-5Feriat [Commemoratio 2]`.
Leur texte est maintenant, aux espaces près, la sortie de `setupstring` (vérifié avec Perl, clé par
clé). Base privée : 8 textes français, dont `horas/Sancti/09-11bmv [Commemoratio 2]`, qui perd la
marque `⟦manquant Commune/C3:Oratio proper⟧`. Les statuts de la comparaison ne changent pas : ces clés
étaient `unresolved-by-reference`. Quels jours ces commémoraisons servent en 1960 : la messe n'en lit
aucune (**mesuré**, 2020-2050) ; pour l'office, le moteur des heures le dira (phase 5), sans décision de
rubriques ici.

Non-régression, le 4 décembre 2026 :

| Référence | `changed` | `missing` | `added` | Détail |
|---|---|---|---|---|
| Base de la seconde relecture (empreinte `597321c5…`) | 12 | 0 | 0 | Les 12 commémoraisons (contenu, dépendant du jour) ; base privée : les mêmes 12 latins et 8 français |
| Base d'avant la seconde relecture (`67dae89f…`) | 21 | 0 | 0 | 9 + 12 ; base privée : 21 latins et 8 français |
| Base d'avant les renvois gardés (`0820722c…`) | 188 | 0 | 0 | 176 + 12 ; base privée : 188 latins et 20 français |

Base publique : 304 textes dépendant du jour (292 avant), 11 textes avec la marque « ⟦manquant »,
empreinte `sha256:1f7470f6…`. Base privée, français : 53 dépendant du jour (45 avant), 28 textes avec
la marque (29 avant). Calendrier identique.

### Seconde relecture des corrections (4 décembre)

Trois défauts, dont deux latents, vérifiés sur un corpus synthétique avec Perl (`setupstring`,
`getrefs`) :

- cible hors de la base faite d'une ligne vide pour Perl (« _ » seul, ou rien) : développée, elle
  arrêtait un bloc « versus » ou « omittitur » que le renvoi, non vide, n'arrête pas. Elle reste gardée
  (`isSingleFixedLine`) ;
- renvoi relatif `@:Oratio` ou `@:Octava` d'une section `[Commemoratio…]` : `setupstring_parse_file`
  l'ancre au fichier lu (`SetupString.pl`, l. 352-357) avant `getrefs`. La construction développait
  `@:Oratio` en simple oraison et marquait `@:Octava` ; les deux règles de `getrefs` s'y appliquent
  maintenant (`isReadByGetrefs`) ;
- `--check` ne voyait pas un texte de Vigilia retiré d'une clé `reported-missing-by-reference` ou
  `unresolved-by-reference` (code 0 avec 3 textes supprimés) : `vigiliaTextCounts`, plus haut.

Au commit épinglé, aucun texte ne change : empreintes `sha256:1f7470f6…` (publique) et `5c9f18ed…`
(privée) inchangées, non-régression face aux bases d'avant : 0 `changed`, 0 `missing`, 0 `added`. Le
seul renvoi relatif d'une section `[Commemoratio…]` (`Sancti/12-26 [Commemoratio 3]`) est sous
`(rubrica cisterciensis)`, écarté en 1960.

## Non-régression face à la phase 0

`npm run contenu:non-regression` compare deux bases texte par texte, par la clé
`(domain, file, section, variantCondition, language)`. Référence par défaut :
`.cache/reference/public-phase-0.sqlite`, en local seulement.

Renommage et tri, avant la correction des substitutions (3 décembre 2026) :

| Base | Identiques | Exclus, chacun par sa règle | `missing` | `added` | `changed` | Calendrier |
|---|---|---|---|---|---|---|
| Publique | 36 661 | 321 (277 `file`, 41 `sectionName`, 3 `section`) | 0 | 0 | 0 | 336 / 336 lignes identiques |
| Privée | 56 391 | 482 (321 `la`, 161 `fr`) | 0 | 0 | 0 | 336 / 336 |

- Sections `texte` de la phase 0 devenues `__preamble` : 211 dans la base publique, 393 dans la
  privée. 0 texte présent alors qu'une règle le vise.
- 1 différence de fiche dans chaque base, attendue : la note de `do-latin` (ADR 0006 acceptée).
- Mesures du 3 décembre 2026, rapports dans `.cache/reference/non-regression/` (et `prive/`).

**Depuis les corrections**, la même commande rend le code 1. Mesure du 4 décembre 2026, sur la base
d'empreinte `1f7470f6…` : **249 `changed`**, 0 `missing`, 0 `added`, 36 412 identiques, 321 exclus,
calendrier identique (336 / 336). 249 = 66 (correction des substitutions) + 188 (renvois gardés, puis
seconde relecture et relecture des corrections), moins 5 textes touchés deux fois (`[Special
Completorium]` de `Commune/C12`, `C12A`, `C12N`, `C12Q`, et `Martyrologium/02-24`). Base privée face
à `prive-phase-0.sqlite` : 269 `changed` (les mêmes 249 latins, et 20 français), 0 `missing`,
0 `added`. C'est attendu. Après le lot P04 (10 décembre 2026, empreinte `042250aa…`) : **271
`changed`** = 249 + 25, moins 3 textes touchés deux fois (`Quad6-6 [Prelude]`, `C12N [Special
Completorium]`, `Urbis/07-29cc [Oratio]`), 0 `missing`, 0 `added`, calendrier identique ; base
privée : 291 (271 latins, 20 français). Après la relecture de P04 (empreinte `07b7dc18…`) : **409
`changed`** = 271 + 138, 0 `missing`, 0 `added`, 36 252 identiques, calendrier identique ; base privée :
431 (409 latins, 22 français). Pour vérifier
un prochain changement, prendre pour référence une copie de la base courante, faite avant lui
(`-- --reference <copie>`).

## Fichiers sans en-tête (psaumes, ordinaire de la messe)

- Divinum Officium les affiche à partir du fichier brut, lu par `do_read` (`horasscripts.pl`,
  `sub psalm` ; `missa/ordo.pl`, `sub getordinarium`), pas par `setupstring`. Lu dans le code au commit
  épinglé.
- `setupstring` change 56 préambules par rapport au fichier brut : 51 cantiques (`Psalm210` à
  `Psalm273`) et `Ordo`, `Ordo67`, `OrdoM`, `OrdoN`, `OrdoS`. Ce sont des fichiers à lignes
  conditionnelles.
- Chez nous, 217 préambules sur 217 sont, aux espaces près, le fichier brut (211 avant les six gabarits des
  heures) ; 58 portent `is_day_dependent` : 52 fichiers à lignes conditionnelles, et les six gabarits (section
  suivante). Pour les 52, comment Divinum Officium traite ces lignes à l'affichage : pas encore établi (aucun
  appel à `vero` ni à `process_conditional_lines` trouvé dans ces deux fonctions). La phase 2 ne lit aucun de ces fichiers : à établir en phase 3 pour l'ordinaire de la
  messe, en phase 5 pour les psaumes. D'ici là, ne pas leur appliquer `processConditionalLines` :
  rejoué sur ces 52 textes, il ôte des titres et des versets (relecture du 4 décembre ; ex. le titre de
  `Psalm223`).

## Gabarits des heures

Divinum Officium les lit par `do_read`, puis juge leurs conditions à chaque heure par
`process_conditional_lines` (`horas/horas.pl`, l. 597). C'est la seule exception parmi les fichiers sans
en-tête. Relevé du 24 décembre 2026, version « Rubrics 1960 - 1960 » (**vérifié** en exécutant ce code ;
sondes jetables, hors de Git) :

- Chaque jour de 2020 à 2050, aux huit heures (90 584 heures) : **une seule suite de lignes par gabarit**.
  Triduum, Pâques, Épiphanie, Noël et 2 novembre compris. Ce qui change ces jours-là vient ensuite de la
  `[Rule]` et des sections `[Special …]` de l'office (`specials.pl`), pas du gabarit.
- Avec chaque valeur possible du temps (21) et du jour (21), pour l'office du jour, le petit office (`C12`) et
  l'office des morts (`C9`) : une seule suite aussi, sauf à Complies pour le temps « Vigilia Paschalis ». Elle
  n'y perd qu'une ligne vide, et aucun soir de 2020-2050 n'a ce temps. Divinum Officium ne propose l'office votif
  des morts qu'à Matines, Laudes et Vêpres (`DivinumOfficium/dialogcommon.pl`, l. 54-60) : aux autres heures, l'essai
  est forcé.
- `processConditionalLines` du moteur rend **la même suite que Perl**, ligne vide par ligne vide : chaque heure
  ci-dessus, et quinze versions des rubriques avec leurs sujets du jour. Aucune correction du moteur.
- Tests, attendus rendus par Perl : `liturgy-engine/test/conditions.test.ts` (30 formes de conditions des
  gabarits, lignes factices, sans base) et `liturgy-cli/test-content/hour-templates.test.ts` (suite de 1960 des six
  gabarits, lignes vides comprises, avec la base). Les autres versions et les sujets du jour imposés ne sont gardés
  par aucun test sur les gabarits eux-mêmes : les sondes seules les ont vus.

## Ce que cela ne prouve pas

- La fidélité au **livre imprimé** de 1962 : missel et bréviaire de référence encore à désigner.
- Les 466 clés dépendant du jour, les 35 introuvables et les 44 renvois non résolus : non comparés.
- Le repli entre domaines (messe ↔ office) de nos renvois : Divinum Officium ne le fait pas au même
  endroit (35 « is missing! » ci-dessus).
- Le **commun pascal** : la comparaison appelle Divinum Officium sans jour, donc hors du temps pascal.
  Les textes concernés sont marqués « dépendant du jour » et gardent leur renvoi. Le remplacement de
  `C1`, `C2`, `C3` (et `C[123][abcd]*`) par leur forme en `p` ne vaut que pour l'office
  (`get_loadtime_inclusion`, `!$missa`) : à la messe, le moteur ne l'applique pas (lot P13, comparé jour
  par jour) ; pour l'office, il reste à faire en phase 5, avec la règle exacte
  ([modele-de-donnees.md](modele-de-donnees.md)).
- Les 25 identiques sous condition : comparés seulement dans le contexte sans jour de Divinum
  Officium, où leur condition est vraie.
- Les 26 clés masquées par une section propre conditionnelle : 24 sont comptées identiques (comparées
  sans jour, où leur condition est vraie), 1 est dépendant du jour, 1 est classée. Le défaut (pas de
  texte quand la condition est fausse) n'est pas vu par la comparaison (section précédente).
- Les renvois gardés vers un fichier hors de la base (12, `SanctiM/01-07`) et ceux que `getrefs`
  résout à l'affichage (22 : 10 `Octava` de Passau, 12 `…:Oratio`) : non comparés, comme tout texte
  dépendant du jour.
- Les 24 textes à renvoi de domaine (23 clés `identical` devenues `day-dependent` au lot P04) et les
  138 sections à héritage de domaine (relecture de P04) : non comparés, comme tout texte dépendant du
  jour ; ce que la messe en lit se voit jour par jour.
- Les limites de l'héritage de domaine ([modele-de-donnees.md](modele-de-donnees.md)) : 373 sections
  que seule la messe hérite, absentes de la base ; 1 217 que seul l'office hérite ; 5 titres de
  `[Rank]`. La comparaison, faite dans le domaine de chaque fichier, ne les voit pas.
- Les 320 clés exclues par le tri : non comparées. La comparaison ne dit pas si le tri est juste.
- Que la section choisie un jour donné est la bonne : cette comparaison est faite fichier par fichier,
  sans date. Pour la messe, la section suivante le montre jour par jour ; pour l'office, phase 5.
- L'ordre et le contenu d'une **heure** : les gabarits sont comparés comme textes, et leurs lignes de 1960 sont
  relevées ; ce que `specials` met dans chaque partie reste à comparer (phase 5).
- Le **français** : non comparé, et hors de la base publique.
- La **page que DO affiche** : les deux comparaisons, celle-ci et celle du calendrier et de la messe,
  portent sur le texte d'avant l'affichage. DO le change encore ensuite (`setcell`, `horas/webdia.pl`) :
  en 1960, « i » pour « j » et « Per eúndem » pour « Per eúmdem » dans tout texte latin (`spell_var`,
  `horas/horascommon.pl`, l. 2300-2316) ; marques d'édition ôtées. Vigilia garde l'orthographe de la
  base ([messe.md](messe.md), « Orthographe »).
- Le calendrier et la messe d'un jour donné : comparés à part, jour par jour (section suivante).
- Une **lacune commune** : deux `[Tractus]` de la messe, `Sancti/01-27` (S. Jean Chrysostome) et `Sancti/01-31`
  (S. Jean Bosco), n'ont que le trait, sans le graduel qui le précède ailleurs. Ils se lisent quand la fête tombe après
  la Septuagésime (27 janvier 2027 ; 31 janvier 2024, 2029, 2032, 2035). Divinum Officium a la même lacune, donc 0
  écart. Rien n'est recomposé : l'app dit que le graduel manque (`apps/mobile/src/screens/mass/lone-tracts.ts`). Au
  propriétaire : le texte, d'après le missel de référence, et le signalement à Divinum Officium.

## Comparaison liturgique (calendrier et messe, phase 2)

Outil : `npm run liturgie:comparer` (`tools/reference`, section « Comparaison liturgique » de son
README ; ADR 0008, sections 8.3 à 8.9). Il compare, jour par jour de 2020 à 2050, ce que calcule le
moteur de Vigilia à ce que calcule Divinum Officium (oracle de `liturgie:oracle`), clé par clé : office
(gagnant, classe, commémoraisons de Laudes, couleur, temporal, titre, rang), chaque messe (gagnant,
formulaire : nom de la messe, ligne de rang, règle et commun ; Gloria, Credo, préface, Communicantes,
Hanc igitur, renvoi, dernier Évangile, couronnement, « Full text », commémoraisons, couleur, titre,
rang), les dix sections des propres, les deux parties que la règle ajoute avant et après l'Ordo
(`[Prelude]`, `[Post Missam]`), et depuis la phase 3 l'ordinaire : la messe entière, de l'Incipit aux
prières de Léon XIII. Deux passes : **fidélité** (politique
`divinum-officium` : chaque écart est classé dans `tools/reference/liturgy-classifications.json`) et
**réglages** (politique `current` : chaque écart propre à cette passe est attribué à une décision du
registre).

### État final de la phase 2 (23 décembre 2026)

`npm run liturgie:comparer -- --check` rend 0, sur la base publique du lot P17 (`836bc43e…`) et
l'oracle recalculé pour les parties ajoutées, puis pour le Gloria et le Credo des messes « Full text »
(**vérifié**, `win32-x64`). Le même jour, l'ordinaire de la messe s'y est ajouté (section suivante) : 42
clés et 3 278 écarts des réglages ; le reste du tableau n'a pas changé.

| Mesure | Résultat |
|---|---|
| Étendue | 2020-2050 : 11 323 jours, 11 592 messes, 139 104 sections comparées en texte (douze par messe : les dix de l'Ordo, `Prelude`, `PostMissam`). L'oracle en rend 185 472, seize par messe : les quatre autres (Communicantes, Hanc igitur, renvoi, dernier Évangile) sont comparées par leurs clés, pas par leur texte |
| Sections vides des deux côtés | 620 des dix sections de l'Ordo : les 62 messes « Full text » (vendredi et samedi saints). Leur égalité ne prouve rien du texte ; la preuve de ces jours est `missa.propers.Prelude` (plus bas). De même, sept clés de l'Ordo de ces messes (`gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel` : 434 unités) |
| Clés comparées | 39, toutes bloquantes (`rank` et `title`, dites informatives jusque-là, comprises) |
| Passe de fidélité (`divinum-officium`) | 3 écarts, tous classés ; 0 non classé ; 0 `vigilia-bug` |
| Passe des réglages (`current`) | 2 255 écarts : les 3 précédents et 2 252 autres, tous attribués à une décision du registre |
| Sections des propres aux lignes vides près | 273 (`Lectio` 103, `Evangelium` 168, `Postcommunio` 2) |
| Garde « base au schéma 1 » (`pendingR1`) | 0 |
| Tables de transfert de 1960 | 70 sur 70 reproduites par les règles |
| Remplacements du temporal | 25 en base, 25 lus par l'oracle, 25 identiques |
| Fêtes fixes (`calendar_entries`) | égales au calendrier fusionné de DO (`get_from_directorium`, script jetable, 23 décembre 2026) : 280 clés, 336 fichiers, dans le même ordre |
| Contrôle de l'oracle, Laudes = messe 1 | 11 273 jours |
| Jours dépendant de la plateforme | aucun noté (`platformDependentDays` vide) |

- **Messes « Full text » et parties ajoutées.** L'Ordo de DO est vide les vendredi et samedi saints : les
  dix sections y valent `null` chez les deux, soit 620 unités « identiques » sans aucun texte. Jusqu'au
  23 décembre 2026, elles étaient avec les clés du plan la seule preuve pour ces jours, et le moteur ne
  rendait pas le texte que DO affiche à la place. Depuis, `[Prelude]` y est comparée en entier
  (42 599 et 69 581 caractères), comme les 155 autres parties ajoutées (124 `[Prelude]` à la
  Chandeleur, aux Cendres, aux Rameaux et à la messe chrismale ; 31 `[Post Missam]` du Jeudi saint) :
  217 textes identiques sur 217, avant l'affichage (« Ce que cela ne prouve pas »). `null` des deux
  côtés y veut dire « la règle ne demande pas la partie » (11 406 messes sans `Prelude`, 11 561 sans
  `PostMissam`). Règles : [messe.md](messe.md), « Parties ajoutées avant et après la messe ».
- **Gloria et Credo des messes « Full text ».** DO les évalue, puis jette la réponse avec l'Ordo. L'oracle et
  le moteur la rendaient : « omis » les deux jours, donc 0 écart, alors que la Vigile pascale a un Gloria
  (CR n. 431c), dans le texte de `[Prelude]`. Les deux valent `null` depuis le 23 décembre 2026. Une clé à 0
  écart dit que Vigilia calcule comme DO, pas que DO montre cette valeur.
- **Titre et rang** (`horas.title`, `horas.rank`, `missa.title`, `missa.rank`) : 0 écart de fidélité.
  L'ADR 0008 (section 8.3) les disait comptés, ils ne l'étaient pas. Ils sont actifs depuis le
  23 décembre 2026, et bloquants comme les autres : rien ne justifie une clé dont l'écart ne compte pas.
- Écarts classés : `missa.color` des 3 février 2020, 2025 et 2031, `divinum-officium-bug`. Le titre de
  `missa/Latin/Tempora/Epi4-1.txt` porte la coquille « Epiiphaniam » : DO n'y reconnaît pas le temps et
  rend blanc ; le moteur rend vert.
- Écarts des réglages : effet voulu de la politique du propriétaire (A). Chaque lecture est
  provisoire, à valider : [validation-des-rubriques.md](validation-des-rubriques.md).
- Avertissement attendu : `firstClassFeastOnSundayPreface`, 4 jours de plus sous `current` (lot P12).
- Inversions latentes : sans effet (plus bas).
- Textes de la base : mesure du lot P04 inchangée (36 036 identiques sur 36 039 comparables, 3 écarts
  `vigilia-bug` classés) ; non-régression face aux copies de P04 : 0 `changed`, base publique et privée.
- Sous Linux : passé le 24 décembre 2026, avec l'ordinaire (section suivante).

### Ordinaire de la messe (phase 3, 23 décembre 2026)

Trois clés de plus, actives et bloquantes : 42 en tout. Oracle calculé avec `--ordinary` (2020-2050, 11 592
messes, diagnostics à 0) ; base publique `836bc43e…` ; `npm run liturgie:comparer -- --check` rend 0
(**vérifié**, `win32-x64`) :

| Clé | Ce qu'elle compare | Fidélité | Réglages |
|---|---|---|---|
| `missa.ordinary.script` | Les lignes de l'Ordo gardées ce jour-là, dans leur ordre, appels non développés | 11 592 identiques, 0 écart | 78 écarts |
| `missa.ordinary.calls` | La valeur de chaque appel (`&Gloria`, `$Pater noster`…), hors des dix propres | 11 592 identiques, 0 écart | 0 écart |
| `missa.ordinary.text` | Le texte entier de la messe, propres compris, tel que `composeOrdinary` le rend à l'app | 11 592 identiques, 0 écart | 945 écarts |

- **Les 39 autres clés n'ont pas bougé** : mêmes nombres, mêmes empreintes de l'oracle. Passe des réglages :
  3 278 écarts au lieu de 2 255 ; les 1 023 de plus sont ceux des trois clés.
- **Écarts des réglages** : tous attribués, et chacun contrôlé (script jetable) : la décision remise à `do` ce
  jour-là, les autres réglages gardés, le moteur rend la valeur de Divinum Officium, 1 023 fois sur 1 023.
  `script` : Credo (77), et la messe du 9 mars 2049 (`massPrecedenceRanks`). `text` : préface de l'Avent (735),
  Credo (77), autres préfaces (61), oraisons (67 : dimanche des Missions, couronnement, grandes litanies),
  12 janvier (4), 9 mars 2049 (1). Aucune de ces décisions n'est nouvelle : le texte de la messe montre une
  seconde fois ce que `missa.credo`, `missa.preface` et `missa.propers.*` disaient déjà.
- **La référence elle-même est contrôlée** : la clé `text` compare à un texte refait depuis l'oracle.
  `test-oracle/ordinary-text.test.ts` vérifie, sur 28 messes types de 2026, qu'il égale ce que Divinum
  Officium affiche (`resolve_refs`).
- **Ce que la forme comparée cache** : la suite des blancs (un ou plusieurs), « _ », « ~ » de fin de ligne, la
  forme des parenthèses (`<<…>>` ou « (…) »), le lien « Communio » du site, et « N.p » pour « N. », que
  Divinum Officium laisse dans `[Prelude]`. Mesuré sur les 11 592 messes, une règle ôtée à la fois (script jetable) :
  sans celle de « N.p », 31 messes diffèrent (chaque Vigile pascale) ; sans celle de « _ », 155 (une fin de
  paragraphe d'une partie ajoutée) ; sans celle du lien, 11 530 ; sans celle de « ~ », aucune.
- **Ce que cela ne prouve pas** : la raison et les numéros du Code d'une omission, les sources d'un morceau, la
  coupe en paragraphes (Divinum Officium ne les donne pas : tests du moteur) ; l'affichage ; que l'ordinaire de
  Divinum Officium soit celui d'un missel de 1962 (relecture humaine) ; les neuf questions ouvertes au registre,
  où Vigilia suit Divinum Officium en attendant.
- Sous Linux (CI de la PR `noasman971/vigilia#12`, 24 décembre 2026, **vérifié**) : `--check` à 0, donc mêmes empreintes et
  mêmes nombres que sous Windows : 42 clés, 3 écarts classés, 3 275 écarts des réglages. Oracle calculé en entier en 217 s
  (4 processus).

### Journal des lots

État au lot P02 (10 décembre 2026) :

- Aucune clé comparée : le moteur ne calcule encore rien (`comparedKeys` vide). Chaque lot du moteur
  active les siennes dans `tools/reference/liturgy-expected-counts.json`.
- Contrôle de l'oracle lui-même, actif : commémoraisons de Laudes égales à celles de la messe 1 sur
  11 273 jours sur 11 323 (**vérifié**). Les 50 autres : 26 Propagation et 23 grandes litanies,
  commémorées à la messe seulement ; 2049-03-09, où la messe de DO est celle de Ste Françoise
  Romaine et l'office celui de la férie (`massPrecedenceRanks`, registre des décisions).
- Garde « base au schéma 1 » (`pendingR1`) : 0. Elle ne servira qu'à un lot du moteur passé avant P06.
- Lot P06 (10 décembre 2026) : base au schéma 2, garde R1 inactive. Contrôle croisé des remplacements
  du temporal : 25 en base, 25 lus par l'oracle, 25 identiques. `--check` à 0, `pendingR1` à 0,
  mêmes nombres (**vérifié**).
- Relecture de P06 (10 décembre 2026) : la lecture de `Generale.txt` par l'oracle garde une ligne
  de version « 0 », comme `load_tempora` (aucune au commit épinglé). Oracle recalculé, identique à
  l'octet ; `--check` à 0, mêmes nombres ; `test:oracle` à 0 (**vérifié**).
- Plateformes : nombres et empreintes mesurés sous Windows. Sous Linux (CI, job « Liturgie ») : vert
  à la PR 2 (`noasman971/vigilia#4`, état du lot P12), mêmes nombres (0 écart de fidélité, 968 écarts
  des réglages, tous attribués), donc mêmes empreintes (`--check` les contrôle) ; **rapporté** par la
  session du merge, non revérifié ici (hors ligne ; `gh pr checks 4`). Lots P13 à P17 et
  ordinaire : verts à la PR 12 (**vérifié**, 24 décembre 2026). Jours dépendant de la plateforme : aucun noté (`platformDependentDays` vide). S'il en
  vient, chacun est expliqué ici.
- Revérifié à la fusion des pistes (10 décembre 2026), sur la base publique du lot P04 (empreinte
  `07b7dc18…`) : oracle recalculé, identique à l'octet ; `--check` à 0, mêmes nombres (**vérifié**).
- Lot P07 (10 décembre 2026) : clé `temporal` active, office et messe (`horas.temporal`,
  `missa.temporal`). Passe de fidélité et passe des réglages : 11 323 jours et 11 592 messes
  identiques, 0 écart, dont les dimanches après l'Épiphanie reportés (`PentEpi<n>` à la messe) et les
  noms de janvier (`Nat2`) ; `--check` à 0 (**vérifié**). Les numéros de messe sont ceux de l'oracle
  (ADR 0008, section 8.3, précision du lot P07) : le nombre de messes n'est pas encore comparé.
  Contrôle à part, par un script jetable : la semaine du mois (`computeMonthWeek`) égale au suffixe
  de la ligne de rang de DO (« III. Septembris ») sur 2 333 lignes de l'oracle (office et messe, août
  à novembre, gagnant du temporal) ; les 31 Pâques égales au jour `Pasc0-0` de l'oracle (**vérifié**).
- Correction de P07 (10 décembre 2026) : Pâques n'est plus un port de `geteaster` (module CPAN de
  licence non vérifiée) mais l'algorithme « anonyme » grégorien. Un script jetable a appelé
  `geteaster` dans la copie (Perl de Git, `DivinumOfficium::Date`) pour chaque année de 1583 à 4099 :
  2 517 années, 0 différence avec `computeEasterDate` (**vérifié**). La clé `temporal` est restée à
  0 écart (`liturgie:comparer -- --check`, **vérifié**). Semaines d'octobre et de novembre : l'option
  `do` de `computeMonthWeek` est celle comparée plus haut ; l'autre (`last-weeks-omitted`, décision
  `monthWeeksOctoberNovember`, phase 5) s'en écarte sur 889 jours de 2020-2050 (test sans base). Un
  écart dû à cette option est attribué à la décision, jamais classé : aux heures depuis le lot L7 (son point est
  écrit) ; les titres de la phase 2 gardent `do`.
- Seconde relecture de P07 (10 décembre 2026) : un script jetable a relu les titres de l'oracle qui
  portent la semaine du mois. 2 412 lignes (1 206 de l'office, 1 206 de la messe, toutes à gagnant du
  temporal ; dont 79 messes `PentEpi<n>` que le contrôle précédent ne lisait pas), 0 désaccord avec
  l'option `do` de `computeMonthWeek`. L'option `last-weeks-omitted` changerait le titre de 276 jours
  dans chaque domaine (les mêmes jours) : les clés `horas.title` et `missa.title`
  (**vérifié**). La question couvre donc les deux titres ; son point, écrit au lot L7 de la phase 5, ne vaut encore que
  pour les heures de l'office.
- Lot P10 (10 décembre 2026) : clés `horas.winner`, `horas.classNumber`, `horas.classLabel` actives.
  Passe de fidélité : 11 323 jours identiques pour chacune, 0 écart ; passe des réglages : 4 écarts,
  les samedis 12 janvier 2030, 2036, 2041 et 2047, attribués à `saturdayJanuary12Office` (réglage
  `saturday-office`) ; `--check` à 0 (**vérifié**). Jours de désaccord des options mesurés :
  `holyNameSundayJanuary5Commemoration` 5, `saturdayJanuary12Office` 4,
  `christmasOctaveSundayCommemoration` 12, `lordsFeastsList` 0, `ascensionVigilMassRank` 0 ; les
  confirmations ne divergent jamais. À la messe, hors comparaison jusqu'au lot P12, un script jetable a
  comparé le gagnant, le nombre et le libellé de la classe de la première messe : 11 323 jours
  identiques (aux suffixes `m1` à `m3` près, **vérifié**).
- Lot P11 (10 décembre 2026) : clés `horas.laudesCommemorations` et `missa.commemorations` actives
  (la seconde avec les numéros de messe de l'oracle, `FAMILIES_WITH_BORROWED_MASS_NUMBERS`). Passe de
  fidélité : 11 323 jours et 11 592 messes identiques, 0 écart ; Laudes : 7 903 jours sans mémoire,
  3 286 à une, 134 à deux, comme l'oracle. Passe des réglages : 38 écarts, tous attribués : 34 à la
  messe (`missionSundayCollect` 26, `rogationsGreaterLitanies` 8) et les 4 de l'office du lot P10.
  `decisionDisagreements` : `missionSundayCollect` 31 jours, `rogationsGreaterLitanies` 8,
  `seasonCommemoration`, `commemorationOrder`, `commemorationCountLowerClasses` et
  `massCommemorationLimitChoice` 0 ; `--check` à 0 (**vérifié**). Relecture (deux tours, 10 décembre
  2026) : dispense de l'octave de Noël gardée sous l'option `do` seulement, sans effet en 2020-2050 ;
  tests sans base des branches sans cas ; mêmes nombres, `--check` à 0 (**vérifié**). Égalité de n. 91 sous `precedence-table` :
  6 jours sur 1900-2300 (14 avril), hors de 2020-2050, test avec base du 14 avril 2079.
- Lot P12 (10 décembre 2026) : plan de la messe. Numéros de messe calculés par le moteur
  (`setmissanumber`), emprunt à l'oracle retiré. Clés `missa.winner`, `gloria`, `credo`,
  `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronatio`
  actives ; passe de fidélité : 11 592 messes identiques pour chacune, 0 écart ; passe des réglages :
  953 écarts, tous attribués ; `--check` à 0 (**vérifié**). Relecture, premier tour (11 décembre
  2026) : clés du formulaire `missa.massChoice`, `rankLine`, `rule`, `commune` actives (lues par la
  composition, lot P13), 0 écart dans la passe de fidélité ; passe des réglages : 968 écarts, tous
  attribués (préface 800, Credo 77, mémoires 35, couronnement 31, gagnant de la messe 5, rang, règle
  et commun de la messe 5 chacun, gagnant de l'office 4, Gloria 1). `decisionDisagreements` des
  décisions de la messe (jours où les options divergent, écarts attribués) : `adventPreface` 708 et
  735, `credoSecondClassFeasts` 27 et 27, `credoThirdClassMarianFeasts` 50 et 50,
  `dataPrefaces` 120 et 0, `firstClassFeastOnSundayPreface` 9 et 0, `massNumbersShown` 207 et 0,
  `massPrecedenceRanks` 1 (2049-03-09) et 6, `palmSundayLastGospel` 31 et 0,
  `papalCoronationAnniversary` 34 et 31, `pentecostVigilHancIgitur` 31 et 0,
  `prefaceFromCommemoration` 56 et 64, `saturdayOfOurLadyChristmastidePreface` 18 et 0 (un écart
  peut être attribué à plusieurs décisions). Avertissement attendu : `firstClassFeastOnSundayPreface`
  consultée 4 jours de plus sous `current` (vigile de Noël un dimanche, préface de l'Avent ôtée par
  `adventPreface`), premier le 24 décembre 2023. Sommes de l'oracle sous `divinum-officium` :
  `docs/messe.md`, « Mesures ». Second tour de la relecture (11 décembre 2026) : nom du pape de
  l'oraison du couronnement pris dans le réglage sous chaque option (« N. » sans lui, comme l'oracle,
  qui tourne sans le réglage « Pope » de DO : `tools/reference/README.md`, « Réglages de DO absents de
  l'oracle ») ; phrase de la préface juste quand la section manque ; mêmes nombres, `--check` à 0
  (**vérifié**).
- Lot P13 (11 décembre 2026, piste « propres », partie de `f51a869`, avant la relecture de P12) :
  composition des propres (`composeMass`). Clés des dix sections actives (`missa.propers.Introitus`,
  `Oratio`, `Lectio`, `Graduale`, `Evangelium`, `Offertorium`, `Secreta`, `Prefatio`, `Communio`,
  `Postcommunio`). Passe de fidélité : 0 écart (11 592 messes) ; sept sections identiques partout ;
  273 sections identiques aux lignes vides près (`Lectio` 103, `Evangelium` 168, `Postcommunio` 2) :
  la dernière section d'un fichier de DO n'a pas de ligne vide finale, et la base ne garde pas cette
  fin (`docs/messe.md`, « Composition des propres », règle 3). Passe des réglages : 1 986 écarts, tous
  attribués (dont, pour les propres, `Prefatio` 800, `Oratio` et `Postcommunio` 75 chacune, `Secreta`
  53, les six autres sections 5 chacune) ; `--check` à 0 (**vérifié**). Relecture (deux tours, même
  jour) : `nonRubrica1960Condition` consultée 31 jours (chaque vigile de l'Ascension) ;
  `secretPostcommunionCommemorations` 4 jours de désaccord, 0 écart attribué (réglée sur `do`) ;
  `coronationOnMissionSunday` 0 ; oracle de la relecture hors de la fenêtre (1960-1985 et 2051-2075,
  passe de fidélité) : 0 écart sur les dix sections, 8 avant le second tour ; mêmes nombres dans la
  fenêtre, `--check` à 0 (**vérifié**).
- Lot P14 (11 décembre 2026, piste « couleur », partie de `f51a869`) : couleur de l'office et de
  chaque messe. Clés `horas.color` et `missa.color` actives (valeur comparée `violet-or-rose` quand
  le rose est permis). Passe de fidélité : `horas.color` 11 323 jours identiques ; `missa.color`
  11 589 messes identiques et 3 écarts classés `divinum-officium-bug` dans
  `tools/reference/liturgy-classifications.json` : messe 1 des 3 février 2020, 2025 et 2031. Le titre
  de `missa/Latin/Tempora/Epi4-1.txt` (l. 2) porte la coquille « Epiiphaniam » ; `liturgical_color`
  de DO (`Main.pm` l. 26-58) ne trouve alors aucune règle et rend blanc ; le moteur rend vert (férie
  après l'Épiphanie, n. 127a). L'office du même jour, bien écrit, est vert chez les deux. Passe des
  réglages : `horas.color` 170, tous attribués ; `missa.color` 97 au lot, puis 66 après sa relecture
  (messe du Samedi saint violette sous `easterVigilMassColor` à `do`), dont 63 attribués
  (`roseVestments` 62, `massPrecedenceRanks` 1) et les 3 écarts de fidélité du 3 février (classés
  `divinum-officium-bug`, sans décision) ; `--check` à 0 (**vérifié** ; décompte par décision revu à
  la relecture de la fusion, `differences.json`).
  Nombres par décision : `docs/calendrier.md`, « Couleur liturgique » ; registre.
- Fusion des pistes P13 et P14 (11 décembre 2026, `feature/phase-2-messe`) : 33 clés comparées, sur
  la base publique `836bc43e…` et l'oracle repris du cache. Passe de fidélité : 3 écarts (`missa.color`
  du 3 février, classés), 0 non classé. Passe des réglages : 2 237 écarts, dont 2 234 hors fidélité,
  tous attribués à une décision (0 non attribué). Six nombres de `decisionDisagreements` recalculés
  (commit `8e772dd`), sans écart nouveau ni jour de désaccord changé : chaque écart compte une fois par
  clé active, et pour chaque décision dont les options divergent ce jour-là ; un même jour compte
  donc pour les clés des deux pistes. `adventPreface` 1 470 → 1 532, `roseVestments` 155 → 186,
  `massPrecedenceRanks` 12 → 16, `saturdayJanuary12Office` 52 → 64, `papalCoronationAnniversary`
  124 → 125, `pentecostVigilOfficeColor` 32 → 35 (détail : README de `tools/reference`, « Mesures »).
  `--check` à 0 (**vérifié**).
- Fusion des pistes P15 et P16 (22 décembre 2026, `feature/phase-2-messe`) : aucun changement du
  calcul (moteur, comparateur des deux passes). Même base (`836bc43e…`), même oracle (cache), mêmes
  nombres : fidélité 3 écarts classés, réglages 2 237 écarts, dont 2 234 hors fidélité, tous
  attribués ; `--check` à 0 (**vérifié**).
- Lot P17 (23 décembre 2026) : aucun changement du calcul ; le lecteur Node garde une transaction de
  lecture. Bases reconstruites, mêmes empreintes ; mêmes nombres ; `--check` à 0 en 21 s, `test:oracle`
  à 0 (**vérifié**).
- Parties ajoutées (23 décembre 2026, après une critique de complétude) : `[Prelude]` et `[Post Missam]`
  rendues par l'oracle (`ordo` de DO appelé lui-même) et par `composeMass`. Clés
  `missa.propers.Prelude`, `missa.propers.PostMissam`, `horas.rank`, `horas.title`, `missa.rank` et
  `missa.title` actives : 39 clés, 0 écart de fidélité pour les six. Oracle recalculé : les 62 sorties
  `horas-` et `missa-` identiques à l'octet, les 31 sorties `propers-` identiques une fois ôtées les
  23 184 lignes ajoutées (deux par messe ; script jetable). Passe des réglages : 2 255 écarts, dont 2 252
  hors fidélité ; les 18 de plus sont le titre et le rang des jours où le gagnant diffère déjà :
  `saturdayJanuary12Office` 64 → 80 (4 jours, office et messe), `massPrecedenceRanks` 16 → 18 (la messe
  du 9 mars 2049). Impact des 35 options remesuré : 3 lignes changent, par ces mêmes clés
  (`annunciationAndJosephAfterEaster` aussi) ; `--check` à 0 (**vérifié**).
- Gloria et Credo des messes « Full text » (23 décembre 2026) : `null` dans l'oracle et dans le moteur, et non
  plus `false`. Oracle recalculé : sorties `horas-` et `propers-` identiques à l'octet ; 62 lignes `missa-`
  changées sur 11 592, par ces deux clés seulement (script jetable). Nombres attendus : 31 empreintes
  `missa-` ; aucun compte ne change, dans aucune des deux passes ; `--check` à 0 (**vérifié**). Rapports
  d'impact des options : non refaits, ils restent justes. Aucun ne compte d'écart de ces deux clés ces
  jours-là, et sous chacune des 35 options et `written-rubrics` les 62 messes restent « Full text »
  (**vérifié**, script jetable).

- Ordinaire de la messe (phase 3, 23 décembre 2026) : `missa.ordinary.script`, `missa.ordinary.calls` et
  `missa.ordinary.text` actives : 42 clés, 0 écart de fidélité pour les trois ; aucun défaut du moteur trouvé.
  Forme comparée resserrée avant l'activation : elle ôtait tous les blancs et toutes les parenthèses ; elle les
  garde. Nombres attendus : 31 empreintes `ordinary-` nouvelles, trois clés nouvelles, et 11 nombres
  d'écarts attribués qui montent, car un écart compte une fois par clé active : `adventPreface` 1 532 → 2 267,
  `credoSecondClassFeasts` 27 → 81, `credoThirdClassMarianFeasts` 50 → 150, `massPrecedenceRanks` 18 → 20,
  `missionSundayCollect` 97 → 128, `papalCoronationAnniversary` 125 → 156, `pentecostVigilOfficeColor`
  35 → 36, `prefaceFromCommemoration` 134 → 195, `rogationsGreaterLitanies` 38 → 46, `roseVestments`
  186 → 217, `saturdayJanuary12Office` 80 → 84. Aucun jour de désaccord ne change. Impact des 36 options
  remesuré : 19 lignes sur 36 changent, par ces trois clés seulement (**vérifié**).

### Inversions latentes sans effet (lot P10)

Deux inversions de l'ordre des nombres de DO, à la messe, ne changent aucun gagnant (ADR 0008,
section 5.6 ; `LATENT_INVERSIONS`, n° 8 et 9) :

- n° 8 : le samedi des Quatre-Temps de l'Avent (`missa/Latin/Tempora/Adv3-6`) vaut 2.1 à la messe, au
  lieu de 4.9 (n° 18 du tableau n. 91, sous le n° 24 des fêtes de IIIe classe). Sa seule rencontre
  possible avec une fête est le 21 décembre (S. Thomas), qui gagne de toute façon ;
- n° 9 : des fêtes de IIIe classe de février à avril valent 2.1 à la messe, au lieu de 3. Elles cèdent
  au Carême et battent la IVe classe, comme à 3 ; l'égalité possible avec les féries de l'Avent (2.1)
  ne se rencontre jamais.

Elles ne sont ni classées ni corrigées : aucune clé ne diffère. Le test d'invariant
(`packages/liturgy-cli/test-content/precedence-invariant.test.ts`) échouerait si l'une changeait un
gagnant.

### Règles propres à DO (`isDoOnly`)

Le moteur porte aussi des comportements de DO qu'aucun numéro du Code n'appuie. Le catalogue des règles
(`packages/liturgy-engine/src/explanation/rule-catalogue.ts`) les marque `isDoOnly`, et l'explication le
dit : « Règle propre à Divinum Officium. ». Ce n'est pas une erreur prouvée de DO, ni une rubrique
tranchée : seulement une règle sans source écrite relevée ici. 65 règles sur 372 ; 12 ne jouent aucun
jour de 2020-2050 : branches portées avec celles de DO, sans cas dans ces années (`c2` est couverte par
`c1`).

Jours : ceux de 2020-2050 où la règle entre dans l'explication (office, plan de la messe,
composition ou ordinaire au fil), mesurés le 23 décembre 2026 sur la base publique par un script jetable. Deux nombres
quand ils diffèrent : politique de fidélité (`divinum-officium`), puis réglages courants (`current`). Règles `psalmody.`
(lot L5 de la phase 5, 24 décembre 2026) : jours comptés sur l'oracle des heures de 2026, 61 et 8, les mêmes chaque
année puisqu'ils suivent Pâques ; ceux de l'invitatoire, 10 en 2026, comptés sur 2020-2050 d'après le gagnant du jour.
Règles `concurrence.` (lots L6 et L7) : soirs de 2020-2050, par le même genre de script. Règles `prime.` (lot L14, 25 décembre
2026) : matins de 2020-2050, l'office pris dans l'oracle des heures. Celles du martyrologe ont une source écrite, sans
sigle au catalogue : les *Variationes* du Martyrologe de 1960, dont DO s'écarte (`docs/office.md`, section 9).
Règles `matins.` (lots L12 et L13, 25 décembre 2026) : jours comptés sur l'oracle des heures de 2020-2050, l'office pris dans
l'oracle. Celles que la relecture des huit heures a ajoutées le même jour (`lauds.`, `vespers.`, bénédictions, deuxième leçon
seule) : comptées sur l'office que calcule le moteur, 2020-2050 ; leurs jours sont gardés par `special-days.test.ts`.
Règles `littleoffice.` (lot L16, 28 décembre 2026) : jours de 2020-2050 où l'une des heures du Petit Office la suit ; aucune ne
joue à l'office du jour.

| Règle | Ce qu'elle fait | Lignes de DO | Décisions du registre | Jours |
|---|---|---|---|---|
| `color.divinum-officium-title` | Couleur tirée du titre du gagnant, quand l'option retenue est celle de DO | `Main` l. 26-58, `web/cgi-bin/horas/kalendar/ordo.pl` l. 22-31 | `dayColorSource`, `triduumOfficeColor`, `easterVigilMassColor`, `pentecostVigilOfficeColor`, `sacredHeartColor`, `dedicationFeasts`, `trinityAndCorpusChristiColor` | 290 ; 124 |
| `commemorations.christmas-octave-mass` | Messe, du 25 au 31 décembre : mémoires non limitées à une (option `do`). Aucun de ces jours n'a deux mémoires en 2020-2050 | `pr` l. 391-400, `hc` l. 2295-2297 | `massCommemorationLimitChoice` | 0 |
| `commemorations.epiphany-at-lauds` | Laudes : mémoire de l'Épiphanie en tête | `hc` l. 534-537, 772-778 | — | 0 |
| `concurrence.announced-memory-not-said` | Vêpres : la règle qui choisit l'office annonce la mémoire de l'autre, et DO ne la dit pas. Le plus souvent, celle du jour, aux Ires Vêpres d'un jour du rang le plus haut (31 mai 2051) | `or` l. 248, 259, 353-396, 661-677 | — | 0 |
| `concurrence.epiphany-at-second-vespers` | Dimanche `Epi1-0a`, sauf le 12 janvier : mémoire de l'Épiphanie en tête, à ses secondes Vêpres | `hc` l. 772-778 | — | 0 |
| `concurrence.evening-month-week` | Du mois d'août au samedi avant l'Avent, le soir : semaine du mois du dernier fichier lu, quand elle diffère de celle de l'office dit (option `do`) | `SS` l. 885, `hc` l. 1660-1678, 1804-1875 | `eveningMonthWeek` | 322 |
| `concurrence.no-memory-under-highest-rank` | Vêpres d'un jour du rang le plus haut (Fête-Dieu) : mémoire du jour suivant retenue, puis perdue (option `do`) | `or` l. 259 | `concurrentUnderHighestRank` | 1 |
| `concurrence.september-ember-without-memory` | Vêpres de S. Matthieu : Quatre-Temps de septembre sans mémoire (option `do`) | `hc` l. 547-548, 1485, 1521 | `septemberEmberUnderMatthew` | 9 |
| `lauds.sunday-after-ascension-versicle` | Laudes du dimanche après l'Ascension : le verset des Vêpres de la fête, et non celui de ses Laudes. VAR n. 30a demande les parties de l'Ascension ([office.md](office.md), 13) | `sp` l. 582-627 | — | 31 |
| `littleoffice.advent-formulary` | Petit Office en Avent : formulaire de l’Avent (`C12A`) | `hc` l. 1890-1891 | — | 812 |
| `littleoffice.annunciation-formulary` | Petit Office à l’Annonciation, dès ses premières Vêpres : formulaire de l’Avent (`C12A`) | `hc` l. 1890-1891 | — | 51 |
| `littleoffice.apart-from-the-day` | Petit Office : ni le rang, ni le commun, ni les mémoires de l’office du jour ; ce que le formulaire n’écrit pas vient du commun de la Vierge (`C11`) | `hc` l. 1896-1898, 1919-1933 | — | 11323 |
| `littleoffice.blessings` | Petit Office, à Matines : absolution et bénédictions de `C12`, sous les quatre formulaires | `sm` l. 567-574 | — | 11323 |
| `littleoffice.christmas-formulary` | Petit Office des Vêpres du 24 décembre au 2 février : formulaire de Noël (`C12N`) | `hc` l. 1885-1889 | — | 1271 |
| `littleoffice.christmas-vespers-prayer` | Petit Office de Noël, à Vêpres : l’oraison change avec les Vêpres de l’office du jour, premières ou secondes | `or` l. 34, 74-86 | `littleOfficeChristmasVespersPrayer` | 1271 |
| `littleoffice.lent-formulary` | Petit Office de la Septuagésime au Samedi saint : formulaire du Carême (`C12Q`) | `hc` l. 1892-1893 | — | 1868 |
| `littleoffice.ordinary-formulary` | Petit Office le reste de l’année : formulaire ordinaire (`C12`) | `hc` l. 1880-1895 | — | 7421 |
| `littleoffice.te-deum-of-the-day` | Petit Office : le *Te Deum*, que le formulaire ôte, se dit si l’office du jour prend le commun de la Vierge | `hc` l. 1922 | `littleOfficeTeDeum` | 90 |
| `littleoffice.versicle-of-paschal-octaves` | Petit Office, octaves de Pâques et de la Pentecôte : à Matines, le premier verset de la liste ; le dernier les autres jours. Les trois ont le même texte | `sm` l. 445-449 | — | 434 |
| `littleoffice.vespers-chapter` | Petit Office : le capitule des Vêpres n’est pas celui de Laudes | `web/cgi-bin/horas/specials/capitulis.pl` l. 13 | — | 11323 |
| `littleoffice.votive-nocturn` | Petit Office : un nocturne de trois psaumes, qui revient au jour de la semaine | `sm` l. 451-458 | — | 11323 |
| `littleoffice.without-paschal-alleluia` | Petit Office au temps pascal : aucun « allelúja » ajouté aux antiennes ni aux versets. Ceux que le formulaire écrit pour ce temps se disent : antiennes de l’Annonciation transférée après Pâques | `ho` l. 739-743, `sm` l. 293-295, 376-384 | — | 1736 |
| `littleoffice.without-preces` | Petit Office : jamais de preces | `web/cgi-bin/horas/specials/preces.pl` l. 15-16 | — | 11323 |
| `mass.choices` | Jour à plusieurs messes : celle que DO montre d'abord | `Mi` l. 474-499, `hc` l. 1757-1760 | `massNumbersShown` | 207 |
| `mass.full-text` | « Full text » : la seule section `[Prelude]` est rendue, à la place de l'Ordo (vendredi et samedi saints) | `ordo` l. 35-53 | — | 62 |
| `mass.ordinary-dominus-vobiscum` | Règle « LectioL » (leçons avant la collecte) : Dominus vobiscum de l'Ordo omis, le propre a le sien | `pr` l. 1229-1235 | — | 291 |
| `mass.ordinary-gloria-patri` | Gloria Patri du psaume du Lavabo omis, au temps de la Passion et aux défunts | `pr` l. 64-83, 836-855 | — | 392 |
| `mass.ordinary-prayer-for-peace-by-rule` | Jeudi saint au soir : prière pour la paix omise par la règle « no Qui Dixisti ». Aux défunts, une rubrique de l'Ordo le dit : règle à part, hors de ce tableau | `pr` l. 64-83, 1207 | — | 31 |
| `mass.ordinary-solemn-form` | Jeudi saint : forme de la messe solennelle | `ordo` l. 18-19 | — | 31 |
| `mass.post-missam` | `[Post Missam]` rendue après l'Ordo : Jeudi saint | `ordo` l. 55-66 | — | 31 |
| `mass.prelude` | `[Prelude]` rendue avant l'Ordo : Chandeleur, Cendres, Rameaux, messe chrismale | `ordo` l. 41-53 | — | 124 |
| `matins.blessing-of-basilica` | Matines de la dédicace d'une basilique, 9 et 18 novembre : la deuxième bénédiction reste « Divínum auxílium », sans nommer de saint | `sm` l. 486 | — | 58 |
| `matins.gospel-blessing-on-rogation-monday` | Lundi des Rogations : « Evangélica léctio » avant trois leçons de l'Écriture. Les autres féries sans homélie prennent la série du jour : n. 208 et 222b ([office.md](office.md), 5.4) | `sm` l. 618-623 | — | 8 |
| `matins.lesson-of-month` | Matines de la Vierge le samedi : la troisième leçon est celle du mois, à `Commune/C10` (« Special Lectio 3 »). Le Code ne règle pas les leçons de cet office | `sm` l. 722-727, 1078-1083 | — | 364 |
| `matins.paschal-first-antiphon` | Matines d'une fête à antiennes propres, en semaine, du lundi après l'octave de Pâques à la vigile de la Pentecôte : la première de chaque nocturne sert à tous ses psaumes | `sm` l. 1667-1680 | — | 96 |
| `matins.scripture-of-apostle` | 11 mai, Ss. Philippe et Jacques : les leçons de l'Écriture du jour, si elle est de l'épître de S. Jacques, à la place de celles que la fête écrit (« StJamesRule= »). Le Code garde les leçons « proper or specially assigned » : CR n. 221a, à vérifier ([office.md](office.md), 5.5) | `sm` l. 905-913, 1916-1921 | — | 6 |
| `matins.second-lesson-alone` | 25 janvier et 24 octobre : la deuxième leçon seule. Ailleurs, elle réunit les anciennes deuxième et troisième ; ces deux offices n'ont pas de troisième | `sm` l. 1051-1056, 1946-1960 | — | 53 |
| `matins.versicle-of-ascensiontide` | De l'Ascension à la vigile de la Pentecôte, nocturne unique : l'un des trois versets de la fête, selon le jour de la semaine. Le Code demande celui du psautier pascal : VAR n. 29a et 32, CR n. 166c, 169a et 171a, selon l'office ([office.md](office.md), 5.3) | `sm` l. 376-380 | — | 262 |
| `matins.versicle-of-christmastide` | Du 2 au 12 janvier, nocturne unique, à tout office sans antiennes propres : le verset de Noël ou de l'Épiphanie, selon le jour de la semaine. Le Code demande celui du psautier : VAR n. 22a et 23a aux féries, CR n. 169a au samedi de la Vierge ([office.md](office.md), 5.3) | `sm` l. 264-283, 429-433 | — | 252 |
| `matins.weekday-blessings-on-carmel-saturday` | 16 juillet, un samedi : absolution et bénédictions du jour de la semaine, et non celles de la Vierge, que n. 209 donne à cet office ([office.md](office.md), 5.4) | `sm` l. 567, 652-657 | — | 5 |
| `occurrence.advent-vigil-mass` | Messe : une vigile gagne en Avent, hors Quatre-Temps | `hc` l. 508-511 | — | 0 |
| `occurrence.c2-pre-1960-octaves` | Règle des octaves d'avant 1960. Jamais notée : `c1` la couvre | `hc` l. 366-371 | — | 0 |
| `occurrence.epiphany-octave-day-lowered` | Jour dans l'octave de l'Épiphanie (5.6) sous `Epi1-0` : nombre ramené à 2.9 | `hc` l. 470-473 | — | 0 |
| `officestring.advent-feria-christmas-eve` | Férie de l'Avent un 24 décembre : rang 2.1 porté à 4.9, comme du 17 au 23 | `SS` l. 877-879 | — | 22 |
| `oration.two-conclusions` | Mémoire de la Chaire de S. Pierre, qui contient S. Paul : la seconde oraison garde sa conclusion, et celle de la première se dit à la fin. Contre les n. 110 et 249 : question au propriétaire (`office.md`, 8.3). Premier jour après 2050 : 22 février 2060 | `or` l. 620-624, 644-646 | — | 0 |
| `precedence.mass-variants` | Formulaire propre de chaque messe d'un jour (fichiers `m1` à `m3`) : Jeudi saint, Défunts, Noël | `hc` l. 1757-1760 | — | 93 |
| `prime.commemorated-verse` | Répons bref de Prime : `Doxology=` se lit aussi dans la règle de la fête commémorée ; le Code dit : jamais (n. 244). Sans effet de 1900 à 2100 (`docs/office.md`, section 9) | `web/cgi-bin/horas/specials/specprima.pl` l. 118-138 | — | 0 |
| `prime.martyrology-easter` | Dimanche de Pâques : la Résurrection est annoncée avant les éloges du lendemain | `web/cgi-bin/horas/specials/specprima.pl` l. 149-156, 210 | — | 31 |
| `prime.martyrology-leap-day` | 23 février bissextile : le martyrologe du 24 n’a que sa date et sa lune, sans éloge ; les *Variationes* du Martyrologe, n. 20, en prescrivent un | `web/cgi-bin/horas/specials/specprima.pl` l. 238-239, 291 | — | 8 |
| `prime.martyrology-moon` | Jour de la lune et année après la date ; mots pris dans le code de DO | `web/cgi-bin/horas/specials/specprima.pl` l. 167-187, 701-730, 738-744, 746-788, 799-817 | — | 11230 |
| `prime.martyrology-movable-announcement` | La fête mobile du lendemain est annoncée avant les éloges | `web/cgi-bin/horas/specials/specprima.pl` l. 149-156, 210 | — | 558 |
| `prime.martyrology-of-the-dead` | Office des défunts : leur Commémoration est annoncée avant les éloges du lendemain | `web/cgi-bin/horas/specials/specprima.pl` l. 152-155, 210 | — | 31 |
| `prime.martyrology-of-the-next-day` | Prime dit le martyrologe du lendemain ; omis au triduum | `web/cgi-bin/horas/specials/specprima.pl` l. 158-159 | — | 11230 |
| `psalmody.benedicamus-alleluia` | *Benedicámus Dómino* avec « allelúja, allelúja » : Laudes et Vêpres de l'octave de Pâques, Vêpres de la veille de la Septuagésime | `hs` l. 160-179, `ho` l. 214-222 | — | 248 |
| `psalmody.holy-week-alleluia-kept` | Semaine sainte : « Allelúja » d'une antienne gardé (option `do`). Aucun texte ne l'a | `horas/webdia.pl` l. 683-684 | `holyWeekAntiphonAlleluia` | 0 |
| `psalmody.laus-tibi` | « Laus tibi, Dómine » à la place d'« Allelúja » au début des heures, des Complies de la veille de la Septuagésime au Mercredi saint | `hs` l. 64-85, `ho` l. 214-222 | — | 1891 |
| `psalmody.passiontide-invitatory-without-gloria` | Invitatoire sans Glória Patri à l'office du temps de la Passion | `hs` l. 103-108, `sm` l. 106-116 | — | 330 |
| `sanctoral.leap-year-matthias-guard` | Année bissextile, 22 et 23 février : la vigile de S. Matthias n'est pas dite deux fois | `hc` l. 233-237 | — | 0 |
| `sanctoral.lent-octave-removed` | Jour d'octave en Carême : ôté, la mémoire suivante prend sa place | `hc` l. 253-267 | — | 0 |
| `temporal.substitution` | Fichier du temporal de 1960 : une ligne de `Generale.txt` remplace un fichier par un autre | `hc` l. 146-156, `Tabulae/Tempora/Generale.txt` | — | 775 |
| `texts.non-rubrica-1960` | Lecture d'une variante « non rubrica 1960 » (vigile de l'Ascension) | `SS` l. 255-303 | `nonRubrica1960Condition` | 31 |
| `transfer.t17-mission-sunday` | Dimanche des Missions un 20 octobre : `Commune/Propaganda` à la place du sanctoral, dit en mémoire | `Transfer/f.txt` l. 22 | `missionSundayCollect` | 4 ; 0 |
| `transfer.t8-carmel-on-saturday` | 16 juillet un samedi : office de la Vierge le samedi, avec la mémoire du jour (`07-16sab`) | `Transfer/b.txt` l. 19 | `carmelOnSaturday` | 5 |
| `transfer.t9-octave-day-placeholder` | 2 novembre un dimanche : DO y met `11-02oct`, que l'occurrence ôte ; le moteur ôte l'office du jour (même effet) | `Transfer/e.txt` l. 34, `hc` l. 376 | — | 4 |
| `vespers.sunday-after-ascension-versicle` | Vêpres du dimanche après l'Ascension, premières et secondes : le verset des Laudes de la fête, et non celui de ses Vêpres | `sp` l. 582-627 | — | 60 |

La liste, les lignes et les décisions sont tenues égales au catalogue par
`tools/reference/test/liturgy/do-only-rules-files.test.ts` ; les phrases et les jours ne le sont pas.

### Lecture de la [Rule] par l'office (lot L3 de la phase 5)

L'office de DO se règle par des mots de la [Rule], cherchés par des expressions sans ancre. Le moteur les lit par les
mêmes motifs (`docs/office.md`, section 11). Ces lectures tiennent à DO seul : aucun numéro du Code ne les appuie, et
aucune rubrique n'est tranchée ici. Elles n'entrent pas dans le tableau précédent : lire une règle ne note aucune
étape d'explication. Jours : ceux de 2020-2050 où la ligne est dans une règle lue, comptés le 24 décembre 2026 sur la
base publique par un script jetable (mêmes nombres sous `divinum-officium` et sous `current`). Leur effet sur l'heure
composée se mesurera avec les lots qui la composent : **pas testé** ici.

| Lecture | Effet chez DO | Lignes de DO | Jours |
|---|---|---|---|
| `Omit …` nomme une partie par le début de son titre, sans la casse | « Conclusion » omet `#Conclusio` (triduum) | `sp` l. 89 | 93 |
| `Omit ad Matutinum` se cherche dans toute la règle | borne à Matines chaque ligne `Omit`, pas la sienne seule. Une seule règle le porte (6 janvier), avec une seule ligne `Omit` | `sp` l. 95 | 31 |
| `Omit … Commemoratio` demande un autre mot entre les deux | « Omit Commemoratio » n'arrêterait pas les mémoires ; aucune règle ne l'écrit | `or` l. 248 | 0 |
| « Limit … Oratio » se cherche de deux façons | sans la casse pour l'oraison, avec sa casse pour Prime et Complies. `isLimited` suit la première ; une autre casse va dans les lignes inconnues, et aucune règle n'en a une | `or` l. 159 ; `sp` l. 260 | 0 |
| Mots cherchés avec leur casse : `Quorum Festum`, `Special Lectio`, `no Te Deum`, `Omit ad Matutinum`, `ex C9`, `C4`, `C5` | une autre casse n'est pas lue ; aucune règle n'en a une autre | `sm` l. 481, 1078, 1515 ; `sp` l. 95, 302, 539 | 0 |
| « nor commemoratio » (29 juin, `Sancti/06-29`) | faute de frappe supposée, non lue : la mémoire du dimanche reste (4 jours) | `or` l. 399, 510, 661 | 31 |
| « Psalm5Vespera=116 » (25 janvier, `Sancti/01-25`, lu comme commun de `01-25r`) | faute de frappe supposée, non lue : ce commun ne donne pas de cinquième psaume | `ps` l. 583, 585 | 27 |
| « Lectiones ex Commune 1 loco », sans « in » (22 novembre) | la ligne compte, pas sa série : section simple du commun du jour | `sm` l. 968, 980 | 26 |
| Condition collée à la fin d'une ligne : « Limit Benedictiones Oratio(rubrica 1955 aut rubrica 196) » | inerte : une condition ne s'évalue qu'en tête de ligne (Samedi saint) | `SS`, `process_conditional_lines` | 31 |
| `Laudes Litania` dans la règle d'un saint | ôtée hors du 25 du mois ; `Sancti/04-25` est le seul saint qui la porte, et il ne gagne que ce jour-là | `sp` l. 351 | 0 |
| `StJamesRule=` | livres d'un apôtre : le début de l'épître ne se lit pas deux jours de suite, et l'Écriture du jour passe avant les leçons de la fête (lot L13 ; `docs/office.md`, 5.5) | `sm` l. 905-913, 1892-1942 | 89 (gagnant) |
| `Initia cum Responsory` | report du début d'un livre, avec ses répons : reconnu, **pas porté**. Un seul report joue en 1960, le 12 janvier avant un dimanche 13 ; le moteur le connaît sans ce mot (`january12Scripture`) | `sm` l. 1878 | 9 (gagnant) |

### Écarts voulus avec DO à l'office

Là où le Code des rubriques est explicite, le moteur le suit, et non DO (politique du propriétaire, 4 décembre 2026).
Un écart de l'office (phase 5) s'écrit ici dès qu'il est codé. Il lui faut ensuite une entrée au registre, puis la
réponse du propriétaire ; sans entrée, il vaut aussi sous la politique de fidélité. Les trois ci-dessous ont la leur
(lot L7, 25 décembre 2026, `provisional`) : sous « divinum-officium », le moteur fait comme DO.

| Écart | DO | Moteur | Règle | Effet |
|---|---|---|---|---|
| « Allelúja » d'une antienne, des Ires Vêpres des Rameaux au Vendredi saint | Gardé : `webdia.pl` l. 683-684 compare `Quad6-[0-5]` à un nom de semaine sans jour, « Quad6 » | Ôté des antiennes seules (`findAlleluiaOmission`) | CR n. 195, « from Septuagesima to Holy Saturday » (à vérifier) | Aucun : le mot n'est dans aucun texte de `Tempora/Quad6…` (test avec la base), ni dans aucune heure de DO de cette semaine en 2026 (`holyWeekAntiphonAlleluia`) |
| Vêpres entre deux jours de même classe | `hc` l. 1213-1254, 1270-1274 : à classe égale, un rang plus haut ou « Festum Domini » donne les Vêpres du suivant | Vêpres du jour qui précède, avec la mémoire du suivant sauf même Personne divine | CR n. 105, 112a, 112b (à vérifier) | Un soir en 2020-2050 : 1er juillet 2038, Précieux Sang puis Sacré-Cœur (`sameClassConcurrence`) |
| Fête de IIe classe, puis fête de Ire classe | `hc` l. 1400-1411, `or` l. 259 : mémoire du jour annoncée, jamais dite | Rien du jour | CR n. 106, 108, 111a ; CONC n. 3 (à vérifier) | Aucun en 2020-2050 ; 31 mai 2051 et 2056, une ligne d'annonce (`secondClassFeastBeforeFirstClass`) |

Deux points à demander avec `holyWeekAntiphonAlleluia` ([ADR 0010](decisions/0010-moteur-de-l-office-divin.md), section
10, point 19) : le Samedi saint est-il compris ?
Et les textes qui ne sont pas des antiennes ? Le moteur suit DO dans les deux cas : rien n'est ôté.

### Petit Office de la Sainte Vierge (lot L16 de la phase 5)

Un livre à part, avec son oracle (`liturgie:oracle -- --hours --votive C12`) et sa comparaison
(`liturgie:heures -- --votive C12`) : office choisi, étiquettes, lignes de chaque section, texte affiché. Politique de fidélité.
DO ne donne pas de rubrique pour ce livre, et aucune n'a été trouvée : l'égalité prouve la copie, pas la règle.

| Mesure | Heures | Égales |
|---|---|---|
| Commande du dépôt, 29 décembre 2026 : 2024, 2026, 2028, 2035, 2038 | 14 616 | 14 616 |

Ses deux décisions n'ont qu'une option, celle de DO : rien à mesurer entre deux options (jours où elles se posent :
[office.md](office.md), section 12). Une troisième, `aprilRogationLitanies`, est celle de l'office du jour. Son effet au Petit
Office, deux Laudes en 2020-2050 (30 avril 2035 et 2046), n'est pas dans le tableau d'impact du registre, qui ne compte que l'office du jour.

## Contrôles en place

| Contrôle | Où | Ce qu'il vérifie |
|---|---|---|
| `npm run contenu:comparer -- --check` | `tools/reference`, CI (job « Contenu ») | Aucun écart non classé, aucun classement périmé, chaque nombre et la liste des textes marqués non comparés égaux à `expected-counts.json` (code 1) ; sortie de Perl complète et diagnostics à 0 (code 2). Vérifié en local ; en CI : vert à la PR de la phase 1 (`noasman971/vigilia#2`, même empreinte de base sous Linux) et à la PR 2 (`noasman971/vigilia#4`), **rapporté** par les sessions des merges, non revérifié ici (hors ligne) |
| `npm run liturgie:comparer -- --check` | `tools/reference`, CI (job « Liturgie ») | Oracle complet, du commit épinglé, sans diagnostic ; aucun écart non classé ni sans décision ; table `temporal_substitutions` égale aux lignes 1960 de `Generale.txt` lues par l'oracle (depuis le lot P06) ; nombres et empreintes de l'oracle égaux à `liturgy-expected-counts.json` (code 1). Vérifié en local ; en CI : vert à la PR 2 (`noasman971/vigilia#4`), mêmes nombres que sous Windows, **rapporté** par la session du merge, non revérifié ici (hors ligne) |
| `npm run liturgie:comparer -- --hours --check` | `tools/reference`, en local (oracle des heures et base exigés) | Office de chaque heure de 2026 égal à celui de DO : gagnant, rang, côté, commun, férie, schéma de Laudes (lot L6 de la phase 5, 48 clés) ; couleur, semaine, semaine du mois, Écriture à Matines, autre office de la concurrence à Vêpres et à Complies, mémoires à Laudes et à Vêpres (lot L7, 29 clés) ; chaque partie des huit heures, oraison et mémoires comprises (lots L8 à L14, 63 clés), et ces heures entières, étiquettes, lignes et texte affiché (16 clés ; 156 en tout), l'office choisi par le moteur ; Laudes égales dans les deux oracles ; nombres et empreintes égaux à `hours-expected-counts.json` (code 1) |
| `npm run liturgie:heures -- --votive C12` | `tools/reference`, en local (oracle du Petit Office et base exigés) | Petit Office de 2024, 2026, 2028, 2035 et 2038, les huit heures : office choisi et textes égaux à ceux de Divinum Officium (lot L16 de la phase 5) : 14 616 heures sur 14 616 (code 1 sinon) |
| `npm run contenu:non-regression` | `tools/reference`, en local | Deux bases comparées texte par texte ; tout texte retiré expliqué par une règle |
| `npm run test:oracle` | `tools/reference/test-oracle/`, en local (Perl et copie exigés ; base publique pour l'ordinaire et les psaumes) | 341 tests, vingt-cinq fichiers (recomptés le 29 décembre 2026, au lot L16). L'oracle sur quelques dates de 2020 (branches de l'Ordo, parties ajoutées) ; les deux lectures de `Tabulae/Tempora/Generale.txt` (constructeur, oracle) égales à `get_from_directorium` de Divinum Officium, sur un fichier factice et sur la copie (depuis la relecture du lot P06 : le contrôle croisé de `liturgie:comparer` ne vérifie que leur accord) ; ordinaire de la messe (phase 3) : sur 28 messes types de 2026, le texte que Divinum Officium affiche (`resolve_refs`) égal à la référence de la clé `missa.ordinary.text` et aux morceaux de `composeOrdinary` ; lignes de Perl citées pour les mots en « commemoratio » de `docs/office.md`, 11.4 (lot L3 de la phase 5) ; oracle des heures (lot L2 de la phase 5) : une heure seule ou en série, dates limites, ordre des parties (`hours-isolation`, `hours-edge-dates`, `hours-template`) ; psaumes et prières de l'office (lot L5 de la phase 5, `office-psalms.test.ts`, 6 tests) : du 24 janvier au 23 février 2026, au triduum, à Pâques et le 2 novembre, chaque psaume, chaque appel et chaque section affichée ; petites heures et Complies (lot L9, `office-minor-hours.test.ts`, 8 tests) : hymne, psaumes et antiennes, capitule, répons bref, verset, cantique, antienne de la Vierge, aux jours où une règle les change, lus par la table de fournisseurs du moteur ; lignes de Perl que citent leurs règles (`minor-hour-rule-citations.test.ts`, 22 tests) ; Laudes et Vêpres (lot L10, `office-lauds-vespers.test.ts`, 11 tests) : chaque partie, puis l'heure entière, oraison et mémoires comprises, l'office choisi par le moteur, 44 jours, dont un écart connu (25 février 2095, `docs/office.md`, 4.2) ; lignes de Perl que citent les règles de ces deux heures (`lauds-vespers-rule-citations.test.ts`, 21 tests), années où Divinum Officium reprend une antienne d'avant le Carême (`omitted-antiphon-years.test.ts`, 4 tests) ; Prime (lot L14, `office-prime.test.ts`, 21 tests) : capitule, répons bref et verset, leçon brève, martyrologe, 60 jours, puis l'heure entière ; martyrologe aussi sans réduire les lignes vides ; la lune, son nom et l'année, chaque jour de 1583 à 4099, demandés au Perl de Divinum Officium ; lignes de Perl que citent ses règles (`prime-rule-citations.test.ts`, 13 tests) ; Matines (lots L12 et L13, `office-matins.test.ts`, 11 tests) : invitatoire, hymne, psaumes, antiennes et versets, absolutions, bénédictions, leçons, répons, *Te Deum* et script des trois sections, aux jours où une règle les change, puis le texte affiché de Matines entières, l'office pris dans l'oracle, et l'explication de chaque leçon, égale au livre lu ; lignes de Perl que citent les règles du lot L13 (`matins-rule-citations.test.ts`, 29 tests) ; assemblage d'une heure (lot L8, `office-hour-script.test.ts`, 8 tests) : ordre, étiquettes, lignes fixes, heures écrites en entier, exemple du contrat des fournisseurs ; oraison, mémoires, conclusions et litanies (lot L11, `office-orations.test.ts`, 14 tests), et les lignes de Perl que citent leurs règles (`oration-rule-citations.test.ts`, 16 tests) ; les huit heures entières (`office-whole-hours.test.ts`, 10 tests) : 34 jours, étiquettes, lignes et texte affiché, l'office et les mémoires choisis par le moteur, sections vides des deux côtés comptées. Toute la plage 2020-2050 : `npm run liturgie:heures`. Petit Office (lot L16) : son oracle (`little-office.test.ts`, 32 tests), ses heures entières, moteur face à Divinum Officium (`little-office-whole-hours.test.ts`, 9 tests), et les lignes de Perl que citent ses règles (`little-office-rule-citations.test.ts`, 14 tests) |
| `npm run test:contenu` | `packages/content-builder/test-content/` | 18 tests. Six gabarits des heures, une seule fois, égaux aux fichiers octet pour octet ; 25 remplacements du temporal, de `do-latin`, chaque fichier lu présent dans les deux domaines ; 36 667 textes latins, 471 dépendant du jour, 280 valeurs de `month_day` ; aucun texte non publiable ; titres du calendrier déclenchés seulement s'ils sont notés ; renvois gardés (lignes `@` et renvois après une condition) seulement dans les textes dépendant du jour, cible dans la base sauf 12 vers `SanctiM/` et 22 résolus par `getrefs` (10 `Octava`, 12 `…:Oratio`) ; les 12 ôtés par les conditions de 1960, `feria` 1 à 7 ; messe du 7 octobre ; aucun renvoi cassé dans les fêtes du calendrier ; liste figée des 26 textes à renvoi de domaine écrit et des 138 sections à héritage de domaine (« @Parent:Section » seule, autre texte pour la messe) ; parenthèses échappées de `Quad6-6 [Prelude]` |
| `npm run test:contenu` | `packages/content-reader/test-content/` | 16 tests. Lecture de la base par le moteur (lot P05 de la phase 2) : 25 remplacements du temporal, ceux de la table (lot P06) ; instantané du calendrier égal, fichier par fichier, à des requêtes directes (sections du motif et variantes dans leur ordre, condition, texte, drapeau ; noms de sections triés, sans doublon) ; 336 fêtes fixes ; 6 131 variantes d'en-tête du calendrier général ; `findVariants` égal à la base sur quatre fichiers ; durée de `readCalendarData` affichée |
| `npm run test:contenu` | `packages/liturgy-cli/test-content/` | Suite de 1960 des six gabarits des heures, lignes vides comprises (lot L0 de la phase 5, `hour-templates.test.ts`) ; mots de la [Rule] que lit l'office (lot L3 de la phase 5, `office-rules.test.ts`) : aucune ligne inconnue en 2020-2050, un exemple pour chaque ligne des tableaux 11.1 à 11.4 de `docs/office.md` ; psaumes de l'office (lot L5, `office-psalms.test.ts`) : aucun caractère perdu, chaque psaume coupé redonné par ses parts, chaque référence et chaque appel lus, 31 janvier 2026 ; petites heures (lot L9, `office-minor-hours.test.ts`) : sections que le moteur ne lit pas, absentes du calendrier général, et tableau du psautier complet ; les huit heures de chaque jour de 2026, de la date au texte, entières et sans absence, et leurs mémoires dites les jours où l'office en a (`compute-hour.test.ts`) ; jours à part (lot L15, `special-days.test.ts`) : un exemple par genre de jour, aux huit heures, et ce qu'un jour prend à un autre d'après les *Variationes* ; jours où elles consultent chacune des sept décisions de leurs textes, et un exemple par option (`hour-decision-days.test.ts`) ; Petit Office (lot L16, `little-office.test.ts`, 53 tests) : jours des deux questions du registre, 2020-2050 ; chaque formulaire et ses bornes, psaumes, *Te Deum* et oraisons, chaque heure de chaque jour de 2026 sans texte absent ni texte de l'office du jour ; commande `hour` (lot L17, `hour-command.test.ts`) ; office des Vêpres (lot L6, `hour-office.test.ts`) : 25 soirs particuliers, dont 3 hors de 2020-2050, second calcul par classes sur 2020-2050 et sur une année de chaque type, phrases de l'explication ; jours où le moteur consulte chaque point de décision du calendrier (lots P09 et P10), des commémoraisons (lot P11 ; répartition des mémoires de Laudes égale à l'oracle ; égalité de n. 91 du 14 avril 2079), du plan de la messe (lot P12) et de la couleur (lot P14, `color-days.test.ts`), égaux à `appliesOn` ; exemples du plan de la messe (couronnement des 18 et 19 mai 2023, Credo des 26 et 28 décembre et du 10 août, 9 mars 2049, messes de Noël) ; 62 messes « Full text » sans aucune clé de l'Ordo ; composition des propres (lot P13, `compose-mass.test.ts`) : chaque messe de 2026 composée sous les deux politiques, sans exception ni marque « manquant », jours de `nonRubrica1960Condition` et de `secretPostcommunionCommemorations`, les quatre 10 mai de DO hors de 2020-2050 ; parties ajoutées (`added-parts.test.ts`) : les 217 messes de 2020-2050 qui ont `[Prelude]` ou `[Post Missam]`, longueur et empreinte de chaque texte relevées dans l'oracle ; ordinaire de la messe au fil (phase 3, `ordinary.test.ts`) : titres, crochets et appels de l'Ordo connus du moteur, toutes les messes de 2020-2050 sans texte absent ni appel oublié, nombre de chaque omission, jours types ; exemples des décisions de rubriques (lot P15, `rubric-decisions.test.ts`) : 34 exemples de 33 entrées de la phase 2 à deux options ou plus (désaccords, affichages, entrées latentes), une fois par option, valeurs de `do` lues dans l'oracle (sauf `massNumbersShown` et `coronationOnMissionSunday`, sans clé ou sous des réglages que l'oracle n'a pas), et `lordsFeastsList` jamais consultée en 2020-2050 ; invariant du tableau n. 91 sur 69 types d'année, écarts attribués aux décisions ; tableau d'occurrence de 1960 (transcription à vérifier) face aux gagnants de DO ; fichiers spéciaux ; cas limites de l'ADR 0008, section 10.3 (lot P16, `edge-cases.test.ts` : chaque date du tableau et chaque jour de ses lignes « chaque année » ou comptées, 301 cas pour 300 jours ; valeurs de DO notées en dur, relevées le 11 décembre 2026 dans l'oracle du commit `12159e7`, sous la forme de la clé de la comparaison (`comparable-day.ts` : fichiers normalisés, couleurs ramenées, mémoires sous leur identifiant de `commemoration-key.ts`), pas telles que DO les écrit ; issue de la lecture écrite (`written-rubrics`) quand elle s'en écarte, attribuée à une décision, et la même sous `current` tant que le registre ne règle pas autrement une décision consultée ce jour-là ; rangs du Triduum et des féries du 17 au 23 décembre, semaine `093`, `11-02oct` sans effet) ; ligne de commande (lot P16, `command-line.test.ts`) : chaque jour de 2026, en-tête entier de 10 messes et de 5 offices, blocs des décisions ; Gloria et Credo jamais dits « omis » les 3 et 4 avril 2026 |
| `npm run verifier-droits` | `packages/content-builder/src/verify-rights.ts` | Droits, pas fidélité |

Les brouillons du prototype (`.cache/brouillons/dump.pl`, `cmp.py`), non versionnés, ont servi de
point de départ. L'outil les remplace.

## À venir

- Rubriques : réponses du propriétaire, point par point. Chacune déplace des écarts attribués ;
  procédure au registre, « Modifier ce registre ».
- Office (phase 5) : l'office de chaque heure, ses mémoires, et les huit heures entières sont égaux à DO chaque jour de
  2020-2050, sous la politique de fidélité (`tools/reference/README.md`, « Heures entières ») ; sous les réglages courants,
  25 heures ont un autre texte, chacune par une décision du registre ([office.md](office.md), début). Le Petit Office a sa
  comparaison à part (plus haut). Restent les autres votifs et les propres locaux.
- Renvois gardés (variante, conditions, commun pascal, repli entre domaines, renvois de domaine,
  lignes échappées « ~ », renvois relatifs après une condition) : appliqués pour la messe et comparés
  avec un jour donné (lot P13, propres) ; pour l'office, avec `getrefs` selon l'heure (phase 5) : comparés dans les huit
  heures.
- Contrôle humain d'un échantillon face à un missel et un bréviaire de 1962 désignés par le propriétaire.
