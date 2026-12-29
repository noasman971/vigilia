# Dévotions

Règles et adresses des textes : chapelet, Angélus, litanies, prières courantes, neuvaines. Elles s'écrivent ici **avant**
le code. Conception, lots et rappels : [ADR 0012](decisions/0012-devotions-et-rappels.md). Écrans :
[parcours-utilisateur.md](parcours-utilisateur.md).

État au 26 décembre 2026 : textes relevés ; les prières prêtes des sections 5 à 7 sont au catalogue de l'app
(`apps/mobile/src/devotions/prayer-catalogue.ts`, lot D1), et la liste des prières les montre (lot D2). Le chapelet se dit
en entier, sous deux formes, avec ses méditations, et celui de la Miséricorde aussi : ces textes français viennent de
documents du propriétaire, dont **les droits ne sont pas réglés** (section 2). Sans le texte de l'Angélus, sa page est celle du
*Regina cæli*, et le choix entre les deux se masque (lot D6). Les neuvaines suivent la section 8 (lot D7) ; leur heure de rappel, comme celle
de l'Angélus, est venue le 29 décembre 2026 (lot D9, section 12).

État au 28 décembre 2026, après le choix du propriétaire entre les deux versions de l'app
([ADR 0016](decisions/0016-le-melange-des-deux-versions.md)) :

- **Écran Prières** : le matin et le soir, entourés de rouge selon l'heure ; « Dévotions » (neuvaines en cours, chapelet,
  Angélus, nouvelle neuvaine) ; les prières par occasion de la bibliothèque ; puis celles du catalogue, par groupe.
- **Prières de la bibliothèque** : section 5, « Prières de la bibliothèque ». Sept n'ont aucune source pour leur latin : l'app ne
  montre que leur français.
- **Chapelet** : une seule prière par page, et une page pour chaque mystère. Dans les Réglages : « Mystères lumineux », « Non » au
  départ ; la forme, simplifiée ou complète, dès que la bibliothèque a le document `rosary`. Changer la forme fait repartir le
  chapelet du début : les pas ne sont plus les mêmes.
- **Aucune prière de la bibliothèque n'est dans le dépôt.** Sans elle, l'app garde le même dessin, avec les prières de la base, en latin.

Marques : **vérifié**, lu dans la base ; **supposé**, déduit sans preuve ; **à fournir**, absent de la base.

## 1. Règles

1. **Un texte vient de la base, par son adresse** : domaine, fichier, section. Aucun mot latin n'est écrit dans le code. Le
   français du chapelet vient de la bibliothèque, par sa clé ([modele-de-donnees.md](modele-de-donnees.md)).
2. **Un texte absent est dit absent.** Il ne se complète pas de mémoire, même très connu.
3. **On n'assemble pas une prière.** Des morceaux justes, mis dans un ordre que rien n'atteste, font un texte inventé.
4. **Un morceau de section** se désigne par sa première ligne et son nombre de lignes. Un test garde l'empreinte
   (SHA-256) de chaque morceau : si la base bouge d'une ligne, il échoue. L'app et sa base sont livrées ensemble.
5. **Une dévotion, une adresse** : quand un texte existe deux fois avec une autre orthographe (*Salve Regína*), chaque
   dévotion en choisit une et s'y tient.
6. **Une coquille se note** (section 10), elle ne se corrige pas.
7. **Les noms français** des prières et des groupes sont des mots de l'app, à valider avec elle. Ce ne sont pas des textes
   liturgiques.
8. Une question de dévotion (ordre, répartition, jour, indulgence) n'est jamais tranchée ici : section 11, puis
   l'ADR 0012, section 11.

Base lue : 36 667 textes latins, empreinte `sha256:d29ade9c…`, commit de Divinum Officium `12159e71…`. Elle vient du
constructeur de la phase 5 : ses six gabarits d'heures (`horas` `Ordinarium`) n'entrent pas dans une base construite depuis
cette branche ou `main` (36 661 textes, autre empreinte). Aucune prière ci-dessous n'y a son texte. Droits : ceux de la fiche
`do-latin`, décidés le 28 décembre 2026 ([ADR 0006](decisions/0006-divinum-officium-reference-latine.md)).

**Vérifié le 25 décembre 2026**, par des scripts jetables, puis par une relecture à part : les 67 adresses écrites avec leur
section existent, avec une seule variante, et disent ce qui est annoncé. Sauf les deux gabarits cités (section 5), elles ont
le même texte dans la base de la phase 2 (`public-p04`). `rawOf` rend chaque prière prête entière après `parseMarkup`
(`@vigilia/text-markup`). Un test le refait à chaque fois sur la vraie base, pour chaque prière du catalogue
(`apps/mobile/test-content/devotions/prayers.test.ts`). **Pas testé** : leur rendu sur un téléphone.

Abréviations : `CP` = `horas` `Psalterium/Common/Prayers` ; `MA` = `horas` `Psalterium/Mariaant` ; `MS` = `horas`
`Psalterium/Special/Minor Special` ; `FD` = `horas` `Tempora/Pent01-4`. « l. 4-56 » : lignes de la section, comptées
depuis 1.

### Appels dans un texte

| Appel | Réponse | Lot de la phase 6 |
|---|---|---|
| `$Oremus`, `$Per Dominum`, `$Per Dominum eiusdem`, `$Qui vivis`, et `$Per eumdem` pour l'oraison du Rosaire | Section du même nom, dans le domaine de l'adresse : `CP` pour `horas`, `missa` `Ordo/Prayers` pour `missa` (vérifié, une variante chacune) | D1 |
| `&Gloria` | Section `[Gloria]`, dans le domaine de l'adresse | D1 |
| `$Pater noster Et`, `$Requiem`, `$A porta inferi`, `$Fidelium animae`, `$mLitany` | Section du même nom de `CP`. Deux d'entre elles en appellent d'autres : `$A porta inferi` finit par `&Dominus_vobiscum2`, `$mLitany` par `$Pater noster Et` | D11 : seuls les litanies et les psaumes graduels s'en servent |
| `&psalm(N)`, `&Gloria1`, `&Dominus_vobiscum`, `&Dominus_vobiscum1`, `&Dominus_vobiscum2` | `splitHourText`, `expandPrayer` et `readPsalm` du moteur, écrits en phase 5 (branche `feature/phase-5-office`, pas encore sur `main`) | D11 |

- **Le domaine compte.** Les deux fichiers ne disent pas la même ponctuation : `horas` a « Spíritus Sancti, Deus », `missa`
  « Spíritus Sancti Deus » (`[Per Dominum]`) ; les astérisques du *Glória Patri* ne sont que dans `horas`.
- `&psalm(N)` finit par le *Glória Patri* ; `&psalm(N,1)` ne l'a pas.
- `&Dominus_vobiscum` : qui prie seul dit « Dómine, exáudi », comme à l'office (réglage du récitant, phase 5). Après les
  litanies, `&Dominus_vobiscum1` ne le redit pas (`followsPreces`). Quand « Dóminus vobíscum » est écrit en toutes lettres
  dans le texte, l'app n'y touche pas (question 19).
- Une dévotion n'a pas d'heure ni d'office : son contexte est neutre. Aucun *Glória Patri* n'y tombe à cause du jour, même
  aux trois jours saints. C'est l'état d'ici la réponse, pas une règle trouvée (question 20).
- **« * » en tête d'une doxologie** (`jam-lucis` l. 21, `te-lucis` l. 11, `veni-creator` l. 32) : marque de Divinum Officium,
  pour la strophe qu'un autre jour remplace. DO l'ôte à l'affichage (`specials/hymni.pl`, l. 55). L'app aussi (`read-prayer.ts`),
  dans une hymne et en tête de ligne seulement : l'astérisque d'un verset, lui, se dit et reste.

### États d'une prière

| État | Ce que l'app montre |
|---|---|
| Prête | La prière |
| En attente de l'office | Rien : elle n'est pas dans la liste avant le lot D11 |
| À relire | Rien : texte abîmé ou de provenance douteuse (section 10) |
| À fournir | Rien. Sans le texte de l'Angélus, sa page montre le *Regina cæli*, sans choix. Un chapelet que l'app n'a pas n'est pas proposé ; un lien vers lui le dit absent, et propose celui du jour |
| Latin sans source (bibliothèque) | Son français seul, sans choix de langue ; rien si elle n'a pas de français |

## 2. Chapelet

Refait le 26 décembre 2026, puis le 28. Décisions : [ADR 0012](decisions/0012-devotions-et-rappels.md), section 1.1, et
[ADR 0016](decisions/0016-le-melange-des-deux-versions.md). Code : `apps/mobile/src/devotions/rosary-forms.ts` (formes),
`rosary-steps.ts` (pas et grains), `rosary-days.ts` (série du jour) ; `apps/mobile/src/companion/public-rosaries.ts` (réunion des
textes).

### D'où viennent les textes

| Textes | Source | État |
|---|---|---|
| Latin : signe de croix, *Credo*, *Pater*, *Ave*, *Glória Patri* | Base de contenu, adresses ci-dessous | Prêts |
| Français : ces cinq prières, celles des documents, les méditations | Document `rosary` de la bibliothèque, tiré de cinq documents du propriétaire | **Droits non réglés** : bibliothèque privée seulement |
| Méditations et titres des mystères, passages de l'Écriture et versets cités d’après la Bible Glaire | Document `rosaries`, part `mysteries` (fiche `meditations-chapelet`) | CC BY-SA 4.0 : dans le dépôt et dans l'app publique |
| Nom et fruit des mystères, autres chapelets | Document `rosaries` de la bibliothèque (fiche `chapelets`) | **Droits non réglés**, à relire par un prêtre : bibliothèque privée seulement |

- **Rien n'est changé** dans les mots, fautes comprises. Seule la typographie l'est : guillemets, apostrophes, espaces, sauts de
  ligne du *Credo*. Les consignes (« 3 fois », « 1 Gloire au Père ») sont ôtées, car elles ne se disent pas.
- Le signe de croix et le Notre Père ne sont que nommés dans les documents : leur texte vient d'une page préparée par le
  propriétaire.
- La construction retrouve chaque mot des quatre formes simplifiées, dans l'ordre, ou s'arrête. Les différences des formes
  complètes et de la Miséricorde sont affichées, sans arrêter (`packages/content-builder/src/library/rosary-check.ts`).
- **Les deux documents se complètent**, et chacun peut manquer. `rosary` fait foi pour les formes, les prières, les passages et les
  méditations ; `rosaries` ajoute le nom et le fruit des mystères, et d'autres chapelets.
- **Dans la bibliothèque publique**, les méditations viennent de `rosaries` : les versets cités y sont de la Bible Glaire, et « […] » marque deux citations sans auteur nommé. Si
  `rosary` est là, ses méditations entières passent devant.
- **Passages de l'Écriture publiés** (demande du propriétaire, 29 décembre 2026) : les vingt références de ses documents, avec le texte de la
  Bible Glaire du dépôt, mot pour mot, à la place d'une traduction sans origine connue. Un test les compare verset par verset.
- **Sans les textes privés** : forme `latin`, les passages et les méditations publiés, sans fruit, et pas de Miséricorde. Le dessin est le même
  (`apps/mobile/src/companion/public-rosaries.ts`). L'app ne propose alors ni la forme ni la langue.

Adresses latines : *Pater* `CP [Pater noster]`, *Ave* `CP [Ave Maria]`, *Glória Patri* `CP [Gloria]`, Symbole des Apôtres
`CP [Credo]`, signe de croix `missa` `Ordo/Ordo` `[__preamble]`, l. 5 (la section dépend du jour, pas cette ligne).

### Ce qui se récite

| Forme | Avant les dizaines | Chaque dizaine | Après |
|---|---|---|---|
| Simplifiée (`simple`), 82 pas | Signe de croix, *Credo*, *Pater*, trois *Ave*, *Glória Patri* | Page du mystère, *Pater*, dix *Ave*, *Glória Patri*, « O mon Jésus », « O Marie, conçue sans péché » | Rien |
| Complète (`full`), 102 pas | Signe de croix, prière à l'Esprit Saint, contrition, offrande, Credo de Nicée, *Pater*, trois petits grains avec chacun sa prière et un *Ave*, *Glória Patri* | Comme la simplifiée, avec les grâces du mystère avant le *Glória Patri*, et « Jésus, Marie » en plus | Prière finale, versets, litanies de la Sainte Vierge, « Nous nous réfugions » |
| Miséricorde (`mercy`), 61 pas | Signe de croix, prières d'ouverture, *Pater*, *Ave*, *Credo* | « Père Éternel » au gros grain, « Par sa douloureuse Passion » aux dix petits ; pas de mystère | Rien |
| Latine (`latin`), 72 pas | Comme la simplifiée | Page du mystère, *Pater*, dix *Ave*, *Glória Patri* | Rien |

- **Une prière par page, jamais deux.** Celles qui se suivent sur un même grain sont autant de pas : le grain reste allumé.
- **La page du mystère** ouvre chaque dizaine : sa gravure, son nom, son fruit, le passage de l'Écriture, la méditation. Sans aucune
  bibliothèque : le nom et la gravure. Le thème « Église » n'a pas d'image.
- **« Méditer ce mystère »**, sous chaque prière de la dizaine : le même passage et la même méditation, repliés. Ouverts, ils le restent
  d'un grain à l'autre (29 décembre 2026 : le propriétaire ne trouvait pas ses méditations, montrées à la seule page du mystère).
- **Reprise** : trois heures, au même pas. Changer la forme dans Réglages oublie la place. Si la forme a changé autrement (textes
  arrivés entre-temps), l'app reprend au même grain.
- **Langue des prières** : latin, français ou les deux. Une prière qui n'existe qu'en français se montre en français.
- Au départ : forme simplifiée, les deux langues, texte montré, vibration.
- Le *Salve Regína*, le verset et l'oraison du Rosaire (`MA [Postpentecost]`, `horas` `Sancti/10-07 [Versum 1]` et
  `[Oratio]`) sont prêts dans la base, mais aucune forme ne les met dans le chapelet : les documents ne les y mettent pas, et la forme
  latine s'arrête au dernier *Glória Patri*. Question 5.

### Les mystères

- **Noms** : ceux du document `rosaries`, s'il est là ; sinon ceux de la maquette acceptée le 26 décembre 2026, écrits dans
  `apps/mobile/src/screens/rosary/rosary-words.ts`. Les cinq lumineux suivent le même style. À relire par le propriétaire.
- **Trois séries au départ** : joyeux, douloureux, glorieux, celles des livres de 1962. Les mystères lumineux se demandent dans
  Réglages, « Mystères lumineux ». Tant qu'il dit « Non », l'app n'en parle nulle part, et une adresse ou une place gardée qui les
  demande est ignorée.
- **Série du jour**, celle des quinze mystères (**à valider**, question 4). Avec « Mystères lumineux », le jeudi propose les lumineux :

| Jour | Série |
|---|---|
| Lundi, jeudi | Joyeux |
| Mardi, vendredi | Douloureux |
| Mercredi, samedi | Glorieux |
| Dimanche | Joyeux de l'Avent au Carême, douloureux en Carême, glorieux de Pâques à l'Avent |

C'est l'usage courant (**supposé**) : ni la base ni les documents du propriétaire ne disent un jour. Le temps liturgique du
dimanche vient du moteur.

### Ce qu'atteste la base

`horas` `Sancti/10-07 [Lectio4]` dit quinze dizaines d'*Ave*, un *Pater* entre elles, un mystère par dizaine. Elle ne dit
rien du *Glória Patri*, du début, de la fin, ni des jours. Le 7 octobre chante les mystères sans les nommer :

| Série | Strophes (une par mystère, puis une doxologie) | Antiennes |
|---|---|---|
| Joyeux | `Sancti/10-07 [Hymnus Vespera]` | `[Ant Matutinum]`, l. 1-5 |
| Douloureux | `Sancti/10-07 [Hymnus Matutinum_]` | `[Ant Matutinum]`, l. 6-9 : quatre. **La crucifixion n'en a pas** |
| Glorieux | `Sancti/10-07 [Hymnus Laudes]` | `[Ant Laudes]`, l. 1-5 |

Ces strophes ne sont pas dans l'app. Les lier à un mystère est notre lecture (**supposé**). Elles donneraient une méditation
latine aux droits connus, pour quinze mystères, si les documents devaient être ôtés. Les lignes de `[Ant Matutinum]` finissent
par un numéro de psaume (« ;;8 »), qui ne se dit pas.

## 3. Angélus et *Regina cæli*

- ***Regina cæli* : prêt.** `MA [Paschalis]` : antienne, verset, oraison. C'est la forme de l'antienne finale de
  Complies ; que l'Angélus pascal soit le même texte est **à confirmer** par l'édition fournie.
- **Angélus : à fournir, entier** (question 1). La base n'en a que des morceaux, dont aucun texte ne donne l'ordre :

| Partie | Où en est la base |
|---|---|
| Premier verset | dans `MA [Advent]`, l. 8-9 |
| Deuxième verset | dans `CP [Conclusio cisterciensis]`, l. 3-4, texte d'un autre rite |
| Troisième verset | pas sous cette forme : en prose dans `missa` `Ordo/Prayers [Ultima Evangelium]`, l. 6 ; avec *allelúja* dans `horas` `Sancti/01-01 [Versum 1]` |
| Verset final | `horas` `Commune/C11 [Versum 0]` |
| Oraison | dans `MA [Advent]`, l. 12 |

  La bibliothèque a un Angélus, en latin et en français. Son latin assemble ces morceaux dans un ordre qu'aucune source
  n'atteste : l'app ne montre que son français. Une seule page, `/angelus`, les a tous les deux : celui du jour d'abord, l'autre à
  une touche, toute l'année. Un seul favori pour les deux. Le *Regina cæli* vient toujours de la base.

- **Quel jour l'un, quel jour l'autre** (`chooseAngelus`) : `computeLiturgicalSeason(jour).season`. `paschal` : *Regina cæli* ; sinon,
  Angélus. Soit du dimanche de Pâques au samedi après la Pentecôte. Les soirs du Samedi saint et de ce dernier samedi
  font la question 2. Cas gardé par un test : Pâques 2027 tombe le 28 mars, jour où l'heure change en France.

## 4. Litanies

| Litanies | Adresse | État |
|---|---|---|
| Des saints (`litaniae-sanctorum`), avec psaume 69, versets et oraisons | `horas` `Appendix/Litaniae [Litaniae]` | En attente de l'office : `&psalm(69)`, `&Dominus_vobiscum1` |
| De la Vigile pascale | `missa` `Tempora/Quad6-6r [Prelude]` | Reste à la messe |
| Des agonisants | `horas` `Appendix/Ordo Commendationis Animae` | Hors de la phase : formes au masculin et au féminin mêlées, usage délicat |
| De Lorette, du Saint Nom, du Sacré-Cœur, de S. Joseph, du Précieux Sang | — | À fournir en latin (question 6). Des litanies de la Sainte Vierge, en français, sont dans la forme complète du chapelet (section 2) |

**Nom du pape aux litanies des saints.** Deux places « N. » : l. 146, à l'ablatif (« pro Pontífice nostro ») ; l. 169, au
**datif** (« Pontífici nostro »). L'app ne demande que l'accusatif et l'ablatif, et ne décline rien. D'ici la réponse
(question 11), « N. » reste aux deux places, comme dans la base.

## 5. Prières courantes

État « prête », sauf mention. La clé sert aux liens, aux rappels et à la sauvegarde : elle ne change plus une fois
publiée. Une adresse qui change ici change aussi dans `prayer-catalogue.ts` : un test compare chaque clé des tableaux des
sections 5 à 7 à ses adresses dans l'app (`prayer-catalogue.test.ts`). Chaque ligne écrit donc la sienne en entier. Les noms
de la liste s'écrivent sans accents de lecture ; l'app dit « Prière à saint Michel », « Oraison des anges gardiens »,
« Action de grâces », « Prière de saint Thomas » et « Prière de saint Bonaventure » (règle 7 : à valider).

| Groupe | Prière | Clé | Adresse |
|---|---|---|---|
| Chaque jour | *Pater* | `pater` | `CP [Pater noster]` |
| | *Ave* | `ave` | `CP [Ave Maria]` |
| | *Glória Patri* | `gloria-patri` | `CP [Gloria]` |
| | Symbole des Apôtres | `credo` | `CP [Credo]` |
| | *Confíteor* | `confiteor` | `CP [Confiteor]` |
| | *Te Deum* | `te-deum` | `CP [Te Deum]` |
| | *Te decet laus* | `te-decet` | `CP [Te decet]` |
| Le matin | *Jam lucis* | `jam-lucis` | `horas` `Psalterium/Special/Prima Special [Hymnus Prima]` |
| | *Dómine Deus omnípotens* | `domine-deus` | `CP [Oremus]`, `CP [oratio_Domine]`, `CP [Per Dominum]` |
| | *Dirígere* | `dirigere` | `CP [dirigere]`, `CP [Amen]` |
| Le soir | *Te lucis* | `te-lucis` | `MS [Hymnus Completorium]` |
| | *Salva nos* | `salva-nos` | `MS [Ant 4]` |
| | *Vísita* | `visita` | `CP [Oremus]`, `CP [Oratio Visita_]`, `CP [Per Dominum]` |
| | *In manus tuas* | `in-manus-tuas` | `MS [Responsory Completorium]` ; en attente de l'office (`&Gloria1`) |
| À la Vierge | *Salve Regína* | `salve-regina` | `MA [Postpentecost]` |
| | *Regina cæli* | `regina-caeli` | `MA [Paschalis]` |
| | *Alma Redemptóris* (Avent) | `alma-advent` | `MA [Advent]` |
| | *Alma Redemptóris* (Noël) | `alma-christmas` | `MA [Nativiti]` |
| | *Ave Regína cælórum* | `ave-regina` | `MA [Quadragesimae]` |
| | *Sub tuum* | `sub-tuum` | `horas` `Commune/C12 [Ant Completorium_]` |
| | *Ave maris stella* | `ave-maris-stella` | `horas` `Commune/C10 [Hymnus Vespera]` |
| | *Stabat Mater* | `stabat-mater` | `missa` `Sancti/09-15 [Sequentia]` |
| | *Magníficat* | `magnificat` | `horas` `Psalterium/Psalmorum/Psalm232` ; en attente de l'office |
| Au Saint-Esprit | *Veni Creátor* | `veni-creator` | `horas` `Tempora/Pasc7-0 [Hymnus Vespera]` |
| | *Veni, Sancte Spíritus* | `veni-sancte-spiritus` | `missa` `Tempora/Pasc7-0 [Sequentia]` |
| | *Deus, qui corda fidélium* | `deus-qui-corda` | `missa` `Ordo/Suffragium [Oratio Spiritu]` |
| Au Saint-Sacrement | *Pange lingua*, avec *Tantum ergo* | `pange-lingua` | `FD [Hymnus Vespera]` |
| | *Tantum ergo* | `tantum-ergo` | `FD [Hymnus Vespera]`, l. 31-44 |
| | *O salutáris hóstia* | `o-salutaris` | `FD [Hymnus Laudes]`, l. 21-30 |
| | *O sacrum convívium* | `o-sacrum-convivium` | `FD [Ant 3]` |
| | Oraison du Saint-Sacrement | `deus-qui-nobis` | `FD [Oratio]` |
| | *Adóro te* | `adoro-te` | `missa` `Ordo/Post [__preamble]`, l. 67-101 |
| Aux anges et aux saints | S. Michel | `sancte-michael` | `missa` `Ordo/Ordo [__preamble]`, l. 408 |
| | Anges gardiens, oraison | `angeli-custodes` | `horas` `Sancti/10-02 [Oratio]` |
| | *Te, Joseph, célebrent* | `te-joseph` | `horas` `Sancti/03-19 [Hymnus Vespera]` |
| Pour les défunts | *Réquiem ætérnam* | `requiem` | `CP [Requiem]` |
| | *Fidélium, Deus* | `fidelium-deus` | `horas` `Commune/C9 [Oratio_Fid]` |
| | *De profúndis* | `de-profundis` | psaume 129 ; en attente de l'office |

- **Trois prières en plusieurs sections.** `CP` donne *Vísita* et *Dómine Deus omnípotens* sans leur conclusion, *Dirígere*
  sans « Amen ». L'ordre vient des gabarits de l'office : `horas` `Ordinarium/Completorium [__preamble]`, l. 58-60, et
  `Ordinarium/Prima [__preamble]`, l. 48-50 et 76-77. Rien n'est ajouté de mémoire.
- Une ligne qui répète le titre de la page (« # Asperges me », « # Vidi aquam ») reste dans le texte lu ; l'écran, qui montre
  déjà ce titre, ne la dessine pas une seconde fois (`prayer-blocks.ts`). « !Ad Spiritum Sanctum », de `deus-qui-corda`, dit
  autre chose que le nom de la prière : elle se montre.
- Une lettrine ouvre la prière, ou manque. Le premier vers du *Te Deum* est trop court pour elle : il n'en a pas, et aucun autre
  vers ne la prend à sa place.
- Les titres « Avent » et « Noël » de l'*Alma* sont ceux des sections de la base. Quand l'office sera là, sa règle de
  l'antienne finale dira laquelle est celle du jour. D'ici là, l'app les range sans rien proposer.
- Les prières de Léon XIII restent à la fin de la messe (`leoninePrayers`, au registre). S. Michel est repris seul, à la
  même adresse. La ligne commence par la marque « O. » : l'écran la traite comme à la messe.
- *Pange lingua* et *Tantum ergo* : la rubrique de la l. 29 reste dans le premier, le second n'en a pas.

**À fournir** : *Memoráre*, *Ángele Dei*, actes de foi, d'espérance, de charité et de contrition, *Ad te, beáte Joseph*,
*Vírginum custos*, *En ego*, *Súscipe, Dómine*, *Ave verum*, chemin de croix. La recherche de leurs premiers mots ne trouve
aucune de ces prières. « Angele Dei » se lit seulement dans des antiennes et un verset (`horas` `Sancti/10-02 [Versum 0]`,
`Sancti/03-25 [Ant 2]`) : ce n'est pas la prière. Un texte aux mots différents a pu échapper à la recherche.

### Prières de la bibliothèque

Fiche : `content/sources/prieres.json`. Trente prières, mises en forme et traduites par Claude, **jamais relues par une
personne**. Leurs textes sont hors du dépôt. L'app les range par occasion.

**Mesuré le 28 décembre 2026** : le latin de chaque prière, comparé par suites de cinq mots aux 5 075 fichiers latins de Divinum
Officium.

| Latin | Prières (clés) | Dans l'app |
|---|---|---|
| Retrouvé en entier | `croix`, `pater`, `ave`, `gloria`, `credo`, `salve`, `anima`, `subtuum`, `michel`, `repas` | Latin et français |
| Retrouvé, sauf aux jointures de ses morceaux | `visita`, `veni`, `defunts` | Latin et français ; **ordre à relire** |
| Presque rien, ou rien | `fatima`, `ange`, `memorare`, `suscipe`, `etude`, `adoro` | Français seul |
| Des morceaux, dans un ordre sans source | `angelus` (section 3) | Français seul |
| Aucun latin dans la bibliothèque | Les dix autres : matin, soir, actes, confession, action de grâces, S. Joseph | Français seul |

- Être retrouvé ne dit pas que le texte est le bon : *Ánima Christi* (`anima`) garde la réserve de la section 10.
- Un livre nommé pour l'une des sept : ôter sa clé de `LATIN_WITHOUT_SOURCE` (`apps/mobile/src/companion/public-devotions.ts`), et
  l'écrire dans la fiche.
- Une prière commune que la bibliothèque n'a pas vient de la base de contenu, en latin.

## 6. Autour de la messe

| Prière | Clé | Adresse | État |
|---|---|---|---|
| Grâces : *Trium puerórum*, cantique, psaume 150, versets, oraisons | `gratiarum-actio` | `missa` `Ordo/Post [__preamble]`, l. 4-56 | Prête ; coquilles notées |
| Prière de S. Thomas | `gratias-tibi-ago` | `missa` `Ordo/Post [__preamble]`, l. 60 | Prête |
| Prière de S. Bonaventure | `transfige` | `missa` `Ordo/Post [__preamble]`, l. 63 | Prête |
| *Asperges me* | `asperges` | `missa` `Ordo/Prayers [Asperges me]` | Prête |
| *Vidi aquam* | `vidi-aquam` | `missa` `Ordo/Prayers [Vidi aquam]` | Prête |
| Ornements | — | `missa` `Ordo/Ante [__preamble]` | Hors de la liste : prières du prêtre |
| *Ánima Christi* | — | `missa` `Tempora/Quad6-6r [Prelude]`, l. 730 | **À relire** : entre accolades, sans accents, au milieu d'une rubrique de la Vigile pascale |
| Préparation du missel | — | — | À fournir. Ne pas l'assembler avec les psaumes de la base |

**Indulgences.** Les l. 3 et 66 d'`Ordo/Post` portent d'anciennes indulgences (1884). Les morceaux ci-dessus les
laissent de côté (question 9).

**« V. Dóminus vobíscum. » est écrit en toutes lettres** dans `gratiarum-actio` (l. 51-52), `asperges` et `vidi-aquam`
(l. 11-12), juste après « Dómine, exáudi oratiónem meam ». Un laïc qui prie seul ne le dirait pas à l'office : question 19.
D'ici là, le texte paraît tel que la base le donne.

**Quand l'un, quand l'autre.** L'app montre *Asperges me* et *Vidi aquam* sous leur nom, sans dire lequel est du jour, et
avec leur *Glória Patri*. Les rubriques du temps de la Passion et du temps pascal ne sont pas dans ces deux sections :
question 20.

## 7. Autour de l'office, à table, en voyage

| Prière | Clé | Adresse | État |
|---|---|---|---|
| Avant l'office | `ante-officium` | `CP [Ante]` | Prête, sans sa rubrique |
| Après l'office | `post-officium` | `CP [Post]` | Prête, sans sa rubrique |
| Psaumes de la pénitence | `psalmi-paenitentiales` | `horas` `Appendix/Septem psalmi paenitentiales [Septem psalmi paenitentiales]`, l. 1-17 | En attente de l'office |
| Psaumes graduels | `psalmi-graduales` | `horas` `Appendix/Psalmi graduales [Psalmi graduales]` | En attente de l'office |
| Bénédiction de la table | — | `horas` `Appendix/Benedictio mensae` | **À relire** (section 10) |
| *Itinerarium* | — | `horas` `Appendix/Itinerarium [Itinerarium]` et `[Preces pro Itinerantibus]` | **À relire** (section 10) |

- Les rubriques des prières d'avant et d'après l'office (`horas` `Psalterium/Common/Rubricae [Ante]` et `[Post]`) affirment
  des indulgences de 1933, et de Léon X pour la seconde : elles restent hors de l'app jusqu'à la réponse (question 9). La seconde dit aussi que
  la prière se dit à genoux : perdu d'ici là, car la rubrique tient sur une seule ligne et un morceau se compte en lignes.
- L. 19 des psaumes de la pénitence : « %Litaniae% cum VV. et Orationibus » renvoie aux litanies des saints. L'app en fait
  un lien vers `litaniae-sanctorum`, elle n'affiche pas la marque.

## 8. Neuvaines

- **Aucun texte de neuvaine dans la base** (vérifié : aucun « novena »). Elle a, pour chaque fête, une oraison, et
  souvent un verset et une hymne. Tous ne sont pas dans le fichier de la fête : celui du 8 décembre n'a pas d'hymne
  de Vêpres, il renvoie au commun (« ex C11 »). Les textes se demandent donc au moteur, jamais à un fichier seul.
- **Compte** : neuf jours de suite. Le neuvième est la veille de la fête, en attendant la réponse (question 8). Pour une
  fête le 8 décembre : du 29 novembre au 7 décembre.
- **Choix de la fête** : l'app propose les fêtes à venir de 1ʳᵉ et de 2ᵉ classe, sans les féries, les vigiles, les jours dans
  une octave ni les dimanches de 2ᵉ classe. Un choix de liste, pas une règle : tout autre jour à venir se choisit dans le
  calendrier. Une neuvaine peut n'avoir aucune fête.
- **Date de la fête** : celle où elle est vraiment célébrée cette année-là, transfert compris. Le moteur la donne ; le
  premier jour se change toujours à la main.
- **Ce qu'on prie** : une ou plusieurs prières de ce document, choisies par la personne. Verset et oraison de la fête :
  question 7.
- **Suivi** : l'app dit quel jour on est, d'après la date. Elle ne demande pas si le jour a été prié et ne garde aucun jour
  manqué. « Changer de jour » reprend où l'on veut. Le neuvième jour passé, la neuvaine s'efface.

## 9. Sources à proposer

Contenu **supposé** d'après des notices : à vérifier livre en main. Dates de fin des droits calculées ici (œuvre anonyme ou
collective, 70 ans après la publication) : ce n'est pas un avis juridique. Une numérisation a ses propres conditions.

| Édition | Donnerait | Droits (calcul) |
|---|---|---|
| Le livre de prières ou le missel du propriétaire, ancien | Angélus, répartition des mystères, un chapelet aux droits connus | selon sa date |
| *Enchiridion Indulgentiarum. Preces et pia opera*, 2e éd., Typis Polyglottis Vaticanis, 1952 | Angélus, Rosaire, litanies sauf celles du Précieux Sang, *Memoráre*, *Ángele Dei*, actes | fin 2022, à confirmer |
| *Rituale Romanum*, édition typique de 1952 | Litanies, contrôle de l'*Itinerarium* et de la table | fin 2022, à confirmer |
| *Missale Romanum*, 1962 | Préparation à la messe | fin 2032 |

Recommandation : l'*Enchiridion* de 1952, une seule source pour presque tout. Chaque source nouvelle demande l'accord du
propriétaire, une fiche dans `content/sources/`, et une relecture notée de chaque texte.

## 10. Défauts relevés, non corrigés

| Texte | Défaut |
|---|---|
| `Appendix/Itinerarium` | Mots coupés (« valea mus », « pro pria », « uni tate »), « nocto nobis », « tuto nos », points à la place de virgules |
| `Appendix/Benedictio mensae` (22 sections) | Une partie sans accents ; variantes selon le temps, dont une pour l'octave de l'Ascension, qui n'existe plus en 1960 (**supposé**) |
| `missa` `Ordo/Post`, l. 13 et 20 | « æstus. Dómino » ; un verset sans astérisque |
| `MA [Postpentecost]` | « spes nóstra », accent de trop |
| `missa` `Tempora/Quad6-6r [Prelude]`, l. 730 | *Ánima Christi* sans accents, provenance à établir |
| `missa` `Sancti/09-15 [Sequentia]` (*Stabat Mater*) | Verset coupé au mauvais endroit (l. 29-30, « Moriéndo » en milieu de ligne), « Crucifixi » sans accent (l. 42), points inattendus en milieu de phrase (l. 57 et 73) |
| `horas` `Tempora/Pasc7-0 [Hymnus Vespera]`, l. 1 (*Veni Creátor*) | Rubrique : « flexibus genibus » |

L'*Itinerarium*, la table et l'*Ánima Christi* ne paraissent pas dans l'app avant relecture sur un livre (question 10). Les
autres se lisent : ils paraissent tels quels. *Stabat Mater* est déjà ainsi à la messe du 15 septembre.

## 11. Questions au propriétaire

Options et recommandations : [ADR 0012](decisions/0012-devotions-et-rappels.md), section 11, mêmes numéros. Les points 12 à
18 et 21 de l'ADR ne touchent aucun texte.

1. Texte de l'Angélus. Avec lui, un livre pour le latin des six autres prières de la bibliothèque qui n'ont pas de source
   (section 5).
2. Bornes du *Regina cæli*, les deux soirs qui les touchent.
3. Noms des mystères : **tranché** le 26 décembre 2026 ; les noms des cinq lumineux restent à relire.
4. Mystères du jour.
5. Début et fin du chapelet : **tranché** le 26 décembre 2026 pour les formes simplifiée et complète, par les documents du
   propriétaire. Reste la fin de la forme latine : rien en attendant, ou le *Salve Regína*.
6. Litanies à ajouter.
7. Textes des neuvaines.
8. Dernier jour d'une neuvaine.
9. Lignes et rubriques d'indulgence.
10. Textes abîmés.
11. Nom du pape au datif.

19\. « Dóminus vobíscum » écrit en toutes lettres, pour qui prie seul.

20\. Une dévotion suit-elle le jour (*Glória Patri* des jours saints, *Asperges me* ou *Vidi aquam*) ?

## 12. Essais des rappels

Lot D9 ([ADR 0012](decisions/0012-devotions-et-rappels.md), section 6), le 29 décembre 2026. Un iPhone 17e **simulé**, iOS 27.3, dans Expo Go
58.0.9, avec la bibliothèque d'essai.

| Essai | Résultat |
|---|---|
| Ouvrir l'écran, puis la feuille de l'heure | Rien n'est demandé |
| Premier rappel ajouté | iOS demande son autorisation, à ce moment-là |
| Autorisation refusée | L'app le dit, n'annonce aucun rappel, et mène aux réglages du téléphone. Autorisée là-bas, l'app annonce le prochain au retour |
| App fermée, téléphone verrouillé | Le rappel de 13 h 10 a sonné à l'heure : « Le moment que vous avez choisi » |
| Rappel touché, app fermée | Expo Go ouvre d'abord son propre accueil. Une fois l'app ouverte, la page de l'Angélus vient en premier |
| App ouverte sur la messe | Le rappel d'une neuvaine s'est montré en haut de l'écran, seize secondes après l'heure. L'iPhone simulé l'a retenu dix secondes (son journal) |
| « Précis » | L'écran verrouillé dit « Neuvaine » |
| Rappel touché, app ouverte sur la messe | La page de la neuvaine, à son deuxième jour |
| Clair, sombre, texte très grand | Rien ne déborde sur l'écran des rappels, dans la feuille de l'heure ni sur la page d'une neuvaine |
| Heure déjà prise | La feuille le dit, au-dessus de « Ajouter » |
| Heure d'une neuvaine ouverte, puis refermée | Rien ne s'allume |
| iPhone simulé éteint et rallumé, app jamais rouverte | Le rappel de 13 h 35 a sonné à l'heure |
| « Effacer mes données », dix rappels en attente | Plus aucun dans le téléphone |

**Pas essayé** : un vrai iPhone ; Android, émulateur compris ; un autre fuseau et un changement d'heure (tests seulement, quatre
fuseaux) ; le mode silencieux ; VoiceOver et TalkBack (les noms dits ont été lus dans l'arbre d'accessibilité) ; l'app installée,
hors d'Expo Go ; une semaine d'usage (lot D12).
