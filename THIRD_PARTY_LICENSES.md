# Licences des composants tiers

Le code de Vigilia est sous licence MPL-2.0 (fichier `LICENSE`). Ce fichier liste ce qui vient
d'ailleurs, avec sa licence.

État au 23 décembre 2026, fin de la phase 2 (lockfile `package-lock.json`). Les versions et les licences
des dépendances sont lues dans `node_modules/<paquet>/package.json`. La phase 2 n'ajoute aucune
dépendance externe. Contrôlé ce jour-là, par des scripts jetables : chaque fichier qui porte l'avis
de Divinum Officium est cité plus bas ; chaque dépendance directe a sa ligne, à la bonne version.

## Divinum Officium

- Dépôt : https://github.com/DivinumOfficium/divinum-officium
- Commit épinglé : `12159e7156102b5c1aad29c612beab281ea96ec5`, dans
  `packages/content-builder/divinum-officium.json`.
- Licence du dépôt : MIT, « Copyright (c) 2026 Divinum Officium » (fichier `LICENSE` au commit épinglé).

Ce que Vigilia en reprend :

| Élément | Où | Statut |
|---|---|---|
| Algorithme des conditions de rubriques, porté de `SetupString.pl` (Perl) | `packages/liturgy-engine/src/conditions.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Lecture d'un renvoi (`$InclusionRegex`, l. 305-312) et substitutions qu'il demande (`do_inclusion_substitutions`, l. 491-505), portées de `SetupString.pl` ; déplacées de `content-builder` dans le moteur en phase 2 (lot P03), sans changement | `packages/liturgy-engine/src/text/perl-substitution.ts` (`parseInclusion`, `INCLUSION_PATTERN`, `applyInclusionSubstitutions`, `selectLines`, `substituteLikePerl`, `translatePerlPattern`) | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Dates (lot P07), portées de `Date.pm` (`getweek` l. 18-78, `getadvent` l. 80-88, `leapyear` l. 107-120, `day_of_week` l. 122-146, `ydays_to_date` l. 148-165, `date_to_ydays` l. 166-173, `monthday` l. 192-250, `get_sday` l. 252-271), du nom du jour d'`occurrence` (`horascommon.pl`, l. 141 et 906) et de la lettre dominicale de `load_transfers` (`Directorium.pm`, l. 140-161). `geteaster` (l. 90-105) n'est **pas** porté : DO le dit tiré du module CPAN Date::Easter 1.22, dont la licence n'est pas vérifiée. Pâques est calculée par l'algorithme « anonyme » grégorien (1876), écrit pour Vigilia (`computeEasterDate`, MPL-2.0) ; `geteaster` ne sert que d'oracle, dans la copie | `packages/liturgy-engine/src/dates/` (`civil-date.ts`, `computus.ts`, `liturgical-week.ts`, `month-week.ts`, `sanctoral-day.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Calendrier (lot P09), porté de `SetupString.pl` (`setupstring` : variante gardée l. 334-347, titre pris dans [Officium] l. 845-849 ; `setupstring_layers` l. 551-576 ; `officestring` l. 860-917 ; `checklatinfile` l. 961-982), de `horascommon.pl` (`occurrence` : ligne de transfert l. 101-134, temporal l. 136-199, sanctoral l. 201-267 ; découpe de [Rank] l. 189 et 246) et de `Directorium.pm` (`transfered`, l. 233-290 : parcours de la table de l'année, l. 239-272). Les règles des transferts (`transfer-rules.ts`) sont écrites pour Vigilia (MPL-2.0) : elles reproduisent les tables `Tabulae/Transfer` sans les lire, et les tables ne servent que d'oracle | `packages/liturgy-engine/src/data/` (`office-header.ts`, `domain-fallback.ts`, `rank-line.ts`), `packages/liturgy-engine/src/calendar/` (`day-transfers.ts`, `office-string.ts`, `temporal.ts`, `sanctoral.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Occurrence, préséance et classe (lot P10), portées de `horascommon.pl` (`occurrence` : garde l. 239, retraits l. 364-405, office de la Vierge le samedi l. 423-443, octave de Noël et abaissements l. 457-473, gagnant l. 476-514 ; `extract_common` l. 1589-1633 ; `precedence` l. 1682-1870, jour même ; `rankname` l. 2039-2142, branches de 1960). Le tableau n. 91 (`precedence-table.ts`), les inversions latentes (`latent-inversions.ts`) et l'assemblage du jour (`compute-day.ts`) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/precedence/` (`occurrence-state.ts`, `lords-feast.ts`, `sanctoral-removal.ts`, `temporal-removal.ts`, `saturday-of-our-lady.ts`, `christmas-octave-sunday.ts`, `advent-lent-lowering.ts`, `winner.ts`, `occurrence.ts`, `precedence.ts`, `liturgical-class.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Commémoraisons (lot P11), portées de `horascommon.pl` (`occurrence` : liste des mémoires l. 516-548 et 655-777 ; `precedence` : retraits sur la mémoire retenue, l. 1682-1870 ; `climit1960` l. 1993-2018), d'`orationes.pl` (`oratio` l. 248-626 ; `getcommemoratio` l. 651-830 ; `vigilia_commemoratio` l. 833-889 ; titres de `getrefs` l. 954-1145) et de `missa/propers.pl` (`oratio` l. 249-344 ; `setcc`, `getcc`, `commemoratio` l. 379-509 ; `getcommemoratio` l. 511-569) ; `nooctnat` (`horascommon.pl` l. 2293-2297) et tri des clés à la façon de Perl, dans `commemoration.ts`. Les identifiants (`commemoration.ts`, ADR 0008, section 8.4), les candidates (`commemoration-candidate.ts`) et l'option écrite des grandes litanies (`greater-litanies.ts`) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/commemorations/` (`commemoration.ts`, `commemoration-order.ts`, `commemoration-sources.ts`, `embedded-commemorations.ts`, `laudes-commemorations.ts`, `mass-commemorations.ts`, `setcc-key.ts`), `packages/liturgy-engine/src/precedence/` (`commemoration-limit.ts`, `temporal-commemoration.ts`, `precedence.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Plan de la messe (lot P12), porté de `missa/propers.pl` (`specials` l. 43-48 ; `oratio`, couronnement, l. 249-255 ; `gloriflag` l. 922-940 ; `Credo` l. 983-1021 ; `prefatio` l. 1088-1135 ; `communicantes` l. 1161-1184 ; `hancigitur` l. 1186-1192 ; `CheckUltimaEv` l. 1212-1215 ; `itemissaest` l. 1244-1261 ; `Ultimaev` l. 1275-1311), de `missa/missa.pl` (`$missanumber` l. 98-99 ; `setmissanumber` l. 474-499), de `missa/ordo.pl` (l. 16-39), de `horascommon.pl` (`precedence` l. 1755-1781, 1852-1877 ; `extract_common` l. 1596-1610), de `SetupString.pl` (sujet `missa` des conditions, `%subjects` l. 18-39) et de `Directorium.pm` (`check_coronatio`, l. 295-299). Les options écrites des points de décision (renvoi du couronnement, Credo des fêtes listées, préfaces) et l'assemblage du plan (`computeMassDay`, rangs de l'office pour la messe) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/mass/` (`mass-formularies.ts`, `mass-condition-context.ts`, `gloria.ts`, `credo.ts`, `preface.ts`, `canon-inserts.ts`, `dismissal.ts`, `coronation.ts`, `mass-plan.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Composition des propres (lot P13), portée de `missa/propers.pl` (`translate_label` l. 145-154 ; `oratio` l. 161-375, dont les mémoires de chaque oraison, l. 286-344, et l'oraison du pape, l. 236-255 ; `commemoratio` l. 461-509 ; `getcommemoratio` l. 511-565 ; `delconclusio` l. 765-791 ; `replaceNdot` l. 793-812 ; `replaceNpb` l. 814-834 ; `getitem` l. 857-903 ; `LectionesTemporum` l. 943-975 ; `lectio`, `graduale`, `evangelium`, `prefatio`, `postcommunio`, l. 1033-1242 ; `norubr`, `norubr1` l. 1137-1159 ; `Flectamus` l. 1222-1225 ; `DominusVobiscum` l. 1229-1235), de `missa/ordo.pl` (ordre des sections, « Full text », l. 16-39 ; [Prelude] et [Post Missam], l. 41-66), de `horascommon.pl` (`papal_rule` l. 2350-2354, `papal_prayer` l. 2361-2392), de `SetupString.pl` (`%subjects` l. 18-39 ; `get_tempus_id` l. 165-217 ; `get_dayname_for_condition` l. 220-252 ; `vero` l. 255-303 ; `$InclusionRegex` l. 305-312 ; `setupstring_parse_file` l. 318-371 ; `get_loadtime_inclusion` l. 514-540 ; `setupstring_layers` l. 551-576 ; `setupstring`, renvois, l. 813-842 ; `officestring` l. 860-917) et de `LanguageTextTools.pm` (`prayer`, l. 152-167). L'assemblage (`compose-mass.ts`), l'option écrite `sub-unica` du dimanche des Missions et les options écrites des points de décision de la relecture (`same-as-collect`, `coronation-only`) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/text/` (`text-conditions.ts`, `kept-references.ts`, `text-resolution.ts`), `packages/liturgy-engine/src/mass/` (`mass-texts.ts`, `proper-items.ts`, `oration-names.ts`, `orations.ts`, `oration-commemorations.ts`, `mission-sunday-coronation.ts`, `ember-lessons.ts`, `holy-week.ts`, `added-parts.ts`, `compose-mass.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Couleur liturgique (lot P14), registre des décisions, explication, ligne de commande et mesure de performance (lots P08, P14, P16, P17) : écrits pour Vigilia (MPL-2.0), **aucun code de DO porté** | `packages/liturgy-engine/src/color/`, `src/rubric-decisions/`, `src/explanation/`, `packages/liturgy-cli/src/`, `tools/reference/src/liturgy/measure-*.ts`, `stripped-sources*` | MPL-2.0. Ligne donnée pour information. |
| Tableau d'occurrence de 1960 (`web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` et `.gif`), transcrit case par case pour un test (lot P10, réponse R3 du propriétaire du 4 décembre 2026) | `packages/liturgy-cli/test-content/occurrence-table-1960.ts` (données de test, jamais lues par le moteur ; provenance et empreintes en tête du fichier) | Fichiers du dépôt de DO, sous la licence MIT du dépôt (licence propre des images non vérifiée). Transcription « à vérifier ». |
| Lecture des fichiers et sémantique des renvois, portées de `SetupString.pl` (`get_loadtime_inclusion` ; domaine lu par la messe, `setupstring_layers` l. 570-573, pour les renvois de domaine ; les substitutions par le moteur, ligne précédente), et règles de `getrefs` (`web/cgi-bin/horas/specials/orationes.pl`, l. 966-974 : motif du renvoi ; l. 997-1002 : renvoi `Commemoratio` ou `Octava` résolu à l'affichage ; l. 994 et 1026-1135 : renvoi `…Oratio…` construit à l'affichage) | `packages/content-builder/src/divinum-officium-corpus.ts` (`isResolvedByGetrefs`, `isOratioBuiltByGetrefs`, extraits de `getrefs` cités en commentaire) | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Moteur Perl (`web/cgi-bin/DivinumOfficium/`), appelé sans être recopié | `tools/reference/perl/dump-sections.pl` (code de Vigilia, MPL-2.0) le charge depuis `.cache/divinum-officium` | Code sous MIT, lu dans la copie. L'avis est rappelé en tête du script. |
| Scripts d'affichage (`web/cgi-bin/horas/`, `web/cgi-bin/missa/`), récupérés dans la copie | `.cache/divinum-officium` seulement, jamais versionnés | Code sous MIT. Lus pour savoir comment Divinum Officium affiche psaumes et ordinaire (`do_read`) et résout les renvois de commémoraison (`getrefs`, ligne précédente) ; appelés seulement par l'oracle (ligne suivante) ; seul l'extrait de `getrefs` est cité. `tools/reference/src/raw-preamble-check.ts` reproduit seulement la lecture d'un fichier par `do_read` (retrait de la marque d'ordre des octets, découpe des lignes). |
| Moteur Perl du calendrier et de la messe (`web/cgi-bin/DivinumOfficium/`, `web/cgi-bin/horas/`, `web/cgi-bin/missa/`), appelé sans être recopié | `tools/reference/perl/liturgy-oracle.pl` et `tools/reference/perl/transfer-tables.pl` (code de Vigilia, MPL-2.0) le chargent depuis `.cache/divinum-officium` ; sorties sous `.cache/reference/liturgy/oracle/`, jamais versionnées | Code sous MIT, lu dans la copie. L'avis est rappelé en tête des scripts. `liturgy-oracle.pl` reproduit la logique de quelques passages (liste en tête du script) : la liste des fichiers que chargent `officium.pl` (l. 75-87) et `missa.pl` (l. 72-78), le choix des messes de `setmissanumber` (`missa.pl`, l. 477-486), les tests de `getitem` (`propers.pl`, l. 857-879) et de `oratio` (l. 175-211), le versement d'`officestring` (`SetupString.pl`, l. 860-917), l'ordre et les branches de l'Ordo (`ordo.pl`, l. 16-39 ; pour [Prelude] et [Post Missam], l. 41-66, il appelle `ordo` elle-même ; `specials`, `propers.pl`, l. 43-48 et 64-83), les renvois d'`itemissaest` (l. 1257-1260). |
| Filtre des lignes de `web/www/Tabulae/Tempora/Generale.txt`, reproduit de `load_tempora` (`Directorium.pm`, l. 99-126) et de `do_read` (`FileIO.pm`, l. 17-30) | `tools/reference/src/liturgy/temporal-substitutions-1960.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Le même filtre (`load_tempora`, `Directorium.pm`, l. 99-126 ; `do_read`, `FileIO.pm`, l. 17-30), même algorithme écrit une seconde fois (les deux lectures ne sont pas indépendantes), pour écrire la table `temporal_substitutions` (lot P06) ; `liturgie:comparer` vérifie que la table égale la lecture de l'oracle, pas que la lecture est fidèle à Divinum Officium : `tools/reference/test-oracle/temporal-substitutions.test.ts` confronte les deux lectures à `load_tempora` | `packages/content-builder/src/temporal-substitutions.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Textes latins | `content/build/public.sqlite`, générée, jamais versionnée | `licence_ouverte`, provisoire (ADR 0006, option A) : voir `content/sources/do-latin.json`. |
| Calendrier des fêtes fixes (`web/www/Tabulae/Kalendaria`) | Table `calendar_entries` des deux bases | Comme les textes latins. |
| Remplacements du temporal de 1960 (`web/www/Tabulae/Tempora/Generale.txt`) | Table `temporal_substitutions` des deux bases (schéma 2) | Comme les textes latins : la fiche `do-latin` couvre ce fichier (décision R1 du propriétaire, 4 décembre 2026). |
| Textes français | `content/private/prive.sqlite` seulement, jamais diffusée ni versionnée | `a_clarifier` : voir `content/sources/do-french.json`. |

Point à lever avant toute publication du latin : `web/www/horas/Help/credits.html` dit que le
latin vient d'une numérisation du Bréviaire de 1888, annoncée pour un usage personnel, éducatif et
non commercial. Décision du 3 décembre 2026 (ADR 0006, option A) : `licence_ouverte` pendant le
développement, dépôt privé ; le propriétaire demande l'état de ces droits aux mainteneurs de Divinum
Officium avant toute publication.

Texte complet de la licence :

```
MIT License

Copyright (c) 2026 Divinum Officium

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Images de l'app mobile

| Fichier | Origine | Licence |
|---|---|---|
| `apps/mobile/assets/images/icon.png` | Modèle Expo `expo-template-default` 58.0.37 | MIT, 650 Industries, Inc. (aka Expo) |
| `apps/mobile/assets/images/android-icon-foreground.png` | Idem | Idem |
| `apps/mobile/assets/images/splash-icon.png` | Idem | Idem |

- Les trois images sont déclarées dans `content/sources/assets.json`, avec leur SHA-256.
  `npm run verifier-droits` le compare au fichier à chaque exécution, en local et en CI.
- L'avis MIT complet, l'origine et les empreintes sont dans `apps/mobile/ASSETS.md`.
- Elles montrent le logo d'Expo, une marque que la licence ne couvre pas. Elles sont provisoires et
  seront remplacées avant toute publication.

## Dépendances npm directes

Les paquets internes `@vigilia/*` sont sous MPL-2.0. Ils ne sont pas répétés ci-dessous.

### Racine (`vigilia`) : outils de développement

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@eslint/js` | `^9.39.5` | 9.39.5 | MIT |
| `@types/node` | `^22.20.7` | 22.20.7 | MIT |
| `eslint` | `^9.39.5` | 9.39.5 | MIT |
| `prettier` | `3.10.2` | 3.10.2 | MIT |
| `sharp` | `file:apps/website/sharp-absent` | 0.34.0 (paquet vide de Vigilia, pas le vrai `sharp`) | MPL-2.0 |
| `typescript` | `~6.0.3` | 6.0.3 | Apache-2.0 |
| `typescript-eslint` | `^8.74.0` | 8.74.0 | MIT |
| `vitest` | `^5.1.2` | 5.1.2 | MIT |
| `zod` | `^4.6.7` | 4.6.7 | MIT |

### `@vigilia/content-schema`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `zod` | `^4.6.7` | 4.6.7 | MIT |

### `@vigilia/content-builder`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-schema` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `zod` | `^4.6.7` | 4.6.7 | MIT |

### `@vigilia/liturgy-engine`

Import de types seulement (`import type`, ADR 0008, section 3.7).

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-schema` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |

### `@vigilia/content-reader`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-schema` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |

### `@vigilia/reference-comparison` (`tools/reference`)

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-builder` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/content-schema` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `zod` | `^4.6.7` | 4.6.7 | MIT |

Perl n'est pas une dépendance npm : `tools/reference` utilise le Perl de la machine (celui de Git pour
Windows en local, celui de l'image `ubuntu-latest` en CI) et ses modules du cœur seulement.

### `@vigilia/mobile` : dépendances, embarquées dans l'app

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `expo` | `~58.1.1` | 58.1.1 | MIT |
| `expo-constants` | `~58.0.16` | 58.0.16 | MIT |
| `expo-glass-effect` | `~58.0.6` | 58.0.6 | MIT |
| `expo-linking` | `~58.0.17` | 58.0.17 | MIT |
| `expo-router` | `~58.0.34` | 58.0.34 | MIT |
| `expo-splash-screen` | `~58.0.15` | 58.0.15 | MIT |
| `expo-status-bar` | `~58.0.5` | 58.0.5 | MIT |
| `expo-system-ui` | `~58.0.7` | 58.0.7 | MIT |
| `react` | `19.3.0` | 19.3.0 | MIT |
| `react-dom` | `19.3.0` | 19.3.0 | MIT |
| `react-native` | `0.88.1` | 0.88.1 | MIT |
| `react-native-gesture-handler` | `~3.3.0` | 3.3.0 | MIT |
| `react-native-reanimated` | `4.7.1` | 4.7.1 | MIT |
| `react-native-safe-area-context` | `~5.11.1` | 5.11.1 | MIT |
| `react-native-screens` | `~4.30.1` | 4.30.1 | MIT |
| `react-native-worklets` | `0.13.0` | 0.13.0 | MIT |

### `@vigilia/mobile` : outils de développement

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@types/react` | `~19.3.0` | 19.3.3 | MIT |
| `eslint` | `^9.39.5` | 9.39.5 | MIT |
| `eslint-config-expo` | `~58.0.4` | 58.0.4 | MIT |
| `typescript` | `~6.0.3` | 6.0.3 | Apache-2.0 |

### `@vigilia/liturgy-cli`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |

### `@vigilia/website`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `astro` (outil de développement) | `6.4.8` | 6.4.8 | MIT |

Le vrai `sharp`, facultatif pour Astro, n'est pas installé : ses binaires contiennent du code sous LGPL
(`apps/website/README.md`).

## Dépendances indirectes : contrôle des licences

Contrôle fait sur le champ `license` des 1142 paquets du lockfile, binaires de toutes les plateformes
compris.

| Licence | Paquets |
|---|---|
| MIT | 1027 |
| ISC | 39 |
| Apache-2.0 | 22 |
| BSD-2-Clause | 17 |
| MPL-2.0 | 12 |
| BlueOak-1.0.0 | 7 |
| BSD-3-Clause | 7 |
| CC0-1.0 | 2 |
| (MIT OR CC0-1.0) | 2 |
| Unlicense | 2 |
| 0BSD | 1 |
| CC-BY-4.0 | 1 |
| Python-2.0 | 1 |
| (MIT OR Apache-2.0) | 1 |
| (BSD-3-Clause OR GPL-2.0) | 1 |

Points signalés :

- **Aucune licence AGPL, LGPL ou inconnue.** Tous les paquets déclarent une licence.
- **GPL, en option seulement** : `node-forge` 1.4.4 est sous « BSD-3-Clause OR GPL-2.0 ». Il vient
  de `@expo/cli`, un outil de développement qui n'est pas embarqué dans l'app. Vigilia l'utilise
  sous BSD-3-Clause.
- `lightningcss` (MPL-2.0) : outil de construction, via `vite` et `@expo/metro-config`.
- `caniuse-lite` (CC-BY-4.0) : données de compatibilité des navigateurs, utilisées à la construction.
- `argparse` (Python-2.0) : via `js-yaml`, outil de développement.

Ce contrôle lit les licences déclarées, pas les fichiers `LICENSE` eux-mêmes. Il est automatisé :
`npm run verifier-droits` refuse une licence absente, illisible, ou GPL, AGPL ou LGPL sans autre option.

## Limites de ce relevé

- Seules les dépendances **directes** sont listées une à une, avec la licence déclarée sur npm.
- Les avis de licence (MIT et autres) des paquets embarqués dans l'app (`react`, `react-native`,
  `expo-*`…) ne sont pas encore reproduits. La MIT l'exige dans toute copie : à faire avant toute
  distribution (phase 12), par exemple dans un écran « Licences ».
- Le code natif fourni par `react-native` et les modules Expo n'est pas couvert par le relevé npm.
  **Supposé** sous la même licence que leur paquet, **non vérifié**.
