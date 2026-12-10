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

## Mesure du 4 décembre 2026

- Commit de Divinum Officium `12159e7156102b5c1aad29c612beab281ea96ec5`, version « Rubrics 1960 -
  1960 ».
- Commit de Vigilia : `2efb094da163b53543a4113f662e9ef2ced0b469+modified` (valeur `vigilia_commit` de
  la base) : le `main` de la phase 0, plus les changements de la branche `feature/phase-1-contenu-latin`,
  pas encore committés au moment de la mesure.
- Base `content/build/public.sqlite`, schéma 1, empreinte du contenu
  `sha256:1f7470f629c3f04b4d781abce40f2c9c25533036466576c0800d4062562e8a36` (après les renvois gardés,
  les deux règles de `getrefs` et le développement des cibles hors de la base, plus bas). Cette
  empreinte ne dépend pas du commit : une autre construction des mêmes entrées la redonne.
- Perl 5.38.2 de Git pour Windows. Durée : 13,7 s, dont 12,5 s pour Perl. 3 282 fichiers, 36 904
  sections, 216 préambules. Diagnostics de Perl : 0 avertissement, 0 texte qui contenait déjà U+001F,
  erreur du moteur vide.
- Tous les nombres, et la liste des textes marqués, sont ceux de `tools/reference/expected-counts.json` :
  `--check` rend 0. Textes de Vigilia par statut (`vigiliaTextCounts`) : 36 661 au total, dont 35 dans
  les clés `reported-missing-by-reference` et 44 dans les clés `unresolved-by-reference` ; 354 dans les
  clés dépendant du jour (une clé peut avoir plusieurs variantes).

| Périmètre | Identiques / comparables | dont sous condition | Différents | Dépendant du jour | Introuvables pour DO | Renvois non résolus par DO | Exclus | Absents de DO |
|---|---|---|---|---|---|---|---|---|
| Ordinaire de la messe (`missa/Ordo`) | 106 / 106 | 0 | 0 | 3 | 0 | 0 | 6 | 0 |
| Prières communes de l'office (`Psalterium/Common`) | 266 / 266 | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| Psautier (reste de `Psalterium`) | 823 / 823 | 0 | 0 | 66 | 0 | 0 | 2 | 2 |
| Martyrologe | 3 995 / 3 995 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| Propres et communs | 30 984 / 30 987 | 25 | 3 | 220 | 35 | 44 | 312 | 26 |
| Appendice | 23 / 23 | 0 | 0 | 11 | 0 | 0 | 0 | 0 |
| **Total** | **36 197 / 36 200** | 25 | **3** | 305 | 35 | 44 | 320 | 28 |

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
- Identiques à l'octet : 35 831. Les 366 autres identiques (363 du martyrologe, 2 communs, 1 de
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
  n'a pas de marque, aucun contrôle automatique ne le verrait.
- 35 introuvables : Divinum Officium écrit « Fichier:Section is missing! », car il ne cherche la cible
  que dans son domaine. Notre construction, elle, essaie aussi l'autre domaine (repli messe ↔ office,
  `findInclusionTarget` dans `divinum-officium-corpus.ts`) : 26 de ces textes sont remplis ainsi
  (ex. `missa/Commune/Coronatio [Lectio7]` prend la leçon de `horas/Sancti/03-12`), 9 gardent la marque
  `⟦manquant …⟧`. Ce repli n'est pas comparé. Il reste à confronter à l'affichage de Divinum Officium
  en phase 2.

Mesures précédentes :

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
lecture des substitutions de renvoi (`@Fichier:Section:s/…/…/`), qui ne suivait pas Perl. Ils sont
corrigés dans `packages/content-builder/src/divinum-officium-corpus.ts`, avec des tests.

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
    Elles comptent dans les 36 197 identiques, et dans les 25 « identiques sous condition ». La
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
Après : 0. La base dit donc « dépend du jour » partout où Divinum Officium change. Elle ne dit pas
encore quel texte rendre : c'est la phase 2.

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
étaient `unresolved-by-reference`. Quels jours ces commémoraisons servent en 1960 : au moteur de la
phase 2, sans décision de rubriques ici.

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
0 `added`. C'est attendu. Pour vérifier
un prochain changement, prendre pour référence une copie de la base courante, faite avant lui
(`-- --reference <copie>`).

## Fichiers sans en-tête (psaumes, ordinaire de la messe)

- Divinum Officium les affiche à partir du fichier brut, lu par `do_read` (`horasscripts.pl`,
  `sub psalm` ; `missa/ordo.pl`, `sub getordinarium`), pas par `setupstring`. Lu dans le code au commit
  épinglé.
- `setupstring` change 56 préambules par rapport au fichier brut : 51 cantiques (`Psalm210` à
  `Psalm273`) et `Ordo`, `Ordo67`, `OrdoM`, `OrdoN`, `OrdoS`. Ce sont des fichiers à lignes
  conditionnelles.
- Chez nous, 211 préambules sur 211 sont, aux espaces près, le fichier brut ; 52 portent
  `is_day_dependent`. Comment Divinum Officium traite ces lignes conditionnelles à l'affichage : à
  établir en phase 2 (aucun appel à `vero` ni à `process_conditional_lines` trouvé dans ces deux
  fonctions). D'ici là, la phase 2 ne leur applique **pas** `processConditionalLines` : rejoué sur ces
  52 textes, il ôte des titres et des versets (relecture du 4 décembre ; ex. le titre de `Psalm223`).

## Ce que cela ne prouve pas

- La fidélité au **livre imprimé** de 1962 : missel et bréviaire de référence encore à désigner.
- Les 305 clés dépendant du jour, les 35 introuvables et les 44 renvois non résolus : non comparés.
- Le repli entre domaines (messe ↔ office) de nos renvois : Divinum Officium ne le fait pas au même
  endroit (35 « is missing! » ci-dessus).
- Le **commun pascal** : la comparaison appelle Divinum Officium sans jour, donc hors du temps pascal.
  Les textes concernés sont marqués « dépendant du jour » et gardent leur renvoi ; le remplacement de
  `C1`, `C2`, `C3` (et `C[123][abcd]*`) par leur forme en `p` est à faire par le moteur de la phase 2,
  avec la règle exacte de `get_loadtime_inclusion` ([modele-de-donnees.md](modele-de-donnees.md)).
- Les 25 identiques sous condition : comparés seulement dans le contexte sans jour de Divinum
  Officium, où leur condition est vraie.
- Les 26 clés masquées par une section propre conditionnelle : 24 sont comptées identiques (comparées
  sans jour, où leur condition est vraie), 1 est dépendant du jour, 1 est classée. Le défaut (pas de
  texte quand la condition est fausse) n'est pas vu par la comparaison (section précédente).
- Les renvois gardés vers un fichier hors de la base (12, `SanctiM/01-07`) et ceux que `getrefs`
  résout à l'affichage (22 : 10 `Octava` de Passau, 12 `…:Oratio`) : non comparés, comme tout texte
  dépendant du jour.
- Les 320 clés exclues par le tri : non comparées. La comparaison ne dit pas si le tri est juste.
- Que la section choisie un jour donné est la bonne : la comparaison est faite fichier par fichier,
  sans date.
- L'ordinaire de l'office au sens strict (`web/www/horas/Ordinarium/`) : ni dans la copie ni dans la
  base (phase 5).
- Le **français** : non comparé, et hors de la base publique.
- Le calendrier et la messe d'un jour donné : phase 2.

## Comparaison liturgique (calendrier et messe, phase 2)

Outil : `npm run liturgie:comparer` (`tools/reference`, section « Comparaison liturgique » de son
README ; ADR 0008, sections 8.3 à 8.9). Il compare, jour par jour de 2020 à 2050, ce que calcule le
moteur de Vigilia à ce que calcule Divinum Officium (oracle de `liturgie:oracle`), clé par clé : office
(gagnant, classe, commémoraisons de Laudes, couleur, temporal), chaque messe (gagnant, Gloria, Credo,
préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, couronnement, « Full text »,
commémoraisons, couleur) et 10 sections des propres. Deux passes : **fidélité** (politique
`divinum-officium` : chaque écart est classé dans `tools/reference/liturgy-classifications.json`) et
**réglages** (politique `current` : chaque écart propre à cette passe est attribué à une décision du
registre).

État au lot P02 (10 décembre 2026) :

- Aucune clé comparée : le moteur ne calcule encore rien (`comparedKeys` vide). Chaque lot du moteur
  active les siennes dans `tools/reference/liturgy-expected-counts.json`.
- Contrôle de l'oracle lui-même, actif : commémoraisons de Laudes égales à celles de la messe 1 sur
  11 273 jours sur 11 323 (**vérifié**). Les 50 autres : 26 Propagation et 23 grandes litanies,
  commémorées à la messe seulement ; 2049-03-09, où la messe de DO est celle de Ste Françoise
  Romaine et l'office celui de la férie (`massPrecedenceRanks`, registre des décisions).
- Garde « base au schéma 1 » (`pendingR1`) : 0. Elle ne servira qu'à un lot du moteur passé avant P06.
- Plateformes : nombres et empreintes mesurés sous Windows ; sous Linux (CI), **pas testé**. Jours
  dépendant de la plateforme : aucun noté. S'il en vient, chacun est expliqué ici.

## Contrôles en place

| Contrôle | Où | Ce qu'il vérifie |
|---|---|---|
| `npm run contenu:comparer -- --check` | `tools/reference`, CI (job « Contenu ») | Aucun écart non classé, aucun classement périmé, chaque nombre et la liste des textes marqués non comparés égaux à `expected-counts.json` (code 1) ; sortie de Perl complète et diagnostics à 0 (code 2). Vérifié en local ; **pas encore exécuté en CI** (Perl de `ubuntu-latest` supposé présent, nombres supposés les mêmes sous Linux) |
| `npm run liturgie:comparer -- --check` | `tools/reference`, CI (job « Liturgie ») | Oracle complet, du commit épinglé, sans diagnostic ; aucun écart non classé ni sans décision ; nombres et empreintes de l'oracle égaux à `liturgy-expected-counts.json` (code 1). Vérifié en local ; **pas encore exécuté en CI** |
| `npm run contenu:non-regression` | `tools/reference`, en local | Deux bases comparées texte par texte ; tout texte retiré expliqué par une règle |
| `npm run test:contenu` | `packages/content-builder/test-content/` | 12 tests. 36 661 textes latins, 304 dépendant du jour, 280 valeurs de `month_day` ; aucun texte non publiable ; titres du calendrier déclenchés seulement s'ils sont notés ; renvois gardés (lignes `@` et renvois après une condition) seulement dans les textes dépendant du jour, cible dans la base sauf 12 vers `SanctiM/` et 22 résolus par `getrefs` (10 `Octava`, 12 `…:Oratio`) ; les 12 ôtés par les conditions de 1960, `feria` 1 à 7 ; messe du 7 octobre ; aucun renvoi cassé dans les fêtes du calendrier |
| `npm run verifier-droits` | `packages/content-builder/src/verify-rights.ts` | Droits, pas fidélité |

Les brouillons du prototype (`.cache/brouillons/dump.pl`, `cmp.py`), non versionnés, ont servi de
point de départ. L'outil les remplace.

## À venir

- Phase 2 : calendrier et messe comparés jour par jour de **2020 à 2050** (voir [calendrier.md](calendrier.md)) :
  l'outil est en place (section « Comparaison liturgique »), les clés s'activent avec le moteur.
- Phase 2 : appliquer les renvois gardés (variante, conditions, commun pascal, repli entre domaines,
  renvois relatifs après une condition, `getrefs` selon l'heure) et comparer le résultat à Divinum
  Officium avec un jour donné.
- Contrôle humain d'un échantillon face à un missel et un bréviaire de 1962 désignés par le propriétaire.
