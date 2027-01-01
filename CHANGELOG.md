# Journal des modifications

Toutes les modifications notables de ce projet sont notées ici.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Un tag marque chaque phase
validée.

## [Non publié]

Phase 3 : design et socle de l'app (en cours). Décision : ADR 0009. La maquette a été acceptée par le propriétaire le
23 décembre 2026.

### En bref

- **L'app s'ouvre et sert** : Aujourd'hui, la messe en latin, le calendrier, la recherche et les réglages. Elle
  remplace l'écran vide de la phase 0. Android, dans Expo Go ; iOS n'est pas testé.
- **Hors ligne dès le premier lancement** : les textes sont livrés avec l'app, copiés puis contrôlés sur le téléphone.
- **Une lampe sur un fil** : trois thèmes (clair, sombre, Église), la couleur du jour, un texte composé comme un missel.
- **Rien ne sort du téléphone** : ni compte, ni télémétrie, ni appel à un serveur.
- **Pas dans cette phase** : l'office (phase 5), le chapelet et les rappels (phase 6), les traductions françaises
  (phase 7).

### Ajouté

- **Écouter** (31 décembre 2026) : un chapitre de livre ou de la Bible, l'évangile du jour, la lectio divina et les prières en français, lus par la voix du
  téléphone. La phrase lue est marquée, la page la suit, et le chapitre suivant s'enchaîne. Dépendance nouvelle : `expo-speech`. **Pas encore essayé sur un vrai
  téléphone** (`docs/ecoute.md`).
- **Parole d'un Père** (31 décembre 2026) : à l'accueil, une citation par jour, tirée des livres des Pères de l'app, avec sa source. Elle ouvre le livre au passage, et se
  partage. 366 passages choisis par Claude, **pas encore relus par une personne** (`docs/livres.md`).
- **Renvois entre la Bible, la messe et les livres des Pères** (31 décembre 2026) : sous un chapitre de la Bible, « Lu à la messe » et « Chez les Pères ». Une
  référence écrite dans la messe ou dans un livre ouvre la Bible ; un livre qui commente l'évangile du jour se propose ; un extrait de la Chaîne d'or ouvre l'œuvre
  qu'il nomme. Seulement ce qu'une source écrit (`docs/livres.md`).
- **Signets, surlignages et notes dans les livres** (31 décembre 2026) : on touche une phrase, comme un verset de la Bible. Copie et partage disent l'auteur, le
  titre, le chapitre, le traducteur et la licence. « Mes versets » a un côté « Livres ». La sauvegarde les prend ; une ancienne se restaure toujours.
- **Chercher dans les livres** (31 décembre 2026) : un titre, un auteur, un traducteur ou un mot, dans tous les livres ou dans celui qu'on lit. Le résultat
  ouvre le passage, mot marqué ; « Retour » ramène à la liste. Dans « Chercher », une partie « Livres » (`docs/livres.md`).
- **Les Pères de l'Église** (30 décembre 2026) : un écran les range par auteur, avec leur siège et leurs dates. Premier livre : l'*Épître aux Corinthiens* de saint
  Clément de Rome, traduite par Genoude (Wikisource, CC BY-SA 4.0). Le passage que cette édition n'a pas se dit à sa place (`docs/livres.md`).
  Puis les sept *Lettres* de saint Ignace d'Antioche, *De l'unité de l'Église* de saint Cyprien, les deux *Apologies* et le *Dialogue avec Tryphon* de saint Justin, même traducteur, même source. Une faute de copie corrigée se dit dans « À propos ».
  Puis les neuf *Homélies sur l'Hexaéméron* de saint Basile, traduites par l'abbé Auger (Bibliothek der Kirchenväter, Fribourg) ; 517 fautes d'une copie lue à la machine y sont corrigées, face à l'image de chaque page.
  Puis *Les Confessions* de saint Augustin, traduites par Louis Moreau et transcrites par Laurent Vogel : treize livres, 278 chapitres avec leurs titres, 38 fautes de frappe corrigées.
  Puis *Contre les hérésies* de saint Irénée, traduit par Genoude (Wikisource) : cinq livres, 168 chapitres. Le traducteur saute des passages ; l'app dit les plus longs à leur place.
  Puis *La Cité de Dieu* de saint Augustin, traduite par Émile Saisset : vingt-deux livres, 661 chapitres. Les livres I à XI viennent de Wikisource, les livres XII à XXII de Fribourg, comparés mot à mot au livre imprimé.
  Dans l'app d'essai seulement, la *Vie de saint Antoine* de saint Athanase, d'après Arnauld d'Andilly (Bibliothek der Kirchenväter, Fribourg) ; « À savoir » dit que sa langue a été rajeunie.
  Et *Du sacerdoce* de saint Jean Chrysostome, traduit par J.-B. Jeannin : six livres, 64 passages ; la date de mort du traducteur reste à trouver.
  Puis *La Didachè*, traduite par l'abbé Auguste Laurent (1907, Wikisource) : seize chapitres comparés aux images du livre, dix-neuf mots sautés par Wikisource remis à leur place, huit renvois à des notes ôtés. Dans l'app d'essai seulement : la date de mort du traducteur manque. Son auteur est inconnu : l'écran des Pères la range à la fin, sous « Auteur inconnu ».
  Puis *Les Dialogues* de saint Grégoire le Grand, traduits par l'abbé Henry (1855) : trois livres, 82 chapitres. L'édition est abrégée ; l'app dit à leur place le livre quatrième, les six chapitres et les récits qu'elle n'a pas. Leur texte relu attend hors de Git, dans `content/private/livres-relus/`.
  Puis *Les Catéchèses* de saint Cyrille de Jérusalem, traduites par Antoine Faivre (1844) : la procatéchèse et vingt-trois catéchèses, texte relu hors de Git. 34 fautes de l'imprimeur y sont montrées justes, et listées dans « À propos ».
  Et *De la Trinité* de saint Augustin, traduit par MM. Duchassaing et Devoille : quinze livres, 222 chapitres ; la date de mort de M. Duchassaing reste à trouver.
  Et les *Homélies sur saint Matthieu* de saint Jean Chrysostome, traduites par J.-B. Jeannin : quatre-vingt-dix homélies, 3 478 fautes d'une copie lue à la machine corrigées face aux pages. Dans « À propos », une longue liste de corrections se range par parties.
- **Une base à part pour les livres à lire** (30 décembre 2026) : un livre ajouté ne réinstalle plus les Bibles sur le téléphone, et prend un
  tiers de place en moins, sans un mot changé. Une installation arrêtée se dit sur l'écran « Livres », avec « Réessayer » (`docs/livres.md`).
- **Lire un livre entier** (29 décembre 2026, issue 28) : *L'Imitation de Jésus-Christ*, traduite par Lamennais, d'après Wikisource. Table des chapitres,
  lecture à la taille de texte de l'app, reprise à la même ligne sans limite de temps, « À propos de ce livre ». Le texte n'est pas dans le dépôt :
  `npm run contenu:livres` va le chercher (`docs/livres.md`).
- **La vitesse de l'app, mesurée écran par écran** (29 décembre 2026, puis 1er janvier 2027) : durées avant et après, causes, pièges, et ce qui
  n'est pas mesuré, dans `docs/performance.md`. Jamais sur un vrai téléphone.
- **Le français de la messe dans l'app publique** (29 décembre 2026) : l'ordinaire d'un paroissien de 1905, le canon d'un paroissien de 1913 et
  le propre du *Missel des fidèles* de Dom van Caloen (1882), domaine public, sous chaque texte latin. 3320 textes. Restent en
  latin saint Joseph au canon, ajouté en 1962, le *Communicántes* et le *Hanc ígitur* des grandes fêtes et de leurs octaves, et les fêtes
  créées après 1882 (ADR 0016 ; `docs/messe.md`).
- **L'évêque du lieu est nommé au canon** (29 décembre 2026) : l'app trouve le diocèse de France où l'on est, sur le téléphone, sans rien envoyer.
  Le français dit son prénom ; le latin garde « N. » tant qu'une personne n'a pas relu son prénom latin. Le diocèse se choisit aussi dans une
  liste, et un nom saisi l'emporte. `npm run contenu:dioceses` refait les données (`docs/dioceses.md`).
- **Léon XIV est nommé d'office au canon** (29 décembre 2026), en latin et en français. Un autre nom se saisit toujours dans Réglages.
- **Un passage de l'Écriture à chaque mystère du chapelet**, d'après la Bible Glaire, et « Méditer ce mystère » sous chaque prière de la
  dizaine (29 décembre 2026 ; `docs/devotions.md`).
- **Corrigé** (29 décembre 2026) : en français seul, les gravures du canon reviennent ; en changeant de langue, la page reste à la prière
  lue ; rubriques cachées, « propre » et les repères du *Communicántes* et du *Hanc ígitur* se montrent.
- **Des explications de la messe dans l'app publique** (29 décembre 2026) : 73 passages de Dom Guéranger, *L'Année liturgique*, 1911, domaine
  public, chacun à sa place dans la messe, basse ou chantée. « Notes explicatives » les cache. L'app d'essai garde celles du
  propriétaire (ADR 0016).
- **Les Bibles Fillion et Crampon (1894) dans le dépôt public et dans l'app publique**, avec leurs commentaires et leurs introductions, par
  décision du propriétaire (29 décembre 2026). Les mentions légales de Scriptura disent cette reprise bienvenue si on le cite avec
  l'édition : c'est fait dans « Sources et licences », sur chaque verset partagé et dans chaque dossier (ADR 0016).
- **Des textes français dans le dépôt public**, par décision du propriétaire (28 décembre 2026) : la Bible Glaire et ses notes, la Chaîne
  d'or sur les quatre Évangiles, et ses méditations des vingt mystères du chapelet, sous CC BY-SA 4.0, avec les
  versets de la Bible Glaire. Un clone construit donc une
  app qui a une Bible française, les Pères et les méditations. `verifier-droits` refuse tout autre dossier (ADR 0016).

- ADR 0009 : architecture de l'app, avec ce qui a été écarté et pourquoi. `docs/design-system.md` et
  `docs/parcours-utilisateur.md` décrivent l'app réelle.
- Écran Aujourd'hui : la fête, la classe, la couleur et les mémoires sous la lampe, la messe, demain. Un dimanche ou une
  fête : une page de titre, avec les premiers mots de l'introït. Trois boutons en haut : Rechercher, Église, Réglages.
- Écran de la messe, en latin : la messe entière d'un jour, de la première prière au dernier Évangile, ordinaire et propre
  à leur place. La lampe suit la lecture ; « Parties » mène à un endroit, « Revenir à » en ramène, « Source » dit d'où
  vient chaque texte, « Aa » règle la taille, la lumière et les rubriques. Plusieurs messes (Noël, 2 novembre) : on choisit.
  La lecture reprend au même endroit pendant trois heures.
- Ordinaire de la messe, au fil, dans le moteur (`composeOrdinary`) : 22 parties possibles, chaque texte avec sa source,
  chaque omission avec sa raison. Aucun texte n'est écrit dans le code. Neuf questions de rubriques de plus au registre.
- Comparaison de l'ordinaire avec Divinum Officium (`liturgie:oracle -- --ordinary`), sur trois clés de plus (42) : texte
  identique sur les 11 592 messes de 2020-2050. La CI la fait aussi.
- Calendrier : jours à venir, mois, année, et la fiche d'un jour.
- Recherche dans les textes de la messe : un mot, un titre de fête ou une référence, sans tenir compte des accents. Elle
  dit le prochain jour où le texte se dit, et ouvre la messe de ce jour. Index FTS5 dans une base à part, construit sur
  le téléphone. Ce qu'on cherche n'est pas gardé.
- Réglages : lecture, lumière, main, noms du pape et de l'évêque (deux formes latines chacun), données gardées, sources
  et licences.
- Écrans Office et Prières : ils disent ce qui viendra, sans le promettre pour une date.
- Installation des textes : copie vers un fichier provisoire, contrôle du MD5, puis renommage. Une coupure ne laisse
  jamais une base incomplète en service. Progression réelle, messages pour un manque de place ou un fichier abîmé,
  détail technique à copier.
- Accessibilité : texte agrandi jusqu'à 200 %, comme le veut le téléphone, mouvement réduit, main gauche, signes et rubriques annoncés
  au lecteur d'écran, états et échecs dits à voix haute.
- Écran couché et tablette : l'app suit l'orientation du téléphone. Pendant la messe, la rangée de lecture et les onglets
  y partagent une ligne.
- Paquet `@vigilia/text-markup` : d'un texte de la base aux blocs à afficher, sans perdre un caractère. Pur, sans
  dépendance ; ESLint y interdit `Date`, les modules de Node et les autres paquets.
- `npm run contenu:app` : copie la base publique dans l'app. Refuse une base absente, privée ou d'un autre schéma.
  Lancé seul avant `start`, `android` et `ios`.
- `npm run test:ui` : tests des écrans, avec Jest (`jest-expo`) et React Native Testing Library. Vitest garde la
  logique pure de l'app (`test/`) et ses tests sur la base publique (`test-content/`).
- Polices Cormorant et EB Garamond (OFL 1.1, texte de la licence joint) et Vigilia Signes (la croix ✠, dessinée pour le
  projet), déclarées dans `content/sources/assets.json`.
- `@vigilia/content-reader` : `checkContentSchema` et `readSchemaVersion`, communs à Node et à l'app.
  `@vigilia/content-schema` : sous-chemins `./database-schema` et `./engine-data`, sans zod.
- CI, job « Contenu » : tests des écrans, puis export de l'app Android avec sa base, dont la taille est suivie
  (`apps/mobile/export-budget.json`).
- `.github/CODEOWNERS` : le propriétaire du code, dont la protection de `main` demande l'approbation.

### Modifié

- **L'app répond plus vite** (1er janvier 2027) : mesures sous Hermes, avant et après, dans `docs/performance.md`. Aucun texte, aucun dessin et aucune
  animation ne changent.
  - **Ouvrir** : l'accueil paraît sans attendre que toute la base soit lue ; la messe du jour se prépare pendant qu'on est à l'accueil.
  - **Chercher** : dans la Bible, les livres, la messe et les églises, la liste suit chaque lettre d'un dixième de seconde environ, et l'app ne se fige plus.
  - **Lire** : une longue page se monte par morceaux, sous la ligne lue ; un long chapitre s'ouvre tout de suite.
  - **Régler** : l'interrupteur bouge dès la touche, la page suit, et seul ce qui change se redessine.
- Thème clair : fond crème, `RGB(244, 239, 228)`, choisi par le propriétaire le 26 décembre 2026, à la place du gris vert. Les
  blocs, les barres et les filets prennent les mêmes tons chauds. L'encre, le rouge des rubriques et les couleurs liturgiques
  ne changent pas ; chaque texte y est au moins aussi lisible qu'avant.
- Moteur : les sources d'un graduel ne citent plus que le texte rendu (trait ou graduel pascal), et celles d'une section ne
  citent plus la règle du jour, lue sans être montrée. Aucun texte ne change.
- Icône et image de démarrage : la lampe sur son fil, dessin du projet. Les images du modèle Expo, qui montraient le logo
  d'Expo, sont retirées. Démarrage presque noir (`#060301`) pour tous.
- `main` est protégée depuis le 23 décembre 2026 : une approbation d'un propriétaire du code, administrateurs exemptés.
  Les trois jobs de la CI (« Qualité », « Contenu », « Liturgie ») doivent être verts, pour tout le monde.
- Expo 58.1.5, Expo Router 58.1.2, React Native 0.88.2, `react-native-screens` 4.31, `react-native-worklets` 0.13.3 et les outils
  de test qui vont avec.
- **Sécurité des dépendances** : `css-select` ^7 imposé à `react-native-svg`, pour une alerte « high » sur `domutils`.
  L'app n'emploie pas le module qui s'en sert (`react-native-svg/css`), et ESLint l'interdit.

### Phase 8 : carnet de confession (proposé)

Décision : ADR 0013. Le propriétaire a choisi le chiffrement du téléphone (point 1) ; les autres points l'attendent. Rien n'est essayé sur un
vrai téléphone.

- **Changer de téléphone Android ne doit plus emporter les données de l'app** : ses propres règles les excluent, en ligne et d'un téléphone à
  l'autre. Codé, pas essayé entre deux téléphones. Pour garder ses réglages et ses neuvaines : la sauvegarde dans un fichier.
- **Carnet, logique seule** : une page de notes, ouverte et fermée comme l'ADR le dit, et ses phrases, à valider.
- **Coffre du carnet** : les notes chiffrées par le téléphone (AES-256-GCM) dans une base à part, et leur clé. Aucune
  erreur n'efface rien. iPhone : la clé va dans le trousseau. Android : dans Expo Go, pour essayer ; un build n'écrit rien tant que
  le module qui gardera la clé n'existe pas. Deux paquets de plus : `expo-crypto` et `expo-secure-store` (MIT). Essayé à l'émulateur Android,
  dans Expo Go : écrire, arrêter l'app, relire. Ni verrou, ni écran.
- **Coffre du carnet, corrigé après relecture** : une note n'est plus dite gardée si le téléphone a perdu la clé ; un téléphone muet ne
  bloque plus le coffre, sauf pendant qu'il garde la clé ; un carnet écrit par une version plus récente n'est plus dit abîmé ; la
  taille du fichier ne trahit plus la plus longue page jamais écrite ; clé et texte en clair mis à zéro dès qu'ils ne servent plus.
  `docs/vie-privee.md` dit ce que voit quand même qui lit les fichiers du téléphone, et la limite de l'iPhone.

### Corrigé

- **Alerte de sécurité du paquet `ws`** (30 décembre 2026 ; GHSA-w7p6-25gg-jppr et GHSA-rx28-c24h-x234) : 8.23.1 passe à 8.23.4, et 7.5.14 à 7.5.16. Il ne sert qu'aux outils de
  développement d'Expo et de React Native. Rien d'autre ne change.
- **Alerte de sécurité du paquet `js-yaml`** (30 décembre 2026 ; GHSA-2xrw-5p2q-h55j) : 4.3.2 passe à 4.3.3. Il ne sert qu'aux outils d'Expo et à ESLint. Rien d'autre
  ne change.
- **Texte au plus grand réglage du téléphone (200 %)**, trente et un écrans vus sur l'émulateur Android le 28 décembre 2026 : les
  cinq onglets gardent leur icône, la date garde sa marge à droite, les cartes « Prière du matin » et « Prière du soir » prennent
  toute la largeur avec leur gravure, les choix en pastilles passent à la ligne au lieu de sortir de l'écran, « 25 » ne se coupe
  plus en « 2 » et « 5 », ni « Contempler » en deux. Reste « Où se confesser », coupé (dossier `churches`, au collaborateur).

Défauts vus à l'écran le 25 décembre 2026, revus après correction sur l'émulateur Android (Expo Go) seulement.

- **Tourner le téléphone garde la ligne lue**, à la messe comme à Complies. Chaque tour en faisait perdre un peu, jusqu'à
  plusieurs parties. Vérifié : 25 allers-retours à la messe et 45 à Complies, sans un écart. Un geste au bout de la page, qui ne la
  fait pas défiler, ne la perd plus.
- **Un lien touché pendant que l'app démarre** ouvre son écran. L'app s'ouvrait sur Aujourd'hui, et le lien se perdait. Dans la
  toute première seconde, il se perd encore : React Native le jette avant que l'app n'existe.
- **Messe ou office rouverts au lancement, sur Android** : « Retour » mène à l'accueil. Il n'y avait rien derrière eux. Vérifié par
  les tests seulement, pas encore sur un téléphone.
- **Sous le doigt** : plus rien ne change de couleur. Une touche pâlit un peu, et seulement si le doigt s'arrête : faire défiler la
  page ne marque plus les tuiles, la barre du bas, les versets ni les titres de la messe.
- **Livres** : les reliures de l'étagère gardent leur proportion. Elles étaient écrasées à 48 points de haut, et leur sous-titre
  tombait dessous. Deux livres par rangée, et non trois, quand un mot d'un titre n'y tient pas (« Commentaire », grandes
  lettres). À la taille normale, un petit téléphone garde trois livres : ses titres sont à peine plus petits.
- **Carte des églises** : elle ne relit plus la place du geste à chaque rendu, ce qui pouvait la faire sauter sous le doigt. Le
  lint refuse maintenant un `useMemo` qui ne rend rien.
- **Chapelet couché** : le cadre et le compte allaient trop à gauche de la largeur de l'encoche, et « Touchez la page pour
  avancer. » était coupé. Texte masqué, le compte tient sur une ligne.
- **Textes courts coupés en deux** (« Répons / bref », « Lectio / brevis », « Veni / Creator ») : ils tiennent sur leur ligne. Un
  jeudi, la date pouvait même perdre son année. À 200 %, un texte long passe toujours à la ligne.
- **Tourner le téléphone ne fait plus qu'une mise en page**, au lieu de deux presque à chaque fois. Un court instant reste
  visible sur l'émulateur, le temps de recouper le texte.
- **Prières d'une neuvaine** : la feuille montait au premier choix, et le toucher suivant cochait une autre ligne. Elle ne bouge
  plus. Le réglage du premier jour porte son nom.
- **Flèches de l'office** : elles s'arrêtent à chaque psaume, comme la feuille des parties, et se nomment « Passage précédent » et
  « Passage suivant ». Le cantique de Siméon ne se dit qu'une fois en français, dans le titre de sa partie ; le titre latin suit.
- **Changer de thème pendant la lecture** ne coupe plus le bas des titres, ni un premier choix celui d'une feuille. Il ne se coupe
  pas non plus quand les mots changent : « Janvier » après « Décembre », « Leçon brève » dans la rangée de lecture.
- **Liens** : leur trait reste quand le téléphone tourne ou change de thème.
- **Chapelet à 200 %** : après un tour, « Précédent » s'annonçait « Mystères ». Chaque commande garde son nom.
- **Chapelet** : l'aide des trois premières touches s'en va sans rien déplacer. Plus de disque autour de la croix.
- **Prières** : la carte « Chapelet » n'a plus de grand vide au-dessus de son titre.
- **Titre d'une mémoire** : celui que le moteur complète (Quatre-Temps de septembre, semaine du mois). Il manquait une partie du
  titre 27 jours de 2020 à 2050, à l'office et à la messe ; plus aucun.
- **Messe** : une partie sans texte se dit manquante, au lieu de disparaître sans un mot. Aucune des 374 messes de 2026 n'en a.
- « 1ᵉʳ janvier » avec un vrai exposant, en chiffres alignés : il se lisait « Iᵉʳ ». « Mémoire : » ne se coupe plus au milieu du
  mot, et un titre trop long passe dessous, au milieu de la page ; à 200 %, le lien vers les Complies
  du jour est centré ; les ronds de la feuille des parties sont en face de leur ligne.

### Le mélange des deux versions (28 décembre 2026)

Décidé par le propriétaire, écran par écran, entre sa maquette D et la version de Nadleycode. ADR 0016. Le code vient de Nadleycode,
sans ses textes.

**Accueil, Découvrir, calendrier**

- La date s'écrit avec l'année et ouvre le calendrier. Un autre jour choisi porte sa date au lieu de « Aujourd'hui ».
- La phrase de l'évangile et le lien vers lui sont ceux de la messe que l'app ouvre. Sans phrase choisie pour ce jour, c'est le
  premier verset de l'évangile, dans une Bible de la bibliothèque, nommée.
- « Grandes fêtes » reste à côté de la lectio, de la confession, des livres et des saints ; son bouton du calendrier est revenu.
- Au temps pascal, l'app mène au Regina cæli.

**Messe, office, évangile**

- Messe : mémoires, préface et « Changer de date » de nouveau en tête. À minuit, la messe ouverte ne change plus.
- Office : date soulignée, gravures revenues dans les heures.
- Évangile : la date, la fête, l'annonce et la grande lettrine, en latin et en français.
- L'interligne se règle aussi depuis la messe.
- Une seule police pour tout ce qui se lit, EB Garamond, lettrines comprises. Le choix « Lettre » est ôté, et avec lui Cormorant et
  Noto Sans 400.

**Bible et lectio divina**

- Dans les évangiles, une icône suit chaque passage commenté et ouvre la Chaîne d'or de saint Thomas d'Aquin, une carte par citation,
  avec le nom du Père. Le nom de la version est de nouveau en haut.
- Chaque commentaire suit les numéros de sa propre Bible : dans le psaume 23 de l'hébreu, celui du psaume 22. Sans correspondance sûre,
  aucune icône.
- Une citation coupée en plusieurs alinéas tient sur une seule carte. La note du lecteur a sa propre icône, une plume.
- Une note commencée ne se perd plus au retour. À 3 000 marques, l'app le dit au lieu d'ôter la plus ancienne.
- Lectio : le plan de la bibliothèque, gardé par le propriétaire ; sans lui, un plan de 260 jours calculé par l'app.

**Prières et chapelet**

- « Dévotions » et le chapelet de la Miséricorde en tête. Une prière à la fois dans le chapelet ; titre, fruit, verset et méditation
  sur la page du mystère.
- Mystères lumineux : un réglage, éteint au départ.
- Une page pour l'Angélus et le Regina cæli, avec le choix toute l'année.
- Le texte des prières suit la taille réglée sur le téléphone, jusqu'à 200 %.
- Corrigé : les favoris de la prière du matin, du soir et des chapelets ne se perdent plus à la fermeture de l'app.
- « Chercher » trouve aussi les prières du catalogue, l'Angélus, les neuvaines et le calendrier.

**Confession**

- Si le coffre ne s'ouvre pas, ce qui est coché reste à l'écran et y entre dès qu'il répond ; les écrans le disent.
- Une faute cochée garde la question telle qu'elle était : l'examen peut changer sans qu'une autre faute la remplace.
- Rappel discret au départ : aucun mot de confession sur l'écran verrouillé, sauf si la personne le choisit.
- Correction et suggestions du clavier coupées dans l'examen et le cahier. Supprimer une note demande un second accord.
- Là où le téléphone n'a pas encore de coffre (Android hors développement), l'app dit que l'examen et le cahier ne sont pas chiffrés.
- La copie en clair d'une sauvegarde partagée s'ôte au retour dans l'app et après « Je me suis confessé ».

**Églises**

- La plus proche est proposée d'abord ; la position ne quitte pas le téléphone, et l'app ne propose pas la localisation
  de Google. Sans position, l'app demande une ville.
- Toutes les églises de Confessio, avec ou sans horaire connu. Les horaires de confession changés se demandent à confessio.fr, une fois
  par jour ; une mise à jour coupée reprend à l'ouverture suivante. « Confession : » précède chaque heure.
- Sans fond de carte dans la bibliothèque, l'écran n'a que la liste, rangée par distance.
- Filtre « Messe traditionnelle » (OpenStreetMap). Aucun lieu de la FSSPX dans l'app, par une règle écrite et testée.
- `npm run contenu:eglises` refait les relevés. Règles et nombres : `docs/eglises.md`.

**Textes et droits**

- Les autres textes de la bibliothèque restent hors du dépôt : `content/private/bibliotheque/`, que Git ignore. Une seule construction, publique ou
  d'essai (`-- --prive`).
- Les deux statuts ajoutés le 27 décembre sont ôtés : seuls `libre` et `licence_ouverte` se publient. La Bible de Tours et
  le plan de lectio attendent un accord.
- Le latin de Divinum Officium garde son statut : ses réponses publiques suffisent au propriétaire (ADR 0006).
- Un export de l'app avec des textes privés est refusé. Les adresses électroniques des annuaires d'églises n'entrent plus dans la
  bibliothèque.

### Examen, cahier et date de confession, chiffrés (27 décembre 2026)

Décidé par Nadleycode (ADR 0015). Les écrans ne changent pas.

- Les trois vont dans le coffre chiffré de la phase 8. Ce qui était déjà gardé s'y déplace ; l'ancienne copie ne s'efface qu'une fois
  relue dans le coffre.
- « Effacer mes données » détruit aussi la clé et les fichiers du coffre.
- Un build Android les garde encore en clair : le module qui gardera sa clé reste à faire.

### Textes de la bibliothèque (27 décembre 2026)

Décidé par Nadleycode (ADR 0015, « Textes »).

- `content/bibliotheque/` : seize sources dans le dépôt, un dossier et une fiche chacune. Bibles Fillion, Tours, Crampon et Glaire, Chaîne
  d'or, prières, saints, jours, chapelets, examen, lectio, églises.
- `npm run contenu:bibliotheque` les assemble avec `content/private/bibliotheque`, et dit ce qui manque. Changer le statut d'une fiche
  suffit à retirer sa source.
- **Règle changée** : deux statuts de plus entrent dans la bibliothèque, `autorisation_accordee` et `retenu_par_nadleycode`.
- Chaîne d'or de saint Matthieu, saint Luc et saint Jean : texte de l'abbé Péronne, repris du livre de 1868.
- « Sources et licences » nomme chaque source, et dit où prendre les bases sous ODbL.
- L'annuaire des églises, les prières et les chapelets s'affichent même si l'une de leurs sources est retirée.

### Maquette finale, seul dessin de l'app (27 décembre 2026)

Décidé par Nadleycode. ADR 0015.

- Le même dessin avec ou sans les textes de la bibliothèque. Un texte absent laisse la place au texte public, latin compris ; sans lui,
  son élément se masque.
- « Chercher » trouve aussi les textes de la messe en latin. Les mystères lumineux ont leur ligne dans « Chapelets ».
- D'où vient une partie de la messe ou de l'office : garder le doigt sur son titre, ou l'action « Voir la source » du lecteur d'écran.
- Ôtés avec l'ancien dessin : le cœur d'une heure, « Heure suivante », les gravures dans le texte d'une heure, la feuille du chapelet.

### Maquette D, quatre Bibles, chapelet entier (26 décembre 2026)

Décisions : ADR 0014 (maquette), 0011 et 0012 (mises à jour). Essayé par le propriétaire sur son téléphone Android (Expo Go).

- **Cinq onglets** : Accueil, Bible, Découvrir, Messe, Moi. L'office et les prières s'ouvrent depuis Accueil et Découvrir.
  Titres et boutons en Noto Sans, textes en EB Garamond ; Cormorant est retirée. 71 gravures anciennes, du domaine public ou
  CC0, aucune faite par IA.
- **Bible entière** : quatre versions au choix (Fillion, Vulgate, Tours, néo-Crampon), une seule ou deux l'une sous l'autre.
  Livres, chapitres, référence tapée, recherche de mots, surlignages, signets et notes gardés sur le téléphone, partage.
- **Chapelet entier** : forme simplifiée ou complète, en latin, en français ou les deux, avec une page de méditation avant
  chaque dizaine. Mystères lumineux et chapelet de la Miséricorde, au choix : l'app ne les propose pas d'elle-même.
- **Bibliothèque** : ces textes sont dans une base à part, schéma version 1 (`library-schema.ts`), construite par
  `npm run contenu:bibliotheque`. Aucun n'est dans le dépôt. Elle s'installe après la messe, qui ne l'attend pas.
- **Droits** : la version publique n'a que la néo-Crampon (CC BY-SA 4.0). Fillion, Tours, la Vulgate et les méditations restent
  dans la version privée tant que leurs droits ne sont pas établis. Cinq fiches de plus. `verifier-droits` contrôle la
  bibliothèque publique.
- `npm run contenu:app` copie aussi la bibliothèque ; `-- --prive` prend la version privée, `-- --publique` remet la publique. Un
  lancement ordinaire refuse d'effacer la version privée ; `npm run start:prive -w @vigilia/mobile` la garde.
- **À régler avant toute publication** : `docs/publication.md`, « Droits ». La sauvegarde ne porte pas encore les notes de la Bible.
- **Couleurs lisibles** (28 décembre 2026) : au moins 4,5:1 partout où l'on lit. Au calendrier de l'accueil, le violet et le rouge du
  thème Église s'éclaircissent un peu, et les jours du mois voisin gardent un quantième bien noir sur une pastille pâle. Dans la Bible,
  le numéro d'un verset surligné et la seconde Bible passent à l'encre pleine. Un test refait le calcul pour chaque thème.
- **Cœur d'une heure de l'office** : le lecteur d'écran le nomme « Favori », comme celui des prières et du chapelet.

### Phase 6 : prières, chapelet, neuvaines (en cours)

Décision : ADR 0012. Rien n'est encore essayé sur un vrai téléphone.

- **Prières** : quarante-deux prières en latin, par groupe, chacune avec sa source. Une prière que nos textes n'ont pas n'est pas dans la liste.
- **Chapelet** : on touche la page pour avancer, on glisse pour reculer. Le téléphone vibre à chaque grain, autrement pour le *Pater* et le *Glória
  Patri* : on peut prier sans regarder. Un réglage coupe la vibration. Les noms des mystères sont venus avec la maquette D, plus haut.
- **Reprise** : l'app rouvre ce qu'on a quitté depuis moins de trois heures, la messe, l'office ou le chapelet. Passé ce temps, la place s'efface.
- **Angélus et *Regina cæli*** : celui du jour, l'autre à une touche. Le texte de l'Angélus manque encore : l'app le dit.
- **Neuvaines** : une fête, un premier jour, des prières au choix. L'app dit quel jour on est, et ne dit jamais qu'un jour manque.
- **Sauvegarde** : garder ses réglages et ses neuvaines dans un fichier, et les restaurer sur un autre téléphone. Le fichier n'est pas protégé par un
  mot de passe : l'app le dit avant. Sur Android, il va dans un dossier choisi ; l'envoyer à une autre app vient en second.
- **« Effacer mes données »** : tout part d'un coup, après confirmation.
- **Pas de rappel pour l'instant** : l'app n'en propose aucun, car aucun ne sonnerait encore.
- Android : la permission de vibrer est rétablie, pour le chapelet. Deux paquets de plus, `expo-haptics` et `expo-sharing` (licence MIT).

### Phase 4 : premier vrai usage (en cours)

- Temps liturgique d'un jour (Avent, temps de Noël, Carême, Semaine sainte, temps pascal…), d'après le Code des
  rubriques (n. 71-77) : `computeLiturgicalSeason`, `LiturgicalDay.season`. Douze règles de plus au catalogue (136).
  `liturgy-cli day` l'affiche. Dans l'app, le calendrier dit où chaque temps commence, et la fiche d'un jour dit dans
  quel temps il tombe.
- Recherche : les prières de l'ordinaire de la messe se trouvent (« Unde et memores », « Munda cor meum »), avec leur
  partie et un extrait ; un appui ouvre la messe à leur ligne. Le Pater, le Credo, le Gloria et le Confiteor ouvrent
  désormais une messe. Une prière que la messe du jour ne dit pas (le Gloria en Carême) ouvre le jour le plus proche
  qui la dit. À Noël, on reste dans la messe qu'on suivait.

### Phase 5 : office divin (en cours)

- **Le Petit Office de la Sainte Vierge**, aux huit heures, en latin : un second livre, à choisir au-dessus des heures de l'office. Son
  formulaire suit le temps (Avent, Noël, Carême, reste de l'année). Textes de la base, comparés à Divinum Officium. Deux questions de
  rubriques de plus à l'œuvre dans le moteur, réglées comme lui en attendant.
- **App : les huit heures dans l'onglet Office**, au fil, en latin, comme la messe : parties, source de chaque texte, taille du
  texte, reprise pendant trois heures. Complies essayées sur l'émulateur Android ; les sept autres, pas encore vues à l'écran.
- App : l'onglet s'ouvre à l'heure du moment, d'après l'horloge du téléphone ; Aujourd'hui la nomme aussi. Au bout d'une heure,
  « Heure suivante : Laudes ». Une simple commodité, à valider.
- App : à Matines, la feuille des parties range les psaumes et les leçons sous leur nocturne ; les flèches la suivent. Chaque
  partie a un nom français, à valider, et son étiquette latine quand nos textes en ont une.
- App : le soir, la tête dit « Premières Vêpres du vendredi 25 décembre » ou « Secondes Vêpres », même si les premières n'ont
  été que rappelées en mémoire la veille.
- App : une heure de l'office lue jusqu'au bout ne se reprend plus ; l'onglet et Aujourd'hui mènent à l'heure du moment. La nuit,
  les Complies d'hier proposent « Matines d'aujourd'hui ».
- App : à Matines, la flèche ne saute plus le verset, le « Pater » et l'absolution avant la première leçon d'un nocturne.
- App : « Cantique de Siméon » ne paraît plus deux fois ; Benedictus et Magnificat de même.
- App : passé minuit, les Complies commencées la veille se reprennent ; de minuit à 3 h, l'onglet propose celles d'hier. La
  date est toujours écrite.
- `@vigilia/text-markup` : l'ouvrage d'où vient une leçon de Matines se lit comme une référence.
- App : un numéro de verset au milieu d'une ligne ne se colle plus au mot qui le suit.
- `@vigilia/text-markup` : signes de l'office à l'affichage (`showOfficeSigns`), marque de reprise d'une antienne.
- Règles de l'office de 1960 écrites avec leurs références (`docs/office.md`) et conception du moteur des heures
  (ADR 0010). Types de l'office dans le moteur. Onze questions de rubriques de plus, toutes ouvertes (82 entrées).
- Outil de comparaison : `liturgie:oracle -- --hours` calcule les huit heures de chaque jour avec le Perl de Divinum
  Officium, `liturgie:comparer -- --hours` les compare à celles de Vigilia, clé par clé.
- Oracle des heures : vrais gabarits, parties hors du gabarit comparées, oracle d'un autre script refusé.
- Office : lecture fermée de la [Rule] (`readOfficeRule`, `readHourRules`, `omitsSection`) ; un mot inconnu fait échouer
  le test avec la base.
- Lecteur des textes de l'office : conditions du soir, commun pascal, propre puis commun, psautier, mémoires écrites dans
  un office. Sources du nom et du titre notées, sections vidées comme dans Divinum Officium, conditions sans sujet
  signalées.
- Office : psaumes et prières appelées, égaux à Divinum Officium sur 2026. Un seul écart voulu, sans effet constaté :
  « Allelúja » ôté des antiennes en Semaine sainte (question ouverte, ADR 0010, section 10).
- Un test vérifie que chaque fichier porté de Divinum Officium a sa ligne dans `THIRD_PARTY_LICENSES.md`.
- Office : assemblage d'une heure (`composeHour`), partie par partie. Ce qui manque se voit : une partie pas encore écrite, une
  section absente ou une omission n'est jamais un texte inventé, et une omission dit sa raison.
- Office : petites heures (psaumes, antiennes, hymnes ; capitule et répons, sauf ceux de Prime) et Complies. **Complies sont la
  première heure entière** : égales à Divinum Officium chaque jour de 2020 à 2050 (11 323).
- Office de chaque heure (`computeHourOffice`) : premières et secondes Vêpres, concurrence, et l'explication du choix.
  Office, rang, côté et commun égaux à Divinum Officium à chaque heure de 2020 à 2050 (90 584). Les mémoires de Laudes et de
  Vêpres n'y sont pas encore.
- `computeHour` : d'une date et d'une heure à l'heure composée, sans autre donnée que la base et les réglages.
- `npm run liturgie:heures` : compare chaque heure composée en entier à l'oracle des heures, étiquettes, lignes et texte affiché.
  Le moteur choisit l'office ; `--office oracle` le prend dans l'oracle.
- `liturgy-cli hour <date> <heure>` : une heure de l'office, son office, ses parties avec leurs sources et leurs textes, les
  décisions de rubriques encore ouvertes. Une heure que le moteur ne compose pas encore en entier est dite incomplète dès la
  deuxième ligne, et chaque manque à sa place. `--priest` pour un prêtre ou un diacre.
- `liturgie:mesurer -- --hours` : durée des huit heures de chaque jour, avec le nombre de jours où chaque heure est entière.
  Toute mesure dit maintenant la charge du processeur, et si elle est à refaire sur un poste au repos.
- Laudes et Vêpres : antiennes, psaumes, capitule, hymne, verset, cantique et preces, égaux à Divinum Officium chaque jour de
  2020 à 2050. L'oraison et les mémoires manquent encore. L'explication de Laudes et de Vêpres dit si le cinquième psaume vient
  du commun, et si l'office ne remplace qu'une partie des psaumes.
- Prime : capitule, répons bref, leçon brève, martyrologe et lune, égaux à Divinum Officium sur les mêmes années. Manque
  l'oraison du triduum.
- Les parenthèses d'un texte de l'office se disent : « quam audístis (inquit) per os meum », à Sexte de l'Ascension, sortait
  comme une rubrique.
- `liturgie:comparer -- --hours` : 93 clés actives, office de chaque heure, Complies, et parties déjà écrites de Laudes à
  Vêpres.
- L7 et L11 faits. Mémoires de Laudes et de Vêpres, semaine du mois, couleur et temps de chaque heure ; treize décisions de
  la concurrence, chacune testée sous chaque option (registre : 85 entrées). Oraison de chaque heure, texte des mémoires,
  conclusion unique, litanies du 25 avril.
- **Sept heures entières, de Laudes à Complies**, de la date au texte, égales à Divinum Officium chaque jour de 2020 à 2050
  (11 323 pour chacune) sous la politique de fidélité : le moteur choisit l'office, les mémoires et les textes. Matines
  manquent ; l'app n'en montre encore aucune.
- Office : sources du titre d'une mémoire, titre absent signalé.
- Office : les textes suivent la semaine du mois que retient la décision `monthWeeksOctoberNovember` ; ils gardaient celle de
  Divinum Officium, même sous l'autre option. Rien ne change sous le réglage courant.
- Explication des heures : une fête que l'office reprend (Pâques, Noël, l'Épiphanie…) n'est plus dite « commun » ; la phrase
  la nomme, pour les antiennes, le cinquième psaume, l'oraison et les mémoires. Aucun texte de l'office ne change.
- `liturgie:comparer -- --hours` : 145 clés actives. Un écart des réglages s'explique aussi par les décisions que l'heure
  comparée consulte seule (`listHourDecisions`).
- **Matines, donc les huit heures entières**, de la date au texte, égales à Divinum Officium chaque jour de 2020 à 2050 (90 584
  heures) sous la politique de fidélité ; sous les réglages courants, 25 heures ont un autre texte, chacune par une décision du
  registre. Invitatoire, hymne, nocturnes, absolutions, bénédictions, leçons, répons, *Te Deum*, oraison. L'app n'en montre
  encore aucune.
- Matines : aucune bénédiction de saint à la dédicace d'une basilique, antienne manquante visible, plus de paragraphe vide.
  L'explication de chaque leçon nomme le livre lu.
- `liturgie:comparer -- --hours` : 156 clés actives, onze de plus pour Matines.
- Sept décisions que consultent les textes d'une heure sont mesurées : jours, options et impact au registre et au dossier du
  propriétaire (`january12Scripture`, `saintJamesEpistleBeginning`, `conversionOfSaintPaulLesson`,
  `singleNocturnSundayVersicle`, `fridayBeforePentecostMagnificat`, `easterOctaveNuncDimittis`, `aprilRogationLitanies`).
- Registre des rubriques : impact des décisions sur les heures remesuré après la réunion ; six entrées corrigées. Celle des
  semaines d'octobre et de novembre dit les 102 samedis soir où le texte change sous la même date.
- `liturgy-cli hour` : le cas des mémoires « pas encore calculées » n'existe plus, ni `areCommemorationsComputed` dans `--json`.
- Jours à part de l'office (triduum, octaves, Noël, Épiphanie, défunts, vigiles, dédicaces) : règles relues dans `docs/office.md`,
  section 10, un exemple de chacun aux huit heures, comparaison avec Divinum Officium aussi hors de 2020-2050. Aucun texte ne
  change.
- Explication des heures : chaque phrase nomme l'office, le commun ou la fête d'où vient le texte, à Matines et aux petites
  heures aussi ; la rubrique de tête (Pâques, Jeudi et Vendredi saints) a sa règle ; dans l'octave de Pâques, c'est une
  antienne, et non un verset, qui tient lieu de capitule.
- Relecture des huit heures. Aucun texte ne change de 2020 à 2050 ; ce qui change :
  - un texte qui manquerait à la base se voit, là où il se taisait : seconde moitié d'une leçon réunie, éloges du martyrologe,
    répons bref propre, verset de Prime, antienne que la règle remplace ;
  - l'explication dit propres à Divinum Officium trois usages que le Code contredit : bénédictions de Matines un samedi 16
    juillet, celle du lundi des Rogations, verset de Laudes et de Vêpres le dimanche après l'Ascension. Elle ne parle plus de
    leçons réunies les deux jours où il n'y en a pas, nomme les deux lieux du répons bref et du verset le 14 septembre, et le
    fichier où se lit l'oraison des Quatre-Temps de septembre ;
  - trois questions de plus au propriétaire (ADR 0010, section 10, points 33 à 35).

## [phase-2] — 2026-12-23

Phase 2 : calendrier de 1960 et messe en ligne de commande (lots P00 à P17, du 4 au 23 décembre 2026). Décision :
ADR 0008. Registre des décisions de rubriques : `docs/decisions-rubriques.md`.

### En bref

- **Le moteur** (`@vigilia/liturgy-engine`) calcule, pour un jour de 1583 à 4099 : semaine du
  temporal, fête, classe, couleur, transferts, commémoraisons de Laudes, et chaque messe avec ses clés
  (Gloria, Credo, préface, canon, renvoi, dernier Évangile), ses dix sections de propres, les parties
  ajoutées avant et après la messe (Chandeleur, Cendres, Semaine sainte) et l'explication de chaque
  choix. TypeScript pur, sans I/O.
- **La fidélité** : face au moteur Perl de Divinum Officium, sur 2020-2050 (11 323 jours, 11 592
  messes, 39 clés), 3 écarts, tous dus à une coquille d'un titre de Divinum Officium. Sous les réglages
  par défaut, 2 252 écarts de plus, chacun attribué à une décision de rubriques nommée.
- **Les rubriques** : 62 questions au registre, 29 lectures provisoires et 33 questions ouvertes. Aucune
  n'est tranchée : le propriétaire répond point par point
  (`docs/validation-des-rubriques.md`).
- **La ligne de commande** : `liturgy-cli day` et `mass`, avec l'explication et les décisions ouvertes.
- **La vitesse** : 0,4 ms par jour (médiane) sur le poste de développement, 2,4 ms sans compilation à la
  volée. Pas encore mesurée sur un téléphone.
- **Pas dans cette phase** : le temps liturgique d'un jour (Avent, Carême…) comme une valeur (phase 4 ;
  ses bornes sont écrites dans `docs/calendrier.md`), l'office (phase 5), l'app (phase 3), le français
  (phase 7), les propres locaux, le jeûne et l'abstinence (phase 4, source à fournir).

Les entrées ci-dessous suivent l'ordre des lots. Un nombre cité y est celui de son lot.

### Ajouté

- ADR 0008 (moteur du calendrier et de la messe), `docs/calendrier.md`, registre des décisions de
  rubriques (`docs/decisions-rubriques.md` ; 54 entrées au lot P00, 62 à la fin). Politique de rubriques A du propriétaire : le Code des
  rubriques prime là où il est explicite (réglage provisoire, à valider point par point), Divinum
  Officium ailleurs.
- Oracle du calendrier et de la messe, `npm run liturgie:oracle` (`tools/reference`) :
  - `perl/liturgy-oracle.pl` fait calculer au moteur Perl de Divinum Officium chaque jour de l'office
    (Laudes) et chaque messe, avec les propres sur demande (`--propers`) ; `perl/transfer-tables.pl`
    rend les 70 tables de transfert de 1960 ; les 25 remplacements du temporal de 1960 sont lus dans
    `Tabulae/Tempora/Generale.txt` ;
  - un processus Perl par (année, sortie), lu en flux, graine des hachages fixée ; cache par
    manifeste (commit, motifs de la copie, scripts, Perl, plateforme) ; empreintes sans texte, par
    sortie et par unité ; `--compare-fingerprints` ; diagnostics attendus à 0 ;
  - `npm run test:oracle` : quelques dates de 2020, avec Perl et la copie (hors de `npm test`).
- Comparaison liturgique, `npm run liturgie:comparer` : Vigilia face à l'oracle, jour par jour de 2020
  à 2050, clé par clé, en deux passes (fidélité sous `divinum-officium`, réglages sous `current`) ;
  classement exact (`tools/reference/liturgy-classifications.json`) ; nombres attendus et empreintes
  de l'oracle (`tools/reference/liturgy-expected-counts.json`) ; garde « base au schéma 1 »
  (`pendingR1`) ; contrôle de l'oracle (Laudes = messe 1 sur 11 273 jours) ; options `--check`,
  `--update-expected-counts`, `--policy`, `--decision id=option`. Chaque lot du moteur y active ses
  clés : aucune au lot P02, 33 au lot P14, 39 à la fin.
- CI : job « Liturgie » (oracle 2020-2050 en cache d'Actions, jamais en artefact ; comparaison
  `--check`).
- Contrat entre le moteur et les données : types de `content-schema/src/engine-data.ts`
  (`CalendarData`, `TextLookup`…) ; `content-reader` : `readCalendarData`, `createTextLookup`,
  versions en mémoire, `ContentDatabaseError` ; adaptateur Node `@vigilia/content-reader/node`
  (`openContentDatabase`, lecture seule, version contrôlée). Tests avec base du lecteur
  (`test:contenu`).
- Garde-fous ESLint : fonctions de 40 lignes au plus dans `packages/*/src` et `tools/*/src` ; dans le
  moteur, ni `Date` (valeur, type, `globalThis.Date`, `Intl.DateTimeFormat`), ni module de Node, ni
  autre paquet que `content-schema`, et celui-ci par `import type` seulement ; modules de Node
  interdits aussi dans `content-reader/src` hors de `src/node`.
- Registre des décisions de rubriques dans le moteur (lot P08, ADR 0008, sections 3.6 et 7) : les 55
  entrées de `docs/decisions-rubriques.md`, transcrites et vérifiées champ par champ par un méta-test ;
  politiques `current`, `divinum-officium`, `written-rubrics` et options imposées ; point de décision
  `applyDecision` ; explication (`recordStep`, catalogue des règles de l'occurrence et de la
  préséance). Au lot P08, les 43 entrées de la phase 2 attendaient leur point de décision dans
  `DECISION_POINTS_PENDING`, vide depuis la fusion de P13 et P14. La comparaison lit le registre : catégorie de l'écart attribué
  (`owner-decision`, `documented-choice`), décisions non mesurées, jours de `disagreesOn`, décisions
  inconnues ; `--decision` refuse une décision sans point de décision. Carnet de l'explication opaque
  (`listRecordedSteps`, `listAppliedDecisions`) : une trace de décision ne vient que
  d'`applyDecision`. Un écart de la passe des réglages est attribué à une décision quand l'issue de
  l'option prise diffère de celle de `do` (juste aussi pour une décision à trois options).
- Rapport de construction : champ `domainReferences`.
- Schéma de la base de contenu, **version 2** (lot P06, ADR 0008, section 4.4) : table
  `temporal_substitutions`, avec les 25 remplacements du temporal de 1960 lus dans
  `Tabulae/Tempora/Generale.txt` (lecture portée de `load_tempora`, code MIT, avis en tête de
  `content-builder/src/temporal-substitutions.ts`). La ligne `C05-18`, jamais lue par Divinum
  Officium, est écartée et notée au rapport (`temporalSubstitutions`). La table entre dans
  l'empreinte, `verifier-droits` contrôle sa source, `readCalendarData` l'exige dès le schéma 2,
  la non-régression la compare, et `liturgie:comparer` contrôle qu'elle égale les lignes lues par
  l'oracle. La garde R1 ne joue plus (`pendingR1` 0).
- Dates du moteur (lot P07, `liturgy-engine/src/dates/`, règles dans `docs/calendrier.md`) : jour
  civil sans heure, domaine 1583-4099 ; Pâques (algorithme « anonyme » grégorien, écrit pour Vigilia :
  `geteaster` de DO, tiré d'un module CPAN de licence non vérifiée, ne sert que d'oracle) ; Ier
  dimanche de l'Avent, lettres dominicales, semaines (`getweek`, `monthday`), clés du temporal et du
  sanctoral, portés de `Date.pm` (code MIT). Clé `temporal` comparée à DO (office et messe) : 0 écart
  sur 2020-2050. `tools/reference` dépend du moteur ; son côté Vigilia reprend les numéros de messe
  de l'oracle jusqu'au lot P12 (seules les familles admises se comparent à la messe).
- Registre : entrée `monthWeeksOctoberNovember` (phase 5, question ouverte, réglage `do`) ; les
  semaines omises en octobre et en novembre selon DO et selon CR n. 19 et 225 lus à la lettre
  divergent sur 889 jours de 2020-2050 ; `computeMonthWeek` rend les deux. Effet en phase 2 : le
  titre de l'office et celui de la messe (276 jours chacun), que le point de décision (phase 5)
  couvrira ensemble.
- Transferts, temporal et sanctoral de 1960 (lot P09, `liturgy-engine/src/data/` et `src/calendar/`,
  règles dans `docs/calendrier.md`, dont les bornes des temps, CR n. 71-77) :
  - en-têtes d'un fichier : variante gardée, titre pris dans [Officium], [Rule] en lignes, domaine lu
    par la messe (`setupstring_layers`), existence en latin (`checklatinfile`) ; portés de
    `SetupString.pl` et de `horascommon.pl` (code MIT, avis en tête des fichiers) ;
  - transferts T1 à T17 calculés par règles citées (code écrit pour Vigilia) : 70 tables de DO sur
    70 (`transferTables` : 70, 70, 70), sous la politique `divinum-officium` ;
  - candidats du temporal (`hc` l. 136-199, remplacements de 1960, effets d'`officestring`) et du
    sanctoral (`hc` l. 201-267) d'un jour, chaque règle notée au carnet de l'explication ;
  - douze points de décision branchés et testés dans les deux sens : `holyNamePlacement`,
    `leapYearFeasts`, `twentyThreeSundaysAfterPentecost`, `septemberEmberDays`,
    `annunciationAndJosephAfterEaster`, `transferArrivalDayCommemorations`,
    `lordsFeastOnSundayCommemoration`, `carmelOnSaturday`, `purificationOnPreLentSunday`,
    `allSoulsOnSunday`, `vigilsOmitted` (part des tables), `missionSundayCollect` ;
  - `liturgie:comparer` : le côté Vigilia ouvre la base (`--base`) et rend les traces de ces
    décisions ; `decisionDisagreements` : `annunciationAndJosephAfterEaster` 8 jours,
    `missionSundayCollect` 31 jours, aucun écart attribué (l'occurrence vient au lot P10) ;
  - `liturgy-cli` : tests avec base (`test:contenu`) des fichiers nommés par DO, de quelques
    candidats et des jours de consultation des douze décisions sur 2020-2050 (égaux à `appliesOn`,
    sous trois réglages) ; dépendances `@vigilia/liturgy-engine` et `@vigilia/content-reader`.
  - explication (relecture de P09) : la vigile omise d'une fête transférée (23 et 28 juin) a sa
    propre règle (`transfer.transferred-feast-vigil-omitted`), la phrase ne la dit plus « transférée
    au 06-23 » ; le modèle de T11 ne nomme que le jour d'arrivée ; la férie de l'Avent du 24 décembre
    a une règle propre à DO (`officestring.advent-feria-christmas-eve`), celle du 17 au 23 cite
    CR n. 24a.
- Occurrence, préséance et classe de 1960 (lot P10, `liturgy-engine/src/precedence/`,
  `src/compute-day.ts` ; règles dans `docs/calendrier.md`) :
  - occurrence (`hc` l. 239, 364-514 : retraits c1, c3, c4, c5, b1, b2, office de la Vierge le
    samedi, dimanche dans l'octave de Noël, abaissements, gagnant), préséance (`hc` l. 1589-1633,
    1682-1870, jour même) et classe (`rankname`, `hc` l. 2039-2142) ; portées de `horascommon.pl`
    (code MIT, avis en tête des fichiers) ; `computeDayInDomain` et `computeLiturgicalDay` ;
  - tableau des préséances n. 91 en étiquettes (rattachement supposé) et neuf inversions latentes,
    écrits pour Vigilia ;
  - neuf points de décision branchés et testés dans les deux sens :
    `holyNameSundayJanuary5Commemoration`, `saturdayJanuary12Office`,
    `saturdayOfOurLadyInChristmastide`, `christmasOctaveSundayCommemoration`,
    `holyFamilyJanuary13Sunday`, `lordsFeastsList`, `immaculateOnAdventSunday`,
    `ascensionVigilMassRank`, `saturdayOfficeClass` ; branche c3 de `vigilsOmitted` ;
  - `liturgie:comparer` : `horas.winner`, `horas.classNumber` et `horas.classLabel` actives, 11 323
    jours identiques chacune ; passe des réglages : 4 écarts attribués à `saturdayJanuary12Office` ;
  - `liturgy-cli` (`test:contenu`) : invariant n. 91 sur les 69 types d'année (Pâques le 24 avril
    n'arrive jamais une année bissextile de 1583 à 4099), écarts attribués aux décisions ; tableau
    d'occurrence de 1960 transcrit des images de l'aide de DO (réponse R3, « à vérifier ») et
    confronté aux gagnants de DO ; jours de consultation des décisions des lots P09 et P10 ;
  - relecture : garde des retraits (`hc` l. 239) sur le remplacement du temporal, comme DO (les
    dimanches 23 juin 2030, 2041 et 2047 ne notent plus de retrait c5 ; gagnants inchangés) ; trois
    règles à part pour les issues de décision que le modèle de phrase de la branche contredisait
    (saint gardé le dimanche du Saint Nom, dimanche gardé sans marque de fête du Seigneur, office du
    samedi posé le 12 janvier), contrôlées par les tests ; l'invariant n. 91 confronte aussi les
    perdants ôtés par un retrait (7 862 paires, aucun écart) ; tests sans base de la vigile de l'Avent
    à la messe, de `computeLiturgicalDay` et de `readCommuneReference` ; sens du code 0 de l'OCC
    marqué « supposé » ;
  - second tour de la relecture : `saturdayOfficeClass` consultée dans toute la branche du commun C10
    de `rankname`, donc aussi les samedis 16 juillet (`07-16sab`, T8) : 364 jours en 2020-2050 au lieu
    de 359 ; tests sans base de la clause « octave ôtée en Carême » de la garde des retraits, du
    28 décembre un dimanche et des égalités hors de la IIe classe de la vigile de l'Ascension ;
    lignes de DO relues dans la copie (test « Festum Domini » du gagnant l. 492 ; bloc du sanctoral
    l. 201-292 ; lignes de T3 de 1960) ; numéros du Code des branches de la classe.
- Commémoraisons de Laudes et de la messe (lot P11, `liturgy-engine/src/commemorations/`,
  `src/precedence/temporal-commemoration.ts`, `commemoration-limit.ts` ; règles dans
  `docs/calendrier.md`, « Commémoraisons (lot P11) ») :
  - liste des mémoires après l'occurrence (temporal sous un saint, `climit1960`, Épiphanie à Laudes,
    paire de fêtes du Seigneur, 28 juin un dimanche) ; mémoires de Laudes (`oratio` et
    `getcommemoratio` d'`orationes.pl`, clés, limite de 1960) et de la messe n (`setcc`, formulaire
    `m<n>`, Propagation, grandes litanies) ; portées de DO (code MIT, avis en tête des fichiers) ;
    `computeLaudesCommemorations` (aussi dans `computeLiturgicalDay`) et `computeMassCommemorations` ;
    identifiants normalisés par construction (même grammaire que la comparaison, testée) ;
  - cinq points de décision branchés et testés dans les deux sens : `seasonCommemoration`,
    `commemorationOrder`, `massCommemorationLimitChoice`, `commemorationCountLowerClasses`,
    `rogationsGreaterLitanies` ; mesures au registre (203, 203 et 69 jours consultés ; 0 jour de
    désaccord pour les quatre premières, 8 pour les grandes litanies) ;
  - `liturgie:comparer` : `horas.laudesCommemorations` (11 323 jours) et `missa.commemorations`
    (11 592 messes, numéros de messe empruntés à l'oracle) actives, identiques à l'oracle ; passe des
    réglages : 34 écarts à la messe, attribués à `missionSundayCollect` (26) et
    `rogationsGreaterLitanies` (8) ;
  - `liturgy-cli` (`test:contenu`) : jours de consultation des cinq décisions (Laudes et messe 1) et
    répartition des mémoires de Laudes (7 903 jours sans, 3 286 à une, 134 à deux) ;
  - relecture : la dispense du 25 au 31 décembre (`nooctnat`) n'est plus gardée que sous l'option
    `do` de `massCommemorationLimitChoice` (l'option écrite limite aussi l'octave, n. 111c ; point
    écrit au registre, sans effet en 2020-2050 ; règle à part `commemorations.christmas-octave-mass`
    pour l'explication) ; tests sans base de branches sans cas en 2020-2050 (28 mutations du moteur
    détectées), dont les grandes litanies un dimanche de IIe classe ; avis MIT en tête de
    `commemoration.ts` (`nooctnat`) ; lignes de DO citées corrigées en partie ;
  - second tour de la relecture : tests sans base des 29 branches que rien ne gardait (textes inclus
    du gagnant à la messe, règles « no commemoratio », « omit … commemoratio » et `nocomm1960`,
    `[Commemoratio 2]`, clé du 5 janvier, clé reprise, vigile et commun C1v, antiennes des dimanches
    après l'Épiphanie et des 21 et 23 décembre, `Comex=`, commun pascal, rang 1.15, jour dans une
    octave, oraisons `Epi1-0a` et du pape, renvois « @Feria: » et pascals, exceptions du temporal sous
    un saint, règle et `climit1960` sous le temporal) et des 8 autres mutations survivantes de la
    relecture (grandes litanies déjà incluses, semaine du mois, codes 1 et 11 de `setcc`…) : 98
    mutations sur 98 détectées ; lignes de DO revues une à une dans la copie et
    corrigées (code, tests, catalogue, `docs/calendrier.md`, ADR 0008) ; égalité de n. 91 sous
    `precedence-table` : clés de DO de chaque domaine, donc mémoires omises différentes à Laudes et à
    la messe 6 jours sur 1900-2300 (14 avril, vendredi de la Passion ; aucun en 2020-2050), écrite au
    registre et soumise au propriétaire, test avec base du 14 avril 2079 ; description de `getrefs`
    (`Octava`, `$ita`) corrigée ; `formatPerlNumber` : TSDoc corrigée, vrai test.
- Plan de la messe (lot P12, `liturgy-engine/src/mass/`, `planMass` ; règles dans `docs/messe.md`) :
  - jour de la messe (rangs de la messe, ou de l'office sous `office-ranks` : gagnant imposé à
    l'occurrence) ; messes du jour (`setmissanumber`), formulaire `…m<n>`, commun `Epi1-0a`,
    conditions de la messe n ; Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier
    Évangile, oraison du couronnement ; portés de DO (code MIT, avis en tête des fichiers) ;
  - douze points de décision branchés et testés dans les deux sens : `massPrecedenceRanks`,
    `papalCoronationAnniversary`, `credoSecondClassFeasts`, `credoThirdClassMarianFeasts`,
    `adventPreface`, `dataPrefaces`, `prefaceFromCommemoration`, `firstClassFeastOnSundayPreface`,
    `saturdayOfOurLadyChristmastidePreface`, `palmSundayLastGospel`, `pentecostVigilHancIgitur`,
    `massNumbersShown` ; nombres mesurés au registre (jours consultés et de désaccord) ;
  - réglage `papalCoronation` (mois, jour, nom du pape) pour l'option `configured` du couronnement ;
  - `liturgie:comparer` : clés de la messe `winner`, `gloria`, `credo`, `isFullText`, `preface`,
    `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronatio` actives, 0 écart dans la
    passe de fidélité (11 592 messes) ; numéros de messe calculés, emprunt à l'oracle retiré ;
    passe des réglages : 953 écarts, tous attribués ; depuis la relecture, aussi le formulaire de
    chaque messe (`massChoice`, `rankLine`, `rule`, `commune`), 0 écart, 968 écarts des réglages ;
  - `liturgy-cli` (`test:contenu`) : jours de consultation des douze décisions sur 2020-2050,
    couronnement des 18 et 19 mai 2023, Credo des 26 et 28 décembre et du 10 août, 9 mars 2049,
    trois messes de Noël.
- Composition des propres de la messe (lot P13, `composeMass(plan, massNumber, data, texts, settings)` ;
  règles dans `docs/messe.md`, « Composition des propres ») : dix sections (introït, collecte,
  épître, graduel, évangile, offertoire, secrète, préface, communion, postcommunion), textes de la
  base assemblés comme DO ; lecture des textes du jour (`liturgy-engine/src/text/` : variantes,
  conditions, renvois gardés résolus pour la messe) ; point de décision `nonRubrica1960Condition` ;
  clés `missa.propers.*` comparées : 0 écart dans la passe de fidélité (273 sections identiques aux
  lignes vides près). Relecture : points de décision `secretPostcommunionCommemorations` et
  `coronationOnMissionSunday` ; réglages `popeName` et `bishopName` (deux formes chacun,
  accusatif et ablatif, aucune déclinaison) ; décisions de la composition lues par la comparaison
  (`VigiliaComposedMass`) ; test avec base `liturgy-cli/test-content/compose-mass.test.ts` ; tests
  sans base des sujets `tempore` et `die` des conditions des textes, une ligne par branche de
  `get_tempus_id` et de `get_dayname_for_condition`, hors Vêpres et Complies
  (`liturgy-engine/test/text/text-conditions.test.ts`).
- Couleur liturgique de l'office et de chaque messe, avec ses parties (lot P14, CR n. 117-132,
  `liturgy-engine/src/color/`, `LiturgicalDay.color`, `PlannedMass.color` ; règles dans
  `docs/calendrier.md`) ; points de décision `roseVestments`, `dayColorSource`, `sacredHeartColor`,
  `dedicationFeasts`, puis, à la relecture, `triduumOfficeColor`, `pentecostVigilOfficeColor`,
  `easterVigilMassColor`, `trinityAndCorpusChristiColor` (entrée `litaniesProcession`, hors
  phase) ; comparaison des couleurs avec Divinum Officium : `horas.color` 0 écart, `missa.color`
  3 écarts classés `divinum-officium-bug` (coquille « Epiiphaniam » d'`Epi4-1`) ; test avec base
  `liturgy-cli/test-content/color-days.test.ts`.
- Registre des décisions de rubriques : 62 entrées (deux de la relecture de P13, cinq de la couleur
  à la relecture de P14) ; tous les points de décision de la phase 2 sont écrits
  (`DECISION_POINTS_PENDING` vide depuis la fusion des pistes P13 et P14).
- Dossier de validation des rubriques pour le propriétaire (lot P15),
  `docs/validation-des-rubriques.md` : 62 sections, une par entrée du registre (question, règles,
  comportement de DO, lecture, options, réglage, jours touchés par chaque option, notes,
  recommandation, réponse à venir) ; aucune décision n'y est prise. Procédure d'une réponse au
  registre, « Modifier ce registre ».
- Exemples avec la base des décisions de rubriques, une fois par option (lot P15,
  `liturgy-cli/test-content/rubric-decisions.test.ts` : 34 exemples de 33 entrées, valeurs de `do`
  égales à l'oracle, sauf deux exemples sans valeur d'oracle).
- Rapports d'impact par option (lot P15, `liturgie:comparer -- --decision <id>=<option>`, schéma 2) :
  liste des jours, un fichier par option ; 35 options et la politique `written-rubrics` mesurées,
  tableau au registre.
- Méta-tests du registre et du dossier (lot P15) : chaque option exercée par un test sans base,
  exemple exigé pour chaque entrée de la phase 2 à deux options ou plus, `decisionDisagreements`
  complet, nombres du registre égaux à la comparaison, dossier égal au registre ligne à ligne
  (`tools/reference/test/liturgy/validation-dossier-files.test.ts`).
- Ligne de commande : `liturgy-cli day <date>` et `mass <date>` (lot P16, ADR 0008, section 9) : jour
  et messe calculés sur la base, explication (`--explain`), JSON, politique et options imposées,
  décisions de rubriques encore ouvertes montrées, structure sans les textes ; codes de sortie 0 à 3
  (3 : base indisponible). Cas limites de l'ADR 0008, section 10.3, testés face aux valeurs de DO
  (301 cas, 300 jours), chaque jour de 2026 sans erreur, fuseaux horaires.
- Mesure de performance, `npm run liturgie:mesurer` (lot P17, ADR 0008, section 11) : durée du calcul
  d'un jour à froid et au chaud (médiane, 95e centile, maximum), lectures par jour et mémoire, sous
  Node et `node --jitless` ; rapport `.cache/reference/liturgy/performance.json`, sans texte. Un temps
  ne fait jamais échouer ; un processus mesuré qui n'a pas tourné dans le mode demandé, si (code 2).
  Dernière étape du job « Liturgie », sur quatre années. Résultats : `docs/calendrier.md`,
  « Performance ».
- Parties que la règle ajoute avant et après la messe (23 décembre 2026) : `[Prelude]` à la Chandeleur,
  aux Cendres, aux Rameaux, à la messe chrismale, et seule les vendredi et samedi saints (« Full text ») ;
  `[Post Missam]` le Jeudi saint. La phase les promettait (ADR 0008, section 1.1) et le moteur ne les
  composait pas : ces deux jours n'avaient aucun texte. Moteur : `PlannedMass.addedParts`,
  `ComposedMass.prelude` et `postMissam`, règles `mass.prelude` et `mass.post-missam`. `mass` les montre
  à leur place, avec leurs sources. Oracle : deux lignes de plus par messe, rendues par `ordo` de DO.
  Comparaison : 217 textes sur 217 identiques en 2020-2050.
- Clés `horas.rank`, `horas.title`, `missa.rank` et `missa.title` comparées et bloquantes (23 décembre
  2026) : l'ADR les disait comptées, elles ne l'étaient pas. 0 écart de fidélité.

### Modifié

- `openContentDatabase` (`@vigilia/content-reader/node`) garde une transaction de lecture jusqu'à la
  fermeture (lot P17) : moins de 0,01 ms par requête, au lieu de 0,1 à 0,2 sous Windows. Un autre
  programme ne peut pas écrire dans la base avant la fermeture.
- `createLiturgicalEngine` et son mémo par année (ADR 0008, section 3.5) ne sont pas écrits : le budget
  de durée est tenu sans eux (lot P17).
- Substitutions des renvois à la façon de Perl (`parseInclusion`, `substituteLikePerl`,
  `translatePerlPattern`, `selectLines`…) déplacées de `content-builder` dans le moteur
  (`liturgy-engine/src/text/perl-substitution.ts`), sans changement de la base.
- Base de contenu (empreinte `sha256:07b7dc18…`, 465 textes latins dépendant du jour) :
  - renvois de domaine gardés : un texte de l'office que la messe lit, dont la cible diffère pour la
    messe, garde son renvoi (24 textes) ; une section héritée dont la messe hérite un autre texte est
    gardée en « @Parent:Section » (138 sections) ; le moteur les résoudra dans le domaine du lecteur ;
  - parenthèses échappées « ~( » gardées dans les textes dépendant du jour
    (`missa/Tempora/Quad6-6 [Prelude]`) ;
  - 163 textes changés face à la base de la phase 1 (base privée : 165) ; `expected-counts.json` mis
    à jour en conséquence.
- `npm run test:contenu` lance les tests avec base de chaque paquet qui en a.
- Fiche `do-latin` : le champ `edition` cite aussi `web/www/Tabulae/Tempora/Generale.txt`
  (réponse du propriétaire à R1, 4 décembre 2026). Base publique au schéma 2 : empreinte
  `sha256:836bc43e…` ; textes et calendrier identiques à ceux du lot P04 (non-régression : 0
  `changed`).
- Copie de Divinum Officium : `web/www/horas/horas.dialog`, `horas.setup`, `web/www/missa/missa.dialog`
  et `missa.setup` ajoutés aux chemins publics (14,7 Ko, même dépôt, même commit, licence MIT du
  dépôt ; fichiers de réglages lus par l'oracle, jamais par la base ; téléchargement accepté par le
  propriétaire le 10 décembre 2026). Leur absence n'avait aucun effet :
  oracle 2020-2050 recalculé avec les mêmes empreintes, base inchangée.
- Réglage `papalCoronation` : il ne garde que le jour (mois, jour) ; le nom du pape se donne dans
  `popeName` (lot P13, relecture), et sert sous chaque option du couronnement.
- Pistes P13 et P14 réunies (11 décembre 2026) : 33 clés comparées ; nombres attendus de six
  décisions recalculés (chaque écart compte une fois par clé active ; aucun jour de désaccord ne
  change). Le méta-test des exemples avec la base était sauté tant que leur fichier
  manquait (jusqu'au lot P15).
  Relecture de la fusion : documentation mise à l'état réuni (README racine, des paquets et de
  `tools/reference`, journaux de mesure de `docs/fidelite.md`, `docs/architecture.md`, nombres
  attribués de `roseVestments` et `pentecostVigilOfficeColor` au registre, CI sous Linux de la PR 2
  notée comme rapportée). Second tour : « N. » de l'oraison du couronnement comparé dans les propres
  depuis P13 (`docs/messe.md`, registre) ; `missa.color` : 63 écarts attribués sur 66, les 3 du
  3 février restant classés ; mesures réunies de `docs/messe.md` ; état de `docs/architecture.md`
  (étape 10, renvois gardés, côté du moteur, job « Liturgie ») et de `docs/calendrier.md` ; CI du
  job « Contenu » sous Linux notée comme rapportée dans le README de `tools/reference`.
- Registre : `lordsFeastsList`, `disagreesOn` mesuré à 0 (« à mesurer » avant) ; cinq lectures, et non
  trois, sans effet en 2020-2050 ; effet de `dayColorSource` précisé (lot P15).
- Le méta-test des exemples avec la base n'est plus sauté (lot P15).
- Pistes P15 et P16 réunies (22 décembre 2026) : conflits de documentation seulement ; mêmes nombres
  de la comparaison liturgique.

### Corrigé

- **Sécurité des dépendances** : `plist` corrigé (5.2.2) imposé à `simple-plist`, outil iOS d’Expo, pour l’alerte
  GHSA-rwwr-mcmf-whxp qui faisait échouer la CI (`npm audit`). Rien n’entre dans le code de l’app.
- Gloria et Credo d'une messe « Full text » (vendredi et samedi saints, 62 messes en 2020-2050) : `mass` disait
  « Gloria : non », et `--explain` « Gloria omis », même à la Vigile pascale, où le Code le prescrit (CR
  n. 431c) et où le texte de `[Prelude]` le contient. Divinum Officium calcule cette réponse, puis la jette
  avec l'Ordo. `PlannedMass.gloria` et `credo` valent maintenant `null` (« rien n'en est dit »), comme
  `coronation` et la préface, sans étape ni décision ; la commande dit que le Gloria et le Credo, s'il y en a,
  sont dans `[Prelude]`. Oracle : `null` aussi, recalculé ; seules ces deux clés changent, sur ces 62 messes.
  Aucun texte rendu ne change.
- Second tour de la relecture des parties ajoutées : la documentation dit que Divinum Officium change
  l'orthographe latine à l'affichage (« i » pour « j », « Per eúndem » pour « Per eúmdem » en 1960) et que
  Vigilia garde celle de la base (`docs/messe.md`, « Orthographe » ; question au propriétaire, phase 3) ;
  indice de l'anniversaire du 29 février corrigé au registre (aucune fête le 28 février) ; rapport de
  `contenu:comparer` : psaumes et ordinaire renvoyés aux phases 5 et 3 ; un test garde le rang bloquant
  comme le titre, à l'office et à la messe. Aucun texte rendu ne change.
- Base de contenu occupée par une construction : `openContentDatabase` rend le code `busy` et le dit, au
  lieu de « base illisible » ; la ligne de commande ne conseille plus alors de la construire.
- Documentation : liste des règles propres à Divinum Officium (`docs/fidelite.md`, 19 règles, tenue
  égale au catalogue par un test) ; anniversaire du couronnement un 29 février posé au propriétaire dans
  le registre ; `readingIsExplicit` précisé ; phrases qui renvoyaient encore à la phase 2 des points
  faits, ou à faire en phases 3 et 5. Aucun réglage ni état du registre ne change.
- Phrases « formulaire donné en entier » d'une messe « Full text » (commande `mass`, règle
  `mass.full-text`) : elles étaient fausses, aucun texte n'était rendu. Elles disent maintenant ce qui
  l'est : la section `[Prelude]`, à la place de l'Ordo.
- Relecture de la fusion des lots P15 et P16 (tests et documentation ; aucun changement du moteur ni de
  la ligne de commande) : chaque ligne d'en-tête de `day` et de `mass`, chaque bloc de décision,
  l'ouverture de la base et `--db` relatif ont un test ; les tests de la ligne de commande ne dépendent
  plus de l'état ni du réglage courant d'une décision, donc une réponse du propriétaire n'y change
  rien ; procédure d'une réponse complétée (`docs/decisions-rubriques.md`).
- Relecture du lot P16 : `day` finit par la note des numéros du Code « à vérifier » ; le titre d'un
  bloc « Décision à valider » dit le réglage courant, sans le dire appliqué sous une autre politique ;
  une valeur d'option vide (`--db=`) est refusée (code 2).
- Relecture du lot P15 : dossier de validation refait depuis le registre à jour, notes entières ;
  exemple de `coronationOnMissionSunday` déplacé à un jour qui sépare ses options.
- Relecture du lot P12 : le jour du renvoi de l'oraison du couronnement empêchée est écrit comme
  question ouverte au registre (n. 450 à la lettre, codé, ou n. 363b, recommandé) ; le réglage
  `papalCoronation` refuse le 29 février ; phrases du Gloria et du Credo neutres (« dit », « omis »),
  justes quand le chant est omis ; tests sans base des branches sans cas en 2020-2050 ; délai de 30 s
  pour les tests Git de `content-builder` (dépassaient 5 s sous la charge).
- Relecture du lot P12, second tour : le registre décrivait faux le nom du pape chez DO (« N. ») ; DO
  le lit dans son réglage « Pope » (défaut « Leone », d'où « Leonem ») et l'oracle, qui tourne sans ce
  réglage, rend « N. ». Le plan de la messe prend le nom du réglage `papalCoronation` sous chaque
  option (« N. » sans lui). Jours où les deux lectures du renvoi diffèrent et fenêtre de la lecture
  (b) corrigés (13 jours, mesurés). Explication de la préface : « aucune » quand la section manque à
  `Ordo/Prefationes`. Journaux de mesure des lots P11 et P12 ajoutés à `docs/fidelite.md` et au README
  de `tools/reference`.
- Lot P13 : la mémoire de `Commune/Propaganda` le 20 octobre un dimanche (lot P11) prenait le texte de
  `Tempora/10-DUP` (chemin `Sancti/../Commune/Propaganda` normalisé). Relecture : nom du pape sous
  deux formes, sans déclinaison (accusatif de l'oraison, ablatif du canon) ; la condition « non
  rubrica 1960 » de la vigile de l'Ascension passe par le point de décision ; branche morte de la
  Propagation ôtée. Second tour : la secrète et la postcommunion disent les mémoires de DO, liste
  refaite pour chaque oraison ; un couronnement un dimanche des Missions ne joint plus trois oraisons
  sous une seule conclusion (contraire à n. 445).
- Relecture du lot P14 : couleur de l'office des semaines `Epi…` reprises en octobre et en novembre
  (n. 127b) ; lectures de la couleur séparées en entrées du registre, validables une à une ; messe
  de la vigile pascale violette par défaut (question ouverte) ; fêtes de Noël blanches par le temps de
  Noël, sans liste des fêtes du Seigneur. Second tour : le Sacré-Cœur passe par une décision
  (`sacredHeartColor`, question ouverte) ; question de `dayColorSource` limitée à son champ ;
  parties décrites comme des ensembles de rites.
- Office de la Vierge le samedi : la section `[Rule]` lue par DO finit par un saut de ligne ;
  « ex C10… » y fait une ligne à part (`applySaturdayCommune`, lot P12 ; vu par la comparaison à
  l'oracle).
- Registre : `transferArrivalDayCommemorations` s'applique à 9 jours de 2020-2050 (fête transférée,
  T11 à T16, sur un jour dont le calendrier n'est pas vide) ; 2035-04-02 et 2046-04-02 n'y
  comptaient que pour l'Annonciation. L'oracle confirme : aucune commémoraison ces jours-là.
- Sélection de lignes d'un renvoi (« 4-2 », fin « 0 ») alignée sur `splice` de Perl ; un début « 0 »
  est refusé. Aucun effet sur la base.
- Lecture de `Tabulae/Tempora/Generale.txt` par l'oracle : une ligne de version « 0 » est gardée,
  comme par `load_tempora` (« 0 » est faux en Perl). Aucune ligne de ce genre au commit épinglé :
  oracle recalculé une fois, sorties identiques. `npm run test:oracle` confronte maintenant les deux
  lectures de ce fichier (constructeur, oracle) à `get_from_directorium` de Divinum Officium : elles
  suivent le même algorithme, écrit deux fois, et le contrôle croisé de `liturgie:comparer` ne dit pas
  qu'elles sont fidèles.

## [phase-1] — 2026-12-04

Phase 1 : contenu latin et droits. Décisions : ADR 0005 et 0006 acceptées, ADR 0007.

### Ajouté

- Schéma SQLite de la base de contenu, **version 1** (`@vigilia/content-schema`) : tables `metadata`,
  `sources`, `texts`, `calendar_entries`, vue `text_provenance`, `PRAGMA user_version = 1`. Clé stable
  `(domain, file, section, variant_condition, language)`, colonnes de relecture par texte (vides),
  empreinte du contenu (`sha256:…`), commits de Vigilia et de Divinum Officium dans `metadata`.
- Fiches de sources : champs `digitalFile` (fichier numérique) et `repositoryRightsStatus` (dépôt public,
  facultatif) ; `assets` réservé au manifeste.
- `npm run contenu` (et `-- --prive`) : reconstruction en une commande, copie comprise. Rapport de
  construction à côté de la base (`public-report.json`, `prive-report.json`).
- Tri du contenu par règles nommées dans `divinum-officium.json` (`exclusions`) : ordinaire de 1970 et
  variante de 1967, ordinaires d'autres rites, 60 fêtes `Sancti/MM-JJn` de la version « 1960 - 2020
  USA », sections `Comment`, trois sections en anglais. Chaque élément doit écarter au moins une ligne.
- Contrôle de langue (64 mots repères anglais, 56 français) dans la construction et dans
  `verifier-droits`, pour les textes et les titres du calendrier, avec un fichier d'exceptions
  (`language-check-exceptions.json` : `exceptions` vide, `calendarTitles` avec `05-26` position 1, gardé
  sans correction). Une exception qui ne vise rien est un problème.
- Extensions de médias déclarées : `.abc`, `.mscx`, `.mscz`, `.sib`, `.mus`, `.eps`, `.ps`, `.ai`
  (`DECLARED_MEDIA_EXTENSIONS`), dont des formats texte que le contrôle de l'octet nul ne voyait pas.
- `verifier-droits` contrôle aussi la base publique : schéma, empreinte, fiches recopiées, exclusions,
  objets de `sqlite_master` (table, index, vue ou déclencheur en plus, en moins ou différent) et
  `metadata` (noms exacts ; `schema_version`, `database_kind`, `languages`, `text_count`,
  `divinum_officium_commit` cohérents avec la base) ; aucune page libre (`freelist_count`), aucun octet
  après la dernière page.
- Champs de `divinum-officium.json` : `corpora`, `calendarSourceId`, `includedFolders`, `exclusions` ;
  `ensureDivinumOfficiumCache` complète une copie à qui manque un dossier public.
- `tools/reference` (`@vigilia/reference-comparison`), nouveau workspace `tools/*` :
  - `npm run contenu:comparer` : chaque section face au moteur Perl de Divinum Officium (« Rubrics 1960
    - 1960 »), par périmètre (ordinaire de la messe, prières communes de l'office, psautier, martyrologe,
    propres et communs, appendice) ; écarts classés dans `classifications.json` ; `-- --check` pour la CI ;
  « … is missing! » (`reported-missing-by-reference`) séparé des renvois « @ » non résolus ;
  - nombres attendus versionnés, `tools/reference/expected-counts.json` : `-- --check` échoue si un
    nombre change, `-- --update-expected-counts` le réécrit ; sous-compte « identiques sous
    condition », nombre de textes de Vigilia par statut (`vigiliaTextCounts` : un texte retiré d'une
    clé que Divinum Officium ne rend pas échoue aussi), et liste des textes non comparés avec la marque
    ⟦manquant (texte → statut : un échange entre deux textes échoue aussi) ; code 2 si la sortie de Perl est vide, incomplète, ou si un
    diagnostic de Perl ne vaut pas 0 ;
  - `npm run contenu:non-regression` : deux bases comparées texte par texte, schéma 0 ou 1.
- CI : étape `npm run contenu:comparer -- --check` à la fin du job « Contenu ».
- Dossiers publics : `web/cgi-bin/horas/` et `web/cgi-bin/missa/` (code Perl, MIT).
- ADR 0007 : schéma définitif, renommage, tri, outil de comparaison.

### Modifié

- Code et données en anglais (ADR 0007, section 1). Restent en français : scripts npm imposés,
  `--prive`, valeurs de statut, marque `⟦manquant …⟧`, messages.
  - `liturgy-engine` : `vero` → `evaluateCondition`, `traiterLignes` → `processConditionalLines`, etc. ;
  - `content-builder` : `textes.ts` → `divinum-officium-corpus.ts`, `import.ts` →
    `build-content-database.ts` et `content-database-builder.ts`, `verifier-droits.ts` →
    `verify-rights.ts`, `test-contenu/` → `test-content/` ;
  - fiches et manifeste : `nom` → `name`, `statut` → `rightsStatus`, etc. ; `actifs.json` →
    `assets.json` ; `do-francais.json` → `do-french.json` ;
  - `content-reader` : interface au schéma version 1 (`readMetadata`, `readTextProvenance`).
- Base publique : **36 661** textes latins au lieu de 36 982 ; les 321 en moins s'expliquent exactement
  par les exclusions. 200 textes dépendant du jour au lieu de 205 (304 après les renvois gardés, plus
  bas). Calendrier inchangé (336 lignes, 280 valeurs de `month_day`, dont `01-00`, fête sans date fixe,
  désormais documentée). Base privée : 19 730 textes français au lieu de 19 891.
- Section `texte` (fichier sans en-tête) renommée `__preamble`, nom de Divinum Officium (211 sections).
- Les `id` de `texts` suivent un tri des chemins avec « / », le même sous Windows et Linux.
- Substitutions des renvois (`@Fichier:Section:s/…/…/`) : sémantique de Perl (saut de ligne final,
  `$` et `^`, `\w` Unicode, `\l`, `\U`, `\E`). 7 écarts avec Divinum Officium corrigés, 66 textes latins
  changés (11 dans leur contenu, 55 par des espaces de fin de ligne).
- **Renvois gardés** (relecture du 4 décembre) : un texte garde son renvoi non développé
  (`@Fichier:Section[:substitutions]`) et devient dépendant du jour si sa section a des lignes
  conditionnelles, si la cible a plusieurs variantes, une variante conditionnelle ou des lignes
  conditionnelles, ou si le commun pascal de l'office change la cible. Avant, la première variante était
  prise, le commun pascal ignoré, et les renvois développés avant les conditions. 169 textes latins
  changés, 284 dépendant du jour au lieu de 200.
- **Seconde relecture des renvois gardés** (4 décembre) :
  - une cible hors des dossiers lus (`SanctiM/`), fixe et d'une seule ligne, est développée comme en
    phase 0 : `horas/Sancti/01-06 [Ant Matutinum]` retrouve l'antienne que Divinum Officium rend en
    1960. Les 12 renvois de plusieurs lignes (`Tempora/Nat07` à `Nat12 [Responsory2]`) restent gardés ;
  - un renvoi d'une section `Commemoratio…` vers `Octava` ou `Commemoratio`, que `getrefs` résout à
    l'affichage, est gardé sans la marque `⟦manquant` : 8 textes de `Tempora/Bavaria/Passaviensis` ;
  - les renvois écrits après une condition (`(feria 2) @:Feria2 Ant 2`) restent non ancrés, comme chez
    Divinum Officium, et `test:contenu` contrôle leurs cibles ;
  - face à la base d'avant : 9 textes latins changés, aucun français. Au total, face à la base d'avant
    les renvois gardés : 176. 292 dépendant du jour ; 11 textes latins avec la marque `⟦manquant` au
    lieu de 19 ; empreinte `sha256:597321c5…`.
- **Relecture des corrections** (4 décembre) : dans une section `Commemoratio…` de l'office, un renvoi
  vers un objet `…Oratio…` (ni « commemoratio » ni « octava ») d'un fichier existant est gardé sans
  marque, car `getrefs` y écrit à l'affichage antienne, verset, `$Oremus` et oraison
  (`orationes.pl`, l. 1026-1135) ; la construction n'en gardait que l'oraison. 12 textes latins changés
  (`Tempora/Epi1-0`, `Pasc3-0`, `Quad5-5Feria`…), 8 français ; 304 dépendant du jour ; empreinte
  `sha256:1f7470f6…`. Face à la base d'avant les renvois gardés : 188 textes latins changés.
- **Seconde relecture des corrections** (4 décembre), sans texte changé (empreintes inchangées) : une
  cible hors de la base faite d'une ligne vide pour Perl (« _ » seul) reste gardée, car elle arrêterait
  un bloc « versus » ou « omittitur » (`BLANK_LINE_PATTERN`, exporté par `@vigilia/liturgy-engine`) ;
  un renvoi relatif `@:Oratio` ou `@:Octava` d'une section `Commemoratio…` est traité comme
  `@Fichier:…`, car `setupstring` l'ancre avant `getrefs`.
- Git introuvable dans le PATH : le message dit d'installer Git, et non plus de supprimer la copie de
  Divinum Officium.
- Fonctions découpées sous 40 lignes (`buildContentDatabase`, `compareContentDatabases`,
  `processConditionalLines`, `translatePerlPattern`, `renderFidelityMarkdown`, `compare`…), sans
  changement de sortie ; `describeError` et `describeRepositoryPath` partagés ; limites nommées dans
  `tools/reference`.
- `do-latin.json` : note mise à jour (ADR 0006 acceptée, option A), champ `digitalFile`.
- CI : identifiants de job `quality` et `content` ; noms affichés inchangés.
- Spécification, section 10 : renvoie à `docs/reflexions-initiales.md` et aux paquets.
- Spécification, section 2 (hors du périmètre prévu par l'ADR 0007, écart déclaré dans sa section
  « Application ») : colonne « Emplacement actuel » renommée « Emplacement en fin de phase 0 », et
  renvoi à l'ADR 0007, section 1.2, pour les nouveaux noms.
- Documentation : `docs/` (modèle de données, architecture, sources et droits, fidélité, calendrier),
  README, `CLAUDE.md`, `THIRD_PARTY_LICENSES.md` (règle de `getrefs`, `orationes.pl`).

### Supprimé

- Schéma de la phase 0 (tables `textes`, `calendrier`, noms français) : une base de la phase 0 est
  refusée par `verifier-droits` et doit être reconstruite.
- Champs français des fiches et du manifeste (`nom`, `auteurs`, `lien`, `statut`, `preuve`,
  `relecture`, `actifs`, `chemin`, `origine`…).
- Scripts npm internes `sources` et `construire` de `@vigilia/content-builder` (remplacés par
  `contenu:sources` et `contenu:construire`).

## [phase-0] — 2026-12-03

Phase 0 : fondations.

### Ajouté

- Monorepo npm workspaces : `packages/*` et `apps/*`, Node 22.13 ou plus.
- Outils communs : TypeScript 6.0 (`tsconfig.base.json`, `nodenext`, `strict`), ESLint 9 en configuration
  « flat », Prettier 3.10.2, Vitest 5, zod 4.
- Scripts racine : `typecheck`, `lint`, `format`, `format:check`, `test`, `test:contenu`,
  `verifier-droits`, `contenu:sources`, `contenu:construire`.
- `@vigilia/liturgy-engine` : conditions de rubriques reprises du prototype (`vero`, `traiterLignes`).
- `@vigilia/content-schema` : statuts de droits en liste blanche, fiches de sources et manifeste des
  actifs validés par zod, schéma SQLite.
- `@vigilia/content-builder` :
  - récupération de Divinum Officium au commit épinglé `12159e71` (`contenu:sources`) : copie
    superficielle, partielle et sparse, dossiers publics seulement ; `-- --prive` ajoute le français ;
    refus d'une copie à un autre commit ou modifiée à la main ;
  - construction de la base publique et de la base privée (`contenu:construire`) ;
  - contrôle des droits (`verifier-droits`) : fiches ; médias et fichiers binaires déclarés, avec statut
    publiable et SHA-256 vérifié ; aucune base (nom ou en-tête SQLite) ni dossier privé versionnable ;
    seules les fiches sous `content/` ; contenu de la base publique ; licences des dépendances npm.
- `@vigilia/content-reader` et `@vigilia/liturgy-cli` : squelettes documentés.
- Fiches `content/sources/do-latin.json`, `do-francais.json` et manifeste `actifs.json`.
- App `apps/mobile` : Expo SDK 58 et Expo Router, un écran vide, thèmes clair et sombre du système,
  permissions Android inutiles bloquées, sauvegarde Android coupée (`allowBackup: false`).
  `react-dom`, `react-native-gesture-handler`, `react-native-reanimated` et `react-native-worklets`
  déclarés aux versions du SDK, attendus par `expo-router` (sinon un second React est installé).
- Emplacement `apps/website` pour le site Astro.
- CI GitHub Actions : jobs « Qualité » et « Contenu ». Actions épinglées par empreinte de commit,
  `npm audit --omit=dev --audit-level=high`, refus du français de Divinum Officium, Node 22.14.0
  (`.nvmrc`).
- `scripts/setup-windows.ps1` : vérification de l'environnement Windows, sans rien installer. Exige
  Android Studio avec un AVD, ou un téléphone autorisé.
- Licence MPL-2.0 et `THIRD_PARTY_LICENSES.md` (licences des composants tiers).
- `.gitignore` : bases SQLite sous toutes leurs extensions, secrets (`*.key`, `*.pem`,
  `credentials.json`, `.npmrc`).
- Documentation : `README.md`, `CLAUDE.md`, `docs/` et six décisions (ADR 0001 à 0006).

### Modifié

- Le prototype `socle-liturgique/` est repris dans les paquets. Mêmes chiffres : 36 982 textes latins,
  205 dépendant du jour, 280 jours au calendrier ; 19 891 textes français dans la base privée seulement.
- Les sources de textes passent d'une liste en dur à des fiches JSON.
- Les tests du prototype passent à Vitest.
- Bases générées déplacées : `content/build/public.sqlite` et `content/private/prive.sqlite`, ignorées
  par Git.
- `socle-liturgique/REFLEXIONS.md` devient `docs/reflexions-initiales.md`.

### Supprimé

- Le dossier `socle-liturgique/`, son `package.json` et son dossier `donnees/`.
