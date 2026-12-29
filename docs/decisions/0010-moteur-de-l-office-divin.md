# 0010. Moteur de l'office divin

- Date : 2026-12-24
- Statut : acceptée pour la conception (décisions techniques déléguées le 3 décembre 2026). Les points de la
  section 10 attendent le propriétaire.
- Phase : 5, « Office divin »
- Liens : ADR [0006](0006-divinum-officium-reference-latine.md), [0007](0007-schema-definitif-du-contenu.md),
  [0008](0008-moteur-du-calendrier-et-de-la-messe.md) (modèle suivi) ; [office.md](../office.md) (règles et
  références) ; [decisions-rubriques.md](../decisions-rubriques.md) ; [fidelite.md](../fidelite.md)
- Études : `.cache/phase-5/understand/` (sept notes et leur critique), hors Git. Si ce dossier manque, ce document et
  [office.md](../office.md) suffisent à reprendre.

Mots employés : « DO », Divinum Officium, commit `12159e71…`, version « Rubrics 1960 ». Sigles des fichiers :
[office.md](../office.md), section 1.

## 1. Contexte et méthode

### 1.1 Contexte

- Le moteur calcule un jour, sa messe et ses textes, à l'identique de DO aux écarts classés près (phases 2 et 3).
- L'office demande plus : huit heures par jour, la concurrence du soir, environ 60 textes par journée, et des
  règles qui dépendent de l'heure.
- **Gabarits** : six fichiers, `web/www/horas/Ordinarium/` (`Completorium`, `Laudes`, `Matutinum`, `Minor`, `Prima`,
  `Vespera`), donnent l'ordre des parties et les lignes fixes de chaque heure. Absents de la copie au début de la phase,
  ils y sont, et dans la base, depuis le lot L0 (accord du propriétaire, 24 décembre 2026 ; section 7).

### 1.2 Méthode

La même qu'en phase 2 (ADR 0008) :

1. **Porter DO branche par branche**, avec ses nombres et son ordre. Ne pas récrire ses règles d'après le Code.
2. **Comparer** jour par jour, heure par heure, avec le Perl de DO sur 2020-2050, en deux passes : fidélité (option
   `do` partout), puis réglages courants.
3. **Classer** chaque écart : défaut de DO, décision de rubriques, dette, erreur du moteur (à corriger). Aucun écart
   sans cause.
4. Une divergence entre DO et le Code va au registre. La politique du propriétaire (A, 4 décembre 2026) ne change
   pas : le Code prime là où il est explicite, DO ailleurs, chaque écart soumis point par point.
5. La règle s'écrit d'abord dans [office.md](../office.md), avec son numéro et ses lignes de DO, puis se code.

Pourquoi ne pas coder d'après le Code : ses numéros viennent d'une traduction non vérifiée, il renvoie au bréviaire
pour les jours à part (n. 173, 180), et DO donne seul un résultat à comparer sur 90 584 heures.

### 1.3 Preuves des études, faites avant les gabarits

Les études et le lot L1 ont fait tourner DO avec un échafaudage : un gabarit de fortune, qui appelait chaque partie. Il
prouvait le **contenu** des parties (psaumes, antiennes, leçons, oraisons), jamais leur ordre ni les lignes fixes. Il
faussait une partie, l'oraison de Tierce, Sexte et None les jours de prières. Le lot L2 l'a ôté : l'oracle des heures lit
les vrais gabarits, et une heure entière peut maintenant se comparer.

## 2. Hors sujet

- **Versions** : monastique, cistercienne, dominicaine, Altovadensis, 1570, 1617, 1888, 1906, Divino Afflatu, 1955
  seul, 1963, Newcal, Barroux. `/196/` prend 1960 et 1963, `/1955|196/` prend aussi 1960 : lire chaque test avec la
  version entière.
- **Fichiers** : `monastic.pl`, `altovadum.pl`, `appendix.pl`, `kalendar.pl`, `popup.pl`, `Cofficium.pl`,
  `Pofficium.pl`, `setup.pl`, `edit.pl`.
- **Concurrence** : « a capitulo » (`hc` l. 1354-1399, inatteignable), `$antecapitulum`, `$octvespera` (jamais posé en
  1960 ; `hc` l. 995-1012), `$weekname` (jamais posé ; l. 1069), l. 962-1012, 1085-1118, 1182-1211, 1412-1438.
- **Parties** : suffrage, doxologies de saison des hymnes, `[Lectio Prima]` du propre, `dirge()`, `hymnshift`,
  `hymnmerge`. Preces dominicales : hors sujet si les gabarits le confirment (section 7).
- **Affichage** : chant (`gabc`), seconde langue, `$Ck`, `lineamenta`, `setbuild*`, `mLitany`,
  `versiculum_ante_laudes`, `necrologium`.
- **Papes** : `papal_rule`, `papal_prayer`, `papal_antiphon_dum_esset` à l'office. Leurs mots de règle n'existent que
  dans les dossiers monastiques.
- **Reports d'Écriture** : `Stransfer`, `tferifile`, `resolveitable`. Le mécanisme n'est pas porté : une seule de ses lignes
  joue en 1960, le 12 janvier, et son effet est l'option `do` de `january12Scripture`. `StJamesRule` est porté (lot L13) ;
  le dimanche, option `do` de `saintJamesEpistleBeginning` (section 9).
- **Antienne reprise avant le Carême** : `getseant` (`sp` l. 602-609, 631-642), que `getantvers` appelle à Vêpres. La
  table de 1960 n'a de ligne, de 1960 à 2300, qu'en 1998, 2004, 2009 et 2011, puis à partir de 2088 [exécuté] : aucun jour
  de 2020-2050. L4 porte `getantvers` **sans** cette branche, et l'écrit en commentaire. Raison : section 10, point 16.
- **Hors de la phase** : propres locaux, votifs autres que le Petit Office, psautier de Pie XII, traductions (phase
  7), Angélus et prières hors de l'office (phase 6), anticipation de Matines la veille (affaire d'écran ; CR n. 144).

## 3. Types

`packages/liturgy-engine/src/office/office-types.ts` (lot L1), exportés par l'index. Types seuls.

### 3.1 Les cinq objets

| Type | Ce qu'il dit | Rempli par |
|---|---|---|
| `HourOffice` | quel office, de quel côté, avec quelles mémoires ; jour civil et jour de l'office ; semaine, semaine du mois, temps, couleur, commun, Écriture courante, schéma de Laudes, lignes des [Rule] lues, explication | L6, L7 |
| `OfficeRule` | lecture fermée d'**une** [Rule] : un champ par mot connu, `unknownWords` pour le reste | L3 |
| `HourContext` | office, `HourRules` (les cinq règles de l'heure), réglages, lecteur de textes ; immuable | L8 |
| `PsalmAssignment` | une antienne, ses psaumes par versets, la source de chacun | L9, L10, L12 |
| `ComposedHour` | parties, dans l'ordre du gabarit : textes, psaumes, omissions avec raison, absences ; explication | L8 à L16 |

De la date à l'heure, une seule fonction (`src/office/compute-hour.ts`, réunion des lots L6, L8 et L9) :
`computeHour(date, hour, { data, texts, settings, isPriest }): ComposedHour`. Elle enchaîne `computeHourOffice` et
`composeHour` par `openHourContext(office, …)`, qui décrit le jour, ouvre les textes et prend un carnet neuf. Un contexte
ne sert qu'à une composition. `computeHourOffice` part de la date et refait l'occurrence à chaque heure : `LiturgicalDay`
(`computeLiturgicalDay`) n'y entre pas ; il ne dit que Laudes et la messe.

`LittleOffice` prend la place de `HourOffice` au Petit Office (L16) : même base (`HourOfficeBase`), sans mémoire, sans
concurrence, sans Écriture du jour. Le champ `kind` les distingue ; une partie qui lit une mémoire doit le regarder.

### 3.2 Points de contrat

1. **Côté à trois valeurs** (`OfficeSide`) : 1, Ires Vêpres ; 2, de Matines à None ; 3, IIes Vêpres. Un booléen
   perdrait le choix des sections `[Ant 2]`, `[Oratio 3]`.
2. **Férie du jour civil** pour les psaumes et pour les conditions : le samedi soir vaut 7 chez DO (`SS` l. 28), même
   quand l'office est du dimanche. `officeDate` dit le jour de l'office.
3. **Un seul calcul pour Vêpres et Complies** : Complies reprend l'office des Vêpres. Seuls `hour`,
   `commemorations` et `commemorationTitle` (vides à Complies ; DO vide `$dayname[2]`, `hc` l. 1441) diffèrent. `concurrent.isCommemoratedAtVespers` parle des Vêpres : même valeur aux deux heures.
4. **Une absence n'est jamais un texte** : là où DO écrit « missing » ou « versus missing », le moteur rend
   `HourAbsence` (fichier et section cherchés). L'app l'affiche absente.
5. **Une omission voulue porte sa raison** (`HourOmission`) : règle, temps, nature de l'office, classe, remplacée,
   dite par l'heure qui suit, texte que ses conditions vident ; et ses numéros du Code.
6. **Chaque morceau garde ses sources**, avec leur provenance (`proper-of-time`, `proper-of-saints`, `common`,
   `psalter`, `ordinary`). La phrase de DO (« ex Proprio Sanctorum ») n'est pas portée : l'app compose la sienne.
7. **Aucun état partagé.** DO emploie une trentaine de variables globales, dont deux `$precesferiales` distinctes. Une
   partie qui en renseigne une autre (preces dites, litanies dites) le rend dans son résultat.
8. L'ordre des clés de `HourPartKey` n'est pas celui de la prière : il vient des gabarits (section 7).
9. **Cinq règles, pas une** (`HourRuleSet`) : office, commun, commun « ex » seulement, mémoire du jour, Écriture. Chaque
   mot se cherche dans celles que dit le premier tableau d'[office.md](../office.md), section 11. `$communerule`
   (ligne de [Rank] « ex ») et `$commune{Rule}` (« ex » ou « vide ») sont deux champs. La règle d'un office commémoré
   est avec lui (`HourCommemoration.ruleLines`).
10. **Psaumes : deux champs** (`majorHourPsalms`, `minorHourPsalms`). Une même règle peut donner le dimanche à Laudes et
    la férie à Tierce (2 et 24 octobre).

### 3.3 Réemploi

Tels quels : `TextSource`, `TextReader`, `CivilDate`, `DayOfWeek`, `LiturgicalWeek`, `LiturgicalSeason`,
`ColorAssignment`, `CommuneReference`, `WinnerOrigin`, `ExplanationStep`, `AppliedDecision`, `EngineSettings`. Modèle
de `ComposedHour` : `src/mass/ordinary/ordinary-types.ts`. Le contrat de la base (`engine-data.ts`) ne change pas, une
fois les gabarits ajoutés (vérifié sur les fichiers lus en dix jours).

### 3.4 Textes jamais réécrits

Comme à la messe : un morceau est une suite de lignes de la base. Seules exceptions, déjà celles de DO : « N. »
remplacé par le nom du saint ou du pape, « Allelúja » ajouté ou ôté selon le temps (CR n. 195, 206), signes de coupe
de l'invitatoire ôtés, intonation reprise marquée « ‡ ». L'orthographe (« j » ou « i ») suit la réponse attendue pour
la messe.

### 3.5 Explication et catalogue

- Chaque choix note une règle (`ExplanationStep`), comme en phase 2.
- `explanation/rule-catalogue.ts` réunit neuf fichiers de l'office (`rule-catalogue-office-….ts`), ouverts vides au lot
  L1. Chacun est à un lot, ou à deux lots qui se suivent ; un test garde les préfixes (`rule-catalogue.test.ts`) :

| Fichier | Préfixes | Lots |
|---|---|---|
| `-psalmody.ts` | `psalmody.` | L5 |
| `-concurrence.ts` | `concurrence.` | L6, puis L7 |
| `-structure.ts` | `hour.` | L8 |
| `-minor-hours.ts` | `minorhour.`, `compline.` | L9 (psaumes de Prime compris) |
| `-lauds-vespers.ts` | `lauds.`, `vespers.` | L10 |
| `-orations.ts` | `oration.` | L11 |
| `-matins.ts` | `matins.` | L12, puis L13 |
| `-prime.ts` | `prime.` | L14 |
| `-special-days.ts` | `specialday.`, `littleoffice.` | L15, puis L16 |

- Les règles de lecture des textes (`texts.`) restent dans `rule-catalogue.ts` : L4 seul y ajoute.
- Une règle s'ajoute avec son code, jamais avant. Une règle propre à DO entre aussi dans `docs/fidelite.md`, comme
  l'exige `do-only-rules-files.test.ts`.

## 4. Choix de portage

### 4.1 Contradictions des études, tranchées techniquement

| Sujet | Choix |
|---|---|
| Concurrence : branches de DO, ou Code ? | Branches et nombres de DO dans le moteur ; tableau par classes en test seulement |
| `Stransfer`, `StJamesRule`, `tferifile`, `resolveitable` | Leur effet en 1960 est l'option `do` de deux entrées du registre (lot L13) ; le mécanisme général, non : une seule ligne joue |
| `[Special Vespera 1]` de Pâques | Pas rendu : DO ne l'atteint jamais. Un test garde les IIes Vêpres du 4 avril 2026 |
| `processConditionalLines` sur un `__preamble` | Interdit sur un psaume, l'invitatoire et l'Ordo de la messe ; **permis** sur les gabarits, dont les lignes se conditionnent à chaque appel (`ho` l. 597) |
| Clés de comparaison | Une famille : `hours.<h>.*` |
| Oraison de Matines | Portée comme DO, qui la montre toujours ; l'affichage est au propriétaire (section 10) |

### 4.2 Nombres de rang

Le rang de DO est un nombre (de 1 à 7), pas une classe. Le Code compare des classes ; DO des nombres, et ne corrige
que « saint de Ire classe devant un dimanche » (`hc` l. 1213-1230). Le moteur garde le nombre (`HourOffice.rank`). Un
test confronte chaque soir de 2020-2050 au tableau CONC par classes (office, et mémoire de l'autre office). Un seul écart,
le 1er juillet 2038, attribué à une décision ; un autre fait échouer. L'étude en comptait un second, le 24 juin 2038 : il
est dans la mémoire **dite** (`concurrentUnderHighestRank`, lot L7).

### 4.3 Conditions du soir

- Porter les branches « Vêpres ou Complies » du temps et du nom du jour (`SS` l. 165-252), avec un test de table.
- Le résultat ne change que par la férie, pour l'office romain : 223 lignes conditionnelles recensées, un seul sujet
  sensible au soir. Un test avec la base doit signaler une condition nouvelle.
- `text-conditions.ts` sert aussi la messe : la comparaison de la messe reste à 0 écart nouveau après L4.

### 4.4 Pièges du Perl

- `Capitulum Versum 2` passe avant `Omit` ; `Omit` prend le premier mot du titre de la partie.
- La clé des mémoires se compare **en chaîne**, comme en phase 2.
- `$communerule` d'un votif reste celui du jour : au Petit Office, ne lire ni commun ni mémoire du jour.
- `$communerule` ne se déduit pas du type du commun : le samedi de la Vierge, la ligne de [Rank] dit « ex C10… » et
  `$communetype` reste « vide » (`hc` l. 1866-1875).
- `getantvers` contient `getseant`, qui n'est pas porté (section 2).
- DO garde un cache des fichiers déjà lus (`setupstring`) : il fausse une heure calculée après une autre. L'oracle le
  vide à chaque heure (section 6).

## 5. Lots

### 5.1 Tableau

| Lot | Contenu | Dépend de | Taille |
|---|---|---|---|
| L0 | Gabarits : fichiers, `divinum-officium.json`, fiche `do-latin`, base, relevé des conditions de 1960 | accord du propriétaire | petit |
| L1 | Ce document, [office.md](../office.md), types, questions au registre | rien | moyen |
| L2 | Oracle des heures et comparateur | rien ; L0 pour les clés de structure | gros |
| L3 | `OfficeRule` | L1 | moyen |
| L4 | Lecteur de textes de l'office | L1 | gros |
| L5 | Psaume et prières | L1 | moyen |
| L6 | Concurrence : choix de l'office | L2 pour comparer | gros |
| L7 | Concurrence : mémoires, semaine, couleur, temps, décisions | L6 | gros |
| L8 | Répartiteur d'une heure | L0, L3, L4, L5 | gros |
| L9 | Tierce, Sexte, None, Complies, psaumes de Prime, antienne finale | L3, L4, L5 ; L6 (Complies) ; L8 (assembler) | moyen |
| L10 | Laudes et Vêpres : psaumes à preces | L3, L4, L5 ; L6 (Vêpres) | gros |
| L11 | Oraison, mémoires, conclusions, litanies | L3, L4 ; L7 (Vêpres) | gros |
| L12 | Matines, chant : type, invitatoire, hymne, psaumes, versets, bénédictions | L3, L4, L5 | gros |
| L13 | Matines, lectures : leçons, répons, *Te Deum* | L3, L4 ; type de L12 | gros |
| L14 | Prime : répons, leçon brève, martyrologe | L3, L4 ; L8, et psaumes de L9 (assembler) | moyen |
| L15 | Jours à part | L8 à L14 | gros |
| L16 | Petit Office ; passe `C12` de l'oracle | L6 (soir), L8, L10 à L13 ; réponses de la section 10 | moyen |
| L17 | Commande `hour`, explication par heure, mesure de performance | L8, L9 | moyen |
| L18 | Écran d'une heure, passage d'une heure à l'autre | `ComposedHour` ; L9 | gros |
| L19 | Bilan : plage entière, écarts classés, dossier du propriétaire, CI Linux, documents | tous | moyen |

**État au 29 décembre 2026** : L0 à L5 faits, relus, corrigés, réunis sur `feature/phase-5-office`. L6, L8, L9, L10 et
L14 faits, relus, corrigés, réunis sur `feature/phase-5-heures`. L7 et L11 faits, relus, corrigés, réunis aux précédents ;
L12, L13 et L17 faits, relus, corrigés, réunis aux autres sur `feature/phase-5-huit-heures` ; L15 fait sur cette
branche, à relire : **les huit heures se composent en entier**, office, mémoires et textes choisis par le moteur, égales
à DO chaque jour de 2020 à 2050 sous la politique de fidélité ; sous les réglages courants, 25 heures ont un autre
texte, chacune par une décision du registre ([office.md](../office.md), début).
L18 fait sur `feature/phase-5-piste-ecran`, relu et corrigé, Complies essayées sur l'émulateur Android seulement ; sur
`feature/phase-5-ecran-huit-heures`, l'onglet Office ouvre les huit heures : **à relire**, et à voir à l'écran.
L16 fait sur `feature/petit-office` (moteur, passe `C12` de l'oracle, comparaison), **à relire** ([office.md](../office.md), section 12).

### 5.2 Contrat de chaque lot

Noms de fonctions proposés ; un lot peut les changer s'il corrige ce document. « Preuve » : ce qui doit passer avant
la fusion, en plus de `typecheck`, `lint`, `format:check` et `test`.

- **L0.** Entrée : l'accord, puis `npm run contenu:sources`. Sortie : six gabarits dans la base, domaine `horas` ;
  liste de leurs lignes conditionnelles et de ce que 1960 garde, dans [office.md](../office.md). Preuve :
  `verifier-droits`, non-régression à 0 `changed`, tests de contenu. Fait seul : il change les motifs de la copie,
  donc l'oracle de la messe se recalcule.
- **L1.** Ce lot. Preuve : tests du registre et du dossier.
- **L2.** Entrée : DO, jamais modifié. Sortie : `liturgie:oracle -- --hours` (un fichier par an), comparateur inactif
  par défaut, clés `hours.<h>.*`, `hours-expected-counts.json`. Preuve : gagnant et mémoires de Laudes égaux à ceux de
  l'oracle actuel ; deux heures lancées dans un ordre ou dans l'autre donnent la même sortie (26 décembre 2026) ;
  unités vides comptées à part ; décisions des **deux** jours réunies pour Vêpres et Complies.
- **L3.** `readOfficeRule(rule: RuleLines): OfficeRule`, pour la [Rule] de **n'importe quel** fichier, et
  `readHourRules(lines: HourRuleSet<RuleLines>): HourRules`, qui la lance sur chacune des cinq. L3 ne cherche aucun
  fichier : L6 lui donne les lignes. Et `omitsSection(rule: OfficeRule, titleWord: string, hour: OfficeHour): boolean` :
  la partie est omise à cette heure (`sp` l. 89-95, titre comparé par le début, sans la casse). Preuve : test avec la
  base qui lit la [Rule] de chaque gagnant, commun, office commémoré et fichier d'Écriture de 2020-2050 et exige
  `unknownWords` vide ; chaque ligne des tableaux 11.1 à 11.4 d'office.md a un exemple ; 2 octobre (deux jeux de
  psaumes) et 16 août (règle du commun).
- **L4.** Conditions de l'heure, commun pascal d'après le fichier le plus externe, `getproprium`, `getantvers` (sans
  `getseant`), `gettempora`, semaine du mois du lendemain ; noms des saints et des papes sortis de `src/mass/`, sans
  changer la messe. Preuve : `liturgie:comparer -- --check` inchangé ; test de table des conditions du soir ; aucun
  renvoi gardé non résolu parmi ceux que lit l'office.
- **L5.** `readPsalm(reference, context, { antiphon, hasDoxology })` : versets, lettres, « ‡ », cantiques ; rend le
  psaume et sa doxologie, un morceau, une omission notée, ou rien (*Benedícite*). `expandPrayer(context, token)` :
  prières `$…` et `&…`. `splitHourText(context, text, origin)` : un texte entier, ses appels développés à leur place ;
  l'antienne de la ligne juste avant un psaume lui est passée. `seasonal-alleluia.ts` : « Allelúja » ajouté ou ôté.
  Contexte : `PrayerContext`, une part de `HourContext`. Preuve : psaumes d'un mois entier égaux à DO ; 31 janvier 2026,
  Vêpres et Complies.
- **L6.** **Fait, relu, corrigé et réuni le 25 décembre 2026.** `computeHourOffice(date, hour, data, settings): HourOffice` :
  demain vu de la veille, aujourd'hui vu à Vêpres, branches C1 à C7, explication. Remplit `ruleLines` depuis `CalendarData` : `exCommune` d'après la ligne de
  [Rank], `commune` dans les deux cas, `commemoration` et `scripture` s'il y en a. Preuve : `winner`, `side`, `rank`,
  `commune`, `dayOfWeek` et `laudsScheme` de toute heure à 0 écart non classé sur 2020-2050 ; 8 janvier 2026 et 2
  novembre 2024 ; test par classes (4.2). Demandé par L4, pour ses textes (`OfficeTextDay`) : le titre entier de l'office
  (`$dayname[1]` : titre, rang ancien, ligne du commun ; `hc` l. 518, 531, 649, 661) ; l'office commémoré, fichier et
  côté, à toute heure, même sans mémoire dite (`hc` l. 1804-1806) ; son titre (`$dayname[2]`), qui peut rester sans lui.
  Relevé par L3 : DO réécrit parfois `$rule` avant de la lire, `readOfficeRule` non. Le samedi de la Vierge est déjà
  fait (`precedence.ts`) ; `sp` l. 351 n'a aucun cas en 2020-2050 ; reste le Petit Office (L16).
  Ce que L6 laisse, et ce qu'il a établi :
  - **Types.** `HourOffice` gagne `title`, `commemorated` et `commemorationTitle` ; `commemorations` valait `null`
    à Laudes et à Vêpres (rempli par L7) ; `color` peut valoir `null`. `title` n'a pas la ligne du commun : les mots cherchés y sont les
    mêmes, 11 323 soirs. `describeOfficeTextDay` (L4) reçoit donc l'office lui-même pour ses « détails », et n'y prend
    que ces trois champs.
  - **Moment.** Le calendrier et l'occurrence reçoivent un `OfficeMoment` facultatif (`day-hour`, `second-vespers`,
    `eve`) ; absent, le calcul de Laudes et de la messe est celui de la phase 2.
  - **Place de L7.** `resolveConcurrence` rend les mémoires des deux jours avant tout filtre (`dayMemories`,
    `nextDayMemories`) ; L7 les filtre. `$monthday` de DO est ce que laisse le dernier appel d'`officestring`, parfois
    celui d'une mémoire : reproduit par L7 (`eveningMonthWeek`, 322 soirs).
- **L7.** **Fait, relu, corrigé et réuni le 25 décembre 2026.** Filtres et mémoires du soir, semaine, couleur, temps ; points de
  décision des entrées de la concurrence (section 9). Entre deux jours du temporal, « no commemoratio » se lit dans la
  règle du **lendemain** (`hc` l. 1149 ; `docs/office.md`, 11.4). Preuve : `concurrent`, `commemorations`, `week`,
  `monthWeek`, `color` et `scripture` à 0 écart ; chaque option testée sans base et avec ; impact mesuré. Ce que L7
  laisse, et ce qu'il a établi :
  - **Pour L11.** `HourOffice.commemorations` est la liste **dite** : filtrée, triée, limitée. Ne pas la filtrer de nouveau
    avec la [Rule] de l'office : sous `newYearsEveConcurrence` (`commemorate-day`), la mémoire passe outre « no
    commemoratio ». Chaque mémoire porte son côté : `Ant 1` ou `Ant 3`, et sa [Rule] (`ruleLines`). Quatre-Temps de
    septembre sous S. Matthieu, option `laudes-and-vespers` : leur antienne du soir est `[Ant 3]` de `Tempora/093-3` et
    `093-5` (VAR n. 37).
  - **Pour L13.** La semaine du mois est `HourOffice.monthWeek`. Les textes s'ouvrent avec la même lecture des semaines
    omises (`monthWeekReading`, passée au lecteur) : ne pas recalculer la semaine sans elle.
  - **Pour L16.** Le Petit Office n'a pas de mémoires : ne pas lire `commemorations`. L'Avent et le Carême
    de son formulaire suivent l'office de l'heure (`week` : le samedi soir, celle du dimanche) ; Noël, la date civile
    (`hc` l. 1885-1893).
  - **Décisions des heures.** `DECISION_POINTS_OF_THE_HOURS` les nomme ; `liturgie:comparer` sans `--hours` ne les compte
    pas. Un lot qui branche une décision des heures l'y ajoute, avec ses jours dans `hour-decision-days.test.ts`.
    `listDayDecisions` lit Laudes ; `listHourDecisions` lit, à l'heure comparée, les décisions des heures seules. Une
    décision que la composition d'une heure consulte s'ajoute à `listHourDecisions`, à cette heure seulement.
- **L8.** `composeHour(context): ComposedHour` : gabarit conditionné, étiquettes, `Omit`, `[Prelude]`, `[Special]`,
  `Capitulum Versum 2`, `Limit`, conclusion propre. Preuve : clé `script` des heures assemblées ; heures `[Special]`
  du triduum et du 2 novembre. Fait : `buildHourScript` (le script, avant les appels) et `composeHour` (l'heure à lire) ;
  règles et preuves dans `docs/office.md`, 11.7. Une partie est rendue par un **fournisseur**, une fonction par heure et
  par titre du gabarit (`hour-provider.ts`), que chaque lot met dans la table `providers.ts` de son dossier ; sans
  fournisseur, `HourPart.isAssembled` est faux. Trois reprises laissées par la fusion de L3 à L5, faites :
  - **Un seul accès aux textes.** `HourContext.texts: OfficeTexts` ; `HourContext.reader` est le sien. Une prière se lit
    par le même `readFileText`, preces comprises (provenance `psalter`). Une seule fonction ajoute « allelúja »
    (`addPaschalAlleluia`) : elle garde les sources et la marque d'un texte absent, et note la règle une fois.
  - **Types.** `HourPartKey` a `chapter-office` ; `HourPsalmPiece`, `heading` et `resumesAntiphon` ; `HourOmission`,
    `token` et `notice` ; `HourPart`, `title` et `isAssembled` ; `HourOmissionReason`, `empty-text`.
  - **Ce que l'appelant dit à une prière.** `HourContext.isPriest`, et ce que les parties déjà dites annoncent
    (`HourProgress` : preces, litanies). Les réglages d'une heure sont ceux de ses textes, sans copie.
- **L9.** Psaumes et antiennes des petites heures, Prime comprise, et de Complies (`psalmi_minor`) ; hymnes ; capitule
  et répons bref, sauf ceux de Prime ; antienne mariale. Lit `rules.office` et `rules.exCommune`. Preuve : Complies,
  première heure entière, à 0 écart non classé sur 2020-2050 ; 2 février, Vêpres et Complies. Fait : une fonction par
  partie (`selectMinorHourPsalmody`, `readMinorHourHymn`, `readMinorHourChapter`, `readMinorHourResponsory`,
  `readCompline…`, `selectComplineCanticle`, `readMarianAntiphon`), contexte `MinorHourContext`, une part de
  `HourContext`. Prouvé partie par partie ; et Complies entières avec l'assembleur de L8 et l'office de L6, sans rien
  prendre dans l'oracle : 11 323 jours sur 11 323 (`npm run liturgie:heures`). Clés actives : celles de Complies,
  `script` et `text` compris ; hymne et psaumes de Prime ; hymne, psaumes, capitule et répons de Tierce, Sexte et None ;
  verset à la place du capitule de Prime à None (L8).
- **Brancher une heure de plus** (L10 à L14). (1) Remplir la table `providers.ts` du dossier. (2) Rendre ses clés :
  `hours-engine-side.ts`, une fonction de lecture par lot, inscrite à son heure dans `TEXT_READERS` ; les déclarer dans
  `comparedKeys`, puis refaire les nombres par la commande. Un test exige que chaque clé active soit rendue, et elle
  seule. (3) Heure finie : l'ajouter à `ASSEMBLED_HOURS` (`tools/reference/src/liturgy/whole-hours.ts`), lui donner
  `readWholeHour` dans `TEXT_READERS` (`script` et `text`), activer ces deux clés. `npm run liturgie:heures` la compare
  alors ; `--office oracle` dit si un écart vient de l'office ou de la composition.
- **L10.** Antiennes, psaumes, capitule, hymne, verset, cantique, preces. Lit `rules.office` et `rules.commune` (« ex »
  ou « vide »), et `chapterReplacement` avant `omitsSection(…, 'Capitulum', …)` (`sp` l. 58-94). Preuve : `psalmody`,
  `chapter`, `hymn`, `versicle`, `canticle`, `preces` de Laudes et de Vêpres ; 2 et 10 octobre, 16 et 21 décembre
  2026, 16 août 2027. Fait : `selectMajorHourPsalmody`, `selectGospelCanticle`, `readMajorHourChapter`,
  `readMajorHourHymn`, `readMajorHourVersicle`, `readFerialPreces`, contexte `MajorHourContext`, une part de
  `HourContext`. Chaque partie égale à DO de 2020 à 2050, et l'heure entière avec l'oraison de l'oracle
  ([office.md](../office.md), 4.2). Il lit de L6 `monthWeek` (hymne d'hiver) et le titre de l'office, rang ancien compris
  (preces). La valeur du soir de `monthWeek` (`eveningMonthWeek`, 322 soirs) ne change aucun texte de Vêpres ni de Complies
  de 2020 à 2050. Clés actives depuis la réunion : les sept de chaque heure, `versicleInPlaceOfChapter` comprise, l'office
  choisi par le moteur, 0 différente sur ces années. Avec L11, Laudes et Vêpres sont entières.
- **L11.** **Fait, relu, corrigé et réuni le 25 décembre 2026.** Oraison de toute heure, `[Oratio Matutinum]`, texte des
  mémoires, conclusion unique, litanies. La règle de
  chaque mémoire se lit par `readOfficeRule(commemoration.ruleLines)` ; `Laudes Litania` aussi dans
  `rules.commemoration` et `rules.scripture`. Preuve : `collect` de toute heure, `commemorationTexts` et
  `commonConclusion` ; 22 février 2027, 2 avril 2026, 24 juin 2038. Nombre de jours où deux mémoires viennent du même
  commun : mesuré. Preuve faite deux fois ([office.md](../office.md), 8.4) : office et mémoires pris dans l'oracle, puis,
  depuis la réunion, calculés par le moteur. Ce que L11 laisse :
  - **Clés.** `collect` à six heures (Complies n'en ont pas : l'oraison est dans le gabarit), `commemorationTexts`,
    `commonConclusion` et `litany`, rendues par `readOrationContent` (`tools/reference`), actives.
  - **La liste n'est jamais refiltrée** : `HourOffice.commemorations` est ce qui se dit. `concurrent` peut être non nul
    sans mémoire dite. Un texte de mémoire introuvable (titre, antienne, verset, oraison) est **une** absence.
  - **Matines.** Leur oraison a sa clé, `hours.matins.collect`, active depuis la réunion des huit heures.
- **L12.** **Fait, relu, corrigé et réuni le 25 décembre 2026.** `computeMatinsPlan(context)` : nocturnes, invitatoire, hymne, psaumes, versets, absolutions, bénédictions.
  Preuve : clés `invitatory`, `hymn`, `nocturns`, `absolutions`, `benedictions` ; 21 janvier, 12 avril, 14 et 15 mai,
  1er, 6 et 25 décembre 2026, 5 avril 2027. Fait : `MatinsPlan` (type de 1960, invitatoire, hymne, nocturnes avec leurs
  bénédictions et le rang de leurs leçons) ; une fonction par partie, contexte `MatinsContext`, le même que celui des
  petites heures. Les cinq clés, et le script des trois sections, à 0 écart de 2020 à 2050, l'office pris dans l'oracle, puis,
  à la réunion des huit heures, choisi par le moteur (`readMatinsContent`,
  `tools/reference/src/liturgy/matins-reading.ts`).
  - **Type partagé.** `HourScriptCall` : un appel que le fournisseur développe lui-même. Le script garde son jeton
    (« &lectio(1) ») ; l'heure composée met ses paragraphes à sa place, ou dit qu'elle n'est pas assemblée
    (`HourPart.isAssembled`). Un paragraphe sans titre où il ne reste que des lignes vides n'est pas rendu. `NocturnPsalmody.versicle` : le verset d'un nocturne, texte ou absence.
  - **Questions au propriétaire**, sans entrée au registre ; le moteur fait comme DO : section 10, points 26, 27 et 29.
- **L13.** **Fait, relu, corrigé et réuni le 25 décembre 2026.** Remplit `src/office/matins/lessons.ts` (`buildLessonCall`).
  Source et numéro des leçons, réunion, légende, homélie, répons, *Te Deum* (avec son titre, que `&teDeum` ne rend pas). `Special Lectio` se lit dans `rules.commune`. Une leçon ne se cherche pas par `findProperText` : DO ne
  passe pas par `getproprium` ([office.md](../office.md), 6.1). Répons au temps de la Passion : section 10, point 21.
  Preuve : `lessons`, `responsories`, `teDeum` ; 12 janvier 2030, 2 mai 2021, 25 janvier. `scripture` est un choix de
  l'office : L6. Fait : `computeMatinsLesson` rend une leçon, son répons ou le *Te Deum* ; un « livre » (`LessonBook`) dit d'où
  se lit chaque section ; décisions `january12Scripture`, `saintJamesEpistleBeginning`, `conversionOfSaintPaulLesson`. Les
  trois clés et les Matines entières à 0 écart de 2020 à 2050, l'office, puis l'oraison, pris d'abord dans l'oracle ; depuis la
  réunion des huit heures, tout vient du moteur.
  - **Types partagés.** `MatinsContext.rules` a aussi la règle du commun ; `MatinsRule.apostleBooks` (« StJamesRule= »).
    Depuis la relecture, `LessonSource.ruleId` et `FirstNocturnBook.ruleId` : la règle qui dit d'où vient la leçon ; `null`,
    la leçon ne s'y lit pas, ou la règle d'une décision le dit déjà. Elle n'est notée que pour la leçon lue
    (`noteLessonSource`). L'explication ne passe pas par la comparaison avec DO : `listExplanationProblems`
    (`liturgy-engine/test/support/matins-explanation.ts`) la confronte au texte lu, avec et sans base.
  - **Questions au propriétaire**, sans entrée au registre ; le moteur fait comme DO : section 10, points 28 à 30.
- **L14.** Capitule, verset du répons bref ([office.md](../office.md), section 9), leçon brève, martyrologe du lendemain et
  lune, années bissextiles. Lit `Doxology=` dans `rules.office` et `rules.commemoration`. Preuve : `chapter`,
  `shortResponsory`, `shortLesson`, `martyrology` de Prime ; 4 juin, 1er juillet, 2 novembre et 31 décembre 2026, 28 et
  29 février 2028. Fait : `readPrimeChapter`, `readPrimeResponsory`, `readPrimeLesson`, `readMartyrology`,
  `computeMoonDay`, contexte `PrimeContext` ; ces quatre clés égales à DO chaque jour de 2020-2050, actives depuis la
  réunion, l'office choisi par le moteur ; la lune chaque jour de 1583 à 4099. L'oraison du triduum vient de L11 : Prime est
  entière. Au propriétaire : trois écarts entre DO et les *Variationes* du Martyrologe de 1960 (section 10,
  point 24 ; [office.md](../office.md), section 9).
- **L15.** **Fait le 25 décembre 2026, à relire.** Triduum, octaves, Noël, Épiphanie, défunts, samedi de la Vierge,
  Quatre-Temps, vigiles : relit chaque ligne de la section 10 d'[office.md](../office.md). Preuve : chaque heure de ces jours
  sur 2020-2050, à 0 écart non classé. Ce que L15 laisse, et ce qu'il a établi :
  - **Aucun texte n'a changé** : les lots L8 à L14 composaient déjà ces jours comme DO. Pas de dossier
    `src/office/special-days/` : les mots de la [Rule] et trois sections font tout. Ont changé les phrases : la rubrique de
    tête a sa règle (`specialday.prelude`) ; à la place du capitule, « un verset » ou « une antienne », selon le texte ;
    chaque texte pris à un commun ou à un autre office le nomme.
  - **Garde** : `liturgy-cli/test-content/special-days.test.ts`, un exemple par genre de jour, aux huit heures.
  - **Pour L16.** `isAssembled` n'attendait plus que le Petit Office : vrai partout depuis L16. Une [Rule] sans sa section `[Special <Heure>]` donne
    l'heure ordinaire, sans rien dire : DO aussi.
- **L16.** `computeLittleOffice(day: HourOffice, data: CalendarData, settings): LittleOffice`, puis `composeHour`, avec
  le même `HourContext` (réglages, lecteur de textes) que toute heure. Du jour, il ne lit que ce que DO lit (`hc`
  l. 1879-1960) : date et férie, heure, côté du soir, semaine (Avent ; Septuagésime et Carême), gagnant (25 mars :
  `C12A`), commun (`C11` : « Feria Te Deum » dans la règle). Rang, règle et commun rendus sont ceux du formulaire
  (`C12…`, « ex C11 »), jamais ceux du jour ; aucune mémoire. `ruleLines.exCommune` vaut `null` : DO y laisse la règle
  du jour, mais ne la lit pas, les petites heures et Complies étant écrites en entier (`[Special …]`). Preuve : passe
  `--votive C12` de l'oracle sur trois années (2035, Pâques tôt ; 2038, Pâques tard ; 2028, bissextile), puis
  `npm run liturgie:heures -- --votive C12` : 8 768 heures égales sur 8 768 (29 décembre 2026). Moteur fait (28 décembre 2026) :
  `src/office/little-office/`, et `computeLittleOfficeHour(date, hour, input)`, sœur de `computeHour`. La question du
  *Te Deum* est consultée à Matines seules, où il se dit. De l'Écriture du jour, `ruleLines.scripture`
  seule reste, sans aucun texte : DO en tire les litanies des Rogations d'avril ([office.md](../office.md), section 12).
- **L17.** `liturgy-cli hour <date> <heure>` : mêmes options que `day` et `mass`, étapes, « Décision à valider ».
  Mesure : les huit heures d'un jour, sous Node et `--jitless` ; objectif de la spécification : moins de 50 ms par
  jour sur téléphone. Fait : la commande, avec `--priest` (récitant ; faux par défaut, comme `HourInput.isPriest`), et
  `liturgie:mesurer -- --hours`. Ni l'une ni l'autre n'a de liste d'heures : ce qui manque se lit dans l'heure rendue
  (`isAssembled`, `HourAbsence`) ; un lot qui complète une heure n'a rien à changer au rendu ni à la mesure. Le cas des
  mémoires pas encore calculées, impossible depuis L7, est ôté à la réunion. L'explication par heure est celle du moteur
  (`office.explanation`, puis `explanation`). Relevé et durées : [office.md](../office.md), 14.1 ; la mesure est à refaire sur
  un poste au repos.
- **L18.** Écran d'une heure sur la page de lecture existante, reprise, passage à l'heure suivante, jour civil passé
  minuit. À l'affichage, comme DO : lettres des demi-versets ôtées, « ‡ » d'un verset changé en « † » (sauf la marque
  de reprise, « /:‡:/ »), point final d'une antienne (`hs` l. 398-424 ; `ho` l. 139). Après la fusion de la phase 4.
  **Codé le 25 décembre 2026**, pour les huit heures. Un test avec la base échoue si une partie d'une heure n'est pas
  assemblée, n'a pas de nom français ou montre une marque de la base. Affichage : [office.md](../office.md), 4.6. Heure du
  moment, heure suivante, jour passé minuit : [parcours-utilisateur.md](../parcours-utilisateur.md), « Office ».
- **L19.** Plage entière, écarts classés, dossier du propriétaire, pages du bréviaire à relire à la main, CI sous
  Linux, documents, `CHANGELOG.md`.

### 5.3 Ordre et PR

1. L1. Demande au propriétaire pour L0 en même temps.
2. L2, L3, L4, L5 en parallèle, quatre dossiers différents. L0 dès l'accord.
3. L6 puis L7, à la même personne. L8 dès que L0, L3, L4 et L5 sont là.
4. L9, L10, L12 puis L13, L14 en parallèle. L11 commence par Laudes, finit après L7.
5. L15, puis L16. L17 et L18 dès la première heure assemblée.
6. L19.

Première heure entière : **Complies**. Peu de textes, aucune mémoire : elle prouve gabarit, répartiteur, psaume,
concurrence, comparaison, commande et écran. Matines en dernier.

PR : (1) L0 à L5 ; (2) L6, L7 ; (3) L8 à L11, L14 ; (4) L12, L13, L15 ; (5) L16 à L19.

### 5.4 Qui écrit où

| Lots | Fichiers propres |
|---|---|
| L2 | `tools/reference/perl/hours-oracle.pl`, `tools/reference/src/liturgy/hours-*.ts`, `hours-expected-counts.json` |
| L3 | `packages/liturgy-engine/src/office/office-rule.ts`, `hour-rules.ts` |
| L4 | `src/text/` (seul à y toucher), `src/office/texts/`, déplacement de `src/mass/oration-names.ts` |
| L5 | `src/office/psalms/`, `src/office/prayers/` |
| L6, L7 | `src/concurrence/` ; `src/precedence/`, `src/calendar/`, `src/commemorations/`, `src/color/`, `src/dates/liturgical-season.ts` |
| L8 | `src/office/hour-*.ts` (sauf `hour-rules.ts`), `compose-hour.ts`, `whole-hour.ts`, `litany-days.ts` ; `src/explanation/note-rule-once.ts` |
| L9, L10, L14 | `src/office/minor-hours/`, `compline/`, `lauds-vespers/`, `prime/` ; dans chaque dossier, `providers.ts` est la table que `hour-parts.ts` réunit |
| L11 | `src/office/orations/` ; lit `src/commemorations/` sans l'écrire |
| L12, L13 | `src/office/matins/` |
| L15 | aucun dossier : catalogue `-special-days.ts`, phrases des autres lots |
| L16 | `src/office/little-office/` |
| L17 | `packages/liturgy-cli/src/render-hour*.ts`, `hour-completeness.ts`, `parse-arguments.ts` ; `tools/reference/src/liturgy/measure-*.ts`, `processor-load.ts` |
| L18 | `apps/mobile/src/screens/office/`, `packages/text-markup` ; `src/preferences/hour-position.ts`, `src/navigation/` (place à reprendre) |

Fichiers que plusieurs lots complètent :

| Fichier | Règle |
|---|---|
| `rule-catalogue-office-….ts` | tableau de 3.5 : un seul lot à la fois |
| `src/office/office-types.ts` | L3, puis L6 et L8, chacun pour son type (`OfficeRule` ; `HourOffice` ; `HourContext`, `ComposedHour`). Un autre lot **demande** : un type partagé se change seul, dans un commit à part, fusionné avant les lots en cours |
| `docs/office.md` | chaque lot, dans la section de ses règles seulement (L6, L7 : 3 ; L9 : 4.1, 6.3 ; L10 : 4.2, 6.2, 7 ; L11 : 8 ; L12, L13 : 5 ; L14 : 9 ; L15 : 10 ; L3 : 11 ; L16 : 12). Sections 1, 2, 13 et 14, et l'état en tête : à la fusion. `office-documents-files.test.ts` exige que cet état suive 5.1, et la section 7 les clés actives |
| `docs/fidelite.md` | une ligne par règle propre à DO, avec la règle ; le nombre total se recompte à la fusion (`do-only-rules-files.test.ts`) |
| `tools/reference/hours-expected-counts.json` | chaque lot n'ajoute à `comparedKeys` que ses clés (section 6). Les nombres ne se fusionnent **jamais** à la main : après la fusion, relancer `--update-expected-counts` et relire le diff |
| `tools/reference/src/liturgy/hours-engine-side.ts` | créé par L6, le premier à activer une clé ; ensuite une fonction de lecture par lot |

Fichiers protégés : registre (`decision-register.ts`, `docs/decisions-rubriques.md`, dossier) : L1, puis L7 seul ; un
autre lot **demande** une entrée. `src/index.ts`, `package-lock.json`, `CLAUDE.md`, `CHANGELOG.md` : à la fusion.
`liturgy-expected-counts.json` : inchangé par la phase 5, sauf si la messe bouge.

### 5.5 Relecture

- Double relecture (deux angles, deux tours au plus) : L4, L6, L7, L8, L10 à L13, L15.
- Un tour : L2, L3, L5, L9, L14, L16, L17, L18.
- Aucune pour L0 et L1, sauf les règles citées, relues dans le Perl par le lot qui les code.

## 6. Oracle et clés de comparaison

- Une ligne par heure : jour civil, heure, office, côté, office concurrent, commun, Écriture, semaine, schéma de
  Laudes, script (étiquettes et textes), appels (`$…`, `&…`), texte entier. Textes définis une seule fois, comme
  `--ordinary`.
- Avant **chaque** heure : vider le cache de `setupstring` et relancer `load_languages_data`. Sinon la seconde heure
  lit des textes conditionnés pour la première, sans erreur. Un test garde le cas (26 décembre 2026).
- Adresse d'une unité : `<date>|<heure>|<clé>`. Heures : `matins`, `lauds`, `prime`, `terce`, `sext`, `none`,
  `vespers`, `compline`.

| Famille | Clés après `hours.<h>.` (`hours-keys.ts` fait foi) |
|---|---|
| Choix, toute heure | `winner`, `rank`, `side`, `color`, `commune`, `week`, `dayOfWeek`, `laudsScheme`, `monthWeek` ; Vêpres et Complies : `concurrent` |
| Matines | `scripture`, `invitatory`, `hymn`, `nocturns`, `absolutions`, `benedictions`, `lessons`, `responsories`, `teDeum`, `collect`, `prelude`, `ownConclusion` |
| Laudes, Vêpres | `psalmody`, `chapter`, `hymn`, `versicle`, `canticle`, `preces`, `collect`, `commemorations`, `commemorationTexts`, `commonConclusion`, `prelude`, `ownConclusion` ; Laudes : `litany` |
| Prime | `hymn`, `psalmody`, `chapter`, `shortResponsory`, `collect`, `martyrology`, `shortLesson` |
| Tierce, Sexte, None | `hymn`, `psalmody`, `chapter`, `shortResponsory`, `preces`, `collect` |
| Complies | `hymn`, `psalmody`, `chapter`, `shortResponsory`, `canticle`, `shortLesson`, `finalAntiphon` |
| Laudes à Vêpres | `versicleInPlaceOfChapter` |
| Structure, toute heure | `script`, `text` ; `preces` aussi à Prime et à Complies, où elle est toujours vide |

- **Activer une clé**, dans le lot qui la calcule : (1) rendre sa valeur du côté du moteur
  (`tools/reference/src/liturgy/hours-engine-side.ts`, une fonction de lecture par lot) ; (2) l'écrire dans `comparedKeys`
  (`"hours.lauds.winner": "active"`) ; (3) `npm run liturgie:comparer -- --hours --update-expected-counts`, puis relire
  le diff ; (4) mettre à jour la liste des clés encore inactives (`tools/reference/README.md`, contrôlé par `npm test`) et
  remesurer les lignes `hours.…` du registre (`npm run test:oracle`, `hour-decision-impact.test.ts`). La mise à jour garde
  `comparedKeys` et refait les nombres. Mode d'emploi : `tools/reference/README.md`.
- `null` des deux côtés n'est pas « identique » : les heures `[Special …]` n'ont qu'une clé utile, `script`. Les
  unités vides se comptent à part et s'affichent.
- Coût estimé par les études : 90 584 heures, 2 à 4 h de calcul cumulé, 60 Mo de textes (**supposé**, règle de trois).
  En PR, un échantillon d'années ; plage entière à la main, ou de nuit ; job de CI à part.

## 7. Ce que disent les gabarits

Lot L0, 24 décembre 2026 : le propriétaire a donné son accord, les six fichiers sont dans la copie et dans la base. Les
autres sections le disent depuis la fusion des lots L3 à L5. L'ordre et les lignes de chaque heure :
[office.md](../office.md), 2.1. Réponses à ce qui attendait :

| Ce qui attendait | Réponse, en 1960 |
|---|---|
| Ordre des parties (`ComposedHour.parts`, clé `script`) | une seule suite de lignes par gabarit, chaque jour de 2020-2050 : elle se lit dans la base, elle ne s'écrit pas dans le code |
| « Pater », « Ave », « Credo » | « Pater » dans `De Officio Capituli` (Prime) et à Complies ; ni « Ave », ni « Credo », ni prière secrète au début ou à la fin |
| `#Preces Dominicales`, `#Suffragium`, `#Commemoratio defunctorum` | absents à toute heure : branches à ne pas porter (section 2, confirmée) |
| `#Preces Feriales` | à Laudes et à Vêpres seulement |
| `De Officio Capituli` | à Prime, entre le martyrologe et la leçon brève. C'est une section à part : une omission du martyrologe ne l'emporte pas (`sp` l. 85-89) |
| Examen de conscience | rubrique `$rubrica examen` à Complies, puis `$Pater noster` |
| Oraison et conclusion de Matines | présentes, après `$rubrica Matutinum` |
| Antienne de la Vierge | dernière ligne de Complies, nulle part ailleurs |

Pour le répartiteur (L8) :

- Lire `horas/Ordinarium/<Heure>`, `__preamble` (`Minor` pour Tierce, Sexte et None) ; appliquer
  `processConditionalLines` au texte entier ; ajouter `#Prelude` et une ligne vide en tête (`ho` l. 607-608).
- Dix-huit titres en 1960 : `#Prelude`, `#Incipit`, `#Invitatorium`, `#Hymnus`, `#Psalmi cum lectionibus`, `#Psalmi`,
  `#Capitulum Hymnus Versus`, `#Capitulum Responsorium Versus`, `#Canticum: Benedictus`, `#Canticum: Magnificat`,
  `#Canticum: Nunc dimittis`, `#Preces Feriales`, `#Oratio`, `#Conclusio`, `#Martyrologium`, `#De Officio Capituli`,
  `#Lectio brevis`, `#Antiphona finalis`. Un titre inconnu est une erreur.
- Le gabarit agit sur le **contenu** : `#Preces Feriales` décide si l'oraison qui suit garde « Dómine, exáudi ».
- Trois parties viennent de `specials`, pas du gabarit : prélude, litanies, conclusion propre. L'oracle des heures les
  donne à part (`prelude`, `litany`, `ownConclusion`) et compte toute ligne qu'aucune clé ne lit.

Clés `script`, `text` et `preces` : disponibles à chaque heure (`preces` : sauf Matines), plus suspendues. `script` et
`text` actives à Matines, à Laudes, à Prime, à Tierce, à Sexte, à None, à Vêpres, à Complies (réunion des lots L6 à L14) ;
`preces` active à Laudes, à Vêpres.

Deux points d'affichage nés des gabarits, au propriétaire : fin de Matines (section 10, point 10 ; la règle est claire,
n. 179a, 246 et rubrique de DO) ; examen ou « Pater » à Complies (section 10, point 17).

**Rien ne s'écrit de mémoire**, ni dans le code, ni dans un test : tout se lit dans la base.

## 8. Risques et cas limites

| Risque | Parade |
|---|---|
| Pas de gabarits : aucune heure entière | Levé au lot L0 |
| Les gabarits démentent une attente | Relevé fait au lot L0 : section 7 |
| L4 casse la messe | Comparaison de la messe inchangée avant la fusion |
| Oracle faux sans bruit (cache, conditions du soir) | Cache vidé à chaque heure ; test d'ordre des heures |
| « `null` des deux côtés est identique » | Unités vides comptées ; clé `script` exigée pour ces heures |
| Nombres de rang pris pour des classes | Nombres dans le moteur, classes dans un test seulement |
| Écart d'un soir causé par une décision du lendemain | Décisions des deux jours réunies dès L2 |
| [Rule] lue par des expressions sans ancre | `OfficeRule` fermée ; mot inconnu refusé |
| Performance de Matines sur téléphone | Mesure dès la première heure ; ne composer qu'une heure à la fois |
| Travail parallèle dans `apps/mobile` | L18 après la phase 4 |
| Numéros du Code pris dans une traduction | « à vérifier » partout ; question Q-E1 |

Cas à garder en tests :

| Date | Ce qu'elle éprouve |
|---|---|
| 2026-10-10 Vêpres | férie 7 des conditions, semaine du mois du lendemain, psaumes du samedi |
| 2026-01-31 Vêpres, Complies | « Allelúja », puis « Laus tibi » |
| 2027-02-02 Vêpres, Complies | *Alma*, puis *Ave Regína* |
| 2026-04-02 Matines, Laudes | oraison sans, puis avec « Christus factus est » |
| 2027-02-22 Laudes, Vêpres | S. Pierre et S. Paul sous une conclusion, puis la férie avec la sienne |
| 2026-04-04 Vêpres | IIes Vêpres du Samedi saint |
| 2026-04-12, 2026-05-14 Matines | antienne pascale unique ; antiennes propres de l'Ascension |
| 2026-11-02, 2025-11-03 | défunts, le 2 puis le 3 novembre |
| 2023-12-23, 2028-12-24 | IVe dimanche de l'Avent la veille ; vigile de Noël un dimanche |
| 2026-12-31 | `Nat32`, année suivante au martyrologe |
| 2028-02-28, 2028-02-29 Prime | martyrologe et lune, année bissextile |
| 2030-01-12, 2021-05-02 | ordre des leçons de l'Écriture |
| 2026-10-02 Laudes, Tierce | `Psalmi Dominica` et `Horas1960 feria` ensemble |
| 2027-08-16 Vêpres | cinquième psaume donné par la règle du commun |
| 2026-01-05, 2026-01-08, 2024-11-02 Vêpres | semaine `Nat5` ; IIes Vêpres d'une férie de rang 1.2 ; défunts un samedi |
| 2026-12-01, 2026-05-15, 2027-04-05 Matines | verset de l'Avent ; verset de `Tempora/Pasc5-4` ; `Ant Matutinum 12 special`, ligne 10 |
| 2026-06-04, 2026-07-01 Prime | « Qui sedes » malgré `Doxology=Corp` ; `[Versum Prima]` |
| 2026-01-13 Matines, Laudes, Tierce | Baptême du Seigneur : psaume 86, petites heures de la férie |
| 2035-04-30, 2046-04-30 Laudes | litanies des Rogations en avril |
| 2038-06-24, 2038-07-01 Vêpres | mémoire perdue ; deux fêtes du Seigneur de Ire classe |
| 2042-02-02, 2048-02-02 Prime | Purification un dimanche avant le Carême |
| 2026-01-21, 2026-12-25 Matines | un nocturne à neuf antiennes ; trois homélies |

## 9. Décisions de rubriques

Le registre a 22 entrées de la phase 5 : 7 `provisional`, 15 `pending`.

- Huit ouvertes avant la phase, établies au lot L7, avec leurs jours. À valider : `sameClassConcurrence`
  (`preceding-day`, n. 105 ; 1er juillet 2038), et quatre où DO suit la règle : `lordsFeastReplacingSundayConcurrence`,
  `allSoulsFirstVespers` (VAR n. 58), `immaculateConceptionVespers`, `monthWeeksOctoberNovember` (VAR n. 38 et 39 ; les textes
  suivent son option, leçons de Matines comprises : [office.md](../office.md), 3.6). Questions :
  `septemberEmberUnderMatthew`, `laurenceVigilSecondVespers`, `firstClassOctaveDaysConcurrence`.
- Trois ouvertes au lot L7 : `secondClassFeastBeforeFirstClass` (point 23) et `holyWeekAntiphonAlleluia` (point 19), à
  valider, sans aucun jour de 2020-2050 ; `eveningMonthWeek`, question.
- Onze ouvertes au lot L1, toutes `pending` ; `newYearsEveConcurrence` et `concurrentUnderHighestRank` ont leur point de
  décision depuis L7 ; sept autres, que consultent les textes d'une heure, ont le leur depuis leur lot, leurs jours et leur
  impact depuis la réunion des huit heures ; les deux du Petit Office ont le leur depuis L16, sans impact à mesurer : une
  seule option. Détail :
  [office.md](../office.md), section 13.
- `concurrentUnderHighestRank`, `january12Scripture`, `saintJamesEpistleBeginning` et `aprilRogationLitanies` ont une
  recommandation autre que `do`. Aucune n'est appliquée : la question reste ouverte jusqu'à la réponse du
  propriétaire.
- Un lot qui rencontre un désaccord nouveau ne le tranche pas : il garde DO, le note dans ce document, et demande une
  entrée au lot L7.
- Écarts dus aux mécanismes non portés (section 2) : classés, avec leur entrée, dès la première comparaison de
  Matines.

## 10. Points laissés au propriétaire

**À répondre d'abord**

1. **Gabarits.** Répondu le 24 décembre 2026 : accord donné pour les six fichiers de `web/www/horas/Ordinarium/`, et
   pour eux seuls. Fait au lot L0.
2. **Bréviaire de référence.** Lequel ? Le Code y renvoie pour le triduum, la vigile de Noël et les défunts (n. 173,
   180). Il répondrait à plusieurs des onze questions nouvelles.
3. **Psautier de Pie XII** (`Latin-Bea`). (a) Après la phase 5, recommandé : droits à établir ; (b) maintenant.
4. **Tableau CONC** : relire la transcription à la main ([office.md](../office.md), 3.1).

**Au registre** : les 22 entrées, avec leur recommandation.

**Affichage** (aucun calcul n'en dépend)

5. Numéros de versets, flexe, signe « ‡ » (n. 198) : (a) montrés selon un réglage, « ‡ » montré, recommandé ; (b)
   toujours comme DO. En attendant (L18) : numéros selon le réglage de l'app, « † » et « ‡ » toujours montrés ; DO, au
   départ, met « * » pour la flexe et ôte un numéro placé au milieu d'un verset.
6. Triduum : « omittitur » et « Glória omíttitur » : (a) dits en petite rubrique, recommandé ; (b) rien.
7. Triduum : « heure omise par ceux qui assistent à l'office » au-dessus de l'heure : (a) montré, recommandé ; (b)
   non.
8. Martyrologe à Prime : (a) replié, ouvert d'une touche, recommandé ; (b) toujours montré.
9. « Dóminus vobíscum » (n. 247) : (a) réglage « prêtre ou diacre », « Dómine, exáudi » par défaut, recommandé ; (b)
   pas de réglage. En attendant (L18) : pas de réglage, « Dómine, exáudi » pour tous.
10. Oraison à la fin de Matines (n. 179a, 246) : (a) montrée, avec la mention « si Laudes ne suivent pas »,
    recommandé ; (b) toujours, comme DO.
11. Litanies du 25 avril à la fin de Laudes (n. 84) : (a) repliées, recommandé ; (b) entières.
12. Matines de Pâques, pour qui n'a pas pris part à la veillée (n. 237a) : (a) montrées avec cette rubrique,
    recommandé ; (b) repliées.
13. Orthographe « j » ou « i » : même réponse que pour la messe. Noms du pape et de l'évêque dans les preces : les
    deux formes de la messe, à confirmer sur le texte.

**Étendue**

14. Petit Office : (a) livre à part, en plus de l'office du jour, recommandé ; (b) à sa place. Ses bornes (24 décembre
    au soir, 2 février) viennent de DO seul.
15. Office votif des défunts (VAR n. 61) et Vêpres des morts du 1er novembre (VAR n. 58) : (a) hors de la phase,
    recommandé ; (b) dans la phase.
16. Antiennes du *Magníficat* d'avant le Carême qu'une fête a empêchées : DO les reprend un autre soir (`getseant` ;
    de 1960 à 2300, en 1998, 2004, 2009 et 2011, puis à partir de 2088 : 2088, 2093, 2095…). Exemple : le
    25 février 2095, DO dit celle du jeudi de la Septuagésime (« Non licet mihi »), le moteur celle du psautier. (a) Pas
    portées, recommandé : n. 192, à vérifier, veut qu'une antienne empêchée soit omise ; (b) portées, avec leur table. Pas
    d'entrée au registre : aucun jour de 2020-2050. Mesuré au lot L15, sur une année de chaque type : sept soirs, en 2004, 2009
    et 2011, seuls écarts de ces 45 années ([office.md](../office.md), 10.3).

**Rubriques relevées par les lots L2 à L6 et L11 à L15, puis par la relecture des huit heures** (points 33 à 35 ; rien n'est
tranché ; les points 19 et 23 ont leur entrée au registre depuis le lot L7 ; ailleurs, le moteur suit DO sous toute politique, même
où le Code est explicite ; numéros du Code à vérifier)

17. **Complies : examen ou « Pater » ?** DO dit chaque soir `$rubrica examen`, puis `$Pater noster`
    (`Ordinarium/Completorium`). N. 147 : le « Pater », et l'examen à sa place quand Complies finissent la journée. (a)
    Comme DO ; (b) les mêmes lignes, avec une note de l'app qui donne la condition du n. 147, recommandé.
18. **29 juin un dimanche** (2025, 2031, 2036, 2042). La [Rule] de `Sancti/06-29` dit « nor commemoratio », qu'aucun motif
    de DO ne lit (`or` l. 399, 510, 661) : la mémoire du dimanche reste, chez DO comme chez nous. Aucun numéro du Code
    n'est relevé pour ce cas. (a) Garder la mémoire et signaler le mot à DO, recommandé ; (b) l'ôter.
19. **« Allelúja » d'une antienne en Semaine sainte**, des Ires Vêpres des Rameaux au Vendredi saint. N. 195 l'ôte « from
    Septuagesima to Holy Saturday » ; DO le garde, car son motif `Quad6-[0-5]` n'est jamais atteint (`webdia.pl`
    l. 683-684). Le moteur l'**ôte**, d'après n. 195, sauf sous la politique de fidélité. (a) Ôté, recommandé ; (b) gardé, comme DO. Deux précisions à donner : le Samedi
    saint est-il compris ? Et les textes qui ne sont pas des antiennes ? DO suivi dans les deux cas. Aucun texte de ces
    jours n'a ce mot : sans effet constaté. Entrée `holyWeekAntiphonAlleluia`, `provisional`, options
    `do` et `omitted`.
20. **Antienne qui ouvre son psaume** (n. 198 : ses mots ne se redisent pas). DO ne la reprend jamais au *Magníficat*
    (`hs` l. 652), ni si une croix « + » ou une parenthèse coupe le verset, ni si le temps lui ôte son « Allelúja ».
    Sans effet en 2026. (a) Comme DO, recommandé tant que l'édition latine n'est pas lue ; (b) n. 198 partout.
21. **Dernier répons au temps de la Passion.** Sans *Glória Patri*, il se reprend depuis le début (n. 230). Relevé au lot L13 :
    DO fait de même, ses 609 répons des Ve et VIe semaines sont repris en entier. Plus de question : (a) et (b) sont égaux.
22. **Trois usages de DO sans numéro du Code trouvé** : « Laus tibi, Dómine » de la Septuagésime au Mercredi saint (`hs`
    l. 64-85) ; *Benedicámus Dómino* avec deux « allelúja » dans l'octave de Pâques et la veille de la Septuagésime
    (l. 160-179) ; invitatoire sans *Glória Patri* au temps de la Passion (l. 103-108). (a) Comme DO, recommandé ; (b)
    attendre le bréviaire de référence (point 2).
23. **Fête de IIe classe, puis fête de Ire classe** (relevé par L6). Aucun soir de 2020-2050. Avant : 31 mai 1961 et
    1972, la Vierge Reine avant la Fête-Dieu, et 31 mai 2000, avant l'Ascension [exécuté dans DO] ; 11 mai 1983, 1988 et
    1994, SS. Philippe et Jacques avant l'Ascension (moteur seul). Le premier après 2050 : 31 mai 2051. Le tableau de la concurrence dit « Vêpres du suivant, rien du jour » (code
    3) ; DO annonce la mémoire du jour, dont le rang passe 4,2 (`hc` l. 1276-1280), sans la dire (`or` l. 259, 670-677 :
    exécuté au lot L7). (a) Comme DO ; (b) comme le tableau, recommandé et appliqué, puisqu'il est explicite. Entrée
    `secondClassFeastBeforeFirstClass`, `provisional`.
24. **Martyrologe : *Variationes* de 1960, n. 1, 5, 20** (relevé par L14 ; détail et exemples : [office.md](../office.md),
    section 9). DO n'annonce pas la Sainte Famille le samedi qui la précède (n. 1, une fois par an) ; ni les litanies
    majeures au mardi de Pâques quand Pâques ou son lundi tombe le 25 avril (n. 5, 2038 seulement) ; et le 23 février d'une
    année bissextile, il ne dit que la date, sans la commémoraison prescrite pour le 24 (n. 20, huit fois). Nombres de
    2020 à 2050. (a) Comme DO ; (b) les suivre, recommandé, DO gardé sous la politique de fidélité. Avant de coder (b) :
    confirmer le jour du n. 5 et le texte du n. 20, que la base n'a que dans une rubrique.
25. **Mémoire de la Chaire de S. Pierre un dimanche avant le Carême** (relevé par L11 ; 2060, 2088… ; aucun jour de
    2020-2050). DO dit deux conclusions de suite : celle de S. Paul, puis celle de S. Pierre ([office.md](../office.md), 8.3).
    N. 249 : une seule conclusion, à la fin de la dernière oraison ; n. 110 : ces deux oraisons n'en font qu'une. (a) Deux
    conclusions, comme DO ; (b) une seule, celle de la dernière oraison, recommandé.
26. **Matines, verset du nocturne après l'Ascension** (relevé par L12 ; 262 jours de 2020-2050). DO dit ceux de la fête de
    l'Ascension jusqu'à la vigile de la Pentecôte ; le Code et les *Variationes* renvoient au psautier du temps pascal : 63
    féries, VAR n. 29a ; 31 vigiles de la Pentecôte, VAR n. 32 et CR n. 171a ; 130 fêtes de IIIe classe et 7 samedis de la
    Vierge, CR n. 169a ; 31 dimanches, CR n. 166c (VAR n. 30 ne dit rien du verset). (a) Comme DO ; (b) le psautier du temps
    pascal, recommandé, numéros à vérifier.
27. **Matines, verset du 2 au 12 janvier** (relevé par L12 ; 252 jours). DO dit celui de Noël ou de l'Épiphanie ; les textes
    écrits renvoient au psautier : 211 féries, VAR n. 22a et 23a ; 41 samedis de la Vierge, CR n. 169a. (a) Comme DO ; (b) le
    psautier, recommandé, numéros à vérifier.
28. **Matines du 11 mai, SS. Philippe et Jacques** (relevé par L13 ; 6 jours : 2020, 2023, 2034, 2039, 2045, 2050). DO lit
    l'Écriture du jour quand elle est de l'épître de S. Jacques, à la place des leçons que la fête écrit (`sm` l. 905-913,
    1916-1921). Code : l'Écriture courante, « unless there are proper or specially assigned lessons » (CR n. 221a, traduction
    de l'aide de DO ; n. 217a pour neuf leçons). (a) Comme DO ; (b) les leçons de la fête, recommandé.
29. **Matines, trois usages de DO sans numéro du Code trouvé** (L12, L13) : une seule antienne par nocturne aux fêtes du temps
    pascal qui ont les leurs, en semaine (96 jours) ; « Divínum auxílium » gardé à la dédicace d'une basilique (58 jours ; n. 208
    renvoie à l'Ordinaire) ; 3e leçon du samedi de la Vierge prise à la série des mois (364 jours). (a) Comme DO, recommandé ;
    (b) attendre le bréviaire de référence (point 2).
30. **Lettres hébraïques des Lamentations, 15 septembre** (relevé à la réunion des huit heures ; leçons 1 à 3 de
    `Sancti/09-15`, 27 jours). La base les écrit entre parenthèses, « (Beth) » ; au triduum, sans parenthèses, « Beth. ».
    L'app dit les parenthèses d'une leçon comme du texte ([office.md](../office.md), 11.7) : les lettres se lisent donc aux deux
    endroits. (a) Dites, recommandé, comme DO les montre ; (b) en petite rubrique, non dites.
31. **Litanies du 25 avril, prêtre ou diacre** (relevé par L11). DO écrit « Dómine, exáudi » avant les litanies, même pour un
    prêtre (`sp` l. 370) ; n. 247 lui donne « Dóminus vobíscum ». (a) Comme DO ; (b) n. 247, recommandé.
32. **Dimanche après l'Ascension, verset de Laudes et de Vêpres** (relevé par L15 ; de 2020 à 2050, 31 Laudes, 31 IIes Vêpres,
    29 Ires Vêpres, et deux mémoires de ce dimanche). DO dit à Laudes le verset des Vêpres de l'Ascension, et à Vêpres celui de
    ses Laudes (`Tempora/Pasc6-0`, `[Versum 1]` à `[Versum 3]`). VAR n. 30a : les parties de l'Ordinaire « sumuntur e festo
    Ascensionis sicut in feriis huius temporis » ; seuls sont propres les capitules, les antiennes du *Benedíctus* et du
    *Magníficat*, et l'oraison. Les féries qui l'entourent gardent les versets de la fête, chez DO aussi. (a) Comme DO ; (b) ceux
    de l'Ascension, à leur heure, recommandé, si le bréviaire de référence (point 2) compte bien le verset parmi ces parties.
    Règles à part, propres à DO : `lauds.sunday-after-ascension-versicle` et `vespers.…`. Les deux mémoires n'en ont pas.
33. **Matines du samedi 16 juillet** (`Sancti/07-16sab` ; 5 jours : 2022, 2033, 2039, 2044, 2050). Cet office est celui de la Vierge
    le samedi. DO ne le reconnaît qu'au nom du fichier : il dit l'absolution et les bénédictions du jour de la semaine (`sm`
    l. 567, 652-657). CR n. 209 : celles de cet office lui sont propres. (a) Comme DO ; (b) l'absolution et les bénédictions de
    `Commune/C10 [Benedictio]`, recommandé (n. 209). Liée à `carmelOnSaturday` (registre), qui demande si cet office se dit bien ce
    jour-là : à répondre ensemble.
34. **Matines du lundi des Rogations, première bénédiction** (`Tempora/Pasc5-1r` ; 8 jours : 23 mai 2022, 6 mai 2024, 3 mai
    2027, 22 mai 2028, 3 mai 2032, 23 mai 2033, 23 mai 2044, 24 mai 2049). DO y lit la Ire épître de S. Pierre, sans homélie, et garde
    « Evangélica léctio » (`sm` l. 618-623), la bénédiction d'une homélie sur l'évangile. (a) Comme DO ; (b) la série du jour de la
    semaine, comme les autres féries sans homélie, recommandé (n. 208 et 222b).
35. **S. Jeanne de Chantal, invitatoire** (21 août ; 26 jours). La base donne deux cas du nom : l'accusatif, pour l'oraison, et une
    ligne `Invit=` au génitif, « Joánnæ Francíscæ ». DO ne prend jamais cette ligne : son motif attend « N.. » (`sp` l. 808), et
    l'invitatoire finit par « beátæ N. ». Il dit donc « beátæ Joánnam Francíscam ». (a) Comme DO ; (b) la ligne `Invit=` de la base,
    recommandé : elle est écrite pour ce texte, et rien n'est décliné. Dans les deux cas, signaler le motif à DO.

Déjà au registre : les reports de l'Écriture (`january12Scripture`, `saintJamesEpistleBeginning` ;
[office.md](../office.md), 5.5). Le mot `Initia cum Responsory` (`sm` l. 1878) est reconnu, pas porté : aucun report ne le
demande en 1960.

## 11. Vérifié, supposé, pas testé

- **Vérifié** (exécuté dans le Perl par les études, avec un échafaudage) : les cas marqués [exécuté]
  d'[office.md](../office.md) ; la concurrence de chaque soir de 2020-2050 ; les corrections des erreurs E1 à E6 de la
  critique (E3, `getseant` : décrite et mise hors sujet à la relecture du lot L1). Après cette relecture, chaque règle
  corrigée a été relue dans le Perl, et son exemple relancé par `hours-oracle.pl` ou lu dans sa sortie de 2026.
- **Relu dans le Perl au lot L1** : les lignes que cite la section 14 d'[office.md](../office.md).
- **Vérifié depuis** : ordre des parties et absence des preces dominicales (L0) ; oracle sur les vrais gabarits, 2026
  (L2) ; aucun mot de [Rule] inconnu en 2020-2050 (L3) ; 38 conditions qui lisent le temps, le jour ou l'heure, une
  nouvelle signalée (L4) ; psaumes et prières de 2026 égaux à DO (L5). Détail : [office.md](../office.md) et
  [fidelite.md](../fidelite.md).
- **Supposé** : la durée et la taille de l'oracle entier.
- **Vérifié à la réunion des lots L6 à L14** : les huit heures entières, chaque jour de 2020-2050, politique de fidélité, avec
  l'office et les mémoires que le moteur choisit (`tools/reference/README.md`, « Heures entières »).
- **Vérifié au lot L15**, une fois, à la main : les mêmes huit heures sur une année entière de chacun des 45 types d'année que
  2020-2050 n'a pas ; sept Vêpres diffèrent, celles du point 16 ([office.md](../office.md), 10.3).
- **Pas testé** : propres locaux ; votifs autres que `C12` ; durée sur un téléphone, ou sur un poste au repos ; oracle des
  heures sous Linux ; heures entières sous une option autre que celle de DO, sauf les exemples des décisions.

## 12. Conséquences

- Aucun changement du schéma de la base. Les gabarits entrent comme des fichiers du domaine `horas`.
- L'onglet « Office » de l'app ouvre les huit heures, que le moteur compose en entier (L18).
- La phase finit quand chaque heure de 2020-2050 est à 0 écart non classé en passe de fidélité, chaque écart des
  réglages attribué, et une journée entière priée dans l'app sans blocage (spécification, phase 5).
