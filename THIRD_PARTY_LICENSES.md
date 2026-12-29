# Licences des composants tiers

Le code de Vigilia est sous licence MPL-2.0 (fichier `LICENSE`). Ce fichier liste ce qui vient
d'ailleurs, avec sa licence.

État au 23 décembre 2026, phase 3 en cours ; lignes du code porté : 25 décembre 2026, phase 5 (lockfile `package-lock.json`). Les versions et les licences
des dépendances sont lues dans `node_modules/<paquet>/package.json`. Contrôlé ce jour-là, par des
scripts jetables : chaque fichier qui porte du code de Divinum Officium, avec son avis, est cité plus bas ;
chaque dépendance directe a sa ligne, à la bonne version. Depuis le 24 décembre 2026, un test garde le premier point :
`tools/reference/test/third-party-notices-files.test.ts`.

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
| Composition des propres (lot P13), portée de `missa/propers.pl` (`translate_label` l. 145-154 ; `oratio` l. 161-375, dont les mémoires de chaque oraison, l. 286-344, et l'oraison du pape, l. 236-255 ; `commemoratio` l. 461-509 ; `getcommemoratio` l. 511-565 ; `delconclusio` l. 765-791 ; `replaceNdot` l. 793-812 ; `replaceNpb` l. 814-834 ; `getitem` l. 857-903 ; `LectionesTemporum` l. 943-975 ; `lectio`, `graduale`, `evangelium`, `prefatio`, `postcommunio`, l. 1033-1242 ; `norubr`, `norubr1` l. 1137-1159 ; `Flectamus` l. 1222-1225 ; `DominusVobiscum` l. 1229-1235), de `missa/ordo.pl` (ordre des sections, « Full text », l. 16-39 ; [Prelude] et [Post Missam], l. 41-66), de `horascommon.pl` (`papal_rule` l. 2350-2354, `papal_prayer` l. 2361-2392), de `SetupString.pl` (`%subjects` l. 18-39 ; `get_tempus_id` l. 165-217 ; `get_dayname_for_condition` l. 220-252 ; `vero` l. 255-303 ; `$InclusionRegex` l. 305-312 ; `setupstring_parse_file` l. 318-371 ; `get_loadtime_inclusion` l. 514-540 ; `setupstring_layers` l. 551-576 ; `setupstring`, renvois, l. 813-842 ; `officestring` l. 860-917) et de `LanguageTextTools.pm` (`prayer`, l. 152-167). L'assemblage (`compose-mass.ts`), l'option écrite `sub-unica` du dimanche des Missions et les options écrites des points de décision de la relecture (`same-as-collect`, `coronation-only`) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/text/` (`text-conditions.ts`, `kept-references.ts`, `text-resolution.ts`, `oration-names.ts`), `packages/liturgy-engine/src/mass/` (`mass-texts.ts`, `proper-items.ts`, `orations.ts`, `oration-commemorations.ts`, `mission-sunday-coronation.ts`, `ember-lessons.ts`, `holy-week.ts`, `added-parts.ts`, `compose-mass.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Ordinaire de la messe, au fil (phase 3), porté de `missa/propers.pl` (`specials` l. 21-113 ; `translate_label` l. 145-154 ; `replaceNpb` l. 814-834 ; `Gloria` l. 836-855 ; `Vidiaquam` l. 905-915 ; `Introibo` l. 917-920 ; `GloriaM` l. 977-981 ; `Credo` l. 983-1021 ; `communicantes` et `hancigitur` l. 1161-1192 ; `AgnusHook` l. 1194-1202 ; `CheckQuiDixisti`, `CheckPax`, `CheckBlessing`, `CheckUltimaEv` l. 1207-1215 ; `DominusVobiscum` l. 1229-1235 ; `itemissaest` l. 1244-1261 ; `placeattibi` l. 1263-1266 ; `Communio_Populi` et `Ultimaev` l. 1268-1334 ; `DeTemporePassionis` l. 1336-1346), de `missa/ordo.pl` (`ordo` l. 16-19 ; `resolve_refs` l. 92-100 ; `getordinarium` l. 284-305) et de `LanguageTextTools.pm` (`prayer`, l. 152-167). L'assemblage, la découpe en parties et en morceaux, les omissions et leurs raisons (`compose-ordinary.ts`, `ordinary-parts.ts`, `ordinary-pieces.ts`, `ordinary-omissions.ts`, `ordinary-types.ts`) et le lecteur commun (`mass-reader.ts`) sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/mass/ordinary/` (`ordinary-calls.ts`, `ordinary-context.ts`, `ordinary-hooks.ts`, `ordinary-script.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de ces quatre fichiers. |
| Mots de la [Rule] que lit l'office (phase 5, lot L3), motifs repris de `horas/specmatins.pl` (l. 101, 297, 334, 451, 481, 511, 673, 689, 818-822, 869, 916-917, 968-985, 1078, 1312, 1352-1353, 1429, 1503-1521, 1571, 1587, 1954), de `horas/specials.pl` (l. 58-95, 131, 260, 302, 362-364, 380, 539, 550), de `horas/specials/psalmi.pl` (l. 98-122, 261-264, 495-497, 577-585), de `horas/specials/orationes.pl` (l. 49, 55, 159, 220, 248, 273, 386, 399-400, 510-511, 661, 730), de `horas/specials/preces.pl` (l. 17, 27), de `horas/specials/specprima.pl` (l. 118-138), de `horas/horascommon.pl` (l. 1799, 1982), de `horas/horas.pl` (l. 306) et de `horas/horasscripts.pl` (l. 92, 106). La liste fermée des mots (`RULE_WORDS`) et le contrôle des lignes inconnues sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/` (`office-rule.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête du fichier. |
| Lecteur des textes de l'office (phase 5, lot L4), porté de `SetupString.pl` (`%subjects` l. 18-39 et branches de Vêpres et de Complies de `get_tempus_id` l. 165-217 et de `get_dayname_for_condition` l. 220-252 ; commun pascal de `get_loadtime_inclusion` l. 519-527 ; renvois laissés par `setupstring` l. 812-820), de `horascommon.pl` (fichiers ouverts par `precedence` l. 1757-1864 ; `extract_common` l. 1596-1628 ; `gettempora` l. 2404-2459), de `specials.pl` (`getproprium` l. 444-519 ; `getantvers` l. 582-627 et `getfrompsalterium` l. 646-660, sans `getseant` ; `replaceNdot` l. 788-825), de `specials/orationes.pl` (`getrefs` l. 954-1146), de `horas.pl` (`postprocess_ant`, `postprocess_vr` l. 668-701 ; `alleluia_required` l. 739-743) et de `LanguageTextTools.pm` (`alleluia` l. 27-32 ; `ensure_single_alleluia` l. 77-95). Les types, les sources et leur provenance sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/texts/` (`alleluia-endings.ts`, `antiphon-and-versicle.ts`, `inserted-references.ts`, `office-day.ts`, `office-name.ts`, `office-texts.ts`, `proper-text.ts`, `season-name.ts`), `packages/liturgy-engine/src/text/` (`text-conditions.ts`, `text-resolution.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Psaumes et prières appelées de l'office (phase 5, lot L5), portés de `horas/horasscripts.pl` (`teDeum`, `Deus_in_adjutorium`, `Alleluia`, `Dominus_vobiscum` et ses deux formes, `Benedicamus_Domino`, l. 18-190, dont `Gloria`, `Gloria1`, `Gloria2` l. 88-108 ; `psalm` l. 469-707 ; `Divinum_auxilium`, `Domine_labia` l. 709-730), de `horas/horas.pl` (`resolve_refs` l. 89-140 ; `Septuagesima_vesp` l. 214-222 ; `triduum_gloria_omitted` l. 224-236 ; `getantcross`, `depunct` l. 240-299 ; `adjust_refs` l. 301-328 ; `postprocess_vr`, `postprocess_short_resp` l. 688-734 ; `alleluia_required` l. 736-743), de `horas/specials/psalmi.pl` (`antetpsalm` l. 698-707), de `horas/webdia.pl` (l. 683-684 ; `expand` l. 1094-1135), de `Scripting.pm` (`parse_script_arguments`) et de `LanguageTextTools.pm` (`suppress_alleluia`, `process_inline_alleluias`, `ensure_single_alleluia`, `ensure_double_alleluia`, `alleluia_ant`, l. 38-128). Les types, les règles d'explication et l'écart voulu de la Semaine sainte sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/psalms/` (`antiphon-resumption.ts`, `psalm-lines.ts`, `psalm-reference.ts`, `read-psalm.ts`), `packages/liturgy-engine/src/office/prayers/` (`alleluia.ts`, `expand-prayer.ts`, `gloria-patri.ts`, `prayer-calls.ts`, `prayer-context.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Assemblage d'une heure de l'office (phase 5, lot L8), porté de `horas/horas.pl` (`getordinarium` l. 587-610), de `horas/specials.pl` (`specials` l. 21-409, les branches romaines de 1960 ; `loadspecial` l. 775-783) et de `horas/horasscripts.pl` (`special` l. 731-753). Les types, le registre des fournisseurs, la mise en parties, les raisons des omissions, les règles d'explication et la décision `aprilRogationLitanies` sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/` (`hour-script.ts`, `hour-sections.ts`, `hour-template.ts`, `litany-days.ts`, `whole-hour.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Petites heures et Complies (phase 5, lot L9), portées de `horas/specials/psalmi.pl` (`psalmi_minor` l. 29-329, les branches romaines de 1960 ; `antetpsalm` l. 666-710), de `horas/specials/hymni.pl` (`gethymn` l. 5-65), de `horas/specials/capitulis.pl` (`minor_reponsory` l. 161-226, `capitulum_minor` l. 228-257, `_format_capitulum` l. 261-269), de `horas/horas.pl` (`canticum` l. 515-577) et de `horas/specials.pl` (Complies l. 196-206, 249-252 ; antienne finale l. 314-341 ; `getanthoras` l. 544-576). Les types, les sources des textes, les règles d'explication et la décision `easterOctaveNuncDimittis` sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/minor-hours/` (`line-initials.ts`, `minor-hour-antiphon.ts`, `minor-hour-psalms.ts`, `minor-hour-texts.ts`, `script-parts.ts`), `packages/liturgy-engine/src/office/compline/` (`compline-texts.ts`, `marian-antiphon.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Concurrence (phase 5, lot L6), portée de `horascommon.pl` (`occurrence` pour le lendemain et pour les secondes Vêpres, l. 294-359, 457, 534-778 et 906 ; `concurrence` l. 919-1440, rubriques de 1960 ; `precedence` l. 1682-1989 ; `emberday` l. 1636-1656 ; `climit1960` l. 1993-2018) et de `Date.pm` (`getweek` avec `$tomorrow`, l. 18-78) | `packages/liturgy-engine/src/concurrence/` (`concurrence.ts`, `comparison.ts`, `hour-office.ts`, `lauds-scheme.ts`, `memory-title.ts`, `office-view.ts`), `packages/liturgy-engine/src/precedence/evening-restrictions.ts`, `packages/liturgy-engine/src/calendar/next-day-week.ts` | Code sous MIT. L'avis est rappelé en tête de chaque fichier. |
| Mémoires de Laudes et des Vêpres dans l'heure (phase 5, lot L7), portées de `horascommon.pl` (`concurrence` : filtres des mémoires, l. 1444-1581 ; `setsecondcol` l. 1660-1678), d'`orationes.pl` (`oratio` : Vêpres, l. 248-601 ; `getcommemoratio` aux côtés 1 et 3, l. 651-829) et de `SetupString.pl` (`officestring` : reste de `$monthday`, l. 860-917). L'insertion commune à Laudes et aux Vêpres vient du lot P11 | `packages/liturgy-engine/src/commemorations/` (`commemoration-insertion.ts`, `vespers-commemorations.ts`), `packages/liturgy-engine/src/concurrence/` (`memory-filters.ts`, `evening-month-week.ts`) | Code sous MIT. L'avis est rappelé en tête de chaque fichier. |
| Laudes et Vêpres (phase 5, lot L10), portées de `horas/specials/psalmi.pl` (`psalmi_major` l. 333-662, les branches romaines de 1960 ; `antetpsalm` l. 666-710), de `horas/specials/capitulis.pl` (`capitulum_major` l. 5-37), de `horas/specials/hymni.pl` (`gethymn` l. 5-65, `hymnusmajor` l. 67-123), de `horas/horas.pl` (`ant123_special` l. 479-510, `canticum` l. 515-577), de `horas/specials/preces.pl` (`preces` l. 7-37, `getpreces` l. 73-103) et de `horas/horascommon.pl` (`emberday` l. 1636-1651, `$duplex` l. 1738-1746). Les types, les sources des textes, les règles d'explication et la décision `fridayBeforePentecostMagnificat` sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/lauds-vespers/` (`ferial-preces.ts`, `gospel-canticle.ts`, `major-hour-antiphons.ts`, `major-hour-psalmody.ts`, `major-hour-texts.ts`, `psalmody-script.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Prime (phase 5, lot L14), portée de `horas/specials/specprima.pl` (`lectio_brevis_prima` l. 5-53, `capitulum_prima` l. 55-109, `get_prima_responsory` l. 111-139, `martyrologium` l. 143-217, `martyrologium_elogia` l. 231-307, `_luna_table`, `_epact_letter`, `_luna_day` et `_luna` l. 701-817, les branches romaines de 1960), dont les mots latins de la lune et de l'année, que DO écrit dans son code (l. 772-788, 799-817). La lettre de l'année est calculée, et non lue dans les listes de DO (l. 751-764). Les types, les sources des textes et les règles d'explication sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/prime/` (`martyrology.ts`, `moon.ts`, `prime-texts.ts`) ; `packages/liturgy-engine/test/office/prime/moon.test.ts` (lettres imprimées et trois lignes de la table des jours) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Oraison, texte des mémoires, conclusion unique et litanies de l'office (phase 5, lot L11), portés de `horas/specials/orationes.pl` (`oratio` l. 17-246 : oraison du jour, du dimanche, du commun, apôtre joint ; l. 269-338, 397-460 et 508-577 : mémoires écrites dans un office ; l. 603-625 : ordre et conclusion ; `delconclusio` l. 627-649 ; `getcommemoratio` l. 651-829 ; `vigilia_commemoratio` l. 833-889) et de `horas/specials.pl` (litanies, l. 367-373) : les branches romaines de 1960, sans les oraisons des papes. Le contexte (`oration-context.ts`), la mise en lignes (`commemoration-script.ts`), la table des fournisseurs et les règles d'explication sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/orations/` (`commemorated-office.ts`, `commemorations.ts`, `conclusion.ts`, `day-collect.ts`, `embedded-commemoration.ts`, `litany.ts`, `office-commemoration.ts`, `vigil-commemoration.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Matines, partie chantée (phase 5, lot L12), portées de `horas/specmatins.pl` (`invitatorium` l. 26-148, `hymnusmatutinum` l. 152-203, `nocturn` l. 205-234, `psalmi_matutinum` l. 236-464, `dayofweek2i` l. 465-476, `cujus_q` l. 478-495, `get_absolutio_et_benedictiones` l. 497-660, `lectiones` l. 666-706, `gettype1960` l. 1546-1574, `ant_matutinum_paschal` l. 1653-1698, `getantmatutinum` l. 1969-2015 ; les branches romaines de 1960) et de `horas/specials/psalmi.pl` (`antetpsalm` l. 664-707). Les types, le plan (`matins-plan.ts`), les sources des textes, les règles d'explication et la décision `singleNocturnSundayVersicle` sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/matins/` (`blessings.ts`, `invitatory.ts`, `matins-hymn.ts`, `matins-type.ts`, `nocturn-antiphons.ts`, `nocturns.ts`, `providers.ts`, `psalm-table.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Matines, leçons, répons et *Te Deum* (phase 5, lot L13), portés de `horas/specmatins.pl` (`tedeum_required` l. 1496-1527, `lectio` l. 756-1083 et 1285-1398, `format_lectio` l. 1405-1465, `responsory_gloria` l. 1580-1649, `matins_lectio_responsory_alleluia` l. 708-718, `getC10readingname` l. 722-727, `resolveTempNat` l. 1700-1741, `initiarule`, `resolveitable` et `tferifile` l. 1745-1888, `StJamesRule` et `prevdayl1` l. 1892-1942, `contract_scripture` l. 1946-1960 ; les branches romaines de 1960). Les livres de leçons (`lesson-book.ts`), les types, les règles d'explication et les décisions `january12Scripture`, `saintJamesEpistleBeginning` et `conversionOfSaintPaulLesson` sont écrits pour Vigilia (MPL-2.0) | `packages/liturgy-engine/src/office/matins/` (`first-nocturn.ts`, `lesson-responsory.ts`, `lesson-source.ts`, `lesson-text.ts`, `lessons.ts`, `te-deum.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Petit Office de la Sainte Vierge (phase 5, lot L16), porté de `horascommon.pl` (`precedence` l. 1879-1987 : formulaire, commun, *Te Deum*, schéma de Laudes ; la branche `C12`, rubriques de 1960). Les types, l'erreur d'un formulaire absent, les règles d'explication et les décisions `littleOfficeTeDeum` et `littleOfficeChristmasVespersPrayer` sont écrits pour Vigilia (MPL-2.0). Ce que ses heures ont de propre est dans les fichiers des lots L10 à L12 | `packages/liturgy-engine/src/office/little-office/` (`little-office-formulary.ts`, `little-office.ts`) | Code sous MIT pour les parties portées. L'avis est rappelé en tête de chaque fichier. |
| Couleur liturgique (lot P14), registre des décisions, explication, ligne de commande et mesure de performance (lots P08, P14, P16, P17), mise en forme des textes (phase 3 ; règles lues dans `missa/ordo.pl`, `horas/horas.pl` et `horas/webdia.pl`) : écrits pour Vigilia (MPL-2.0), **aucun code de DO porté** | `packages/liturgy-engine/src/color/`, `src/rubric-decisions/`, `src/explanation/`, `packages/liturgy-cli/src/`, `tools/reference/src/liturgy/measure-*.ts`, `stripped-sources*`, `packages/text-markup/src/` | MPL-2.0. Ligne donnée pour information. |
| Tableau d'occurrence de 1960 (`web/www/horas/Help/Rubrics/Occurrence table 1960.jpg` et `.gif`), transcrit case par case pour un test (lot P10, réponse R3 du propriétaire du 4 décembre 2026) | `packages/liturgy-cli/test-content/occurrence-table-1960.ts` (données de test, jamais lues par le moteur ; provenance et empreintes en tête du fichier) | Fichiers du dépôt de DO, sous la licence MIT du dépôt (licence propre des images non vérifiée). Transcription « à vérifier ». |
| Lecture des fichiers et sémantique des renvois, portées de `SetupString.pl` (`get_loadtime_inclusion` ; domaine lu par la messe, `setupstring_layers` l. 570-573, pour les renvois de domaine ; les substitutions par le moteur, ligne précédente), et règles de `getrefs` (`web/cgi-bin/horas/specials/orationes.pl`, l. 966-974 : motif du renvoi ; l. 997-1002 : renvoi `Commemoratio` ou `Octava` résolu à l'affichage ; l. 994 et 1026-1135 : renvoi `…Oratio…` construit à l'affichage) | `packages/content-builder/src/divinum-officium-corpus.ts` (`isResolvedByGetrefs`, `isOratioBuiltByGetrefs`, extraits de `getrefs` cités en commentaire) | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Moteur Perl (`web/cgi-bin/DivinumOfficium/`), appelé sans être recopié | `tools/reference/perl/dump-sections.pl` (code de Vigilia, MPL-2.0) le charge depuis `.cache/divinum-officium` | Code sous MIT, lu dans la copie. L'avis est rappelé en tête du script. |
| Scripts d'affichage (`web/cgi-bin/horas/`, `web/cgi-bin/missa/`), récupérés dans la copie | `.cache/divinum-officium` seulement, jamais versionnés | Code sous MIT. Lus pour savoir comment Divinum Officium affiche psaumes et ordinaire (`do_read`) et résout les renvois de commémoraison (`getrefs`, ligne précédente) ; appelés seulement par l'oracle (ligne suivante) ; seul l'extrait de `getrefs` est cité. `tools/reference/src/raw-preamble-check.ts` reproduit seulement la lecture d'un fichier par `do_read` (retrait de la marque d'ordre des octets, découpe des lignes). |
| Moteur Perl du calendrier et de la messe (`web/cgi-bin/DivinumOfficium/`, `web/cgi-bin/horas/`, `web/cgi-bin/missa/`), appelé sans être recopié | `tools/reference/perl/liturgy-oracle.pl`, `tools/reference/perl/hours-oracle.pl` (heures de l'office ; `tools/reference/perl/little-office-oracle.pl` le lance pour le Petit Office) et `tools/reference/perl/transfer-tables.pl` (code de Vigilia, MPL-2.0) le chargent depuis `.cache/divinum-officium` ; sorties sous `.cache/reference/liturgy/oracle/`, jamais versionnées | Code sous MIT, lu dans la copie. L'avis est rappelé en tête des scripts. `liturgy-oracle.pl` reproduit la logique de quelques passages (liste en tête du script) : la liste des fichiers que chargent `officium.pl` (l. 75-87) et `missa.pl` (l. 72-78), le choix des messes de `setmissanumber` (`missa.pl`, l. 477-486), les tests de `getitem` (`propers.pl`, l. 857-879) et de `oratio` (l. 175-211), le versement d'`officestring` (`SetupString.pl`, l. 860-917), l'ordre et les branches de l'Ordo (`ordo.pl`, l. 16-39 ; pour [Prelude] et [Post Missam], l. 41-66, il appelle `ordo` elle-même ; `specials`, `propers.pl`, l. 43-48 et 64-83), les renvois d'`itemissaest` (l. 1257-1260) ; et, pour l'ordinaire (phase 3), la lecture d'un appel par `resolve_refs` (`ordo.pl`, l. 92-108) et la boucle sur les unités de `print_content` (`horas/webdia.pl`, l. 1024-1043). `hours-oracle.pl` en reproduit aussi quelques-uns (liste en tête du script) : la liste des fichiers d'`officium.pl` et l'ordre de ses étapes (l. 75-87), l'enchaînement d'`horas` (`horas.pl`, l. 28-94), la même boucle de `print_content`, le test de `specials` sur « Special <Heure> » (`specials.pl`, l. 37-38) et les réglages de `horas.setup`. |
| Verset d'un psaume et leçon de Matines tels que Divinum Officium les affiche (`displayVerse`, `displayLesson`), d'après `handleverses` (`horas/horasscripts.pl`, l. 398-424) et `format_lectio` (`horas/specmatins.pl`, l. 1405-1465), pour comparer une heure entière de l'office (phase 5) | `tools/reference/src/liturgy/hours-display.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Lecture d'un appel (`readCallToken`), d'après `resolve_refs` (`missa/ordo.pl`, l. 92-108), pour comparer l'ordinaire (phase 3) | `tools/reference/src/liturgy/compare-ordinary.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Filtre des lignes de `web/www/Tabulae/Tempora/Generale.txt`, reproduit de `load_tempora` (`Directorium.pm`, l. 99-126) et de `do_read` (`FileIO.pm`, l. 17-30) | `tools/reference/src/liturgy/temporal-substitutions-1960.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Le même filtre (`load_tempora`, `Directorium.pm`, l. 99-126 ; `do_read`, `FileIO.pm`, l. 17-30), même algorithme écrit une seconde fois (les deux lectures ne sont pas indépendantes), pour écrire la table `temporal_substitutions` (lot P06) ; `liturgie:comparer` vérifie que la table égale la lecture de l'oracle, pas que la lecture est fidèle à Divinum Officium : `tools/reference/test-oracle/temporal-substitutions.test.ts` confronte les deux lectures à `load_tempora` | `packages/content-builder/src/temporal-substitutions.ts` | Code sous MIT. L'avis est rappelé en tête du fichier. |
| Textes latins | `content/build/public.sqlite`, générée, jamais versionnée | `licence_ouverte`, provisoire (ADR 0006, option A) : voir `content/sources/do-latin.json`. |
| Calendrier des fêtes fixes (`web/www/Tabulae/Kalendaria`) | Table `calendar_entries` des deux bases | Comme les textes latins. |
| Remplacements du temporal de 1960 (`web/www/Tabulae/Tempora/Generale.txt`) | Table `temporal_substitutions` des deux bases (schéma 2) | Comme les textes latins : la fiche `do-latin` couvre ce fichier (décision R1 du propriétaire, 4 décembre 2026). |
| Textes français | `content/private/prive.sqlite` seulement, jamais diffusée ni versionnée | `a_clarifier` : voir `content/sources/do-french.json`. |

Point à lever avant toute publication du latin : `web/www/horas/Help/credits.html` dit que le
latin vient d'une numérisation du Bréviaire de 1888, annoncée pour un usage personnel, éducatif et
non commercial. Décision du 3 décembre 2026 (ADR 0006, option A) : `licence_ouverte`, provisoire, pendant
le développement ; le propriétaire demande l'état de ces droits aux mainteneurs de Divinum Officium avant
toute publication.

État réel au 23 décembre 2026 : le dépôt GitHub est public depuis le 18 décembre ; aucune base ni aucun corpus
n'y est versionné ; aucune app n'est publiée ; la réponse des mainteneurs est attendue. La décision supposait un
dépôt privé : la question est posée au propriétaire (ADR 0006, note du 23 décembre 2026).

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

## Textes de la bibliothèque

Chaque source a sa fiche dans `content/sources/` ; liste : `docs/sources-et-droits.md`, « La bibliothèque ». Celles qui demandent une
mention ou gardent leur licence :

| Fiche | Origine | Licence |
|---|---|---|
| `bible-glaire` | Contributeurs de Wikisource, par Scriptura | CC BY-SA 4.0. Changé : la forme du fichier, pas les mots |
| `bible-fillion` | La Sainte Bible, trad. Fillion (Letouzey et Ané, 1922-1925). Édition numérique : Scriptura, scriptura.fsspx.org | Domaine public ; reprise en citant Scriptura et l'édition. Changé : la forme du fichier, pas les mots |
| `bible-crampon-1894` | La Sainte Bible, trad. Crampon (Desclée, 1894-1904). Édition numérique : Scriptura, scriptura.fsspx.org | Domaine public ; reprise en citant Scriptura et l'édition. Changé : la forme du fichier, pas les mots |
| `meditations-chapelet` | noasman971, Méditations des vingt mystères du chapelet | CC BY-SA 4.0 |
| `eglises-localmass` | Data from LocalMass.org contributors and © OpenStreetMap contributors | ODbL 1.0 |
| `eglises-confessio` | Confessio, https://confessio.fr | ODbL 1.0 |
| `eglises-openstreetmap` | © les contributeurs d'OpenStreetMap, https://www.openstreetmap.org/copyright | ODbL 1.0 |
| `fond-de-carte` | OpenFreeMap © OpenMapTiles, Data from OpenStreetMap | ODbL 1.0 |

Les trois Bibles de ce tableau et `meditations-chapelet` sont dans le dépôt, `content/bibliotheque/<id>/`, avec leur licence ou leurs
mentions (`LICENCE.md`) ; la Chaîne d'or, `messe-gueranger`, `messe-paroissien-1905` et `messe-caloen-1882` aussi, domaine public. Les autres sont dans l'app, pas dans le dépôt. La base dérivée de chaque source sous ODbL se demande par
une « issue » du dépôt.

La bibliothèque d'essai, jamais diffusée, a d'autres sources, sans licence ouverte établie : la Bible de Tours, édition numérique de
La Porte Latine reprise par Scriptura, dont l'accord reste à demander, et Ember (https://ember.dpgu.me) pour des églises. Elle a
aussi la Néo-Crampon Libre, © 2022 Fraternité de Tibériade, sous CC BY-SA 4.0.

## Polices et dessins de l'app mobile

| Fichiers (`apps/mobile/assets/`) | Origine | Licence |
|---|---|---|
| `fonts/NotoSans_500Medium.ttf`, `fonts/NotoSans_600SemiBold.ttf`, `fonts/NotoSans_700Bold.ttf` | Paquet npm `@expo-google-fonts/noto-sans` 0.4.2, fichiers repris sans modification | SIL OFL 1.1, Copyright 2022 The Noto Project Authors (github.com/notofonts/latin-greek-cyrillic) |
| `fonts/EBGaramond_400Regular.ttf`, `fonts/EBGaramond_400Regular_Italic.ttf`, `fonts/EBGaramond_500Medium.ttf`, `fonts/EBGaramond_600SemiBold.ttf` | Paquet npm `@expo-google-fonts/eb-garamond` 0.4.3, fichiers repris sans modification | SIL OFL 1.1, Copyright 2017 The EB Garamond Project Authors (github.com/octaviopardo/EBGaramond12) |
| `fonts/VigiliaSignes-Regular.ttf` (la croix ✠) | Dessin original du projet | MPL-2.0 |
| `images/icon.png`, `images/android-icon-foreground.png`, `images/splash-icon.png` (la lampe sur son fil) | Dessin original du projet | MPL-2.0 |

- Texte complet de la licence OFL, avec l'avis de droit d'auteur : `apps/mobile/assets/fonts/OFL-eb-garamond.txt`
  et `OFL-noto-sans.txt`. L'app le montre aussi (Réglages, « Sources et licences »).
- Ces deux paquets npm ne sont pas des dépendances : seuls les fichiers de police en viennent.
- Chaque fichier est déclaré dans `content/sources/assets.json`, avec son SHA-256. `npm run verifier-droits`
  le compare au fichier à chaque exécution, en local et en CI. Origine et empreintes : `apps/mobile/ASSETS.md`.
- Les icônes de l'interface sont dessinées pour Vigilia, dans le code (`apps/mobile/src/ui/icon-shapes.ts`,
  MPL-2.0).

## Dépendances npm directes

Les paquets internes `@vigilia/*` sont sous MPL-2.0.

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
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/content-schema` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/text-markup` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `expo` | `~58.1.5` | 58.1.5 | MIT |
| `expo-asset` | `~58.0.21` | 58.0.21 | MIT |
| `expo-clipboard` | `~58.0.4` | 58.0.4 | MIT |
| `expo-constants` | `~58.0.16` | 58.0.16 | MIT |
| `expo-crypto` | `~58.0.9` | 58.0.9 | MIT |
| `expo-file-system` | `~58.0.18` | 58.0.18 | MIT |
| `expo-font` | `~58.0.12` | 58.0.12 | MIT |
| `expo-glass-effect` | `~58.0.6` | 58.0.6 | MIT |
| `expo-haptics` | `~58.0.8` | 58.0.8 | MIT |
| `expo-keep-awake` | `~58.0.4` | 58.0.4 | MIT |
| `expo-linking` | `~58.0.18` | 58.0.18 | MIT |
| `expo-location` | `~58.0.24` | 58.0.24 | MIT |
| `expo-notifications` | `~58.1.12` | 58.1.12 | MIT |
| `expo-router` | `~58.1.2` | 58.1.2 | MIT |
| `expo-secure-store` | `~58.0.4` | 58.0.4 | MIT. Hors des builds Android (ADR 0013, section 6) |
| `expo-sharing` | `~58.0.25` | 58.0.25 | MIT |
| `expo-splash-screen` | `~58.0.16` | 58.0.16 | MIT |
| `expo-sqlite` | `~58.0.20` | 58.0.20 | MIT |
| `expo-status-bar` | `~58.0.6` | 58.0.6 | MIT |
| `expo-system-ui` | `~58.0.7` | 58.0.7 | MIT |
| `react` | `19.3.0` | 19.3.0 | MIT |
| `react-dom` | `19.3.0` | 19.3.0 | MIT |
| `react-native` | `0.88.2` | 0.88.2 | MIT |
| `react-native-gesture-handler` | `~3.3.0` | 3.3.0 | MIT |
| `react-native-reanimated` | `4.7.1` | 4.7.1 | MIT |
| `react-native-safe-area-context` | `~5.11.1` | 5.11.1 | MIT |
| `react-native-screens` | `~4.31.0` | 4.31.0 | MIT |
| `react-native-svg` | `15.16.0` | 15.16.0 | MIT |
| `react-native-worklets` | `0.13.3` | 0.13.3 | MIT |

### `@vigilia/mobile` : outils de développement

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@react-native/jest-preset` | `0.88.2` | 0.88.2 | MIT |
| `@testing-library/react-native` | `^14.1.1` | 14.1.1 | MIT |
| `@types/jest` | `^30.0.0` | 30.0.0 | MIT |
| `@types/react` | `~19.3.0` | 19.3.3 | MIT |
| `eslint` | `^9.39.5` | 9.39.5 | MIT |
| `eslint-config-expo` | `~58.0.4` | 58.0.4 | MIT |
| `jest` | `^30.5.2` | 30.5.2 | MIT |
| `jest-expo` | `58.0.18` | 58.0.18 | MIT |
| `test-renderer` | `1.3.0` | 1.3.0 | MIT |
| `typescript` | `~6.0.3` | 6.0.3 | Apache-2.0 |

### `@vigilia/liturgy-cli`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/text-markup` (tests seulement) | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |

### `@vigilia/website`

| Paquet | Plage déclarée | Version installée | Licence |
|---|---|---|---|
| `@vigilia/content-reader` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `@vigilia/liturgy-engine` | `0.0.0` | 0.0.0 (workspace) | MPL-2.0 |
| `astro` (outil de développement) | `6.4.8` | 6.4.8 | MIT |

Le vrai `sharp`, facultatif pour Astro, n'est pas installé : ses binaires contiennent du code sous LGPL
(`apps/website/README.md`).

### Sans dépendance

`@vigilia/text-markup` n'a aucune dépendance npm.

### Versions imposées (`overrides` de `package.json`)

| Paquet | Imposé à | Plage | Version installée | Licence |
|---|---|---|---|---|
| `plist` | `simple-plist` | `^5.2.2` | 5.2.2 | MIT |
| `css-select` | `react-native-svg` | `^7.0.0` | 7.0.0 | BSD-2-Clause |
| `sharp` | tout le dépôt | `apps/website/sharp-absent` | paquet vide du dépôt | MPL-2.0 |

## Dépendances indirectes : contrôle des licences

Contrôle fait le 29 décembre 2026 sur le champ `license` des 1 715 paquets du lockfile, binaires de toutes les
plateformes et outils de test compris (866 à la fin de la phase 2 ; 1 440 sans le site).

| Licence | Paquets |
|---|---|
| MIT | 1 477 |
| ISC | 97 |
| BSD-3-Clause | 36 |
| BlueOak-1.0.0 | 28 |
| BSD-2-Clause | 26 |
| Apache-2.0 | 25 |
| MPL-2.0 | 12 |
| CC0-1.0 | 4 |
| (MIT OR CC0-1.0) | 2 |
| Unlicense | 2 |
| 0BSD | 1 |
| CC-BY-4.0 | 1 |
| MIT-0 | 1 |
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
- `argparse` 2.0.1 (Python-2.0) : via `js-yaml`, outil de développement.
- `mdn-data` (CC0-1.0) : via `css-tree`, que demande `react-native-svg`.
- `@csstools/color-helpers` (MIT-0) : via `jsdom`, que demande `jest-expo`. Outil de test.

Ce contrôle lit les licences déclarées, pas les fichiers `LICENSE` eux-mêmes. Il est automatisé :
`npm run verifier-droits` refuse une licence absente, illisible, ou GPL, AGPL ou LGPL sans autre option.

## Limites de ce relevé

- Seules les dépendances **directes** sont listées une à une, avec la licence déclarée sur npm.
- Les avis de licence (MIT et autres) des paquets embarqués dans l'app (`react`, `react-native`,
  `expo-*`…) ne sont pas encore reproduits. La MIT l'exige dans toute copie : à faire avant toute
  distribution (phase 12). L'app ne montre aujourd'hui que l'avis de Divinum Officium et la licence des polices
  (Réglages, « Sources et licences ») ; pour le reste, elle renvoie au code source.
- Le code natif fourni par `react-native` et les modules Expo n'est pas couvert par le relevé npm.
  **Supposé** sous la même licence que leur paquet, **non vérifié**.
