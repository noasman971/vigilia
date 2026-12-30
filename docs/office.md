# Office divin

Règles de l'office selon les livres de 1962, avec leur référence. Elles s'écrivent ici **avant** le code
(`PROMPT_CLAUDE_CODE.md`, section 6). Conception, lots et types : [ADR
0010](decisions/0010-moteur-de-l-office-divin.md). Calendrier et occurrence : [calendrier.md](calendrier.md). Messe :
[messe.md](messe.md). Décisions de rubriques : [decisions-rubriques.md](decisions-rubriques.md), seul à faire foi.

État au 29 décembre 2026 (lots L0 à L18) : règles relevées, gabarits lus. Codés : lecture de la [Rule]
(section 11, lot L3), recherche des textes (6.1, lot L4), texte des psaumes et des prières (4.3 à 4.5, lot L5), office
de chaque heure (section 3, lot L6), ses mémoires, sa semaine, sa couleur et ses décisions (3.2, 3.6, lot L7),
assemblage (11.7, lot L8), petites heures et Complies (4.1, 6.3, 9, lot L9), Laudes et Vêpres (4.2, 6.2, 7, lot L10),
oraison, mémoires et litanies (8, lot L11), Matines (5.1 à 5.6, lots L12 et L13), Prime (9, lot L14), jours à part (10,
lot L15), Petit Office de la Sainte Vierge (12, lot L16), commande `hour` et mesure des heures (14.1, lot L17), écran
d'une heure dans l'app (4.6, lot L18). **Les huit heures se composent en entier**, de la date à l'heure (`computeHour`),
égales à DO chaque jour de 2020 à 2050 sous la politique de fidélité ; sous les réglages courants, 25 heures ont un
autre texte, chacune par une décision du registre. Chaque lot relit sa section dans le Perl avant d'écrire, la corrige
s'il y a lieu, et note ce qu'il a vérifié.

Ces 25 heures sur 90 584 [exécuté, 2020-2050] : de Matines à None, les samedis 12 janvier 2030, 2036, 2041 et 2047, samedi
de la Vierge au lieu de la férie (`saturdayJanuary12Office`) ; Vêpres du 1er juillet 2038, Précieux Sang au lieu du
Sacré-Cœur (`sameClassConcurrence`). Test avec la base : `compute-hour.test.ts` (`liturgy-cli`).

## 1. Sources et preuves

- **CR** : Code des rubriques de 1960, lu dans la traduction anglaise de l'aide de Divinum Officium (DO).
  Bréviaire : n. 138-268. Numéros **à vérifier** sur l'édition latine (Q-E1).
- **TAB**, **CONC** : tableaux de l'aide de DO. La transcription de CONC est à relire à la main.
- **VAR** : *Variationes* de 1960, transcription de l'aide de DO.
- DO, version « Rubrics 1960 », commit `12159e7156102b5c1aad29c612beab281ea96ec5`.

| Sigle | Fichier de DO |
|---|---|
| `hc` | `web/cgi-bin/horas/horascommon.pl` |
| `ho` | `web/cgi-bin/horas/horas.pl` |
| `hs` | `web/cgi-bin/horas/horasscripts.pl` |
| `sp` | `web/cgi-bin/horas/specials.pl` |
| `sm` | `web/cgi-bin/horas/specmatins.pl` |
| `ps`, `ca`, `hy`, `pp`, `or` | `web/cgi-bin/horas/specials/` : `psalmi.pl`, `capitulis.pl`, `hymni.pl`, `specprima.pl`, `orationes.pl` |
| `pc` | `web/cgi-bin/horas/specials/preces.pl` (le registre garde `pr` pour la messe) |
| `SS` | `web/cgi-bin/DivinumOfficium/SetupString.pl` |

Marques : **[lu]** dans le code ou les textes ; **[exécuté]** vu en lançant le Perl de DO. Sans marque : [lu].

Les gabarits sont dans la copie et dans la base depuis le 24 décembre 2026 (lot L0). Les [exécuté] du lot L1 datent
d'avant : un échafaudage, liste d'étiquettes supposée, tenait leur place. Il faussait une partie, l'oraison de Tierce,
Sexte et None les jours de prières (lot L2). Aucun [exécuté] de ce document n'en dépend.

Une branche de DO d'une autre version (monastique, cistercienne, 1570, 1955 seul…) est hors sujet : ADR 0010,
section 2. `/196/` prend 1960 et 1963 ; `/1955|196/` prend aussi 1960. Lire chaque test avec la version entière.

## 2. L'office d'une heure

- Heures : Matines, Laudes, Prime, Tierce, Sexte, None, Vêpres, Complies (CR n. 138).
- De Matines à None : l'office du jour, celui de l'occurrence (`hc` l. 1682-1989). C'est le gagnant que la phase 2
  calcule à Laudes, à 0 écart. À Vêpres et à Complies : la concurrence (section 3), une seule fois pour les
  deux heures : mêmes office et côté chaque jour de 2020-2050 [exécuté].
- **Côté** (`$vespera`, indice des sections) : 1 aux Ires Vêpres, 2 de Matines à None, 3 aux IIes Vêpres. Complies
  a celui des Vêpres.
- **Jour civil.** Aux Ires Vêpres, l'office, la semaine, le commun et l'Écriture sont ceux du lendemain ; la date et
  la férie restent celles du jour. La férie des **conditions** aussi : `SS` l. 28 pose `$dayofweek + 1`, donc 7
  le samedi soir. Le capitule et le verset du samedi soir viennent des variantes « (feria 7) » de
  `Psalterium/Special/Major Special` [exécuté, 2026-10-10]. (Une note d'étude disait le contraire.)
- **Semaine** (`$dayname[0]`) : celle de l'office, donc du lendemain aux Ires Vêpres (`Nat32` le 31 décembre au
  soir). Exception : du 1er au 13 janvier, DO la nomme d'après le jour **civil**, sauf semaine `Epi…` (`hc` l. 906) :
  `Nat5` le 5 au soir, aux Ires Vêpres de l'Épiphanie [exécuté, 2026-01-05].
- **Semaine du mois** (`$monthday`, « 102-0 » ; `SS` l. 885 ; `Date.pm` l. 195-250) : du Ier dimanche d'août à
  l'Avent. Le samedi soir, celle du dimanche qui commence. L'antienne du Magnificat aux Ires Vêpres de **chaque**
  dimanche de ces mois en dépend : c'est l'`[Ant 1]` de `Tempora/081-0` à `115-0`, que ces vingt fichiers ont tous
  (CR n. 193) [exécuté, 2026-08-29, cinquième dimanche ; 2026-10-10, deuxième]. Le choix des semaines d'octobre et de
  novembre est l'entrée `monthWeeksOctoberNovember` du registre ; la semaine du soir, `eveningMonthWeek` (3.6).
- **Écriture courante** : le temporal du jour, même sous une fête (CR n. 212). Jamais celle d'un office commémoré
  (CR n. 214).
- **Schéma de Laudes** (CR n. 197 ; `hc` l. 1973-1987). Le second se dit : à l'office du temps, les féries de
  l'Avent, tous les jours de la Septuagésime au Samedi saint, et les Quatre-Temps hors du temps pascal ; sous la
  règle `Laudes 2` (vigiles des 23 et 28 juin, 9 et 14 août). Jamais à un office de la Vierge. Il change aussi
  Matines du mercredi et Prime du dimanche.
- Les seules conditions de texte que le soir change, pour l'office romain de 1960, sont celles de la férie
  (recensement de 223 lignes) [exécuté]. Les branches « Vêpres ou Complies » de `SS` l. 165-252 se portent
  quand même, avec un test de table.

### 2.1 Ordre des parties : les gabarits

Lus en 1960, les six gabarits donnent **la même suite de lignes chaque jour** : 90 584 heures, 2020-2050 [exécuté ;
[fidelite.md](fidelite.md), « Gabarits des heures »]. Ce qui change au triduum, à Pâques, le 6 janvier ou le 2 novembre
vient ensuite, des règles et des sections de l'office (`sp`). La suite exacte est gardée par
`liturgy-cli/test-content/hour-templates.test.ts`.

| Heure | Début | Parties, dans l'ordre | Fin |
|---|---|---|---|
| Matines | « Dómine, lábia », « Deus, in adjutórium », « Allelúja » | invitatoire ; hymne ; psaumes et leçons ; rubrique `[Matutinum]` ; oraison | salut, « Benedicámus », « Fidélium ánimæ » |
| Laudes, Vêpres | « Deus, in adjutórium », « Allelúja » | psaumes ; capitule, hymne, verset ; *Benedíctus* ou *Magníficat* ; preces fériales ; oraison | salut, « Benedicámus », « Fidélium ánimæ » |
| Prime | « Deus, in adjutórium », « Allelúja » | hymne ; psaumes ; capitule, répons bref, verset ; oraison fixe, salut, « Benedicámus » ; martyrologe ; *De Officio Capituli* ; leçon brève | « Adjutórium nostrum », « Benedícite », bénédiction |
| Tierce, Sexte, None | « Deus, in adjutórium », « Allelúja » | hymne ; psaumes ; capitule, répons bref, verset ; oraison | salut, « Benedicámus », « Fidélium ánimæ » |
| Complies | bénédiction ; leçon brève ; « Adjutórium nostrum », rubrique `[examen]`, « Pater noster », « Confíteor », « Misereátur », « Indulgéntiam », « Convérte nos » ; « Deus, in adjutórium », « Allelúja » | psaumes ; hymne ; capitule, répons bref, verset ; *Nunc dimíttis* ; oraison fixe | salut, « Benedicámus », bénédiction ; antienne de la Vierge |

« Allelúja » : ou « Laus tibi », selon le temps. Salut : « Dómine, exáudi » ou « Dóminus vobíscum » (8.1) ;
il précède aussi l'oraison fixe de Prime et de Complies.

- **Preces fériales** : à Laudes et à Vêpres seulement ; le jour décide si elles se disent (7.2). Preces dominicales,
  suffrage, *Commemorátio defunctórum* : dans aucun gabarit de 1960, à aucune heure (CR n. 260 ; VAR II, n. 13).
- **« Pater »** : au *De Officio Capituli* de Prime, et à Complies, après l'examen. Ni « Pater », ni « Ave », ni
  « Credo » secrets au début ou à la fin d'une heure. Ceux des nocturnes viennent du code (`sm` l. 674-678).
- **Antienne de la Vierge** : à Complies seulement (CR n. 181).
- **Oraison et conclusion de Matines** : la rubrique qui les précède les réserve à qui sépare Laudes, comme le Code
  (n. 179a, 246). DO les affiche toujours (affichage : section 13).

**DO ajoute lui-même trois parties, hors du gabarit** [exécuté ; clés `prelude`, `litany`, `ownConclusion` de l'oracle
des heures] :

| Partie | Quand | `sp` |
|---|---|---|
| Rubrique de tête (`[Prelude …]`) | Pâques, à Matines et à Laudes ; Jeudi et Vendredi saints, à Vêpres | 124-129 |
| Litanies des saints | fin de Laudes, 33 jours de 2020-2050 : 25 avril, sauf en 2038, le 27 ; 30 avril 2035 et 2046 (8.3) | 356-377 |
| Conclusion propre (`[Special Conclusio]`) | jour des défunts, à Matines, Laudes et Vêpres | 379-385 |

## 3. Concurrence : l'office de Vêpres

### 3.1 Règle écrite

- La concurrence est la rencontre des Vêpres du jour et des Ires Vêpres du lendemain (CR n. 103). La classe la
  plus haute l'emporte (n. 104) ; à classe égale, le jour qui précède a ses Vêpres entières, et le suivant sa
  mémoire, selon les rubriques (n. 105).
- Ont des Ires Vêpres : les dimanches (n. 13), les fêtes de Ire classe (n. 37a), les fêtes du Seigneur de IIe
  classe quand elles prennent la place d'un dimanche (n. 37c). Pas les autres fêtes (n. 37b), ni les féries
  (n. 27), ni les vigiles. Une fête qui en acquiert prend tout de ses IIes Vêpres, sauf ce qui est propre aux Ires
  (n. 164).
- L'office de la férie finit après Complies, celui du samedi après None, sauf le Samedi saint (n. 27). Celui d'une
  vigile finit quand commence l'office de la fête (n. 34).
- Tableau CONC, à relire à la main. Lignes : le jour ; colonnes : le lendemain. 1 : Vêpres du jour, mémoire du
  suivant. 2 : Vêpres du suivant, mémoire du jour. 3 : Vêpres du suivant, rien du jour. 0 : impossible.

| Jour | Fête de Ire classe | Dimanche de IIe classe | Dimanche de Ire classe |
|---|---|---|---|
| Dimanche de Ire classe | 1 | 0 | 0 |
| Dimanche de IIe classe | 2 | 0 | 0 |
| Férie de Ire classe | 1 | 0 | 0 |
| Férie de IIe classe | 2 | 0 | 0 |
| Férie de IIIe classe | 2 | 0 | 0 |
| Férie de IVe classe | 3 | 0 | 0 |
| Fête de Ire classe | 1 | 1 | 1 |
| Fête de IIe classe | 3 | 1 | 3 |
| Fête de IIIe classe | 3 | 3 | 3 |
| Octave de IIe classe | 2 | 3 | 0 |

- Notes de TAB : une fête du Seigneur qui prend la place d'un dimanche en a les droits (1) ; de deux fêtes de la
  même Personne, une seule est dite (2 ; CR n. 112a) ; jamais de mémoire d'un dimanche à une fête du Seigneur, ni
  l'inverse (3 ; CR n. 112b).

### 3.2 Comment DO calcule

DO compare des **nombres** de rang, pas des classes. Le moteur porte ses nombres et ses branches, dans leur ordre
(lot L6, `packages/liturgy-engine/src/concurrence/`) ; le tableau par classes sert de test seulement (3.5). Chaque
étape nomme sa règle dans l'explication, préfixe `concurrence.`.

1. Demain, vu de la veille (`next-day` ; `hc` l. 941-956) ; deux corrections de date : 1er novembre
   (`eve-of-all-souls`, l. 307-311) et 23 décembre (`eve-of-christmas-vigil`, l. 314-320 ; CR n. 13, 30a, 34). DO garde
   la date de la veille dans une dizaine de tests, avec la férie du lendemain. Le 31 décembre au soir, la semaine du
   lendemain s'appelle `Nat32`, qu'aucun fichier ne porte : pas d'office du temps ce soir-là.
   L'office des défunts n'a pas de premières Vêpres : VAR n. 58 l'écrit (leurs Vêpres passent du 1er novembre au jour
   même), à vérifier. DO marque pourtant sa ligne d'un doute (« ??? ») : entrée `allSoulsFirstVespers` du registre, à
   valider.
2. Aujourd'hui, vu à Vêpres (`same-day` ; l. 958-960, 321-359). DO ôte du sanctoral :
   - les vigiles, sauf celle du 9 août (`vigil-ends-before-vespers` ; question `laurenceVigilSecondVespers`) ;
   - un office de rang inférieur à 2, s'il y a un office du temps (`low-rank-ends-before-vespers`) ;
     **sauf du 7 au 12 janvier** (l. 338) : ces féries sont au sanctoral (`Sancti/01-07` à `01-12`, rangs 1.2
     et 1.8) et gardent leurs IIes Vêpres [exécuté, 2026-01-07 à 09]. Ces offices ne sont que des mémoires ordinaires
     (CR n. 108, fin). Où elles se disent est au n. 109, **absent** de la traduction de l'aide de DO : à lire dans
     l'édition latine (Q-E1), donc pas cité par la règle ;
   - le 2 novembre **un samedi**, l'office des défunts, qui finit après None (`all-souls-on-saturday` ;
     l. 348-355 ; VAR n. 58) : Vêpres et Complies sont celles du dimanche [exécuté, 2024-11-02 :
     `Tempora/Epi4-0`, côté 1]. De même en 2030, 2041 et 2047.

   Une règle de transfert a pu ôter déjà l'office du jour, et laisser à sa place `Sancti/X-X`, `Sancti/X/X` ou
   `Commune/Propaganda`, sans [Rank] à l'office : 22 soirs de 2020-2050 (les 1er et 2 novembre quand le 2 est un dimanche,
   les 23 juin et 14 août ôtés, le 20 octobre des Missions). L'effet est celui de DO, mais aucune étape n'est notée.
3. Samedi, si demain est un dimanche : le temporal du jour disparaît (l. 1014-1041 ; CR n. 27).
4. Demain n'a pas d'Ires Vêpres (l. 1042-1083) : règle `No prima vespera`, rang inférieur à 6 (5 pour un dimanche, ou
   une fête du Seigneur un samedi), férie, vigile, Quatre-Temps, jour d'octave après un jour d'octave, office du samedi de
   la Vierge après un office de la Vierge, Pâques. Vêpres du jour (`no-first-vespers`) : 9 289 soirs. DO y range aussi le
   lendemain du 1er janvier (l. 1072). Quand c'est le dimanche du saint Nom, il a pourtant des Ires Vêpres (n. 13, 37c) :
   le jour l'emporte (n. 104), sans mémoire de lui (n. 112a, à vérifier). Règle à part (`new-year-day-kept`, 5 soirs).
5. Sinon, deux jours du temporal (l. 1140-1176) : le lendemain, à rang égal ou plus fort (`temporal-next-day`, 746 soirs).
   DO range ici l'office de la Vierge le samedi avec le temporal (329 de ces soirs).
   L'autre issue (`temporal-same-day`) n'a aucun soir de 1583 à 4099. Puis, avec un saint, dans l'ordre :

| Branche | Lignes | Issue, règle et soirs | Soirs |
|---|---|---|---|
| C1 | 1213-1230 | saint de Ire classe devant un dimanche de Ire classe : Vêpres du saint, mémoire du dimanche (CR n. 105 ; `first-class-feast-before-sunday`) | 6 |
| C2 | 1231-1262 | Vêpres du jour, rien du suivant : Noël un samedi, qui exclut le dimanche (n. 104, 112b ; `christmas-before-sunday`, 5) ; ailleurs, lendemain trop faible (même ligne de DO ; `next-day-too-low`, aucun soir de 1583 à 4099) ; deux fêtes du Seigneur (n. 104, 112a ; `lords-feasts-first-kept`, 4) ; fête du Seigneur devant un dimanche de IIe classe (`lords-feast-before-sunday`, 25) ; Sacré-Cœur devant le Précieux Sang (`sacred-heart-before-precious-blood`, 0 ; les plus proches : 30 juin 1916, 2000 et 2079) | 34 |
| C3 | 1264-1316 | Vêpres du suivant, rien du jour : jour trop faible (`same-day-too-low`, 158) ; dimanche ou fête du Seigneur (`sunday-or-lords-feast-next`, 712) ; fête de Ire classe (`first-class-next`, 93) ; 24 et 31 décembre (l. 1283 ; `christmas-or-new-year-eve`, 62). Mémoire gardée d'une férie privilégiée | 1 025 |
| C5 | 1345-1353 | rangs égaux ou jour plus fort : Vêpres du jour, mémoire du suivant (`same-day-with-memory`) | 153 |
| C7 | 1400-1411 | lendemain plus fort : Vêpres du suivant, mémoire du jour (`next-day-with-memory`) | 65 |

6. Filtres des mémoires (l. 1444-1581 ; CR n. 111, 112), avec un seuil de rang propre aux Vêpres pour les saints
   (`climit1960`, l. 1993-2018). Lot L7, `memory-filters.ts`. DO relit chaque office empêché et ne garde que ceux qui
   ont ces Vêpres :
   - du **jour** : pas une férie de rang inférieur à 2 (sauf 1,15), ni les Rogations, ni les Quatre-Temps de septembre
     (question `septemberEmberUnderMatthew`) ; pas un office sans IIes Vêpres ; pas un office sous le seuil, sauf un rang
     de férie privilégiée ou de dimanche (1,15, 2,1, 2,99, 3,9). Seuil : 2, ou 4,2 sous un office de rang 6, ou 2,1 et
     2,99 sous un office de rang 5 (IIes et Ires Vêpres). Étape `day-memory-without-vespers` : 1 179 soirs. Les
     Quatre-Temps de septembre ont la leur, celle de leur question, 9 soirs : le Code leur donne une mémoire
     privilégiée (n. 108d), la phrase commune ne vaut pas pour eux ;
   - du **lendemain** : un dimanche seulement, aux Ires Vêpres.
7. Mémoires dites (`or` l. 248-601 ; `src/commemorations/vespers-commemorations.ts`) : celles qu'inclut l'office dit ;
   l'autre office de la concurrence, clé 1000 ; les offices empêchés que les filtres laissent. Tri par la clé, en chaînes.
   Une seule un jour de IIe classe ou plus ; aucune un jour du rang le plus haut (7). Étape `vespers-memories`, 642 soirs,
   avec l'ordre retenu. L'étape 5 peut annoncer la mémoire de l'autre office, et DO ne pas la dire : une étape le note.
   Aux IIes Vêpres d'un jour de rang 7, c'est `no-memory-under-highest-rank` (24 juin 2038, une question) ; dans tout
   autre cas, `announced-memory-not-said` (aucun soir de 2020-2050 ; 31 mai 2051).

L'ordre compte : C1 avant C3, C2 avant C3, C3 avant C5. Soirs : 2020-2050, politique de fidélité, 11 323 en tout.

**Branches mortes en 1960**, non portées : « a capitulo » (l. 1354-1399) ; `$weekname`, que lit l'étape 4 (l. 1069) et
que rien ne pose (vérifié par recherche dans tout le Perl) ; un jour d'octave ramené au rang 4,99 (« In Octava »,
l. 979-984), car aucun office vu à ses IIes Vêpres n'a ce titre (69 types d'année, test avec la base) ; un lendemain sous 2,1
(l. 1249-1252), que l'étape 4 a déjà écarté ; un lendemain de rang 5 (l. 1288-1291), que prend déjà la règle du dimanche
ou de la fête du Seigneur.

**Une mémoire qui reste d'un calcul à l'autre.** Hors de Laudes, une mémoire « à Laudes seulement » n'est pas posée :
`$commemoratio` garde alors sa valeur d'avant (l. 690-695). Le soir, c'est celle de l'office du lendemain, calculé le
premier. Le moteur la passe en paramètre (`CommemorationEntries.isRetainedSet`), sans état partagé.

**Dimanche dans l'octave de l'Épiphanie** (`Epi1-0a`) : l'Épiphanie y est commémorée à ses secondes Vêpres, sauf le 12
janvier (l. 772-778 ; `epiphany-at-second-vespers`). Aucun soir de 2020-2050 : la Sainte-Famille prend sa place.

### 3.3 Résultat mesuré, 2020-2050 [exécuté]

- IIes Vêpres : 8 964 soirs sans mémoire, 523 avec. Ires Vêpres : 1 717 sans, 119 avec. Jamais plus d'une mémoire.
- Aux IIes Vêpres, une mémoire du matin est redite si elle est d'un dimanche, d'une férie de l'Avent ou du Carême, ou
  de l'octave de Noël ; jamais d'un saint. La mémoire de S. Pierre ou de S. Paul se dit à Vêpres le 25 janvier (hors
  samedi) et le 22 février. Pas le 30 juin : ce soir-là, ce sont les Ires Vêpres du 1er juillet.
- Couleur et temps liturgique du soir : ceux de l'office de l'heure ; le moteur de la phase 2 ne les donne qu'à
  Laudes. Les bornes des temps sont dans [calendrier.md](calendrier.md), « Temps liturgique ».

### 3.4 Ce que rend `computeHourOffice`

`computeHourOffice(date, hour, data, settings)` rend un `HourOffice`, à toute heure. À Laudes, le calcul est celui de la
phase 2. Le 31 décembre 4099 au soir est refusé : pas de lendemain.

| Champ | À savoir |
|---|---|
| `date`, `dayOfWeek` | jour et férie **civils** ; `officeDate` : jour de l'office |
| `week` | celle de l'office ; avant le 14 janvier, `Nat<jour civil>` : le 5 janvier au soir, l'Épiphanie est dite `Nat5` |
| `title` | titre et rang ancien (`$dayname[1]`), sans la ligne du commun que DO y ajoute. Les conditions y cherchent « Duplex », « Dominica », « Vigilia », « Doctor » : même réponse avec ou sans cette ligne [exécuté, soirs de 2020-2050] |
| `commemorated` | office commémoré (`$commemoratio`), même sans mémoire dite. Son côté est celui dont DO **ouvre** le fichier : 3 à Vêpres, même pour l'office du lendemain (l. 1804-1806) |
| `commemorationTitle` | `$dayname[2]`, à l'octet de DO, espaces doubles compris ; vide à Complies. Il peut rester sans office commémoré : ne pas l'afficher |
| `concurrent` | l'autre office de la concurrence, s'il est commémoré ; `isCommemoratedAtVespers` est faux si la règle de l'office dit ôte cette mémoire |
| `monthWeek` | d'août à novembre. De Matines à None : celle du jour. Le soir : celle du **dernier fichier que DO a lu** (`$monthday`), qui peut être l'autre office, ou une mémoire. Elle diffère de celle de l'office dit 322 soirs de 2020-2050 : question `eveningMonthWeek` |
| `season` | temps du jour de l'**office** : le samedi soir, celui du dimanche (276 soirs de 2020-2050 où le temps, ou sa période, change) |
| `scriptureFile` | Écriture du jour **civil**. Le soir, le samedi seulement, sous un dimanche (381 soirs) ; `null` ailleurs, comme DO |
| `commemorations` | mémoires **dites**, dans l'ordre, à Laudes et à Vêpres ; vide ailleurs. Chacune a son `origin` (`embedded`, `concurrent`, `next-day`, `day`…), son côté, sa clé et sa [Rule]. Déjà filtrées : ne pas relire « no commemoratio » dans la règle de l'office dit |
| `ruleLines` | les cinq [Rule] (section 11). Le 28 décembre un dimanche, « no Te Deum » en est ôté (l. 1780-1782) |
| `laudsScheme` | à toute heure (4.2) ; un office du temps se reconnaît à son dossier `Tempora/` |

Explication du soir, dans l'ordre : semaine omise en octobre ou en novembre, s'il y en a une ; `next-day` et les étapes
du lendemain ; `same-day` et celles du jour ; la règle qui choisit, avec les deux offices ; puis la semaine du mois et
les mémoires. Les décisions sont celles des deux jours. Chaque phrase est confrontée aux classes des deux jours et aux
mémoires dites, sur les 69 types d'année (`hour-office.test.ts` de `liturgy-cli`) : « pas de premières Vêpres » n'est
dit que si le lendemain n'en a pas ; aucune étape ne nomme un office sans [Rank] ; une mémoire annoncée est dite, ou une
étape dit qu'elle ne l'est pas (15 soirs, dont un en 2020-2050).

### 3.5 Le tableau par classes, en test

`liturgy-cli/test-content/hour-office.test.ts` refait le choix d'après les classes (CR n. 13, 27, 34, 37, 103-105, 112 ;
VAR n. 58), sans lire un nombre de rang : même office et même mémoire de l'autre office, 11 322 soirs sur 11 323 en
2020-2050. L'exception est le 1er juillet 2038 (`sameClassConcurrence`). Le 24 juin 2038 n'y paraît pas : DO retient la
mémoire de S. Jean, puis la perd en la disant (`concurrentUnderHighestRank`).

Une année de chaque type (Pâques, bissextile ou non ; 69 types) montre d'autres soirs, tous hors de 2020-2050. Les mêmes
soirs reviennent les années du même type, avant 2020 aussi :

- **fête de IIe classe, puis fête de Ire classe** : CONC dit 3, « rien du jour » ; DO en **annonce** la mémoire, parce que
  son rang passe 4,2 (l. 1276-1280), mais ne la dit pas : aucune mémoire sous un rang 7, et une fête de Ire classe refuse
  une mémoire non privilégiée (`or` l. 259, 670-677) [exécuté, 31 mai 2051]. 31 mai, la Vierge Reine, avant la Fête-Dieu ou l'Ascension : 1961, 1972 et 2000 [exécuté dans
  DO], puis 2051, 2056, 2079, 2152. 11 mai, SS. Philippe et Jacques, avant l'Ascension : 1983, 1988, 1994 (moteur seul),
  puis 2067, 2140.
  Entrée `secondClassFeastBeforeFirstClass` du registre, à valider ;
- **deux fêtes de Ire classe** : 1er mai 2391 (S. Joseph artisan, puis l'Ascension) et 1er juillet 3784. DO dit la seconde ;
  CR n. 105 dit la première. Même entrée que le 1er juillet 2038 (`sameClassConcurrence`).

Sous la politique « divinum-officium », le moteur suit DO ces soirs-là aussi, mémoires et semaine du mois comprises
[exécuté, le 25 décembre 2026, par un script jetable : les Vêpres de DO de 45 années prises hors de 2020-2050, une pour
chaque type qui y manque, 16 451 soirs, 0 différence].

### 3.6 Points de décision (lot L7)

Vingt entrées du registre jouent dans les heures seulement (`DECISION_POINTS_OF_THE_HOURS`) : treize pour le choix de
l'office, sa semaine et ses mémoires, ci-dessous ; sept que consultent les textes d'une heure (section 13). Sous
« divinum-officium », chacune fait comme DO. Les jours sont ceux de 2020-2050 où elle est consultée, puis ceux où ses options divergent ;
`liturgy-cli/test-content/hour-decision-days.test.ts` les vérifie, avec un exemple par option.

| Entrée | Réglage | Jours | Où |
|---|---|---|---|
| `sameClassConcurrence` : deux jours de même classe | `preceding-day`, à valider | 153 ; 1 (1er juillet 2038) | `concurrence-decisions.ts` |
| `firstClassOctaveDaysConcurrence` : samedi in Albis | DO, question | 62 ; 31 | `concurrence-decisions.ts` |
| `newYearsEveConcurrence` : 31 décembre | DO, question | 31 ; 31 | `concurrence-decisions.ts` |
| `secondClassFeastBeforeFirstClass` | `nothing-of-day`, à valider | 0 ; 0 | `concurrence-decisions.ts` |
| `lordsFeastReplacingSundayConcurrence` | DO, à valider | 58 ; une option | `concurrence-decisions.ts` |
| `immaculateConceptionVespers` | DO, à valider | 12 ; une option | `concurrence-decisions.ts` |
| `allSoulsFirstVespers` | DO, à valider | 31 ; une option | `src/precedence/evening-restrictions.ts` |
| `laurenceVigilSecondVespers` | DO, question | 22 ; une option | `src/precedence/evening-restrictions.ts` |
| `septemberEmberUnderMatthew` : mémoire aux Vêpres | DO, question | 9 ; 9 | `memory-filters.ts` |
| `concurrentUnderHighestRank` : 24 juin 2038 | DO, question | 1 ; 1 | `src/commemorations/vespers-commemorations.ts` |
| `monthWeeksOctoberNovember` : toute la journée | DO, à valider | 889 ; 889 (à Laudes ; 937 soirs) | `month-week-decisions.ts` |
| `eveningMonthWeek` | DO, question | 322 ; 322 | `month-week-decisions.ts` |
| `holyWeekAntiphonAlleluia` (4.3) | `omitted`, à valider | aucun texte n'a le mot | `src/office/prayers/holy-week-alleluia.ts` |

- **L'office et la mémoire.** Une décision de la concurrence choisit l'office **et** la mémoire de l'autre. `preceding-day`
  dit le jour qui précède, avec la mémoire du suivant, sauf entre deux fêtes du Seigneur ou de la même Personne (n. 112).
- **31 décembre.** La [Rule] du 1er janvier dit « no commemoratio ». Avec `commemorate-day`, la mémoire se dit quand même
  (`isMemoryImposed`) ; sinon l'heure l'annoncerait sans la dire.
- **Semaine du mois.** L'option de `monthWeeksOctoberNovember` change `monthWeek`, le titre de l'heure et ses textes, lus
  avec la même semaine (`HourOffice.monthWeekReading`). Sous `last-weeks-omitted`, 2020-2050 :
  les leçons de 742 Matines ; l'antienne de Magnificat de 102 samedis soir, dont quatre dans la mémoire du dimanche
  (18 octobre, S. Luc) ; rien de Laudes à None, ni à Complies. Les titres du calendrier et de la messe gardent `do`.
  `eveningMonthWeek` ne change aucun texte des Vêpres ni de Complies (322 soirs) : chaque fichier s'ouvre déjà avec la semaine de son propre jour, celle du lendemain pour l'office du lendemain.
- **Preuves.** Oracle des heures, 2020-2050, politique de fidélité : les 77 clés de l'office, 0 différence ; depuis la
  réunion, les textes des huit heures aussi (8.4). Passe des réglages : chaque écart est attribué à une décision
  (`tools/reference/README.md`, « Mesures »).

## 4. Psalmodie

### 4.1 Petites heures et Complies

- CR n. 166-175 ; `ps` l. 29-329 ; tableau `Psalterium/Psalmi/Psalmi minor`.
- Fête de Ire classe : psaumes du dimanche, 53 à Prime au lieu du 117 (n. 167e-f) ; antiennes de Laudes : la première
  à Prime, la 2e à Tierce, la 3e à Sexte, la **5e** à None (`getanthoras`, `sp` l. 544-576, rang 6 ou plus).
- Férie et vigile : antiennes et psaumes de la férie, Complies comprises (n. 171c-e), sauf l'antienne propre ou du temps.
- IIe classe : antiennes et psaumes de la férie (n. 168b-c), Complies du dimanche (n. 168d). IIIe classe : tout de la
  férie (n. 169), sauf psaumes propres aux grandes heures. Les 2 et 24 octobre ont les deux mots dans leur règle :
  `Psalmi Dominica` donne le dimanche à Laudes et à Vêpres, `Horas1960 feria` la férie aux petites heures. L'un n'ôte
  pas l'autre [exécuté, 2026-10-02 : Laudes 92, 99, 62, 210, 148 ; Tierce 79 et 81].
- Une antienne du temps prend la place de celle du psautier : en Avent, en Carême, à la Passion, à l'office du temps
  seulement ; au temps pascal, à tout office, Complies comprises. Du 17 au 23 décembre, sauf le dimanche, celle de la
  férie (`[Adv42]` à `[Adv47]`, `ps` l. 156-167).
- Antienne d'une petite heure, premier cas qui convient (`ps` l. 120, 146-266) :
  1. `Minores sine Antiphona` dans la règle de l'office : aucune ;
  2. la section `[Ant Prima]`, `[Ant Tertia]`… de l'office, à tout rang : dimanches de la Septuagésime aux Rameaux,
     et `Sancti/02-02-quadp` ;
  3. `Antiphonas horas` dans la règle de l'office ou de son commun « ex », rang 6 ou plus : celle de Laudes ;
  4. celle du temps ; 5. celle du psautier, au jour des psaumes choisis.

  Complies n'ont que les cas 1, 4 (temps pascal) et 5.
- Octaves de Pâques et de la Pentecôte : psaumes du dimanche, 53 à Prime (n. 172).
- Complies du samedi, avant un dimanche : du samedi, psaumes 87, 102 (deux parts) (n. 166b). Avant une fête de Ire
  classe : du dimanche (n. 167b).
- Sans antienne (n. 190) : triduum, Pâques et son octave (règle `Minores sine Antiphona`). Le 2 novembre aussi, mais
  sans ce mot : ses petites heures et ses Complies sont écrites en entier (`Sancti/11-02 [Special …]`) [lu dans la base ;
  exécuté, 2026-11-02, Tierce].
- Prime de la Trinité : symbole de S. Athanase après les psaumes, avant la reprise de l'antienne (n. 203).
- Fête du Seigneur de IIe classe un dimanche de la Septuagésime à la Quinquagésime : antiennes de Laudes, psaumes du
  dimanche gardés à Prime (n. 174). DO suit le Code : le 117 à Prime, et quatre antiennes propres, qui sont celles de
  Laudes, dans un fichier à part (`Sancti/02-02-quadp`) [exécuté, 2042-02-02, 2048-02-02].

Dans le moteur (lot L9) : `src/office/minor-hours/` (`selectMinorHourPsalmody`) et `src/office/compline/`. Une fonction
par partie, chacune rend son texte et ses sources, ou l'absence ; les tables `MINOR_HOURS_PROVIDERS` et
`COMPLINE_PROVIDERS` les donnent au répartiteur (`HOUR_PROVIDERS`, que lit aussi la comparaison avec l'oracle). Une
antienne, un répons ou un verset qui reçoit un « Allelúja » a aussi pour source la prière qui donne le mot. Limites :

- au rang 6 ou plus, `Horas1960 feria` cache `Psalmi Dominica` au moteur, pas à DO ; aucun office n'a ces deux mots à ce
  rang ;
- antienne du *Nunc dimíttis* écrite par l'office (`[Ant 43]`) : si elle n'avait qu'une ligne, elle se redirait après le
  cantique, comme chez DO (`ho` l. 576) ; aucun cas dans la base.

### 4.2 Laudes et Vêpres

- `ps` l. 333-662 ; tableau `Psalterium/Psalmi/Psalmi major`.
- Féries et IIIe classe : psaumes et antiennes de la férie, selon le schéma ; IIIe classe à antiennes propres
  ou du commun : n. 177.
- Fêtes de Ire et IIe classe : antiennes propres, ou du commun s'il est « ex » ; psaumes du dimanche, **toujours** du
  premier schéma (n. 167d). Vêpres : le cinquième psaume change selon la règle (`Psalm5 Vespera=116`,
  `Psalm5 Vespera3=138` ; `ps` l. 571-590).
- Du 17 au 23 décembre, hors dimanche : antiennes propres à chaque férie, **à Laudes seulement** (`ps` l. 402-407 ; aux
  Vêpres aussi, mais en 1963 seulement). Les Vêpres gardent le psautier [exécuté, 2026-12-18 et 22]. Une fête à
  antiennes propres ou du commun garde les siennes [exécuté, 2026-12-21].
- Temps pascal : une seule antienne, « Allelúja », pour tous les psaumes, si l'office n'a pas d'antiennes à lui ni de commun
  « ex ». L'office de la Vierge le samedi n'a jamais qu'elle (`ps` l. 632-650).
- Samedi soir : psaumes du samedi, même aux Ires Vêpres du dimanche (n. 166a).

Ce que DO précise [lu dans le Perl ; exécuté, 2020-2050] :

- **Antiennes** : l'office passe en entier avant son commun ; un commun « vide » n'en donne jamais (`ps` l. 443-478).
  Aux secondes Vêpres, `[Ant Vespera 3]` avant `[Ant Vespera]`.
- **Psaumes du dimanche** : le mot `Psalmi Dominica` ne suffit pas. Il faut aussi des antiennes de l'office ou du commun,
  la première sans psaume écrit (`ps` l. 493-509). Le mot se lit aussi dans la règle d'un commun « vide ».
- **Psaumes écrits après une antienne** (`Ant…;;109`) : ils remplacent ceux du tableau, ligne par ligne (`ps` l. 611-614).
  Une partie seulement des lignes : à Laudes du Samedi saint, un cantique à la quatrième, le reste du second schéma
  (n. 173 : le triduum suit ses rubriques) ; aucune autre heure de 2020 à 2050.
- **Cinquième psaume des Vêpres** : il l'emporte sur les deux. La règle du commun ne compte que si les antiennes viennent de
  lui ; `no Psalm5`, dans la règle de l'office seule, l'annule. Sans antiennes à l'office, la règle est sans effet.

Dans le moteur (lot L10) : `src/office/lauds-vespers/`. `selectMajorHourPsalmody` rend cinq affectations, une par ligne ; une
ligne sans antienne continue sous celle d'avant. `buildMajorPsalmodyScript` en fait les lignes de DO. L'explication dit d'où
vient chaque psaume : le tableau, l'office pour tous ou pour certains, la règle de l'office ou celle de son commun pour le
cinquième des Vêpres.

**« Commun », chez DO, est parfois une fête** : « ex Sancti/12-25 » se lit comme « ex C1 ». L'explication les distingue
(`isCommonOfSaints`, `office-texts.ts`) : elle ne dit « du commun » que d'un fichier de `Commune/`, et nomme l'autre office
(« celles de Tempora/Pasc0-0, que l'office de ce jour reprend »). De 2020 à 2050, réglages courants [exécuté] :

| Règle | Vrai commun | Autre office (`cited-office-…`) |
|---|---|---|
| Antiennes de Laudes | 390 | 564 |
| Antiennes des Vêpres | 374 | 456 |
| Cinquième psaume des Vêpres | 259 | 182 (Pentecôte, Épiphanie) |
| Oraison, Laudes et Vêpres (section 8) | 1 584 | 657 |
| Parties d'une mémoire (section 8) | 6 918 | 246 |

Cet autre office est parfois la même fête à un autre jour (25 janvier). Depuis le lot L15, toutes les phrases des huit
heures nomment la source de la même façon : « de l'office », « du commun (Commune/C2) », ou « de Sancti/01-06, que l'office de
ce jour reprend » (`describeProperPlace`). Garde : aucune phrase de 2026 ne dit « commun » sans un fichier `Commune/…`
(`compute-hour.test.ts`).

**Preuve (lot L10)**, pour les sections 4.2, 6.2 et 7, mesurée le 25 décembre 2026, politique de fidélité, office pris dans
l'oracle, oraison et litanies aussi ; refaite depuis sans rien de l'oracle (8.4) :

- Partie par partie, chaque jour de 2020 à 2050 (11 323 Laudes, 11 323 Vêpres) : 0 écart. Psaumes et antiennes, et le
  cantique, ont un texte chaque jour. Vides des deux côtés, donc sans preuve : capitule, hymne et verset à Laudes 341 jours
  (triduum, octave de Pâques, 2 novembre), à Vêpres 306 ; preces 10 688 et 10 788 jours, dites 635 et 535.
- Depuis la réunion des lots, les mêmes parties se comparent avec l'office que le **moteur** choisit : 0 différente, mêmes
  nombres (`npm run liturgie:comparer -- --hours` ; `tools/reference/README.md`, « Comparaison des heures »).
- Heure entière : étiquettes et texte affiché égaux les 22 646 fois. De même avec l'office, les mémoires et l'oraison du
  moteur (`npm run liturgie:heures`).
- Égaux aux lignes vides près : la psalmodie (DO met deux lignes vides entre deux psaumes, que l'oracle ne garde pas dans
  cette clé), et le verset au temps pascal (une ligne vide après « allelúja »).
- Hors de cette plage, trois années entières calculées par le Perl : 2008 (Pâques le 23 mars), 2285 (le 22 mars) et 2095
  (le 24 avril), 2 192 heures. **Un écart** : *Magníficat* du 25 février 2095, une antienne empêchée que DO reprend ce
  soir-là (`getseant`, 6.1), question ouverte (ADR 0010, section 10, point 16).
- `npm run test:oracle` le refait sur 44 jours, cet écart compris (`office-lauds-vespers.test.ts`), et contrôle les lignes
  de Perl que citent les règles de Laudes et de Vêpres (`lauds-vespers-rule-citations.test.ts`).

### 4.3 Antiennes

- Dites en entier avant et après, à toutes les heures (n. 191).
- Temps pascal : « Allelúja » ajouté à la fin s'il manque (n. 195), aussi aux versets (n. 206).
- De la Septuagésime au Vendredi saint, « Allelúja » d'une antienne est ôté (n. 195 : « from Septuagesima to Holy
  Saturday »). Exception de DO : Vêpres du samedi avant la Septuagésime ; Complies disent déjà « Laus tibi » (`ho`
  l. 216) [exécuté, 2026-01-31]. Trois cas (`findAlleluiaOmission`) :
  - jusqu'au samedi de la Passion : ôté de tout texte, comme DO ;
  - Semaine sainte, des Ires Vêpres des Rameaux au Vendredi saint : ôté des antiennes seules, lignes « Ant. … »
    (entrée `holyWeekAntiphonAlleluia`, option `omitted`, à valider). C'est un **écart avec DO**, qui n'ôte rien ces
    jours-là : son motif `Quad6-[0-5]` se compare à un nom de semaine sans jour, « Quad6 » (`webdia.pl` l. 683-684)
    [exécuté]. N. 195 est explicite pour les antiennes ; il ne dit rien des autres textes, laissés comme chez DO. Écart
    sans effet : [fidelite.md](fidelite.md), « Écarts voulus avec DO à l'office ». Sous « divinum-officium », gardé ;
  - Samedi saint : rien n'est ôté, comme DO. N. 195 ne dit pas si ce jour est compris ; aucun texte n'en dépend.
- Ordre de DO, suivi (`src/office/prayers/seasonal-alleluia.ts`) : l'ajout, quand le texte est choisi ; puis la
  comparaison de l'antienne au début du psaume (4.4) ; le retrait en dernier, à l'affichage. « (Allelúja.) », écrit au
  25 mars, se dit au temps pascal et tombe ailleurs. En 2026, deux antiennes seulement montrent le retrait : celles du
  *Magníficat* des 11 et 24 février [exécuté].
- Répons bref au temps pascal : « …, * Allelúja, allelúja. » au répons, son ancien astérisque ôté ; « Allelúja,
  allelúja. » en réponse au verset ; un seul au verset qui suit (n. 245 ; `ho` l. 705-734). Son *Glória Patri* est
  toujours celui des répons (4.4). Le mot de règle « Responsory Breve cum Alleluja » est dominicain : pas en 1960.
- « Laus tibi, Dómine » à la place d'« Allelúja », au début des heures, de la Septuagésime au Mercredi saint : aucun
  numéro du Code trouvé, règle de DO (`hs` l. 64-85).
- *Benedicámus Dómino, allelúja, allelúja* : Laudes et Vêpres de l'octave de Pâques, et Vêpres de la veille de la
  Septuagésime. Même remarque (`hs` l. 160-179).
- « Dum esset summus Póntifex », au Magnificat des **IIes** Vêpres d'un pape, vient d'un renvoi ordinaire : la section
  `[Ant 3]` (`@Commune/C4:Ant 3 summi Pontificis`) des communs `C4b`, `C4b-1`, `C4b-3` et de `Sancti/02-22`, `05-05`,
  `05-19`, `05-25`, `09-03` [exécuté, 2027-02-22, côté 3]. Aucune règle papale ne joue à l'office
  de 1960 : `OPapa=` et `CPapa=` ne sont que dans les dossiers monastiques. (Deux notes d'étude disaient le contraire.)
- Une antienne propre qui ne peut se dire à son heure est omise, jamais reportée (n. 192).

### 4.4 Texte d'un psaume

- Parts de psaume (« 118(1-16) », « 9(2-11) ») et lettres de demi-versets : `hs` l. 640-649.
- Liste de psaumes : un séparateur de fin ne compte pas, comme `split` de Perl (`ps` l. 696). Un seul cas dans l'office
  de 1960 : « ;;46; », Matines du Sacré-Cœur (`Tempora/Pent02-5 [Ant Matutinum]`).
- Un verset est une ligne entière de la base : la coupe n'ôte ni n'ajoute aucun caractère. Les parts du psautier de la
  semaine redonnent chaque psaume en entier, chaque verset une fois ; deux exceptions : 49, divisé de deux façons, et
  *Audíte, cæli* (226), dit jusqu'au verset 27 [vérifié avec la base].
- Le moteur garde les lettres (« 144:13b »), la flexe « † » et la médiante « ‡ » de la base. DO les change à l'affichage
  (`hs` l. 398-424) ; l'app aussi : 4.6.
- *Glória Patri* après chaque psaume et cantique, sauf le *Benedícite* (n. 201). *Réquiem* à l'office des défunts
  (règle `Requiem gloria`). Rien pendant le triduum, sauf aux Ires Vêpres de Pâques (`ho` l. 224-236).
- Répons : *Glória Patri* omis à l'office du temps, aux deux semaines de la Passion (n. 230 pour Matines, n. 245 pour
  les répons brefs ; `hs` l. 97-101). Les fêtes de ces jours le gardent. N. 230 demande alors de reprendre tout le
  répons : à la charge de Matines (section 5).
- Invitatoire : omis aux mêmes jours (`hs` l. 103-108, `sm` l. 106-116). N. 182 renvoie à l'ordinaire : règle de DO.
- Un psaume qui commence par les mots de son antienne ne les redit pas, sauf si un alléluia suit l'antienne
  (n. 198). DO garde ces mots et marque l'endroit d'un « ‡ » rouge, écrit « /:‡:/ », dans le psaume et à la fin de
  l'antienne dite avant lui (`ho` l. 89-140, 240-299). Le moteur fait de même. Si l'antienne couvre tout le premier
  verset, la marque est en tête du second.
- La comparaison suit DO mot à mot, sans accents ni ponctuation. Trois limites, sans effet en 2026 [vérifié sur les
  9 095 psaumes dits sous une antienne, 1 976 couples différents] : jamais de marque au *Magníficat* ; une croix
  « + » ou une parenthèse au milieu du verset l'empêche ; une antienne dont l'« Allelúja » est ôté par le temps n'est
  pas reprise, alors que n. 198 le voudrait peut-être.
- Un psaume qui ne peut se dire à son heure est omis (n. 199).

### 4.5 Prières appelées

Un texte de l'office en appelle d'autres, seuls sur leur ligne (`webdia.pl`, `expand`, l. 1094-1135 ;
`src/office/prayers/`) :

| Appel | Section |
|---|---|
| « $Per Dominum » | `Psalterium/Common/Prayers` |
| « $rubrica Pater secreto » | `Psalterium/Common/Rubricae` |
| « $Preces feriales Laudes » | `Psalterium/Special/Preces` |
| « &Gloria », « &Alleluia »… | une fonction (`hs`) : douze portées, liste dans `PRAYER_FUNCTION_NAMES` |
| « &psalm(144,'13b',21) » | un psaume (4.4) ; « &psalm(129,1) » : sans *Glória Patri* |

- « &special(…) » se lit dans une heure écrite en entier (11.6). « &lectio(n) » appartient aux Matines : ses paragraphes
  viennent du fournisseur (`HourScriptCall`, 11.7 ; règles : 5.5 et 5.6). Un appel inconnu rend une absence.
- *Dóminus vobíscum* : prêtre ou diacre. Sinon *Dómine, exáudi* ; après les preces ou les litanies, qui l'ont déjà
  dit, l'avis de DO « secunda « Domine, exaudi » omittitur » (n. 247 ; `hs` l. 112-140).
- *Divínum auxílium* : la base donne une réponse longue ; en 1960, DO n'en garde que « Amen » (`hs` l. 709-717).
- « Ant. … » sur la ligne juste avant « &psalm(…) » : c'est l'antienne de ce psaume. S'il la reprend (4.4), la marque se
  met dans le psaume et à la fin de cette ligne (`ho` l. 123-128 ; `splitHourText`, et `splitHourTexts` quand l'antienne
  et l'appel viennent de deux textes). Une ligne vide entre les deux les sépare. Forme des `[Special …]` du Petit
  Office, du dimanche de Pâques et de l'Itinéraire, dont aucune antienne n'est reprise [vérifié avec la base].
- *Te Deum* : la fonction `teDeum` de DO met avant l'hymne une ligne de titre, « !Te Deum » (`hs` l. 21-24), qui n'est
  pas dans la base. Le moteur rend l'hymne seule ; le titre est celui du paragraphe des Matines (`HourBlock.title`, 5.6).
- Antienne sans point final : DO en ajoute un à l'affichage (`ho` l. 139), l'app aussi (4.6). Le moteur rend le texte de
  la base.

**Vérifié** le 24 décembre 2026, face à l'oracle des heures de toute l'année 2026 : 13 423 psaumes (799 repris),
40 907 autres appels et 20 014 sections entières (`splitHourText`), telles que DO les affiche, sans aucun écart (marques
de mise en page et blancs à part ; antiennes et office pris dans l'oracle, pas encore calculés). `npm run test:oracle`
le refait sur un mois et sur les jours à part (`office-psalms.test.ts`). Fonctions d'alléluia : égales à celles de DO
sur les 5 127 antiennes, 1 054 versets et 447 répons brefs de la base, par un script jetable (un seul écart, dû à un
état que ce script gardait d'un texte à l'autre ; lu seul, ce répons est égal).

### 4.6 À l'affichage (lot L18)

La base et le moteur gardent le texte tel quel ; seul l'affichage change, dans `showOfficeSigns`
(`packages/text-markup/src/office-signs.ts`). La pièce affichée garde son texte d'origine (`raw`).

| Dans la base | À l'écran | DO |
|---|---|---|
| Lettre d'un demi-verset : « 4:3a », « (8b) » | « 4:3 », « 8 » ; en marge, « 3 » : le titre dit déjà le psaume | `hs` l. 398-424 |
| « ‡ » dans un verset | « † » | `hs` l. 398-424 |
| « /:‡:/ », marque de reprise (n. 198) | « ‡ », en rouge | `ho` l. 89-140 |
| Antienne qui finit par une lettre | Un point final | `ho` l. 139 |

- **Deux différences avec l'écran de DO.** Avec ses réglages de départ, DO remplace la flexe par « * » et n'écrit pas un
  numéro placé au milieu d'un verset. L'app montre « † » et garde ce numéro, sans sa lettre ; le réglage « Numéros de
  versets » les masque tous. Les mots sont les mêmes. Question au propriétaire : ADR 0010, section 10, point 5.
- **Parenthèses.** Le moteur dit, texte par texte, si elles se disent ou sont une rubrique (`HourTextPiece.parentheses`) ;
  l'app suit. Celle de l'invitatoire s'écrit « /:(genuflectitur):/ » : ses marques suffisent à en faire une rubrique, quoi que
  dise le moteur. Dans un psaume, ce sont toujours des rubriques (« (fit reverentia) », « (Aleph) ») [vérifié sur tous les
  psaumes et cantiques de la base].
- **Omissions et absences** : ce que le moteur note se dit en français, à sa place. Une partie dite que le moteur rendrait
  vide se dit manquante, sous son titre (aucun cas dans les heures vérifiées plus bas). Une seule se tait :
  celle qui n'a que des rubriques, quand la personne les masque.
- **Cantique de l'Évangile** : la partie porte son nom français (« Cantique de Siméon ») et l'étiquette de la base ; le cantique,
  après l'antienne, son seul titre latin (« Canticum Simeonis »). Le nom français ne paraît donc pas deux fois, et rien
  n'est ôté de la base. Le Vendredi saint, aucune partie ne le nomme : il porte les deux. Un autre cantique garde son seul titre latin.
- **Noms des parties** : des mots français de l'app, tous à valider par le propriétaire (`hour-part-names.ts`), l'étiquette
  latine de la base dessous. La base n'en donne pas au répons bref, au verset, aux mémoires, au début de Complies ni aux
  textes d'un seul tenant (triduum, 2 novembre).
- **Matines** : une partie par nocturne ; une étape par psaume et par leçon. Celle de la première leçon commence au verset
  qui suit les psaumes [vérifié sur les Matines des 4 608 heures plus bas]. L'ouvrage d'où vient une leçon (« ! » en tête de
  ligne) se montre comme une référence.
- **La ligne « _ »** seule est une marque de mise en page de DO : elle ne se montre pas, même quand elle fait un bloc à
  elle seule, comme avant l'hymne de Laudes et de Vêpres.
- **Premières et secondes Vêpres** : la tête suit le côté que rend le moteur (`HourOffice.side`). Premières : l'office du soir est
  celui du lendemain. Secondes : celui du jour, si la veille au soir était déjà à lui, ou en faisait mémoire comme de premières
  Vêpres (`side` 1). Sinon, rien. De 2020 à 2050 [exécuté] : 1 835 premières ; 1 954 secondes, dont 154 par une mémoire (118
  dimanches, et des fêtes de Iʳᵉ classe comme la Toussaint après le Christ Roi). Restent sans mention, outre les féries et les
  fêtes sans premières Vêpres : Pâques et les jours de son octave et de celle de la Pentecôte ; les dimanches dont la veille
  ne fait pas mémoire.
- **En tête** : la date est soulignée ; la toucher ouvre le calendrier.
- **Gravures** (`hour-engravings.ts`) : à Matines, sous l'invitatoire, devant la première référence d'un évangile
  (l'évangéliste) et au *Te Deum*. Aux autres heures, sous le titre de l'hymne, ou de la psalmodie si l'heure n'a pas d'hymne ; à
  Vêpres et à Complies, aussi au cantique de l'Évangile ; à Complies, aussi à l'antienne à la Vierge. Aucune sous une partie
  omise ou absente. Le réglage « Dessins » les ôte toutes ; le thème « Église » n'en a aucune. Aucun texte ne change de place.
- **Source** : un appui long sur le titre d'une partie ouvre la feuille qui dit d'où vient son texte. Un lecteur d'écran a l'action
  « Voir la source ».
- **Récitant** : « Dómine, exáudi », valeur par défaut du moteur (n. 247). L'app n'a pas encore de réglage « prêtre ou
  diacre » : ADR 0010, section 10, point 9.
- **Vérifié** le 25 décembre 2026, sur 4 608 heures : les huit de chaque jour de 2026, celles de dix jours à part, et du premier
  jour de chaque office de 2020-2050 que 2026 n'a pas. Les blocs affichés redonnent, mot à mot, le texte que rend le
  moteur, signes du tableau traduits ; seule la longueur des blancs n'est pas comparée. Aucun jeton ni marque de la base,
  aucun texte absent, aucune partie sans nom (`apps/mobile/test-content/screens/office/hour-page.test.ts`). À l'écran, seules
  Complies ont été vues, sur l'émulateur Android.

## 5. Matines

Dans le moteur (lots L12 et L13) : `src/office/matins/`, une fonction par partie. `computeMatinsPlan` réunit la partie
chantée ; `computeMatinsLesson` rend une leçon avec son répons, ou le *Te Deum*. Les fournisseurs en font le script des trois
sections (`Invitatorium`, `Hymnus`, `Psalmi cum lectionibus`). L'oraison de Matines (5.7) vient du lot L11.

Preuve, 25 décembre 2026, l'office choisi par le moteur (réunion des huit heures) : invitatoire, hymne, psaumes, antiennes
et versets, absolutions, bénédictions, leçons, répons, *Te Deum*, oraison, et Matines entières (étiquettes, lignes, texte
affiché), égaux à DO **chaque jour de 2020 à 2050** (11 323 Matines), sans un écart. Vides des deux côtés, donc sans preuve :
l'invitatoire 124 jours (triduum, Épiphanie), l'hymne 372, les absolutions et les bénédictions 124 (triduum, défunts) ; leçons
et répons, aucun. Fautes mises exprès, et ce que la comparaison en voit : `tools/reference/README.md`. `npm run test:oracle`
refait les jours à part (`office-matins.test.ts`, l'office pris dans l'oracle ; `office-whole-hours.test.ts`, choisi par le
moteur).

Hors de cette période, avec le Perl de DO : 1818 (Pâques le 22 mars), 1943 (25 avril), 1989 et 2100, 1 460 Matines, les huit
clés et le script à 0 écart. Le 7 mai 1989 joue la règle « StJamesRule= » pour S. Jean (5.5).

### 5.1 Nombre de nocturnes

Type de l'office : `gettype1960`, `sm` l. 1546-1574.

| Forme | Jours | CR |
|---|---|---|
| Trois nocturnes, neuf psaumes, neuf leçons | fêtes de Ire et IIe classe, triduum, 1er janvier, 2 novembre | n. 161 |
| Un nocturne, neuf psaumes, trois leçons | dimanches, féries, vigiles, IIIe classe, octave de Noël, samedi de la Vierge | n. 162 |
| Un nocturne, trois psaumes, trois leçons | Pâques, Pentecôte et leurs octaves | n. 163 |

DO ne lit jamais la classe : il lit la règle, le titre et le rang, premier cas qui convient. Règle `9 lectiones 1960`
(triduum, 1er janvier) : l'office comme il est écrit ; « post Nativitatem » au titre : octave de Noël ; rang sous 2, ou
« Feria », « Vigilia », « die » au titre : férie ; « Dominica … Semiduplex », ou dimanche *in albis* : dimanche ; rang sous
5 : IIIe classe ou samedi de la Vierge ; sinon, l'office comme il est écrit.

Le mot de règle `9 lectiones` ne donne trois nocturnes que si le type le permet. Le mot `1 nocturn` n'écrit qu'une
étiquette : le nombre de psaumes vient de la longueur de la liste d'antiennes (`sm` l. 334-398). (Une note
d'étude disait « trois psaumes ».) Compté sur 2020-2050 : trois nocturnes 1 516 jours, trois psaumes 434, un nocturne de
neuf psaumes 9 373.

### 5.2 Invitatoire et hymne

- Invitatoire avec le psaume 94, sauf au triduum et à l'Épiphanie (n. 182) ; « Allelúja » ajouté au temps pascal
  (n. 183). `sm` l. 26-148.
- Antienne, premier cas qui convient : celle de l'office ou de son commun ; celle du temps ; celle du jour de la semaine
  (`sm` l. 26-78). Le dimanche, de janvier à mars et depuis la semaine d'octobre, une autre : l'hymne aussi change.
- Le psaume est un seul texte, avec la place de chaque reprise : l'antienne entière, ou depuis l'astérisque. Trois formes
  plus courtes, premier cas qui convient (l. 101-124) : règle `Invit2` (dimanches de la Septuagésime à la Quinquagésime),
  première strophe jusqu'à l'astérisque ; office du temps de la Passion, quatrième strophe depuis « sicut in
  exacerbatióne », *Glória Patri* omis, et une seule reprise de l'antienne après lui ; lundi du psautier, hors Carême et
  temps pascal, première strophe depuis « jubilémus ». Les signes de coupe « + », « ^ », « = », « * », « _ » servent à ces
  formes puis s'ôtent (l. 141) : jamais montrés.
- Hymne : propre, commun, temps, ou jour de la semaine. Omise au triduum, à l'Épiphanie, dans l'octave de Pâques, aux
  défunts (n. 185). « Méruit suprémos » se dit toujours à C4 et C5 (`sp` l. 535-539 ; VAR n. 59). DO sait reporter une
  hymne empêchée (`hymnshift`, `hymnmerge`) : aucune ligne de 1960 ne le demande, et le Code l'exclut (n. 187). Non porté.

### 5.3 Psaumes et versets (`sm` l. 236-465)

- Férie, IIIe classe : psaumes et antiennes de la férie ; mercredi du second schéma : psaume 49 en trois parts, sans
  le psaume 50 (n. 197 ; `[Day31]`).
- Dimanches de l'Avent : neuf antiennes à eux, `[Adv 0 Ant Matutinum]` (`sm` l. 249-255) [exécuté, 2026-12-06 :
  « Véniet ecce Rex »].
- Antiennes propres, ou du commun s'il est « ex » : leur liste remplace toute celle du psautier, versets compris.
- Une règle peut remplacer une seule antienne par la section de même numéro (`sm` l. 297-309) : 28 décembre,
  `Ant Matutinum 11 special` ; 25 mars, `Ant Matutinum 12 special`. Le numéro est celui de la ligne, comptée depuis 0,
  **sauf au temps pascal** : 12 y remplace la ligne 10, et la section `[Ant Matutinum 12]` ouvre le IIIe nocturne
  [exécuté, 2027-04-05, Annonciation remise : « Angelus Dómini »].
- Temps pascal (`sm` l. 1653-1698) :
  - **dimanches** après l'octave jusqu'au Ve : la première antienne du psautier pascal, sur l'ange et la pierre
    (`[Pasch0]`), pour les neuf psaumes [exécuté, 2026-04-12] ;
  - fêtes à antiennes propres, en semaine : la première de chaque nocturne seulement (l. 1667-1680). Aucun numéro du Code
    trouvé : 96 jours en 2020-2050 (1er, 3, 11 et 31 mai, Annonciation remise…). Une fête qui l'emporte un dimanche garde
    toutes les siennes ;
  - **Ascension** : ses antiennes propres, toutes [exécuté, 2026-05-14] ;
  - féries, et fêtes sans antiennes propres : un seul « Allelúja » par nocturne ; de même le samedi de la Vierge.
- Verset après chaque nocturne (n. 204). Nocturne unique, premier cas qui convient ; « de la férie » veut dire : 1 le
  dimanche, le lundi et le jeudi ; 2 le mardi et le vendredi ; 3 le mercredi et le samedi (`sm` l. 372-452) :
  1. octaves de Pâques et de la Pentecôte : celui de leur nocturne (lignes 3 et 4) ;
  2. 24 décembre : `[Nat24 Versum]` ;
  3. de l'Ascension à la vigile de la Pentecôte : `[Nocturn <n> Versum]` de **`Tempora/Pasc5-4`**, n de la férie
     (l. 377-380) [exécuté, 2026-05-15 : « Ascéndens Christus »]. **Écart avec le Code**, qui demande le cas 4 ; 262 jours en
     2020-2050, chacun avec sa règle :
     - 63 féries : VAR n. 29a, « ut in Psalterio pro tempore paschali ». Ce numéro ne vaut que pour l'office férial, vigile
       de la Pentecôte exclue ;
     - 31 vigiles de la Pentecôte : VAR n. 32 et CR n. 171a ;
     - 130 fêtes de IIIe classe et 7 samedis de la Vierge : CR n. 169a ;
     - 31 dimanches : CR n. 166c. VAR n. 30, qui règle ce dimanche, ne dit rien du verset ;
  4. le reste du temps pascal : `[Pasch <n> Versum]`, n de la férie ;
  5. antiennes propres ou du commun : le troisième verset de leur liste ;
  6. Avent, Carême, Passion, à l'office du temps ; Noël et Épiphanie, à tout office : le verset du temps, `[<temps> <n>
     Versum]` (l. 262-282). En semaine, n de la férie [exécuté, 2026-12-01 : « Emítte Agnum », de `[Adv 2 Versum]`]. Le
     dimanche, le premier. **Écart avec le Code**, du 2 au 5 et du 7 au 12 janvier (252 jours) : le verset est au psautier pour
     les 211 féries (VAR n. 22a et 23a) et les 41 samedis de la Vierge (CR n. 169a). Aucune fête de IIIe classe ces
     jours-là en 2020-2050 ;
  7. sinon, le troisième du psautier. La Septuagésime est ici : elle n'a pas de verset à elle.
- Dimanche : DO montre le premier verset là où le temps a les siens, le troisième ailleurs : question
  `singleNocturnSundayVersicle`. Consultée chaque dimanche au psautier, hors du temps pascal et du 24 décembre : 1 167
  jours en 2020-2050 ; l'option `first-nocturn` change le verset 865 fois.
- Non porté, faute d'office en 1960 [relevé dans la base] : les versets du temps à trois nocturnes sans antiennes propres
  (`sm` l. 342-360). Le Petit Office (« votive nocturn ») : section 12.
- Une antienne que la base n'a pas est une absence à sa place : ses psaumes se disent, et l'heure ne dit pas « aucune
  antienne ». Cas possibles : le mot « Allelúja », l'antienne des dimanches du temps pascal.
- Les deux écarts avec le Code n'ont pas d'entrée au registre : questions au propriétaire (ADR 0010, section 10, points 26
  et 27). Le moteur fait comme DO sous toute politique, et ses règles sont marquées propres à DO.

### 5.4 Absolutions et bénédictions (`sm` l. 497-706)

- Avant les leçons de chaque nocturne (n. 208). Propres au samedi de la Vierge et au IIIe nocturne de Noël (n. 209).
  Omises au triduum et aux défunts, avec « Tu autem » (n. 208, 216 ; règle `Limit Benedictio`).
- Trois nocturnes : la série de chacun ; au IIIe, « Evangélica léctio » d'abord, puis la bénédiction du saint. Un seul
  nocturne, premier cas qui convient (l. 607-657) :
  1. homélie sur l'Évangile (vigile, Quatre-Temps, Cendres, féries de Carême, octaves de Pâques et de la Pentecôte) :
     « Evangélica léctio », puis la série du IIIe ;
  2. dimanche : bénédictions « Ille nos », « Divínum auxílium », « Per evangélica dicta » (n. 166c) ;
  3. fête d'un saint : la série du IIIe, la sienne en deuxième ;
  4. sinon, la série du nocturne qui revient au jour de la semaine (5.3).
- Absolution d'un nocturne unique : celle du nocturne qui revient au jour, à tout office. Le dimanche, « Exáudi ».
- **Deux écarts avec le Code**, où le moteur fait comme DO sous toute politique (questions au propriétaire : ADR 0010, section
  10, points 33 et 34 ; règles marquées propres à DO) :
  - **16 juillet, un samedi** (`Sancti/07-16sab`, 5 jours : 2022, 2033, 2039, 2044, 2050) : l'office est celui de la Vierge, mais
    DO ne le reconnaît qu'au nom de son fichier (« C10 »). Il dit donc l'absolution et les bénédictions du samedi au
    psautier (cas 4), et non celles de `Commune/C10 [Benedictio]`, que n. 209 donne à cet office
    (`matins.weekday-blessings-on-carmel-saturday`) ;
  - **lundi des Rogations** (`Tempora/Pasc5-1r`, 8 jours en 2020-2050) : « Evangélica léctio » (cas 1) avant trois leçons de la
    Ire épître de S. Pierre. DO ôte l'homélie de ce jour, et garde la bénédiction que sa [Rule] appelle. Seule férie sans homélie
    à la dire ; les autres prennent la série du jour (cas 4) : n. 208 et 222b
    (`matins.gospel-blessing-on-rogation-monday`).
- La bénédiction qui nomme le saint dépend de son titre latin et de son commun (`cujus_q`, l. 478-495) : au masculin ou
  au féminin, au singulier ou au pluriel ; une à part pour la Vierge. Le test n'est pas le même pour trois
  nocturnes (`\bss?\.|\bbb?\.|sanctorum`) et pour un (`\bss?\.|b\.`).
- Dédicace d'une basilique (9 et 18 novembre, 58 jours en 2020-2050) : « Divínum auxílium » reste, aucun saint n'est
  nommé (l. 486). Aucun numéro du Code trouvé (le n. 208 renvoie à l'Ordinaire) ; l'explication a sa règle,
  `matins.blessing-of-basilica`.
- DO lit aussi la 9e leçon, pour dire « Per evangélica dicta » avant un évangile : aucun office de 1960 n'en a, hors Noël,
  dont les bénédictions sont écrites. Non porté.
- « Pater noster » : en silence jusqu'à « Et ne nos indúcas » avant l'absolution ; tout entier s'il n'y en a pas.

### 5.5 Leçons (`sm` l. 748-1318)

| Office | Ire | IIe | IIIe | CR |
|---|---|---|---|---|
| Neuf leçons | 1 à 9, telles quelles | | | n. 217-219 |
| Dimanche | 1 | 2 et 3 réunies | 7 (homélie) | n. 220 |
| IIIe classe, samedi de la Vierge | 1 | 2 et 3 réunies | leçon de la fête, ou du mois | n. 221 |
| Férie avec homélie, vigile, octaves de Pâques et de la Pentecôte | 1 | 2 | 3 | n. 222, 224 |
| Férie | 1 | 2 | 3, Écriture courante | n. 222b |

- Réunir les leçons 2 et 3 : coller la 3e **de la même source** (`sm` l. 1946). DO ôte aussi le répons attaché à la 2e,
  derrière « _ » : aucune leçon de la base n'en a, non porté. Deux saints n'ont pas d'ancienne 3e leçon, en 1960 : le 25
  janvier (`Sancti/01-25r`) et le 24 octobre (`Sancti/10-24`), 53 jours en 2020-2050 ; la 2e se dit seule, et l'explication ne
  parle pas de leçons réunies (`matins.second-lesson-alone`).
- Une seconde moitié que la base n'a pas (3e leçon ; 5e ou 6e d'un saint) est une absence à la suite de la première, avant
  « Tu autem ». Les seuls offices qui n'en ont pas sont nommés dans le code (`lesson-text.ts`) : ceux-là, et `Sancti/11-18r`,
  dont la vie du saint n'a qu'une leçon.
- Leçon de la fête : la leçon abrégée du fichier (`[Lectio94]`), sinon les anciennes leçons 4, 5 et 6 réunies, sinon
  la 4e du commun (n. 221b). Une 5e ou une 6e leçon qui s'ouvre par une référence (« !Sermo… ») n'en est pas la suite.
  Le 25 janvier : question `conversionOfSaintPaulLesson`.
- Samedi de la Vierge : la 3e est la leçon du mois, `Commune/C10 [Lectio M<mm>]` (`sm` l. 722-727). Aucun numéro du Code
  trouvé ; l'explication a sa règle, `matins.lesson-of-month`.
- Leçons 1 à 3, source, premier cas qui convient (`sm` l. 816-1076) :
  1. « Lectio1 TempNat », « Lectio1 OctNat » : l'Écriture de Noël, `Sancti/12-25` jusqu'au 28 décembre, `Tempora/Nat<jj>`
     ensuite (n. 176) ;
  2. « Lectio1 tempora » : celle du jour, malgré des leçons propres ; de même « scriptura1960 », mais avec les répons de
     l'office s'il en a ;
  3. celles de l'office. « Lectio1 Quad » et « Lectio1 QT » les ôtent hors du temps qu'ils nomment ;
  4. un office qui dépend d'un office du temps (« ex Tempora/… ») : les siennes ;
  5. férie commémorée qui n'a qu'une homélie : le commun, l'Écriture manquant ce jour-là ;
  6. commun nommé par la règle (« in 1 Nocturno Lectiones ex … »), ou commun « ex » d'une fête au-dessus de la IIIe
     classe ;
  7. l'Écriture du jour ; à défaut, le commun quel qu'il soit.
- Leçons 4 à 9 : l'office, puis le commun nommé ou « ex », puis le commun quel qu'il soit. Chaque leçon se cherche à
  part : une fête peut avoir sa 4e, et prendre sa 5e au commun.
- L'Écriture empêchée est omise, jamais reportée, même un début de livre (n. 213, 225). Seule exception du Code : le
  début de la Ire épître aux Corinthiens, lu le samedi 12 janvier quand le dimanche tombe le 13 (n. 213 ; question
  `january12Scripture`).
- DO a trois mécanismes de report.
  - `Stransfer` et `tferifile` : une seule ligne joue en 1960, celle du 12 janvier avant un dimanche 13 (4 jours en
    2020-2050). DO y met le début de l'épître à la 3e leçon, alors que l'office du jour l'a déjà à la 1re. Le moteur ne
    porte que cet effet, comme option `do`. Le mot `Initia cum Responsory` n'est lu que par `tferifile` (`sm` l. 1878) :
    sans effet le 24 mai 2027. La question ne se pose pas le samedi de la Vierge, dont la 3e leçon est celle du mois :
    elle est sans effet tant que `saturdayJanuary12Office` vaut `saturday-office`, réglage courant.
  - `StJamesRule`, un dimanche : si le fichier de la veille civile ouvrait déjà le livre, DO prend les 1re et 2e leçons
    du lundi, la 2e suivie de la 3e du dimanche ; question `saintJamesEpistleBeginning` (2 mai 2021
    seulement ; pour S. Jean, un 7 mai, aucun cas de 1990 à 2061).
  - `StJamesRule`, à la fête de l'apôtre : l'Écriture du jour, si elle est de lui, passe avant ses leçons. **Écart avec le
    Code**, qui garde des leçons « proper or specially assigned » (n. 217a, 221a) : le 11 mai, Ss. Philippe et Jacques, 6
    jours en 2020-2050 (2020, 2023, 2034, 2039, 2045, 2050). Sans entrée au registre : question au propriétaire (ADR 0010,
    section 10, point 28). Le moteur fait comme DO sous toute politique ; sa règle, `matins.scripture-of-apostle`, est marquée
    propre à DO.
- Une mémoire n'a jamais de leçon (n. 214). DO garde un calcul de leçon commémorée, écrasé ensuite, et prendrait la 4e
  leçon de l'office commémoré si une fête de IIIe classe n'en avait pas : aucune au calendrier. Non portés.
- « Tu autem » finit chaque leçon, sauf au triduum et aux défunts (n. 216). DO met une majuscule au premier mot de chaque
  verset numéroté : c'est de l'affichage, le moteur rend le texte de la base (`displayLesson`, dans `tools/reference`).
- L'explication dit d'où vient chaque leçon : une source et une seule, celle où elle se lit. À un seul nocturne, elle nomme
  la troisième leçon, jamais un nocturne II ou III. La leçon abrégée du saint, celle du mois et celle d'une décision ont
  leur propre règle, qui la dit seule.

### 5.6 Répons et *Te Deum*

- Un répons après chaque leçon, sauf la dernière quand le *Te Deum* suit (n. 226 ; `sm` l. 1320-1398, 1580-1649).
- Rang : nocturne unique à leçons réunies, le 1er, puis le 3e (n. 233b, 234b) ; à la 3e leçon d'un dimanche de l'Avent, ou
  de la Septuagésime à la Passion, le 9e, ancien dernier de l'homélie (n. 233c). Ailleurs, celui de la leçon : 1, 2, 3 aux
  féries et aux vigiles (n. 236).
- Source, premier texte qui se dit : la variante de 1960 du livre de la leçon (`[Responsory<n> 1960]`) ; les répons du jour,
  si la règle le veut (« Responsory Feria », ou « scriptura1960 » à une fête sans répons) ; ceux de l'office (n. 232, 235) ;
  sinon ceux du livre de la leçon (n. 227) ; enfin ceux du commun. L'explication ne les dit « pris avec les leçons » que
  s'ils se lisent au même livre qu'elles.
- Temps pascal : « Allelúja » ajouté à la fin du répons, avant le verset, s'il manque ; jamais après le verset (n. 229).
  DO l'ajoute aux lignes 2 (fin du répons), 4 (reprise) et dernière (`sm` l. 708-716, appelé l. 1396). Sauf aux votifs C9
  et C12 (`ho` l. 739-743).
- *Glória Patri* et reprise au dernier répons du nocturne : le 3e, le 6e, le 9e ; le 2e ou le 8e quand le *Te Deum* suit.
  Ôté aux autres, sauf au premier répons du Ier dimanche de l'Avent et de Pâques, laissés tels quels. *Réquiem* aux
  défunts.
- Temps de la Passion : pas de *Glória Patri*, tout le répons est repris (n. 230). C'est écrit dans les fichiers de DO : les
  609 répons des Ve et VIe semaines qui ont un *Glória* sont tous repris en entier [relevé dans l'oracle, 2020-2050]. Les
  fêtes de ces semaines (19 et 25 mars) gardent la reprise ordinaire : ce n'est pas l'office du temps.
- *Te Deum* (n. 237, 238 ; `sm` l. 1496-1527) : fêtes, dimanches hors Avent et Septuagésime à la Passion, octaves de
  Noël, de Pâques et de la Pentecôte, féries de Noël et du temps pascal, vigiles de l'Ascension et de la
  Pentecôte, samedi de la Vierge. Omis : office du temps en Avent et de la Septuagésime au Samedi saint, vigiles de
  IIe et IIIe classe, féries « per annum », défunts. Compté sur 2020-2050 : dit 7 788 jours, omis 3 535. Son titre, que
  l'appel `&teDeum` n'a pas, est celui de son paragraphe.

### 5.7 Fin de Matines

- L'oraison se dit avec Laudes (n. 246) ; Matines séparées de Laudes finissent par « Fidélium ánimæ » (n. 179a).
- Texte (`or` l. 71-77) : `[Oratio Matutinum]` du gagnant, s'il existe, **remplace** l'oraison (triduum,
  2 et 3 novembre) ; sinon l'oraison de Laudes. Aucune mémoire : Laudes et Vêpres seules en ont (`or` l. 259).
- Triduum : « Réspice » seul, sans « Christus factus est », qui ne paraît qu'à Laudes et ensuite
  [exécuté, 2026-04-02].
- Matines dites la veille (n. 144) : affaire d'écran, pas de calcul.

## 6. Capitules, hymnes, répons brefs, versets

### 6.1 Où un texte se cherche

Code : `src/office/texts/` (lot L4), sur le lecteur de `src/text/`, commun avec la messe.

- **Quatre fichiers ouverts** (`hc` l. 1757-1864) : l'office, l'office commémoré, l'Écriture courante, le commun. Tous
  lisent la semaine du mois (août à novembre). Un office du temps dit aux premières Vêpres, ou commémoré à ses
  premières Vêpres, lit celle du **lendemain** ; l'Écriture courante, toujours celle du jour civil.
- **Conditions** (`SS` l. 18-39, 165-252) : `ad` est l'heure, `feria` la férie du **jour civil**, `commune` le fichier du
  commun. `tempore` et `die` changent dès Vêpres : le 5 janvier au soir est « Epiphaniæ », le mercredi soir avant
  l'Ascension « Octava Ascensionis », le Samedi saint au soir « Vigilia Paschalis ». Table du soir :
  `test/text/text-conditions.test.ts`. Les 38 conditions du calendrier général qui lisent `tempore`, `die` ou `ad` sont
  relevées dans `liturgy-cli/test-content/office-texts.test.ts` : une nouvelle le fait échouer. Huit ne nomment pas
  leur sujet (« sed Paschali », « sed Vigilia Paschalis omittitur ») : DO lit alors `tempore` (`SS` l. 281-288). Les
  titres de cantiques entre parenthèses (« Canticum Annæ * … », en tête des psaumes) n'en sont pas.
- Au soir du 1er novembre, DO demande la férie du **11 janvier** (mois et jour inversés, `SS` l. 236). Porté à la lettre :
  aucun texte de 1960 ne lit « die Omnium Defunctorum ».
- **Commun pascal** (`SS` l. 519-527) : au temps pascal, un renvoi écrit vers `C1`, `C2` ou `C3` lit `C1p`, `C2p` ou
  `C3p`, sauf pour une hymne, une oraison, une leçon ou un verset, et sauf si le fichier **demandé** (le plus externe)
  est lui-même un de ces communs. Son motif prend aussi `C10` à `C12`. À part, `extract_common` (`hc` l. 1596-1611)
  donne à l'office la forme `p` de son commun, si elle existe.
- **Renvois laissés à `getrefs`** (`SS` l. 812-842) : ceux d'une section `[Commemoratio…]`, et ceux d'un `[Evangelium…]`
  ou d'un `[LectioE…]` dont le texte ne cite aucun commun. DO en juge **une seule fois**, sur le texte de la section
  demandée, puis lit tous les renvois qui suivent [exécuté sur des fichiers de remplissage, 2026-12-24]. Dans le
  calendrier général, aucun `[Evangelium…]` ni `[LectioE…]` n'a de renvoi.
- **Septième répons des martyrs** (`hc` l. 1856-1864) : `[Responsory7c]` du commun remplace `[Responsory7]` si celui-ci
  est déjà le premier répons de l'Écriture courante.
- `getproprium` (`sp` l. 444-519) : le propre ; puis le commun s'il est « ex » (ou « vide », pour une partie qui
  l'admet), en suivant jusqu'à cinq renvois ; puis des sections de repli : `Versum Tertia` vaut
  `Nocturn 2 Versum`, `Versum Sexta` vaut `Nocturn 3 Versum`, `Versum Nona` vaut `Versum 2`,
  `Nocturn 1 Versum` vaut `Versum 1`. « N. » n'est remplacé par le nom que dans un texte du commun. Une section, du
  propre ou du commun, arrête la recherche dès qu'elle existe, même vidée par ses conditions : DO rend une ligne
  blanche, le moteur un texte vide, et ni le commun, ni le psautier ne la remplacent [exécuté sur des fichiers de
  remplissage, 2026-12-24 ; si la condition ôte aussi la ligne blanche finale, DO passe au commun, pas le moteur].
  Aucun cas : aucune section du propre ni du commun, au calendrier général, ne peut être vidée un jour donné, quelle
  que soit la valeur de ses conditions. Limite : une section que les rubriques de 1960 vident **toujours** n'est pas
  dans la base (`Sancti/10-24 [Lectio3]`) ; DO s'y arrête, le moteur passe au commun.
  `getproprium` ne cherche aucune de ces sections ; ne pas lire une leçon de Matines par `findProperText`.
- « N. » (`replaceNdot`, `sp` l. 788-825) : le [Name] de l'office, sinon celui de l'office commémoré. La ligne `Ant=`
  sert à un texte qui commence par « O » ; ailleurs, `Oratio=`, ou la première ligne. Sans nom, « N. » reste.
  Le [Name] lu entre aux sources du texte ; de même l'[Officium] mis en titre d'une mémoire.
  La ligne `Invit=`, écrite pour l'invitatoire, **ne sert jamais** en 1960 : DO ne la prend qu'à un texte qui porte « N.. » (l. 808,
  `/^L..*N\.\./`), et l'invitatoire des saintes femmes finit par « beátæ N. ». Un seul office l'a, S. Jeanne de Chantal (21 août, 26
  jours en 2020-2050) : son invitatoire dit « beátæ Joánnam Francíscam », l'accusatif de l'oraison. Comme DO ; question au
  propriétaire (ADR 0010, section 10, point 35), et motif à signaler à DO.
- **Alléluia** (`ho` l. 668-701, 739-743) : de `Pasc0` à `Pasc7`, sauf au Petit Office, une antienne et chaque part
  d'un verset finissent par « allelúja ». Le mot vient de `Psalterium/Common/Prayers [Alleluia]`. La marque d'un texte
  absent (`⟦manquant …⟧`) reste entière.
- `getantvers` (`sp` l. 582-627) : antienne ou verset du côté demandé, puis de l'autre côté si le côté dépasse 1,
  puis le psautier.
- `getseant` (`sp` l. 602-609, 631-642), un cas de plus **avant** le psautier : à Vêpres, sous `Tempora/Quadp1` et
  `Quadp2`, l'antienne `[Ant 3]` d'une autre férie, omise avant, que nomme la table `Stransfer` (`seantMM-JJ`). **Pas
  porté** : la table de 1960 n'a de ligne, de 1960 à 2300, qu'en 1998, 2004, 2009 et 2011, puis à partir de 2088 [exécuté, refait
  par `omitted-antiphon-years.test.ts` ; heure entière, 2095-02-25 ; avant 1960 aussi, par exemple 1925] ; et une antienne empêchée est omise, jamais reportée
  (n. 192). ADR 0010, sections 2 et 10.
- `gettempora` (`hc` l. 2404-2459) : nom du temps dans les tableaux du psautier. `Asc` vaut
  la semaine `Pasc6`, et la semaine `Pasc5` dès le jeudi (férie supérieure à 3) si le titre de l'office ne commence pas
  par « Dominica » (l. 2412). Cette réserve vise le samedi soir **avant** la semaine `Pasc5` : férie 6, office du
  dimanche `Pasc5-0`, donc encore `Pasch`. Le nom dépend de la partie qui appelle.
- `getrefs` (`or` l. 954-1146) : renvois d'une mémoire écrite dans un office (`[Commemoratio 2]`). `@Fichier:Oratio`
  donne l'antienne et le verset du côté de l'heure (de l'office cité, de son commun, du commun de ce commun, puis du
  psautier pour un office du temps), `$Oremus` et l'oraison. Pas portés : le fichier `Feria` (aucun renvoi, et DO y lit
  un fichier qui n'existe pas) et les papes commémorés (office monastique). Une section vidée par ses conditions arrête
  la recherche, comme pour `getproprium` : ni le commun ne donne l'oraison, ni `[Commemoratio 2]` la mémoire. Sauf
  l'antienne et le verset (`chompd`, l. 1055-1072) : vidés dans l'office cité, ils se prennent au commun ; vidés dans ce
  commun, ils cachent le commun suivant (`||=`, l. 1046-1049), et le psautier suit pour un office du temps, sinon la
  marque d'absence [exécuté sur des fichiers de remplissage, 2026-12-25 : 18 lectures sur 18 égales]. Aucun cas au
  calendrier général. Écart latent [lu, non exécuté] : au commun du commun, DO ne prend que l'antienne, le verset et
  `Oratio` ; le moteur y lit toute section citée (« Oratio 2 »). Aucun cas : la base ne cite que `Oratio` et `Octava`.

Différences voulues avec DO, aucune sur les mots : une section absente rend une absence ou la marque `⟦manquant …⟧`, pas
« missing » ; un séparateur « _ » est toujours seul sur sa ligne (DO le colle au verset fini par « allelúja. ») ; pas de
ligne vide entre un verset et sa réponse.

Mesure du 24 décembre 2026 [exécuté, script Perl hors de Git] : les huit heures de chaque jour de 2026 (2 920 heures),
avec l'office, le commun et les mémoires que DO a trouvés. Aux lignes vides et aux séparateurs près, 0 écart sur le
temps, le nom du jour (sauf « septem doloris », le 15 septembre, que DO n'atteint pas et qu'aucun texte ne lit), les noms de temps des onze parties (32 120), `getproprium` pour 43 sections avec et sans
« vide » (251 120 appels, dont 89 446 non vides), `getantvers` (17 520) et les renvois des mémoires présentes. Les sections
des quatre fichiers (168 335 comparées) ne diffèrent que par : la ligne [Rank], dont `officestring` complète le titre (lue
par `src/calendar/`) ; les commentaires [Comment], absents de la base ; une leçon anglaise écartée ; des sections
que leurs conditions vident ; trois sections de la messe. Semaine du mois du jour et du lendemain : 0 écart
sur 51 500 jours (1960-2100). Même résultat à Laudes et à Vêpres de 2024 (732 heures). Chaque section du calendrier général à condition ou à renvoi, lue par DO en sept
moments de l'année : égale, sauf des cibles que DO dit aussi « missing », hors de leur saison.

### 6.2 Laudes et Vêpres

- Capitule après les psaumes, puis hymne, verset (n. 204, 240). `ca` l. 5-37 ; `hy` l. 97-121.
- Hymne du dimanche à Laudes, forme d'hiver : IIe à VIe dimanches après l'Épiphanie, Septuagésime à Quinquagésime,
  octobre et novembre (`hy` l. 107-119). Elle suit donc `monthWeeksOctoberNovember`. DO cherche le mois dans le titre
  de l'office, où `officestring` l'a mis ; le moteur le lit à la semaine du mois (`monthWeek`), pour un office du temps.
- Capitule **propre** : `[Capitulum Laudes]` sert aussi à Vêpres ; seules les Ires Vêpres de Noël ont le leur (`ca`
  l. 5-37). Celui du temps, au psautier, change avec l'heure ; le samedi soir a le sien (`[Feria Vespera]`,
  « feria 7 »), même aux Ires Vêpres d'un dimanche ordinaire [exécuté, 2026-10-10 et 11].
- Hymne des secondes Vêpres : `[Hymnus Vespera 3]` d'abord, même du commun. Confesseurs (commun C4 ou C5) : `[Hymnus1
  Vespera]`, « Méruit suprémos » (VAR n. 59), sauf si l'office a la sienne ; DO ne fait cette exception qu'aux secondes
  Vêpres (`hy` l. 71-78).
- Une hymne garde sa conclusion propre : ni le temps ni la fête ne la changent, ni un office commémoré (n. 188, 189).

### 6.3 Petites heures

- Hymne de l'ordinaire, toujours ; sauf Tierce à la Pentecôte et dans son octave, « Veni Creátor » (n. 186). Une hymne
  propre des petites heures n'est jamais cherchée : il n'y en a pas dans la base, hors du Petit Office.
- Capitule, répons bref et verset : de la même source (n. 244). `ca` l. 161-257. DO les cherche chacun à part, propre
  puis commun, et le temps seulement si ni le répons ni le verset n'ont été trouvés : un propre peut donc avoir son
  verset et le répons de son commun. Un seul jour les prend en deux lieux, le 14 septembre : le répons de l'office, le verset du
  3 mai ; la phrase de l'explication nomme alors les deux. Aucun fichier du calendrier général n'a l'un sans l'autre [lu dans la
  base ; un test le garde] : si un seul se trouvait, DO tairait l'autre, le moteur le dit absent. Capitule de Tierce : celui de
  Laudes.
- Temps pascal : deux « Allelúja » au répons bref (n. 245 ; `ho` l. 705-734). DO laisse là une ligne vide, que le moteur
  ne met pas : seul écart, compté « aux lignes vides près ».
- Preuve (lot L9) : hymne, psaumes et antiennes, capitule, répons et verset de Tierce, Sexte, None et Complies, hymne et
  psaumes de Prime, leçon, cantique et antienne de la Vierge à Complies, égaux à DO chaque jour de 2020-2050 (56 615
  heures) : 0 écart sur 232 851 textes, dont 6 076 répons brefs du temps pascal aux lignes vides près ; 4 932 unités vides
  des deux côtés, comptées à part. Office de l'heure pris dans l'oracle, textes lus par la table de fournisseurs
  (`HOUR_PROVIDERS`). `npm run test:oracle` le refait sur les jours à part (`office-minor-hours.test.ts`).
- Complies entières, de la date à l'heure (`computeHour` : office du lot L6, assemblage du lot L8) : étiquettes, lignes et
  texte affiché égaux à DO chaque jour de 2020 à 2050, **11 323 heures sur 11 323**, dont 120 que l'office écrit en entier
  (triduum, 2 novembre). Rien n'est pris dans l'oracle. Commande :
  `npm run liturgie:heures` (`tools/reference/README.md`, « Heures entières »). Seule section vide des deux côtés, donc
  sans preuve : l'hymne omise de l'octave de Pâques (186 jours ; du dimanche au vendredi). Égales aux lignes vides près : la
  leçon brève, toujours ; le répons bref, au temps pascal ; les heures écrites en entier.
- Tierce, Sexte et None entières aussi, avec l'oraison du lot L11 : 11 323 jours sur 11 323 pour chacune, dont 31 heures
  écrites en entier (2 novembre) ; même commande. Vides des deux côtés : début, capitule et conclusion du triduum (93
  jours), hymne du Jeudi saint au samedi de Pâques (310).

### 6.4 Omissions

- Du Jeudi saint à None du samedi de Pâques : ni hymne, ni capitule, ni répons bref (n. 185, 240, 243). DO : règle
  `Capitulum Versum 2` : `[Versum 2]` de l'office, sinon du commun, remplace le capitule et ce qui suit, sous l'étiquette
  « Versus (In loco Capituli) » ; à Complies, rien, pas même l'étiquette (`sp` l. 61-82).
- Défunts : ni hymne, ni capitule, ni répons bref.
- Verset (n. 205) : au triduum, aux nocturnes et à Laudes seulement ; dans l'octave de Pâques, au nocturne unique
  seulement ; aux défunts, aux nocturnes, à Laudes et à Vêpres.
- Une partie omise par `Omit` garde son étiquette, vide ; ses lignes fixes tombent avec elle (`sp` l. 84-122). Vigilia
  rend la partie avec sa raison (`HourOmission`) et les numéros du Code qui la nomment : 180 (début, fin), 182
  (invitatoire), 185 (hymne), 240 (capitule), 243 (répons bref), 205 (verset), 260 (preces), 181 (antienne de la
  Vierge) ; 173 pour le martyrologe, *De Officio Capituli* et la leçon brève de Prime, omis au triduum seulement. À
  vérifier (Q-E1).

## 7. Cantiques évangéliques et preces

### 7.1 Cantiques (`ho` l. 515-577)

- *Benedíctus* à Laudes, *Magníficat* à Vêpres, *Nunc dimíttis* à Complies (n. 200), avec leur antienne, entière avant
  et après.
- 17 au 23 décembre, **si l'office est du temps** : antiennes « O » à Vêpres, et les propres des 21 et 23 à Laudes
  (`ho` l. 479-510, condition l. 485). Sous une fête, l'antienne de la fête ; l'antienne « O » est alors celle de la
  mémoire (8.2).
- Vendredis du temps pascal : antienne des IIes Vêpres du dimanche qui précède (n. 194 ; VAR n. 26). Après l'Ascension,
  DO garde celle de la fête [exécuté, 2025-05-30, 2026-05-22] : question `fridayBeforePentecostMagnificat`.
- Complies : antienne du psautier, `[Ant 4<côté>]` si l'office en a une. Octave de Pâques : question
  `easterOctaveNuncDimittis`.

### 7.2 Preces (`pc` l. 7-103)

- Seulement à l'office du temps, et seulement (n. 260) : Laudes et Vêpres des mercredis et vendredis de l'Avent, du
  Carême et de la Passion ; Laudes et Vêpres des Quatre-Temps de septembre, mercredi et vendredi ; Laudes des
  samedis des Quatre-Temps, sauf dans l'octave de la Pentecôte.
- DO : gagnant hors du sanctoral ; temps d'Avent ou de Carême, Quatre-Temps, ou règle `Preces` (mercredi des Cendres
  et vendredi suivant) ; mercredi, vendredi ou Quatre-Temps ; ni office double, ni dimanche, ni samedi soir, ni temps
  de l'Ascension et de la Pentecôte. En 2026 : 21 jours à Laudes, 17 à Vêpres [exécuté], conformes au n. 260. La règle
  `Preces feriales` des vigiles de saints ne sert plus.
- Les preces dominicales de Prime et de Complies existent dans le code ; le Code des rubriques ne les garde pas. Aucun
  gabarit de 1960 ne les a (2.1).
- Après des preces, l'oraison se dit sans redire « Dómine, exáudi » (`or` l. 192-206) [exécuté, 2026-12-16].

### 7.3 Dans le moteur (lot L10)

- `selectGospelCanticle` : cantique et antienne. Les vendredis `Pasc5-5` et `Pasc6-5` passent par la décision
  `fridayBeforePentecostMagnificat` : DO par défaut ; l'autre option lit `[Ant 3]` du dimanche qui précède. Consultée aux
  secondes Vêpres seulement.
- `readFerialPreces` : `null` si elles ne se disent pas ; l'heure porte alors une omission avec le n. 260. Dites, elles
  préviennent l'oraison (`HourProgress.hasPreces`).
- DO juge « office double » sur le **titre** : un titre vide compte pour double (`hc` l. 1738-1746). `HourOffice.title`
  (lot L6) garde donc ces mots.
- Pas portés, sans effet en 1960 : antiennes « a capitulo », hymnes déplacées, antienne « Dum esset » des saints Papes.
- Preuve : 4.2.

## 8. Oraison, mémoires, conclusions

### 8.1 Oraison (`or` l. 17-248)

- À la fin de chaque heure (n. 246). Celle de Laudes sert aux autres heures, sauf Prime et Complies, toujours les
  mêmes (n. 248) ; exceptions : 2 novembre ; Prime du triduum ; Vêpres des féries de Carême et de la Passion, oraison
  propre.
- Recherche, dans l'ordre de DO : l'office, ou le dimanche que nomme sa règle (`Oratio Dominica` ; après l'Épiphanie,
  `Infra octavam Epiphaniæ Domini` dans la semaine `Epi1`), dont `[Oratio Matutinum]` à Matines, `[OratioW]` des féries
  qui suivent la Trinité, `[Oratio <côté>]` avant `[Oratio]` ; puis le commun (son côté, l'autre, `[Oratio]`) ; puis les
  autres côtés de l'office ; puis, pour une férie, le dimanche qui précède (n. 171). Le côté est celui de l'office à
  Vêpres, 2 à toute autre heure, Complies comprise.
- « N. » devient le nom du saint si le fichier de l'office a une section `[Name]` ; sinon « N. » reste, comme chez DO.
- « Dómine, exáudi » pour qui dit seul l'office, au lieu de « Dóminus vobíscum » (n. 247) : réglage, défaut
  « Dómine, exáudi » (ADR 0010, section 10). Après les preces, qui viennent de le dire, DO écrit son avis à la place ;
  un prêtre salue toujours (`or` l. 192-205).
- Triduum et défunts (règle `Limit … Oratio`) : l'office écrit l'oraison avec ce qui l'entoure, sans salut ni « Orémus »
  ajoutés ; à Prime et à Complies aussi.
- Non portés, sans aucun texte de la base : les oraisons des papes (`OPapa`, `CPapa`), `[Oratio Vigilia]`, les mémoires
  « precedenti » et « sequenti ».

### 8.2 Mémoires (`or` l. 250-829 ; CR n. 250-259)

- Laudes et Vêpres seulement, après l'oraison : antienne du *Benedíctus* ou du *Magníficat*, verset, oraison (n. 251).
  Aucune quand le rang vaut 7 (`or` l. 259 ; question `concurrentUnderHighestRank`).
- Sources : texte écrit dans l'office (`or` l. 269-338) ; office concurrent, en tête (l. 353-395) ; autres offices,
  clé `10000 − 1000 × rang + position`, comparée **en chaîne**. Une seule mémoire si le rang vaut 5 ou plus, ou 4 pour
  une férie (l. 591-601).
- Texte d'une mémoire (`or` l. 651-829) : titre ; antienne et verset du côté demandé, puis de l'autre, puis du commun,
  puis du commun de ce commun ; le verset, enfin, du psautier ; oraison (`[Oratio]`, le dimanche si la règle de l'office
  commémoré le dit, ses côtés, ses communs). Sans l'astérisque de l'intonation.
- Antiennes du temps, à la place de celle de l'office : « O » d'une férie de l'Avent, à Vêpres du 17 au 23 décembre ; les
  21 et 23 décembre à Laudes, leur antienne propre (`or` l. 781-795). Un dimanche d'après l'Épiphanie sans antienne de ce
  côté (premières Vêpres) prend celle de la férie (l. 766-774).
- Mémoire écrite dans un office (`[Commemoratio 2]` ; `or` l. 269-338, 508-577) : ses renvois sont développés
  (`getrefs`), puis le texte est coupé à chaque titre « ! ». En 2020-2050, une seule : les Sept Douleurs, à Laudes du
  vendredi de la Passion (`Tempora/Quad5-5Feria`, 29 jours).
- Vigile (`or` l. 833-889 ; n. 252) : antienne et verset du psautier, oraison propre. Aucun cas en 2020-2050 ; égale à DO
  sur les quatre vigiles que cette fonction garde en 1960, appelée seule.
- DO tait une mémoire sans oraison, et écrit « versus missing » si aucun verset n'est trouvé (l. 750, 810) : le moteur
  rend une **absence**. Un titre qui manque aussi, après « Commemorátio ». Aucun cas en 2020-2050.
- Un dimanche d'août à novembre dit dans son titre sa semaine du mois (« III. Augusti ») : les mots viennent de
  `Psalterium/Comment` `[Hebdomadae]` et `[Menses]`, qui entrent aux sources du titre.
- Une même antienne ne se redit pas dans une heure ; un texte du même commun change de place ; une même oraison aussi
  (n. 253-258). DO n'a pas cette règle, et le moteur non plus. **Aucun cas en 2020-2050** [exécuté] : dans les 4 062 heures
  à mémoire, ni antienne, ni verset, ni oraison dits deux fois.
- Non portés, jamais atteints en 1960 : versets de l'octave de l'Épiphanie (`Tempora/Epi1-0a`, `Sancti/01-12t` gagnants ;
  l. 765, 800-803), du samedi de la Vierge (l. 703, 720), « Comex= » (l. 698), papes (l. 741-749).
- S. Pierre et S. Paul : l'autre apôtre est joint à l'oraison sous une seule conclusion, sans antienne ni verset
  (n. 110a ; règle `Sub unica conc`, `or` l. 220-227). Aux autres heures, la première oraison seule. Quand une autre
  mémoire suit, chaque texte garde la sienne (n. 249) : « Per Dóminum » se dit deux fois à Laudes de neuf 22 février de
  2020-2050 (2027), et à Vêpres de dix [exécuté].
- La mémoire de l'un appelle aussitôt celle de l'autre (n. 110c). Rien à coder : l'oraison de la Chaire de S. Pierre
  (`Sancti/02-22 [Oratio]`) contient déjà S. Paul. Cette mémoire se dit à Laudes seulement, un 22 février qui tombe le
  dimanche de la Sexagésime ou de la Quinquagésime : **aucun cas en 2020-2050** ; avant, 1976, 1981, 1987, 1998, 2004 et
  2009 ; après, 2060, 2071, 2082, 2088, 2093 et 2099 [exécuté, liste de Laudes du moteur, 1960-2100]. Sa conclusion :
  8.3.

### 8.3 Conclusions et litanies

- Mémoires : chacune perd sa conclusion, et celle de la dernière se dit une seule fois, à la fin (n. 249 ; `or`
  l. 603-625, 628-649). L'oraison du jour garde la sienne.
- **Une exception : deux conclusions de suite**, à la mémoire de la Chaire de S. Pierre (8.2, mêmes jours). En 1960, DO
  n'ôte d'une mémoire que sa première conclusion (`or` l. 644), ici « Qui vivis », de S. Pierre. S. Paul garde « Per
  Dóminum », puis « Qui vivis » se dit à la fin [exécuté, 2060-02-22 et 2088-02-22]. C'est contre les n. 110 (deux
  oraisons qui n'en font qu'une) et 249. Pour ses autres versions, DO n'en garde qu'une, la dernière (l. 634-643) [lu]. Le
  moteur suit DO, et l'explication le dit (`oration.two-conclusions`, règle propre à DO). **Question au propriétaire** :
  (a) comme DO ; (b) une seule conclusion, celle de la dernière oraison (n. 110, 249), recommandé.
- Début et fin des heures (n. 178, 179) : Matines « Dómine, lábia mea » ; Laudes, petites heures et Vêpres « Deus, in
  adjutórium » ; Complies « Jube, domne » ; fin « Fidélium ánimæ », sauf Prime et Complies, qui ont une bénédiction.
  Triduum, défunts et Matines de l'Épiphanie : autrement (n. 180). Ordre et lignes : 2.1.
- Litanies des saints à la fin de Laudes : 25 avril ; le mardi si le 25 est le dimanche ou le lundi de Pâques
  (n. 80, 84 ; `sp` l. 343-377). Elles remplacent l'antienne finale, et la conclusion est plus courte : « Dómine,
  exáudi », « Benedicámus Dómino », puis les litanies. DO écrit « $Domine exaudi » même pour un prêtre (`sp` l. 370),
  qui dirait « Dóminus vobíscum » (n. 247) : gardé, question au propriétaire (ADR 0010, section 10, point 31). Rogations d'avril :
  question `aprilRogationLitanies`, consultée par l'assemblage (`litany-days.ts`, lot L8) ; jours : section 12. Texte : `[Litania]` de
  `Psalterium/Special/Preces`, en trois paragraphes, sans son titre « #Litaniæ », que l'assemblage écrit déjà.

### 8.4 Code et preuve (lot L11)

- Code : `src/office/orations/` ; table `ORATION_PROVIDERS` (`Oratio` de toute heure, `Litaniæ` à Laudes). Règles
  `oration.…` (`rule-catalogue-office-orations.ts`).
- La **liste** des mémoires et leur ordre sont lus dans `HourOffice.commemorations` : ce lot n'en choisit et n'en ôte
  aucune. Laudes : `computeLaudesCommemorations` (lot P11). Vêpres : lot L7.
- Preuve, 25 décembre 2026, politique de fidélité, chaque jour de 2020-2050, office et liste des mémoires pris dans
  l'oracle : **0 écart** sur 67 938 oraisons, 4 196 mémoires (Laudes 3 554, Vêpres 642), 4 062 conclusions et
  33 litanies [exécuté ; script jetable, lecture par `orations-reading.ts`]. 248 mémoires égales aux lignes vides près :
  verset du temps pascal (DO laisse une ligne vide entre « V. » et « R. ») et mémoire des Sept Douleurs.
- **Refaite à la réunion des lots L6 à L14**, rien n'étant pris dans l'oracle : le moteur choisit l'office, la liste des
  mémoires et les textes. Les huit heures entières, chaque jour de 2020-2050 : 11 323 sur 11 323 pour chacune (`npm run liturgie:heures` ; nombres : `tools/reference/README.md`, « Heures
  entières »).
- Vides des deux côtés, donc sans preuve : l'oraison de Prime (11 230 jours) et de Complies (toujours), qui est dans le
  gabarit ou l'heure écrite en entier ; Tierce, Sexte et None du 2 novembre (31 jours).
- Liste de Laudes : fichier, sorte et clé de `computeLaudesCommemorations` égaux à la liste prise dans l'oracle, 11 323
  jours, dont 3 420 avec mémoire [exécuté ; script jetable].
- Sources (ADR 0010, 3.2, point 6) : dans les 155 812 morceaux que rend le lot en 2020-2050 (petites heures : Tierce
  seule), chaque mot de plus de trois lettres se trouve dans une source déclarée [exécuté ; script jetable].
- Jours à part, avec Perl : `npm run test:oracle` (`office-orations.test.ts`). Sans base : `test/office/orations/` du moteur
  et `test/liturgy/orations-reading.test.ts` de `tools/reference`.

## 9. Prime, Complies, antienne finale

**Prime** (lot L14 ; `packages/liturgy-engine/src/office/prime/`). Hymne et psaumes : 4.1 et 6.3 (lot L9). Oraison et
*De Officio Capituli* : lignes fixes du gabarit (2.1 ; lot L8), sauf l'oraison du triduum (8.1 ; lot L11).

- **Capitule** : « Regi sæculórum », chaque jour, férie comprise (n. 241 ; `pp` l. 62-75).
- **Leçon brève** : celle du temps, jamais celle de l'office (n. 242 ; `pp` l. 5-53), entre une bénédiction qui ne change
  pas (n. 210) et « Tu autem ».
- **Verset du répons bref** : « Qui sedes », que le temps ou la fête change (n. 244 ; `pp` l. 86-139). Premier cas qui
  convient :
  1. `[Versum Prima]` de l'office l'emporte sur tout (l. 92) : `Sancti/07-01`, `09-15`, `10-DU`, `Tempora/Epi1-0`,
     `Quad5-5` ; celui du commun ne se lit pas ;
  2. du 9 au 15 décembre, sauf le 12 : celui de l'Avent, même contre `Doxology=` (l. 126-128). Le 12, un calendrier local
     (`Brasilia/12-12n`) garde le sien ;
  3. `Doxology=<temps>` de la règle de l'office, sinon de la mémoire du jour (l. 118-121) ;
  4. le temps (`gettempora`) ; en Carême, aucun verset n'a ce nom.

  **Mais** aux cas 2 à 4, DO rend « Qui sedes » si le résultat est `Corp` ou `Heart`, ou `Nat` un dimanche après la
  Pentecôte (l. 130-134 ; VAR n. 33 pour la Fête-Dieu) : `Doxology=Corp` et `Doxology=Heart` ne changent donc rien
  en 1960 [exécuté, 2026-06-04 et 2026-06-12]. Aux fêtes du 2 au 12 janvier et après l'Ascension, le verset du
  temps reste, sauf verset propre (VAR n. 22b, 23b, 29b). Un verset nommé que la base n'aurait pas est une absence, jamais
  « Qui sedes ». Aucun cas en 2020-2050.

  Le Code dit : jamais pour une fête commémorée (n. 244). DO lit pourtant sa règle (cas 3), sans
  effet de 1900 à 2100 : quand l'office ne nomme pas de verset, la mémoire n'en nomme un qu'un dimanche après la Pentecôte
  (`Nat`) ou le 24 juin (`Corp`), et l'exception ci-dessus rend « Qui sedes » [mesuré par un script jetable]. Règle
  `prime.commemorated-verse`, propre à DO.
- **Martyrologe** du **lendemain** (`pp` l. 143-307), omis au triduum (n. 173). Le Code ne dit rien de son contenu. Une
  source écrite en parle : les *Variationes in Martyrologio Romano* (S. C. des Rites, AAS 52, 1960, p. 722-729 ; PDF de
  l'aide de DO). Le moteur suit DO, qui s'en écarte au moins trois fois (plus bas ; les éloges que changent ses n. 11 à
  61 ne sont pas confrontés). Dans l'ordre :
  1. **la date**, la lune et l'année du jour annoncé : « Luna décima séptima. Anno Dómini 2026 ». Ces mots ne sont pas
     dans la base : DO les a dans son code (l. 799-817), d'où ils sont repris. La phrase de la règle
     `prime.martyrology-moon` le dit au lecteur ;
  2. **l'annonce d'une fête mobile** (`Martyrologium/Mobile`, l. 149-156), avant les éloges, dont deux lignes vides la
     séparent. Celle du **lendemain**, par sa semaine et sa férie (`Pasc5-4`) ; le Christ Roi, un samedi du 24 au 30
     octobre. Celle du **jour même** (« Hac die… »), sous une règle à part, deux fois : à **Pâques** (`Pasc0-1` porte le
     nom du lundi ; la veille, le triduum n'a pas de martyrologe) et à l'office des défunts, la Commémoration ;
  3. **les éloges** du lendemain, « r. » en tête de chacun ;
  4. « Et álibi… », puis « Pretiósa », que l'assembleur ajoute ; pas aux défunts.

  Des éloges que la base n'aurait pas sont une absence, sauf le 23 février bissextile, seul jour qui n'en a pas ; de même les
  trois annonces que DO nomme dans son code (Pâques, le Christ Roi, les défunts). D'une autre fête mobile, rien ne dit
  qu'elle devrait en avoir une : son annonce manquerait sans trace.

  Ses parenthèses se prient (« (ut sanctus Gregórius Papa scribit) »), comme celles de tout texte de l'office (11.7).
- **Lune** (l. 701-788) : du nombre d'or et de l'épacte grégorienne, une lettre ; de la lettre et du jour de l'année, le
  jour de la table imprimée. DO a les lettres de 1582 à 2299 et les calcule ensuite ; le moteur les calcule toujours.
- **Année bissextile** : le 24 février est redoublé. Le 23, le fichier `02-29`, que 1960 vide, ne donne que la date ; du 24
  au 28, les éloges du 24 au 28 sont dits sous la lune du 25 au 29. Le 24 et le 25 ont la même lune.
- **Trois écarts entre DO et les *Variationes* du Martyrologe** (question au propriétaire : ADR 0010, section 10,
  point 24 ; rien n'est tranché, sans entrée au registre ; le moteur fait comme DO sous toute politique) :
  - **n. 20, 24 février d'une année bissextile** : « legitur tantum : Commemoratio plurimorum… ». La base le dit aussi, dans
    une rubrique de 1960 (`Martyrologium/02-23 [Matthiae-Item]`) : la date, la lune, puis cette commémoraison. DO montre la
    rubrique le 22, et ne rend le 23 que la date et la conclusion [exécuté, 2028-02-22 et 2028-02-23]. 8 jours de 2020
    à 2050. La base n'a ces mots que dans la rubrique, pas comme un éloge ;
  - **n. 5, litanies majeures** : annoncées au mardi de Pâques quand Pâques ou son lundi tombe le 25 avril. DO ne les
    annonce ni le 25, ni le 26, ni le 27 [exécuté, 2038]. Un seul cas de 2020 à 2050. À confirmer : les autres lemmes
    (n. 1 à 4) nomment le jour où l'annonce se lit, la veille ; celui-ci nomme le mardi, jour des litanies (CR n. 80) ;
  - **n. 1, Sainte Famille** : annoncée le samedi avant le dimanche du 7 au 13 janvier. DO nomme cette semaine `Epi1` et ne
    trouve jamais `[Nat2-0]` [exécuté, 2026-01-10]. Un samedi par an.

  Options : (a) comme DO ; (b) suivre les *Variationes*, recommandé, puisqu'elles sont explicites, et garder DO sous la
  politique de fidélité. Pour n. 20 et n. 5, d'abord confirmer le texte et le jour.
- **Autres annonces que DO ne dit pas**, ou dit à côté ; le moteur aussi (sans entrée au registre ; au propriétaire) :
  - `[Nat1-0]` (Saint Nom de Jésus) : DO nomme cette semaine `Nat02` à `Nat05`, et ne la trouve jamais [exécuté,
    2026-01-03]. Les *Variationes* n'en parlent pas ;
  - les Cendres un 24 février bissextile : sans éloge, pas d'annonce (l. 210) [exécuté, 2072-02-23]. Aucun cas de 2020 à
    2050 ;
  - le 1er novembre, `11-02` annonce la Commémoration des défunts même l'année où elle passe au 3 [exécuté, 2025-11-01].
- **Hors du calendrier général**, non traité : trois `[Versum Prima]` locaux (`aliquibus locis/10-23-Redemptor`,
  `Quad1-5-LanceaDNJC`, `Quad3-5-QuinqueVulneraDNJC`) commencent déjà par « V. », que DO mettrait deux fois.
- **Preuve** : capitule, répons et verset, leçon brève, martyrologe égaux à DO chaque jour de 2020 à 2050 (11 323 jours) :
  0 écart sur 44 393 textes, dont 25 826 aux lignes vides près ; 899 unités vides des deux côtés, comptées à part (triduum,
  octave de Pâques, défunts). DO laisse une ligne vide à la fin d'une section de sa base : après le capitule, la leçon et
  un verset changé. Le martyrologe est identique, lignes vides comprises : comparé aussi **sans** réduire les suites de
  lignes vides, ce que fait `normalizeHourText` et qui avait caché une ligne en moins 620 jours, après une annonce.
  Depuis la réunion des lots : 0 différente aussi avec l'office que le moteur choisit.
- **Prime entière**, de la date à l'heure, avec l'oraison du triduum (lot L11) : étiquettes, lignes et texte affiché égaux à
  DO **11 323 jours sur 11 323**, dont 31 écrits en entier (défunts) ; `npm run liturgie:heures`, politique de fidélité.
- `npm run test:oracle` refait ces deux preuves sur 60 jours (`office-prime.test.ts`), et confronte la lune, son nom et
  l'année au Perl de DO **chaque jour de 1583 à 4099** (919 316 jours, 0 écart). Limite : c'est le même algorithme ;
  aucun martyrologe imprimé n'a été ouvert.

- **Complies** : hymne, capitule, répons bref, oraison et bénédiction de la leçon ne changent jamais (n. 186, 210,
  241, 244, 248), sauf le 2 novembre et au triduum. Le capitule suit l'hymne (n. 240). Psaumes : 4.1.
- **Antienne de la Vierge** après Complies (n. 181 ; `sp` l. 314-341) : *Alma* de l'Avent au 2 février avant
  Complies ; *Ave Regína* de Complies du 2 février au Mercredi saint ; *Regína cæli* au temps pascal ; *Salve*
  ensuite. Aucune au triduum ni aux défunts. Le gabarit la place à Complies seulement (2.1).

## 10. Jours à part (CR n. 163, 172 à 176, 180 à 182)

Relu ligne à ligne au lot L15 (25 décembre 2026) contre le Perl, le Code, les *Variationes* et ce que rend le moteur. DO
n'a pas de liste de ces jours : les mots de la [Rule] (11) et trois sections (`[Special <Heure>]`, `[Prelude <Heure>]`,
`[Conclusio]` ; 11.6) font tout. Un exemple de chaque genre, aux huit heures : `special-days.test.ts` (`liturgy-cli`).

### 10.1 Ce qui s'omet, se remplace ou s'écrit à part

| Partie | Triduum | Pâques et son octave, jusqu'à None du samedi | Défunts |
|---|---|---|---|
| Rubrique de tête (`[Prelude …]`) | Vêpres des Jeudi et Vendredi saints | Matines et Laudes de Pâques | aucune |
| Début | omis (n. 180) | dit | omis à Matines, Laudes, Vêpres (n. 180) |
| Invitatoire | omis (n. 182) | dit | dit |
| Hymne | omise (n. 185) | omise (n. 185) | omise (n. 185) |
| Nocturnes | trois | un, de trois psaumes et trois leçons (n. 163) | trois |
| Bénédictions | omises (n. 208) | dites | omises (n. 208) |
| *Te Deum* | omis (n. 238a) | dit (n. 237a, d) | omis (n. 238d) |
| Antiennes des petites heures et de Complies | omises (n. 190) | omises (n. 190) | omises (n. 190) |
| Capitule et répons bref | omis (n. 240, 243) ; à Laudes, un **verset** tient lieu de capitule et d'hymne (n. 205) | une **antienne** (`Pasc0-0 [Versum 2]`) en tient lieu, sauf à Complies où ils sont omis (n. 240, 243) | un **verset** en tient lieu à Laudes et à Vêpres (n. 205) |
| Fin des psaumes | rien (n. 201) | *Glória Patri* | *Réquiem* (n. 201) |
| Oraison de Prime | celle du jour (n. 248) | celle de toujours | celle du jour (n. 248) |
| Conclusion | omise (n. 180) | dite | propre à Matines, Laudes, Vêpres (n. 180) |
| Martyrologe, *De Officio Capituli*, leçon brève de Prime | omis (n. 173) | dits | le martyrologe seulement, que la Prime écrite en entier demande |
| Antienne de la Vierge | omise (n. 181) | dite | omise (n. 181) |
| Heures écrites en entier (`[Special …]`) | **Complies seulement** | aucune | Prime, Tierce, Sexte, None, Complies |

- Aux Complies de Pâques, l'antienne « Hæc dies » suit le *Nunc dimíttis* (4.1).
- La rubrique de tête dit qui doit dire l'heure, et qui ne la dit pas (n. 173, 237a). Aucune le Samedi saint : à Complies,
  c'est le texte de l'heure, écrite en entier, qui le dit.
- L'explication nomme chaque partie omise avec son numéro, et dit « un verset » ou « une antienne » d'après le texte trouvé.
  Une partie qui manquerait à la base est dite absente, et une part de texte aussi : seconde moitié d'une leçon réunie (5.5),
  éloges du martyrologe et verset de Prime (section 9), répons bref propre (6.3), antienne que la règle remplace (25 mars, 28
  décembre). **Exceptions**, où rien ne dit que le texte manque : sans `[Prelude …]` ou sans `[Special …]`, DO compose l'heure
  ordinaire, le moteur aussi ; un texte propre que le commun, l'autre côté de l'office ou le temps peut remplacer est
  remplacé ; l'annonce d'une fête mobile (section 9).

### 10.2 Jour par jour

| Jours | Fichier | Particularités |
|---|---|---|
| Triduum | `Tempora/Quad6-4r` à `Quad6-6r` | 10.1. Prime : psaumes 53 et 118 ; petites heures : 118, comme le dimanche ; Vêpres : 115, 119, 139, 140, 141 les trois jours |
| Samedi saint | `Quad6-6r` | Vêpres : IIes du jour. La section `[Special Vespera 1]` de Pâques n'est jamais atteinte : à ne pas rendre [exécuté, 2026-04-04] |
| Pâques et octave | `Pasc0-…` | 10.1. Psaumes du dimanche aux petites heures, 53 et 118 à Prime (n. 172). Vêpres et Complies du samedi : du dimanche *in Albis*, sans rien d'omis |
| Pentecôte et octave | `Pasc7-…` | un nocturne de trois psaumes (47, 67, 103 ; n. 163) ; petites heures comme à Pâques (n. 172), avec leurs antiennes ; « Veni Creátor » à Tierce. Rien n'est omis, même aux Quatre-Temps : ni second schéma, ni preces |
| Trinité | `Pent01-0r` | symbole de S. Athanase à Prime |
| Vigile de Noël | `Sancti/12-24` | un nocturne, psaumes de la férie, sans *Te Deum* ; Laudes : psaumes du dimanche, premier schéma ; Prime 53 et 118, petites heures 118. Vêpres de Noël |
| Vigile de Noël, un dimanche | `Sancti/12-24s` | tient lieu du IVe dimanche, sans mémoire (n. 30a). De ce dimanche, à Matines : hymne, antiennes, psaumes. De la vigile : invitatoire, verset, leçons, répons. Laudes et petites heures comme en semaine (VAR n. 19) [exécuté, 2023] |
| Noël | `Sancti/12-25` | trois nocturnes, bénédictions propres au IIIe (n. 209) ; le psaume 88 s'arrête au verset 37 (VAR n. 20) |
| 26 au 28 décembre | `12-26`, `12-27`, `12-28r` | IIe classe : Matines et Laudes de la fête, psaumes de la férie aux petites heures (n. 168), psaumes de Noël à Vêpres. *Te Deum* le 28 (VAR n. 21) |
| 29 au 31 décembre, jours libres | `Tempora/Nat29` à `Nat31` | un nocturne : invitatoire, hymne, antiennes et psaumes de Noël, verset du IIIe nocturne, leçons du jour. Laudes, Vêpres et Complies de Noël ; petites heures : psaumes et antiennes de la férie, le reste de Noël (n. 175). Vêpres du 31 : du 1er janvier |
| Dimanche dans l'octave | `Tempora/Nat1-0` | même ordre, ses parties propres gardées ; psaumes du dimanche aux petites heures (n. 176) |
| 2 au 5 janvier | `Tempora/Nat02` à `Nat05` | féries de Noël, commun `Sancti/01-01`. De la férie : antiennes et psaumes de toutes les heures, verset du nocturne (DO dit celui de Noël : 5.3). Leçons de l'Écriture courante avec leurs répons, *Te Deum*. Le reste, verset de Prime compris, comme le 1er janvier. Une fête garde ce verset, sans mémoire de la férie (VAR n. 22). Vêpres du 5 : de l'Épiphanie |
| 6 janvier | `Sancti/01-06` | Matines sans début, invitatoire ni hymne (n. 180, 182, 185) ; psaume 94 au IIIe nocturne |
| 7 au 12 janvier | `Sancti/01-07` à `01-12` | féries de l'Épiphanie, même partage que du 2 au 5, avec les **répons** et le reste de l'Épiphanie ; antiennes propres au *Benedíctus* et au *Magníficat* ; le 12, au *Magníficat*, celle des IIes Vêpres de l'Épiphanie. Oraison de l'Épiphanie, puis, après le Ier dimanche, de ce dimanche (VAR n. 23). IIes Vêpres gardées : 3.2 |
| 13 janvier | `Sancti/01-13` | Baptême du Seigneur, IIe classe : trois nocturnes. Matines, Laudes, Vêpres et Complies comme à l'Épiphanie ; mais Matines commencent comme d'ordinaire, et le psaume **86** remplace le 94 au IIIe nocturne ; leçons, répons et oraison du 13. Petites heures : antiennes et psaumes de la férie (VAR n. 24). Un dimanche : Sainte Famille, sans mémoire (2030, 2036, 2041, 2047) ; question `january12Scripture` |
| Vigile de l'Ascension | `Pasc5-3` | un nocturne de la férie, *Te Deum* (n. 237f), premier schéma à Laudes, oraison du dimanche. Vêpres de l'Ascension |
| Féries après l'Ascension | `Pasc5-5` à `Pasc6-5` | psaumes et antiennes de la férie, le reste comme à l'Ascension, *Te Deum* (VAR n. 29). Dimanche : capitules, antiennes du *Benedíctus* et du *Magníficat* et oraison propres, le reste comme à l'Ascension (VAR n. 30). DO s'en écarte deux fois : verset du nocturne (5.3), verset de Laudes et de Vêpres (13) |
| Vigile de la Pentecôte | `Pasc6-6r` | comme la veille ; oraison du dimanche après l'Ascension ; *Te Deum* (VAR n. 32) |
| Autres vigiles | `Sancti/06-23`, `06-28r`, `08-09t`, `08-14` | un nocturne de la férie, trois leçons d'homélie avec les répons de la férie, sans *Te Deum* (n. 238b) ; second schéma à Laudes ; pas de preces (n. 260). Vêpres de la fête (n. 34), si elle a des Ires Vêpres |
| Quatre-Temps, hors du temps pascal | `Pent17-…`, `Adv3-…`, `Quad1-…` (`hc` l. 1636-1656) | second schéma à Laudes ; preces à Laudes et à Vêpres le mercredi et le vendredi, à Laudes le samedi (n. 260) ; pas de *Te Deum*. Septembre, mercredi et vendredi : au *Magníficat*, l'antienne du *Benedíctus* (VAR n. 37) |
| Litanies majeures | `Sancti/04-25` | psaume 69 et prières à la fin de Laudes ; autres jours : 8.3 |
| Dédicaces | `11-09`, `11-18r` | comme une fête de leur classe (n. 168, 169), commun C8. Le 9 novembre, IIe classe : cinquième psaume des Vêpres, 147 ; petites heures de la férie |
| 2 novembre | `Sancti/11-02` | 10.1, commun C9. Un **samedi**, l'office finit après None : Vêpres et Complies du dimanche (VAR n. 58 ; 3.2) |
| 3 novembre, si le 2 est un dimanche | `Sancti/11-03sec` | comme le 2, aux huit heures [exécuté, 2025] |
| Samedi de la Vierge | `Commune/C10…` | IVe classe seulement (n. 78) ; un nocturne de la férie, bénédictions propres (n. 209), leçon du mois, *Te Deum* (n. 237g) ; psaumes de la férie à toutes les heures (n. 169). Finit après None (n. 79). Règle `Oratio Dominica` ôtée (`hc` l. 1866-1870). Le 16 juillet (`07-16sab`) : antienne du *Benedíctus* et oraison de Notre-Dame du Mont-Carmel (VAR n. 50) ; mais, comme DO, bénédictions du jour de la semaine (5.4) |

### 10.3 Preuve

- Matines à Complies, chaque jour de 2020 à 2050 : 0 écart sous la politique de fidélité (`npm run liturgie:heures`).
- **Hors de ces années**, où tombent les cas qu'elles n'ont pas : oracle calculé à part, le même jour, dossier hors Git.
  - Une année est d'un type par la date de Pâques et le 29 février : 69 types de 1583 à 4099, dont 24 de 2020 à 2050. Une année
    entière de chacun des 45 autres : 131 608 heures, 131 601 égales. Les sept autres sont des Vêpres d'avant le Carême
    (13, 19 et 20 février 2004 et 2009, 25 février 2011) : l'antienne du *Magníficat* empêchée, question posée (6.1).
  - 1 625 jours de plus, d'années diverses, choisis parce qu'une combinaison d'offices ou un texte y paraît que 2020-2050 n'a
    pas : 13 000 heures, toutes égales.
  - Ces 45 années ont : Pâques un 22 mars (1818, 2972) et un 25 avril bissextile (3784) ; l'Annonciation déplacée 19 fois,
    S. Joseph 13 fois, parfois les deux (1799, 1940, 2062) ; le 24 décembre un dimanche 8 fois ; les défunts un samedi 7 fois,
    le 3 novembre 6 fois ; à la place de la vigile de S. Jean, un dimanche, la Fête-Dieu (2011) ou le Sacré-Cœur (2017), et la
    Fête-Dieu un 24 juin (3784) ; un 13 janvier dimanche 7 fois ; 26 années bissextiles.
  - Une fois, à la main : aucune commande du dépôt ne le refait ; l'oracle d'une année se calcule par
    `npm run liturgie:oracle -- --hours --from <année> --to <année> --output <dossier>`, puis se compare par
    `npm run liturgie:heures -- --from <année> --to <année> --hours-oracle <dossier> --output <autre dossier>`.
- Ces nombres disent que le moteur fait comme DO, jamais que DO a raison. Ce que ces jours prennent à un autre jour est
  contrôlé à part, texte contre texte, d'après les *Variationes* (`special-days.test.ts`, seconde partie).

### 10.4 Ce que « Comprendre Tierce » dit de ces jours

Les neuf pages (`docs/parcours-utilisateur.md`, « Comprendre une heure ») disent l'heure d'un jour ordinaire. Comparées aux heures que
rend le moteur, chaque jour de 2026, 2027 et 2030 [script jetable, 30 décembre 2026] : tout est juste, sauf ces jours-là. Rien n'est
corrigé : au propriétaire et au prêtre qui relira de dire s'il faut l'écrire.

| Ce que dit la page | Jours où ce n'est pas vrai |
|---|---|
| Une hymne, à toutes les heures | Triduum ; Pâques et son octave ; 2 novembre ; et, à Matines, l'Épiphanie |
| Une courte lecture (et sa réponse) | Triduum ; Pâques et son octave, première lecture de Complies exceptée ; 2 novembre |
| Matines : le psaume 94 pour commencer | Triduum : il ne se dit pas. Épiphanie : il se dit au IIIe nocturne |
| Prime : le martyrologe | Triduum |
| Prime : une prière pour le travail du jour | Triduum ; 2 novembre |
| Prime : trois psaumes | La Trinité a de plus le symbole de S. Athanase |
| Complies : l'examen, le *Confíteor*, l'antienne à la Vierge | Triduum et 2 novembre : l'heure est écrite en entier, avec le *Confíteor*, sans la lecture ni l'antienne |

Le reste ne change jamais : cinq psaumes à Laudes, dont un cantique de l'Ancien Testament, cinq à Vêpres, trois à Tierce, Sexte et None,
le *Benedíctus*, le *Magníficat* et l'oraison. « À partir de 14 heures, pour une bonne raison » : CR n. 144, à vérifier sur l'édition latine.

## 11. Mots de la [Rule]

DO lit la [Rule] par des expressions sans ancre : « Omit Preces » contient « Preces », `1 nocturn` se trouve dans
« 1 nocturno ». Le moteur en fait une lecture **fermée** (lot L3 ; `readOfficeRule` et `readHourRules`,
`packages/liturgy-engine/src/office/office-rule.ts` et `hour-rules.ts`) :

- chaque champ d'`OfficeRule` se lit par le motif même de DO, sur la section entière, avec sa casse ; un mot que DO
  cherche sans `/i` (« Quorum Festum », « no Te Deum », « ex C9 »…) n'est pas lu sous une autre casse ;
- chaque **ligne** doit être couverte d'un bout à l'autre par un mot connu (`RULE_WORDS`), lu ou ignoré avec sa raison.
  Sinon elle va dans `unknownWords`, et le test avec la base échoue
  (`packages/liturgy-cli/test-content/office-rules.test.ts`).

Vérifié le 24 décembre 2026 :

- aucune ligne inconnue dans les règles des offices de 2020-2050 (gagnants, communs, offices commémorés, fichiers du
  temporal), ni dans celles du Petit Office (test avec la base) ;
- les motifs de DO, pris dans son code et lancés par Perl sur les 1 393 règles de la base, donnent les mêmes champs que le
  moteur : 0 écart (script jetable, hors Git) ;
- la règle que DO garde pour chaque heure de 2026 (`$rule`, oracle des heures, 2 920 unités) n'a aucune ligne
  inconnue ; avant les Vêpres (2 190 unités), elle est celle du moteur, à une espace de fin de ligne près (script jetable).

« Votif » : jamais atteint par un office du jour en 2020-2050 [exécuté].

**Quelle [Rule] est lue.** Une heure en lit jusqu'à cinq, plus celle de chaque mémoire. Un mot cherché dans la mauvaise
se perd sans bruit. Type : `HourRuleSet`.

| Règle (champ du type) | Dans DO | Quand elle existe | Mots que l'office de 1960 y lit |
|---|---|---|---|
| de l'office (`office`) | `$rule` | toujours | tous ceux des tableaux 11.1 à 11.4, **sauf** `Special Lectio` |
| du commun (`commune`) | `$commune{Rule}` | commun « ex » ou « vide » | `Psalmi Dominica` à Laudes et à Vêpres (`ps` 497) ; `Psalm5 …`, si les antiennes viennent du commun (`ps` 583, 585) ; `Special Lectio` (`sm` 1078) |
| du commun « ex » (`exCommune`) | `$communerule` | ligne de [Rank] « ex » (`hc` 1872-1875) | `Psalmi Dominica` et `Psalmi minores Dominica` aux petites heures et à Complies (`ps` 99, 133, 232) ; `Antiphonas horas` (`sp` 550) |
| de l'office commémoré (`commemoration`) | `$commemoratio{Rule}` | un office est commémoré ce jour | `Doxology=` à Prime (`pp` 119) ; `Laudes Litania` (`sp` 363) |
| de l'Écriture courante (`scripture`) | `$scriptura{Rule}` | il y a une Écriture courante | `Laudes Litania` (`sp` 364) |
| de chaque mémoire (`HourCommemoration.ruleLines`) | `$c{Rule}`, `$w{Rule}` | Laudes, Vêpres | `nocomm1960` (`or` 400, 511) ; `Oratio Dominica` (`or` 730) ; `Infra octavam Epi…`, pour la clé de l'office concurrent (`or` 386 : 5600 au lieu de 9000) |

- « ex » de la ligne de [Rank] et type du commun ne disent pas toujours la même chose : le samedi de la Vierge, DO écrit
  « ex C10… » dans la ligne et laisse le type « vide » (`hc` l. 1866-1870) [exécuté, douze samedis de 2026].
- Exemple : le 16 août, S. Joachim (« ex C5 ») n'a ni `Psalm5` ni `Psalmi Dominica` ; ses Vêpres disent 109, 110, 111,
  112 et **116**, que seule donne la règle de `Commune/C5` [exécuté, 2027-08-16].

### 11.1 Matines

| Mot | Effet | Lignes |
|---|---|---|
| `9 lectiones` | trois nocturnes si le type de 1960 le permet | `sm` 334, 511, 1503, 1507 |
| `9 lectiones 1960` | trois nocturnes dans tous les cas | `sm` 1571 |
| `Votive nocturn` | trois psaumes selon la férie (votif) | `sm` 451 |
| `Ant Matutinum <n> special` | la section `[Ant Matutinum <n>]` remplace la ligne n ; 12 au temps pascal : la ligne 10 | `sm` 297-309 |
| `Invit2` | forme de l'invitatoire de la Septuagésime à la Quinquagésime | `sm` 101 |
| `Quorum Festum` | bénédiction de plusieurs saints | `sm` 481 |
| `Limit Benedictio` | ni absolution, ni bénédictions, ni « Tu autem » | `sm` 673, 689, 1312 |
| `Special Lectio 3` | leçon du mois, à la place de la 3e (samedi de la Vierge) ; lu dans le commun **seul** | `sm` 1078 |
| `Lectio1 tempora`, `Lectio1 TempNat`, `Lectio1 OctNat` | source des leçons du Ier nocturne ; Noël passe avant `tempora` | `sm` 818, 822 |
| `Lectio1 Quad`, `Lectio1 QT` | leçons propres du Ier nocturne en Carême, ou aux Quatre-Temps, seulement ; ailleurs, DO les ôte, avec la ligne `in 1 Nocturno … loco`. Se lit à part de la ligne précédente. `QT` : un seul fichier, un propre local | `sm` 916-924 |
| `in <n> Nocturno Lectiones ex … (in <m> loco)` | leçons d'un nocturne prises à un commun : celui du jour (`Commune`) ou un commun nommé (`C8`). « in 1 loco » : la section simple ; de même `Commune 1 loco`, sans « in », le 22 novembre | `sm` 949, 968-985 |
| `scriptura1960` | Écriture courante et ses répons, malgré des leçons propres ; trois lectures à part | `sm` 869, 1353, 1954 |
| `Responsory Feria` | répons de la férie | `sm` 1352 |
| `Feria Te Deum`, `no Te Deum` | dit, ou omis ; « no Te Deum » l'emporte | `sm` 1515, 1521 |
| `StJamesRule=` | livres d'un apôtre, « Jas », « 1 Joannes », « Joannes\|Apo » : un dimanche, leur début ne se lit pas deux jours de suite ; à la fête de l'apôtre, l'Écriture du jour passe avant ses leçons (5.5) | `sm` 905-913, 1892-1942 |
| `Initia cum Responsory` | report du début d'un livre, avec ses répons : **pas porté** (5.5) | `sm` 1878 |

### 11.2 Psaumes et antiennes

| Mot | Effet | Lignes |
|---|---|---|
| `Psalmi Dominica` | psaumes du dimanche à toutes les heures ; aux petites heures, seulement si le rang est 6 ou plus, 5 pour Complies ; lu aussi dans le commun : « ex » ou « vide » à Laudes et à Vêpres, « ex » ailleurs | `ps` 98-110, 133, 232, 495-500 |
| `Psalmi minores Dominica` | de même, petites heures et Complies seulement ; lu aussi dans le commun « ex » | `ps` 98, 133, 232 |
| `Antiphonas horas` | antiennes de Laudes aux petites heures, rang 6 au moins ; lu aussi dans le commun « ex » | `sp` 550 |
| `Minores sine Antiphona` | petites heures et Complies sans antienne ; l'emporte sur `Antiphonas horas` (triduum : les deux) | `ps` 261 |
| `Horas1960 feria` | petites heures et Complies de la férie, même avec `Psalmi Dominica`, qui garde alors Laudes et Vêpres (2 et 24 octobre). À Complies, au rang 6 ou plus, le dimanche reviendrait (`ps` 133) : aucun cas | `ps` 107 |
| `Prima=53` | 53 au lieu de 117 à Prime | `ps` 122 |
| `Laudes 2` | second schéma | `hc` 1982 |
| `Psalm5 Vespera=<n>`, `Psalm5 Vespera3=<n>`, `no Psalm5` | cinquième psaume des Vêpres ; lu aussi dans le commun, « ex » ou « vide », si les antiennes en viennent (« no Psalm5 » : règle de l'office seule) | `ps` 575-590 |

### 11.3 Parties omises ou remplacées

| Mot | Effet | Lignes |
|---|---|---|
| `Omit …`, `Omit ad Matutinum …` | saute les parties nommées, partout ou à Matines (Épiphanie). DO compare le premier mot du titre, sans la casse et par le début : « Conclusion » omet `#Conclusio` (`omitsSection`) | `sp` 89, 95 |
| `Capitulum Versum 2` (seul, « ad Laudes tantum », « ad Laudes et Vesperas ») | verset à la place du capitule et de l'hymne (à Pâques, une antienne : 10.1) | `sp` 62, 92 |
| `Special Conclusio` | `[Conclusio]`, plus d'antienne finale | `sp` 380 |
| `Requiem gloria` | « Réquiem » au lieu de « Glória Patri » | `ho` 306, `hs` 92, 106, `sm` 1587 |
| `Limit … Oratio` | oraison sans salut ni conclusion chantée ; à Prime, celle de l'office au lieu de celle du gabarit (n. 248). `sp` 260 (Prime et Complies) et `or` 229 (grégorien) le cherchent avec sa casse, `or` 159 sans ; une autre casse se signale comme ligne inconnue | `sp` 260, `or` 159, 229 |
| `Ave only` | « Ave María » seul au début (votif) ; sans effet en 1960, où aucun gabarit n'a « Pater » ni « Credo » au début (2.1) | `sp` 131 |
| `ex C9` | pas de « Pretiósa » | `sp` 302 |
| `C4…`, `C5…`, dans toute ligne | Matines et Vêpres : l'hymne des confesseurs au vers changé (`[Hymnus1 …]`, « méruit suprémos »), avec ou sans `mtv` ; règle de l'office seule | `sp` 535-540 ; `hy` 72, `sm` 158 |
| `Preces feriales` | preces possibles hors de l'Avent et du Carême ; jamais si la règle dit `Omit … Preces` | `pc` 17, 27 |
| `Laudes Litania` | litanies à la fin de Laudes, en avril ; lu aussi dans la mémoire et l'Écriture. Dans la règle d'un saint, DO l'ôte hors du 25 du mois | `sp` 351, 362-364 |
| `Doxology=<temps>` | propose le verset du répons bref de Prime ; sans effet pour `Corp` et `Heart`, et derrière `[Versum Prima]` (section 9) ; lu aussi dans la mémoire du jour | `pp` 88-134 |

### 11.4 Oraison, mémoires, préséance

| Mot | Effet | Lignes |
|---|---|---|
| `Oratio Dominica` | oraison du dimanche qui précède ; pour une mémoire, lu dans la règle de l'office commémoré | `or` 55, 730 |
| `Infra octavam Epiphaniæ Domini` | après le dimanche, vaut `Oratio Dominica` ; clé de la mémoire de l'office concurrent | `or` 49, 386 |
| `Sub unica conc` | mémoire jointe sous une seule conclusion | `or` 220 |
| `Omit … Commemoratio` | aucune mémoire : l'heure s'arrête après l'oraison. Il faut un autre mot entre les deux (`or`). Dans la règle du temporal, à l'occurrence : aucune mémoire du sanctoral, sans qu'il faille un autre mot (`hc`, porté dans `src/precedence/`) | `or` 248 ; `hc` 686, 724 |
| `no commemoratio` | aucune mémoire d'un autre office, sauf aux IIes Vêpres celle du lendemain (`or`, règle de l'office). Lu aussi dans deux autres règles : celle du temporal, à l'occurrence, comme la ligne précédente (`hc` 687, 725) ; celle de l'office du **lendemain**, quand ses Ires Vêpres suivent un autre jour du temporal : la mémoire du jour tombe (`hc` 1149, porté dans `src/concurrence/`) | `or` 399, 510, 661-666 ; `hc` 687, 725, 1149 |
| `nocomm1960` | la mémoire écrite dans le fichier qui porte ce mot ne se dit pas, qu'il gagne ou soit commémoré (1er juin) | `or` 273, 400, 511 |
| `No Sunday commemoratio` | pas de mémoire du dimanche | `hc` 1799 |
| `Tempora none`, `Festum Domini`, `No prima vespera`, `No secunda Vespera` | occurrence et concurrence : lus par `src/precedence/` et `src/concurrence/`, pas par `OfficeRule` | `hc` 1790, 1241-1342, 1044, 1143 |

Les lignes des trois mots en « commemoratio » sont tenues égales aux lectures du Perl de DO par
`tools/reference/test-oracle/commemoration-rule-citations.test.ts` (`npm run test:oracle`).

### 11.5 Mots reconnus et ignorés

Liste entière, égale à celle du code (`RULE_WORDS`, champ `use`), relevée sur les 1 393 règles de l'office.

| Raison (`use`) | Mots |
|---|---|
| nom du commun, pris dans [Rank] (`readCommuneReference`) ; deux effets gardés (11.3 : `ex C9`, `C4…` et `C5…`) | `ex …`, `vide …`, avec `;mtv` ou `;-1` ; `m.t.v.` |
| lu par l'occurrence et la concurrence | `Festum Domini`, `Tempora none`, `No prima vespera`, `No secunda vespera` |
| lu par DO, **pas porté** : aucun report ne le demande en 1960 (5.5) | `Initia cum Responsory` |
| autres versions, ou sans effet en 1960 | `1 nocturn`, `1 et 2 lectiones`, `3 lectiones`, `Matins simplex`, `Contract8`, `no93`, `no suffragium`, `Feria` |
| messe seule | `Gloria`, `no Gloria`, `Credo`, `CredoDA`, `no Credo`, `Prefatio=`, `Suffr=`, `Suffragium=`, `Comkey=`, `Sequentia`, `Evangelium non appropriatum` |
| lu par aucun code de DO | `Quarum festum` (6 mars : la forme féminine de la bénédiction vient du titre et du commun, `sm` 480-499), `Una Antiphona`, `Versum Feria`, `Special Benedictio`, `Symbolum Athanasium`, `Ipsa Virgo Virginum`, `BMV`, `proper`, `proprium`, `Duplex`, `Domini`, `Commemoratio3`, `Responsory9`, `Divinum auxilium` |
| de même, faute de frappe supposée | `nor commemoratio` (29 juin), `Psalm5Vespera=116` (25 janvier), `Vespera Defunctorum` (`11-02oct`) |

- `3 lectiones` a un effet hors de la règle : c'est le « 3 lectionum » des conditions (`SS` 249 ; `text-conditions.ts`).
  Aucune condition de la base ne le demande.
- `Omit Suffragium` se lit comme toute ligne `Omit` ; l'office de 1960 n'a pas de suffrage.
- Une condition collée à la **fin** d'une ligne (« Limit Benedictiones Oratio(rubrica 1955 aut rubrica 196) », Samedi
  saint) est inerte : DO n'évalue une condition qu'en tête de ligne. Le mot est lu.

**Laissés inconnus exprès**, pour qu'un office qui les porterait échoue au lieu de les perdre. DO les lirait en 1960, le
moteur non ; aucun office du jour ne les porte :

| Mot | Où | Lignes |
|---|---|---|
| `Psalmi ex Psalterio` | propre local de Passau (`01-02`) | `ps` 99, 219, 233, 435, 502 |
| `Psalmi Feria` | trois octaves abolies, sous une condition cistercienne | `ps` 502 |
| `Gloria responsory` | `Tempora/Quad5-5`, remplacé en 1960 | `ho` 315, `hs` 99, `sm` 108 |
| `Matutinum et Laudes Defunctorum` | `Sancti/11-02oct`, `11-03oct` | `sp` 398 |
| `Vesperae Defunctorum`, `Capitulum Versum 2 nisi ad Laudes`, `Non dicitur Quicumque` | nulle part | `sp` 391, 66 ; `ps` 310 |

### 11.6 Sections qui changent la structure

| Section | Où | Effet |
|---|---|---|
| `[Special <Heure>]` | Petit Office, triduum, 2 et 3 novembre, Pâques (jamais atteinte) | l'heure écrite en entier : ni gabarit, ni omission, ni litanie |
| `[Prelude <Heure>]` | `Quad6-4r`, `Quad6-5r`, `Pasc0-0` | rubrique avant l'heure, notée par la règle `specialday.prelude` |
| `[Conclusio]` | C9, 2 et 3 novembre | fin propre |
| `[Oratio Matutinum]` | triduum, 2 et 3 novembre | oraison de Matines (5.7) |
| `[Versum Prima]` | cinq offices (section 9) | verset du répons bref de Prime, avant toute règle |

Une heure écrite en entier a ses propres lignes de titre (« #… ») et ses appels : « &special('Oratio mortuorum', 'Latin') »
dit une section du même office ; « &special('#Martyrologium', 'Latin') » (Prime du 2 novembre) redemande une section du
gabarit (`hs` l. 731-753). Le nom de la section suit l'heure et le côté : `Special Laudes 2`, `Special Vespera 1`,
`Special Vespera 3`, `Special Prima` (`sp` l. 37).

### 11.7 Assemblage d'une heure (lot L8)

`buildHourScript` rend le **script** : les sections dans l'ordre, leur étiquette, leurs lignes et leurs appels, comme DO
les a avant l'affichage. `composeHour` développe les appels (4.5), puis ajoute ou ôte les « Allelúja » du temps. Ordre
des questions, celui de `specials` (`sp` l. 37-122), à garder :

1. l'office a-t-il `[Special <Heure>]` ? L'heure est cette section, et rien d'autre ;
2. au capitule : un verset en tient-il lieu (`Capitulum Versum 2`) ? Avant `Omit`, qui nomme aussi le capitule ;
3. la règle omet-elle la section (`Omit …`) ?
4. sinon, la partie du jour, puis les lignes fixes du gabarit.

Une étiquette est celle de `Psalterium/Common/Translate` (« Antiphona finalis B.M.V. »), ou le titre du gabarit.

**Qui rend quoi.** L'assembleur fait seul le prélude, le début, *De Officio Capituli*, l'oraison fixe de Prime et de
Complies, la leçon de Complies, « Pretiósa », la conclusion. Le reste vient d'un **fournisseur**, une fonction par heure
et par titre (`hour-provider.ts` : contrat et exemple ; `hour-parts.ts` : qui fournit quoi). Une section sans
fournisseur rend ses parties « pas assemblées » (`HourPart.isAssembled`) : ni un texte, ni une omission.

**Parenthèses.** Dans un texte qu'un fournisseur rend (antienne, capitule, hymne, répons, verset, leçon de Prime,
martyrologe), elles se disent : chaque morceau a `parentheses: 'said'` (`createScriptText`, `listAntiphonItems`). Ses
rubriques s'écrivent « /:…:/ », seule forme que DO met en petit (`ho` l. 190). Ailleurs, « (…) » reste une rubrique : prières
communes, lignes du gabarit, textes que l'assembleur lit seul (leçon de Complies, heure écrite en entier). La comparaison
avec DO ne voit pas ce champ : 0 écart n'y prouve rien. Gardé par les tests `providers.test.ts` et, sur la base, par
`compute-hour.test.ts`. Relevé sur la base, 2020-2050, hors des psaumes (numéros de verset, « (20) ») :

- à Matines, 1 942 parenthèses en 31 ans, dans 1 584 leçons, soit 67 incises distinctes (« (sicut scriptum est : …) »), toutes
  dites, aucune hors d'une leçon ; les seules
  rubriques sont celles de l'invitatoire et du *Te Deum*, « /:(…):/ ». Un doute, au propriétaire : le 15 septembre, les lettres
  hébraïques des Lamentations y sont écrites, « (Beth) » (ADR 0010, section 10, point 30) ;
- à Laudes et à Vêpres, aucune parenthèse ;
- à Prime, celles du martyrologe, dites ;
- à Sexte, le capitule de l'Ascension et des féries qui le reprennent, « quam audístis (inquit) per os meum », 125 fois :
  dit ; le moteur le rendait en rubrique jusqu'à la réunion de L10 et L14 ;
- à Complies, le *Confíteor* seul, « /:(percutit sibi pectus):/ » : une rubrique.

**Rien ne manque sans trace.** Un fournisseur qui ne rend aucune partie, ou qui rend une ligne de titre (« #… »), arrête le
calcul. Un texte que ses conditions vident ce jour-là, et un titre sans rien sous lui, sont des omissions de raison
`empty-text`, sous leur étiquette ; le script, lui, reste celui de DO. Aucun cas en 2020-2026 parmi les textes que
l'assembleur lit seul.

**Vérifié** le 25 décembre 2026 contre l'oracle des heures, 2020-2026, l'office pris dans l'oracle (pas encore calculé alors ;
les huit heures entières, office du moteur, 2020-2050 : 8.4) :

- ordre et étiquettes : 20 456 heures sur 20 456 ;
- lignes fixes, omissions, conclusions : aucun écart. Une section vide des deux côtés se compte à part. Les parties
  sans fournisseur ont été remplacées, pour cet essai, par les lignes de l'oracle : il ne prouve rien d'elles ;
- texte développé, dans les mêmes conditions, toutes les heures sauf Matines (« &lectio(n) ») : 17 899 sur 17 899 ;
- les 55 heures écrites en entier, texte compris, avec le martyrologe de Prime du jour des défunts (lot L14).

`npm run test:oracle` le refait sur onze jours de 2026 et sur huit Laudes de litanies, dont 2011, 2035 et 2038
(`office-hour-script.test.ts`). Il y confronte aussi l'exemple du contrat (preces de Laudes, 25 février et 1er avril 2026).

## 12. Petit Office de la Sainte Vierge

Aucune rubrique du Petit Office dans les copies du Code ni des *Variationes* : tout ce qui suit est « comme DO »
(`hc` l. 1879-1987). Ses règles d'explication (`littleoffice.`) sont donc toutes propres à DO. Ce que ses heures font comme
celles de l'office du jour garde les règles des autres sections.

**Un livre à part**, en plus de l'office du jour, qui ne change pas (ADR 0010, section 10, point 14, option a) :
`computeHour` rend l'un, `computeLittleOfficeHour` l'autre. Code : `src/office/little-office/` ; les heures passent par
les mêmes fournisseurs.

- **Formulaire**, premier cas qui convient (l. 1885-1895) : Noël (`C12N`) des Vêpres du 24 décembre au 2 février, Complies
  comprises ; Avent (`C12A`) en Avent, et à l'Annonciation, où qu'elle tombe ; Carême (`C12Q`) de la Septuagésime au Samedi
  saint ; le reste (`C12`). Noël suit la date civile ; les autres, l'office de l'heure : aux premières Vêpres, le formulaire
  est déjà celui du lendemain (samedi avant l'Avent ou la Septuagésime, 24 mars). Si les Vêpres restent au jour, non : le 1er
  avril 2035, dimanche in albis, veille de l'Annonciation transférée.
- **Du jour**, il lit la date, la férie, le côté, la semaine, le fichier (Annonciation), le commun (*Te Deum*) et la [Rule] de
  l'Écriture courante (litanies). Ni rang, ni mémoire, ni aucun texte. Ce que le formulaire n'écrit pas vient du commun de la Vierge (`C11`, l. 1930-1932), même si son
  [Rank] ne le nomme pas.
- **Matines** : un nocturne de trois psaumes selon la férie (`sm` l. 451-458) : 8, 18, 23 (dimanche, lundi, jeudi) ; 44, 45,
  86 (mardi, vendredi) ; 95, 96, 97 (mercredi, samedi). Le verset est celui du nocturne unique (5.3), le dernier des
  trois du formulaire ; aux octaves de Pâques et de la Pentecôte, le premier (`sm` l. 445-449) ; le 24 décembre, celui
  de la vigile de Noël, que DO met à tout office (`sm` l. 439-443). Les trois versets du formulaire ont le même texte : la
  comparaison avec DO ne voit pas lequel est pris. Absolution et bénédictions : `C12 [Benedictio]`, pour
  les quatre formulaires (`sm` l. 567-574). La question du 12 janvier ne s'y pose pas.
- **Laudes** : 92, 99, 62, 210, 148. **Prime** : 53, 84, 116. **Tierce** : 119 à 121. **Sexte** : 122 à 124. **None** : 125 à
  127. **Vêpres** : 109, 112, 121, 126, 147. **Complies** : 128 à 130, sans antienne. De Prime à None, et à Complies, l'heure
  est écrite en entier (11.7).
- **Vêpres** : leur capitule, `[Capitulum Vespera]`, n'est pas celui de Laudes (`ca` l. 13).
- **Ni preces** (`pc` l. 15-16) **ni mémoire**. Les preces y sont omises par l'office même, sans numéro du Code, et non par
  le temps (n. 260), même un jour qui les demande.
- **Temps pascal** : aucun « allelúja » ajouté aux antiennes ni aux versets (`ho` l. 739-743 ; `sm` l. 293-295, 376-384). Les
  textes sont ceux du reste de l'année, sauf l'antienne du cantique, que la base écrit pour ce temps, et l'antienne finale de
  la Vierge. Le « Benedicámus Dómino » de l'octave de Pâques a les siens, comme à l'office du jour (`hs` l. 160-179). Les
  antiennes de `C12A` portent « (Allelúja.) » : il se dit à l'Annonciation transférée après Pâques, jamais avant.
- **Le temps, comme à l'office du jour** : aucun « Allelúja » de la Septuagésime au Samedi saint, et « Laus tibi » au début de
  chaque heure (4.3), des Complies de la veille aux Complies du Samedi saint ; aucun *Glória Patri* aux psaumes du triduum ; à Complies, l'antienne finale
  du temps.
- **Litanies des saints** à Laudes : jamais aux litanies majeures (25 avril, ou mardi de Pâques), que DO ne demande que sans
  office votif (`sp` l. 346-352). Les lundi et mardi des Rogations, s'ils tombent en avril : DO les dit ici
  aussi, car il garde l'Écriture du jour à la place de la mémoire (`$commemoratio`, `hc` l. 1896-1897) et lit sa règle (`sp`
  l. 360-364). Le lundi, si Pâques tombe du 22 au 25 mars (en 2020-2050, les 30 avril 2035 et 2046 seulement) ; le mardi
  aussi, du 22 au 24 mars (aucun cas en 2020-2050) ; jamais le mercredi, que l'office du jour a pourtant si Pâques tombe le 22
  ou le 23. Le moteur le suit, sous la question `aprilRogationLitanies`, celle de l'office du jour [exécuté, 29 décembre
  2026 : avril 1818, 1940 et 2008, les deux livres égaux à DO].
- ***Te Deum*** : les règles de `C12A` et de `C12Q` l'ôtent, celle de `C12N` aussi après la Septuagésime (en janvier, et
  jusqu'au 2 février). DO le rend si l'office du jour a le commun de la Vierge (`hc` l. 1922) : question
  `littleOfficeTeDeum`. Jours de 2020-2050 : 90, soit les 2 février après la Septuagésime (13), les 11 février (15),
  l'Annonciation (31) et les 8 décembre (31).
- **Oraison des Vêpres au temps de Noël** : `[Oratio 1]` du formulaire si l'office du jour est à ses premières Vêpres, celle du
  commun de la Vierge sinon (`or` l. 34, 74-86) : question `littleOfficeChristmasVespersPrayer`. Soirs de 2020-2050 : 227 et
  1 044.

**Preuves.** Par la commande du dépôt, `npm run liturgie:heures -- --votive C12` : office choisi, étiquettes, lignes et texte
affiché de chaque heure de 2024 et 2028 (bissextiles), 2026, 2035 (Pâques le 25 mars) et 2038 (Pâques le 25 avril), politique de
fidélité. Résultat [exécuté, 29 décembre 2026] : 14 616 heures égales sur 14 616, litanies du 30 avril 2035 comprises.

Jours des deux questions, 2020-2050 : 90, et 227 et 1 044 soirs, écrits au registre et gardés par le test avec la base ; les
mêmes sous la politique de fidélité et sous les réglages courants [exécuté, 29 décembre 2026, script jetable].

Tests avec la base : `little-office.test.ts` (`liturgy-cli`) : chaque formulaire et ses bornes, chaque heure de chaque jour de
2026 sans texte absent ni texte de l'office du jour, jours des deux questions. Sans base : `test/office/little-office/`
(moteur). Avec Perl ou la copie de DO : `little-office.test.ts`, `little-office-whole-hours.test.ts` et
`little-office-rule-citations.test.ts` (`npm run test:oracle`).

## 13. Questions ouvertes

Aucune n'est tranchée. Tant que le propriétaire n'a pas répondu :

- **une question du registre** suit le réglage de son entrée, écrit là-bas : tantôt le Code, tantôt DO ;
- **une question sans entrée** suit DO sous toute politique, **même là où le Code est explicite contre lui** : points 24 à 28,
  31 à 34 de l'ADR 0010 (section 10). L'explication le dit au lecteur : ces usages ont leur règle, « propre à Divinum
  Officium » (tableau des règles `isDoOnly` : [fidelite.md](fidelite.md)). N'en ont pas, l'explication n'en dit donc rien :
  l'annonce de la Sainte Famille et celle des litanies majeures au martyrologe (24), « Dómine, exáudi » d'un prêtre aux
  litanies (31), le verset des deux mémoires du dimanche après l'Ascension (32).

**Au registre** (22 entrées de la phase 5 ; détail et recommandation dans
[decisions-rubriques.md](decisions-rubriques.md), « Office (phase 5) »). Treize ont leur point de décision depuis le lot
L7 : tableau du 3.6. Sept sont à valider, six sont des questions. Les neuf autres, ajoutées au lot L1, sont des questions que
consultent les textes d'une heure ; DO est suivi. Jours de 2020-2050 : ceux où la question se pose, puis ceux où les options
divergent, sous la politique de fidélité :

| Entrée | En une ligne | Jours | Où |
|---|---|---|---|
| `january12Scripture` | leçons du 12 janvier avant un dimanche 13 | 4 ; 4 (aucun sous le réglage courant de `saturdayJanuary12Office`) | `matins/first-nocturn.ts` |
| `saintJamesEpistleBeginning` | début de l'épître de S. Jacques | 1 ; 1 (2 mai 2021) | `matins/first-nocturn.ts` |
| `conversionOfSaintPaulLesson` | IIIe leçon du 25 janvier | 27 ; 27 | `matins/lesson-text.ts` |
| `singleNocturnSundayVersicle` | verset du nocturne unique du dimanche | 1 167 ; 865 | `matins/nocturns.ts` |
| `fridayBeforePentecostMagnificat` | antienne des vendredis entre l'Ascension et la Pentecôte | 22 ; 22 | `gospel-canticle.ts` |
| `easterOctaveNuncDimittis` | antienne de Complies dans l'octave de Pâques | 186 ; 186 | `compline-texts.ts` |
| `aprilRogationLitanies` | litanies des Rogations en avril | 2 ; 2 (30 avril 2035 et 2046), au Petit Office aussi | `litany-days.ts` |
| `littleOfficeTeDeum` | *Te Deum* du Petit Office en Carême, en Avent et à l'Annonciation | 90 ; une seule option | `little-office/little-office.ts` |
| `littleOfficeChristmasVespersPrayer` | oraison des Vêpres du Petit Office à Noël | 1 271 ; une seule option | `orations/day-collect.ts` |

Jours et exemples gardés par `liturgy-cli/test-content/hour-decision-days.test.ts` ; ceux du Petit Office, par
`little-office.test.ts`, à côté. Impact de chaque option, clé par clé : au
registre, tableau d'impact, lignes `hours.…`, mesurées par un script jetable, car la comparaison des heures n'essaie pas une
option.

**Sans entrée**, parce qu'aucun calcul n'en dépend (détail : ADR 0010, section 10) : psautier de Pie XII,
bréviaire de référence, relecture de CONC, affichage du triduum, présentation du martyrologe et des versets, prêtre ou
diacre, bornes et usage du Petit Office, votif des défunts, oraison à la fin de Matines, examen ou « Pater » à Complies.
Et une question de calcul, sans aucun jour de 2020-2050 : l'antienne du *Magníficat* empêchée avant le Carême (6.1).

**Relevées par les lots L2 à L6 et L11 à L15, et par la relecture des huit heures**, sans entrée encore (ADR 0010, section 10,
points 17, 18, 20 à 22, 24 à 35). Une entrée `pending` pour chacune demanderait ses options dans le code, ses jours, un exemple par
option et une section du dossier : à faire quand le propriétaire en choisira une autre que DO.
examen ou « Pater » ; mémoire du dimanche le 29 juin ; reprise de l'antienne (4.4) ; répons au temps de la Passion (5.6) ;
trois usages de DO sans numéro du Code trouvé ; martyrologe et *Variationes* de 1960 (section 9) ; deux conclusions de suite
à la mémoire de la Chaire de S. Pierre (8.3) ; à Matines, verset du nocturne après l'Ascension et du 2 au 12 janvier (5.3),
leçons du 11 mai (5.5), trois usages de DO sans numéro (5.3 à 5.5), lettres hébraïques du 15 septembre (11.7) ; « Dómine,
exáudi » d'un prêtre aux litanies (8.3) ; versets de Laudes et de Vêpres le dimanche après l'Ascension, que DO échange (VAR
n. 30a) ; bénédictions de Matines du samedi 16 juillet et du lundi des Rogations (5.4) ; nom de S. Jeanne de Chantal à
l'invitatoire (6.1).

**Numéros du Code** : tous à vérifier sur l'édition latine (Q-E1).

## 14. Non vérifié

- L'**ordre et les lignes fixes** (2.1) : lus et exécutés chez DO, jamais confrontés à un bréviaire de 1962, faute de
  livre désigné.
- Les parties hors du gabarit : relevées par l'oracle sur 2026 et les dates d'essai ; litanies, sur toutes les
  Laudes de 2020-2050 (lot L0). Une partie ajoutée une autre année serait comptée par l'oracle (`uncovered-lines`).
- Propres locaux, votifs autres que le Petit Office : aucune heure essayée.
- Petit Office : comparé à DO seulement ; aucun livre désigné, aucune rubrique lue. Années face à DO : 2024, 2026, 2028, 2035
  et 2038 (section 12). Sous les réglages courants, aucune comparaison.
- Les nombres de soirs de la section 3 viennent du moteur (scripts jetables des lots L6 et L7 ; jours des décisions :
  test avec la base). Les autres nombres de jours viennent des études, non remesurés par une commande du dépôt.
- Les lignes de DO citées viennent des études ; relues au lot L1 : `hc` l. 958-1083, 1213-1316, 1340-1411, 1636-1650,
  1879-1922, 1967-1989, 2404-2459 ; `ho` l. 515-577 ; `sp` l. 58-122, 314-378 ; `sm` l. 91-141, 262-312, 418-455,
  900-912, 1505-1574, 1886-1945 ; `or` l. 60-80, 252-262, 780-829 ; `hy` l. 95-121 ; `pc` entier. Relues ou lues à la
  correction du lot L1 : `hc` l. 303-360, 895-912, 1850-1990, 2404-2459 ; `ho` l. 479-510, 739-743 ; `sp` l. 343-377,
  440-519, 544-660 ; `ps` l. 92-137, 225-262, 395-412, 495-500, 575-590 ; `sm` l. 236-465, 700-716, 1062-1080,
  1396-1398, 1580-1649 ; `pp` l. 60-140 ; `hy` l. 20-60, 124-170. Les autres sont à relire avant chaque port.

### 14.1 Voir une heure, et la mesurer (lot L17)

`liturgy-cli hour <date> <heure>` montre une heure telle que `computeHour` la rend : office, côté, office concurrent,
semaine, couleur, mémoires, puis chaque partie avec ses sources et ses textes ; règles suivies avec `--explain`, blocs des
décisions encore ouvertes. **Elle ne sait pas quelles heures sont entières : elle le lit.** Une partie pas encore composée
(`HourPart.isAssembled`) ou un texte absent de la base donnent « HEURE INCOMPLÈTE » en tête, et une ligne à leur place.
Options et preuves : `packages/liturgy-cli/README.md`. `--little-office` donne la même heure du Petit Office (section 12).

Le soir, l'office concurrent est dit « en mémoire à Vêpres » ou « sans mémoire à Vêpres », selon ce que disent vraiment les
Vêpres (24 juin 2038 : sans, 3.5). La semaine du mois du soir est celle du réglage de `eveningMonthWeek` : par défaut, celle
de DO ; les 322 soirs où elle n'est pas celle de l'office dit, un bloc « Décision en attente » le dit.

Relevé le 25 décembre 2026 sur les 2 920 heures de 2026, réglages par défaut : les huit heures sont entières chaque jour,
sans aucun texte absent de la base. Sur 2020-2050, les 90 584 heures n'en ont aucun non plus, sous la politique de fidélité comme
sous les réglages courants [script jetable, 25 décembre 2026]. Qu'un texte manquant se voie : une sonde a caché tour à tour chaque
section lue par les huit heures de 33 jours. Une perte reste sans trace là où DO a un autre texte à dire (10.1, « Exceptions »).

**Durée** (`npm run liturgie:mesurer -- --hours`), les huit heures d'un jour, toutes entières, textes relus chaque jour,
2026, Intel Core i5-12400, Node 22.14.0. **À refaire au repos** : processeur à 100 %, dont environ 92 % pris par d'autres
programmes.

| Millisecondes par jour | Médiane | 95ᵉ centile | Maximum |
|---|---|---|---|
| Node | 12,9 | 47,2 | 83,6 |
| `node --jitless` | 33,8 | 79,0 | 176,5 |

L'objectif de la spécification est de moins de 50 ms par jour **sur un téléphone**. La médiane est en dessous
sous les deux modes, le 95ᵉ centile sous Node seulement ; la charge du poste compte dans ces nombres : rien n'est conclu. Sur un téléphone : **pas testé**.
