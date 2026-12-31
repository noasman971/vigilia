# Parcours utilisateur

État au 28 décembre 2026 : le propriétaire a choisi, écran par écran, entre la maquette D et la version de Nadleycode
([ADR 0016](decisions/0016-le-melange-des-deux-versions.md), qui fait foi ; avant lui, [0014](decisions/0014-design-de-la-maquette-d.md)
et [0015](decisions/0015-maquette-finale.md)). La maquette D a été essayée sur son téléphone. Aucun autre usage n'a été observé : les
besoins ci-dessous sont des **hypothèses**, à vérifier pendant la bêta.

« Si l'app l'a » : ce texte vient de la bibliothèque, dont rien n'est dans le dépôt. Sans lui, l'app montre celui de la base publique, en
latin ; s'il n'y en a pas, l'élément ne paraît pas.

## Objectif

**Ouvrir l'app et prier en moins de deux gestes** : au plus un geste entre l'app ouverte et le premier mot de la
prière, dans une église sombre, d'une main, pour quelqu'un qui ne connaît pas le latin ou qui voit mal.

Un geste est une touche, un glissement ou un pincement. Déverrouiller, ouvrir l'app et faire défiler en priant ne
comptent pas.

## Navigation

Cinq onglets, avec icône **et** nom : **Accueil · Bible · Découvrir · Messe · Moi**.

- L'**office** et les **prières** n'ont pas d'onglet. Ils s'ouvrent depuis Accueil et Découvrir. La barre du bas reste là, et
  Découvrir y est allumé.
- Le **calendrier** est une carte de l'accueil, d'une semaine ; « Voir le mois » la déplie sur place. En grand, il s'ouvre en touchant
  la date de l'accueil ou celle de l'office, par « Changer de date » dans la messe, et depuis « Grandes fêtes ».
- Les **réglages** : bouton en haut de l'accueil et de Moi. Ceux de la lecture, au même dessin : en bas du texte, dans la barre de
  lecture ; en haut de la page d'une prière. Le chapelet n'en a pas.
- La **recherche** : en haut de Découvrir.
- **« Retour »** est en haut à gauche ; à droite dans l'office, en bas dans le calendrier. Il ramène à l'écran d'avant, ou à
  l'accueil s'il n'y en a pas.
- En lecture, les barres s'effacent en descendant et reviennent en remontant, ou d'une touche. Avec un lecteur
  d'écran, jamais.
- Quand le texte est grand, les onglets passent sur deux rangées : aucun nom n'est coupé.
- Écarté : un menu caché (un geste de plus à chaque prière).

**La barre de lecture**, une pastille au-dessus des onglets, dans la messe et dans une heure : une flèche vers le passage précédent, le
lieu lu avec l'attitude du moment et ce qui suit (« Kyrie », « Debout, puis Gloria »), une flèche vers le passage suivant, les réglages
de lecture. L'attitude ne se dit que si l'app a les gestes de la messe. Toucher le lieu ouvre la liste des parties. Dans la messe,
toucher l'onglet Messe déjà allumé l'ouvre aussi.

## L'accueil

De haut en bas :

1. **La gravure du moment** (matin, midi, soir, nuit), à la couleur du jour. « Bonjour, [prénom] », et les boutons « Église » et
   « Réglages ».
2. **Le jour** : la date entière, année comprise, la couleur, la classe, et le titre latin ; dessous, le nom français de la fête, si
   l'app l'a. Toucher la date ouvre le calendrier.
3. **Deux boutons pour prier** : la prière du moment, et la messe du jour. Le matin, la prière du matin ; à midi, l'angélus
   (*Regina cæli* au temps pascal), ou l'heure de l'office si l'app n'a pas son texte ; le soir et la nuit, la prière du soir.
4. **Quatre tuiles** : Messe, Chapelet, l'heure de l'office du moment, et une quatrième. C'est *Regina cæli* au temps pascal, sauf à
   midi, où le premier bouton y mène déjà ; sinon l'examen, si l'app l'a ; sinon Prières.
5. **Le calendrier**, une semaine ou un mois. Chaque jour est posé sur sa couleur. Toucher un jour montre sa fête, sa classe, ses
   mémoires, et « Lire la messe ». Toute la page passe à ce jour ; « Aujourd'hui » y ramène. « Grandes fêtes » ouvre les douze mois.
6. **Une phrase de l'évangile du jour**, et « Lire l'évangile du jour ». C'est celle que la bibliothèque a choisie pour ce jour, si
   elle est de l'évangile de la messe montrée ; sinon le premier verset de cet évangile, entier, dans une Bible française : celle que
   lit la personne, si elle a ce passage. La Bible est nommée. Sans Bible française qui ait ce passage, rien ne se montre.
7. **« Aujourd'hui »**, ou la date du jour choisi : la messe, l'évangile, la fête ou le saint du jour, et la lectio divina. Puis « Parole
   d'un Père », la citation du jour, qui ouvre son livre et se partage ; rien sans la base des livres. Puis « Le
   matin » ou « Le soir », avec leurs prières, et le lendemain. Rien n'y dit ce qui a été coché à l'examen. La lectio divina ne se
   montre qu'aujourd'hui : elle suit la personne, pas le jour choisi.

Les premiers mots de l'introït ne sont plus à l'accueil.

## Chemins

| Besoin | Chemin | Gestes |
|---|---|---|
| Suivre la messe du jour | Onglet Messe, ou l'accueil | 1 |
| Dire l'heure de l'office du moment | Accueil, sa tuile | 1 |
| Dire une autre heure du jour | Accueil, l'heure du moment, puis l'heure voulue dans la grille | 2 |
| Passer à une autre heure | La grille des huit heures, en haut de la page | 1 |
| Dire Complies passé minuit, quand on ne les a pas commencées | Accueil, « Matines », puis « Complies d'hier » sous la grille (jusqu'à 3 h) | 2 |
| Dire la prière du matin ou du soir | Accueil, le premier bouton, à son heure | 1 |
| Dire le chapelet | Accueil, « Chapelet » : il s'ouvre aux mystères du jour | 1 |
| Lire l'évangile du jour | Accueil, « L'évangile du jour » | 1 |
| Lire la Bible | Onglet Bible : le dernier chapitre lu | 1 |
| Faire sa lectio du jour | Accueil, « Lectio divina », puis « Commencer » ou « Reprendre » | 2 |
| Préparer sa confession | Découvrir, « Confession », puis « Examen de conscience » ; ou la tuile « Examen » de l'accueil | 3 ; 1 |
| Savoir où se confesser | Découvrir, « Confession » : l'église la plus proche | 2 |
| Reprendre après une interruption | Ouverte par son icône, l'app rouvre la messe du jour, l'heure de l'office ou le chapelet, au même endroit, si on l'a quitté depuis moins de trois heures ; une heure lue jusqu'au bout ne se rouvre pas | 0 |
| Savoir la fête, la classe, la couleur | Accueil | 0 |
| Savoir les mémoires et le nombre de messes | Accueil, sous le calendrier | 0, en descendant |
| Passer en thème Église | Bouton en haut de l'accueil ; le même bouton ramène au thème d'avant | 1 |
| Le même, en priant | Les réglages de lecture, « Église » | 2 |
| Aller à une partie | Le lieu lu, au milieu de la barre, puis la partie | 2 |
| Voir d'où vient un texte | Garder le doigt sur le titre de sa partie ; pour une prière seule, « Source », après elle | 1 |
| Savoir le temps liturgique (Avent, Carême…) | Accueil, au-dessus du calendrier ; plus long dans Découvrir | 0 |
| Préparer un autre jour | Accueil, le jour dans le calendrier, « Lire la messe » | 2 |
| Trouver une grande fête | Découvrir, « Grandes fêtes » : douze mois | 2 |
| Choisir une autre messe du jour (Noël) | Messe, puis son nom | 2 |
| Garder une prière sous la main | Le cœur, en haut de sa page ; elle se retrouve dans Moi | 1 |
| Chercher un texte ou une fête | Découvrir, « Une prière, un livre, un saint » ; le clavier est déjà ouvert | 2, puis écrire |
| Ouvrir la messe où ce texte se dit | Le résultat | 1 de plus |

## Ce que la messe dit d'elle-même

En tête, un feuillet : la gravure de la fête, son titre latin, la date, la couleur, la classe, Gloria et Credo. Dessous, les mémoires, la
préface et « Changer de date ».

La page explique ce qui change ce jour-là, en français, à sa place. Elle ne le déduit que du texte composé.

- **Une partie omise** : « Pas de Gloria aujourd'hui. » pour la première messe du jour ; « à cette messe » pour toute
  autre. « Pas de psaume 42 ici. », « Pas de Gloria Patri ici. » : la prière peut se dire ailleurs dans la même messe.
- **Un Gloria déplacé** (mercredi et samedi des Quatre-Temps de la Pentecôte) : « Le Gloria se dit plus loin, avant la
  dernière collecte. »
- **Les signes** : une légende en tête nomme ceux de la page, et eux seuls. Dans la Passion, une autre explique les voix.
- **Un texte absent** : « Ce passage manque dans nos textes. Prenez votre missel pour celui-ci. » Une partie
  vide le dit aussi, sous son titre : elle ne disparaît jamais sans un mot. Une partie qui n'a que des rubriques s'efface si
  on les masque : rien n'y manque.

## L'évangile du jour

Une page à part, depuis l'accueil : une gravure, la date, le nom latin de la fête, puis le texte. En latin ; en français aussi, si l'app
l'a, et la langue se choisit alors sur la page. Le français vient du missel, si l'app l'a ; sinon d'une Bible, qui est nommée. « Voir
dans la Bible » ouvre le même passage ; un bouton mène à la messe. À Noël, on choisit la messe.

## Reprendre la messe

- L'app va droit à la messe : l'accueil ne paraît pas. Un lien vers un autre écran garde son écran.
- Une seule place est gardée, celle de la messe du jour. Regarder la messe d'un autre jour ne l'efface pas. La messe de
  demain peut aussi en garder une, si aucune place du jour n'attend : c'est la messe de minuit.
- Mettre « Reprendre là où j'étais » sur « Non » oublie la place tout de suite.
- Sans place à reprendre, une longue messe montre d'abord son début ; le reste suit tout seul.
- Tourner le téléphone garde la ligne sous les yeux, à la messe comme à l'office, même au fil de plusieurs tours.

## Office : une heure du jour

La page de l'office ouvre une heure, pas une liste : le premier mot de la prière est à une touche de l'accueil. Sous la
gravure, les huit heures du jour, et toutes s'ouvrent. Pas essayé avec un lecteur d'écran. Les phrases entre guillemets sont à
valider.

- **Ce que dit la tête** : la date, toujours ; le nom latin de l'heure ; l'office qu'elle dit. Son titre est celui que
  l'accueil montre à ce jour. Sa couleur ne se lit plus en mots : elle ne reste que dans l'encre de la gravure.
- **Quel office, le soir** : la veille d'une fête ou d'un dimanche, l'heure est déjà du lendemain. La tête l'écrit : à Vêpres,
  « Premières Vêpres du vendredi 25 décembre » ; à Complies, « Office du vendredi 25 décembre ». Le soir du jour même,
  « Secondes Vêpres », si cet office a eu ses premières la veille, dites ou rappelées en mémoire. Sinon la tête ne dit rien
  de plus : une férie, une fête qui n'a que ses Vêpres du jour, Pâques, ou un dimanche dont la veille au soir ne fait pas même
  mémoire (après la fête du 13 janvier, par exemple). Tout vient de l'office que rend le moteur pour les deux soirs.
- **Le titre des parties** : un nom français de l'app, et dessous l'étiquette latine de nos textes, quand elle existe. Ces noms
  sont **à valider par le propriétaire** (`apps/mobile/src/screens/office/hour-part-names.ts`).
- **La feuille des parties** : à Matines, un nocturne par ligne, avec ses psaumes et ses leçons dessous. Les flèches suivent
  l'ordre de la feuille.
- **Une autre heure** : par la grille. Le jour reste celui de l'heure lue. L'app ne passe jamais seule au lendemain.
- **Le Petit Office de la Sainte Vierge** : un second livre, choisi au-dessus des heures (« Office du jour », « Petit Office »). Même
  heure, même jour ; sa tête ne dit que son nom. Adresse : `/office?livre=vierge`. Un jour ou une heure demandés sans livre sont
  de l'office du jour. La place gardée est celle d'un seul livre : elle ne se reprend pas dans l'autre.
- **Ce que l'heure dit d'elle-même** : une partie omise se dit à sa place (« Pas d'hymne ce jour-là. », « Pas de Gloria
  Patri ici. »), et la feuille des parties la garde, sans y mener. Un texte absent se dit comme à la messe.
- **« Maintenant »** : l'heure du téléphone désigne une heure de l'office. C'est elle qui s'ouvre d'elle-même, que l'accueil
  nomme, et que la grille dit « maintenant ». La table est plus bas.
- **Reprendre** : une seule place, celle d'aujourd'hui ou de la veille, pendant trois heures. Elle passe devant l'heure du
  moment. L'office d'un autre jour, seulement consulté, ne la prend pas ; une heure ouverte par la grille sans être lue non
  plus : une touche à côté ne fait rien perdre. L'app rouvre ce qu'on a lu en dernier : la messe, l'office ou le chapelet.
- **Une heure finie ne se reprend pas** : dès que sa dernière ligne est à l'écran, au-dessus de la barre, sa place
  s'oublie. L'app rouverte propose alors l'heure du moment. Rien ne garde quelle heure a été dite ;
  le jour, lui, allume « Votre cierge » dans Moi, dès que l'heure s'ouvre. Remonter dans la page redonne une place. Tant que l'app reste ouverte, la page ne change pas d'elle-même.
- **D'où vient un texte** : garder le doigt sur le titre de la partie, comme à la messe. Le lecteur d'écran a l'action « Voir la
  source ».
- La date ouvre le calendrier. Le calendrier ne mène encore qu'à la messe d'un jour.

**L'heure du moment**, à l'horloge du téléphone. Une commodité d'affichage, pas une règle liturgique : chaque heure
s'ouvre à tout moment. **À valider par le propriétaire.**

| De | À | Heure |
|---|---|---|
| 0 h | 6 h | Matines |
| 6 h | 7 h | Laudes |
| 7 h | 9 h | Prime |
| 9 h | 12 h | Tierce |
| 12 h | 15 h | Sexte |
| 15 h | 17 h | None |
| 17 h | 19 h | Vêpres |
| 19 h | minuit | Complies |

L'accueil nomme l'heure du moment, même si une autre attend d'être reprise. Seule exception, de minuit à 3 h : l'heure
de la veille qu'on n'a pas finie.

**Passé minuit.** Règle : *une heure ouverte garde son jour, et la date est toujours écrite.* Ce n'est pas une règle
liturgique : l'app ne dit pas jusqu'à quand Complies se disent.

- Minuit ne change rien sous les yeux. La page reste celle de la veille tant qu'on y est, ou qu'on y revient avant trois
  heures.
- Rouverte à 0 h 30, l'app reprend les Complies commencées la veille et pas finies, à la même ligne. La tuile « Complies » de
  l'accueil y ramène aussi.
- Sans rien à reprendre, l'office s'ouvre au jour du téléphone, donc à Matines. De minuit à 3 h, une ligne sous la grille
  propose la veille : la même heure, ou, depuis Matines, « Complies d'hier, mercredi 23 décembre ». Sur un autre jour que
  celui du téléphone, une ligne ramène à aujourd'hui, à la même heure ; mais la nuit, les Complies d'hier mènent aux
  « Matines d'aujourd'hui », qui les suivent.

Écartés :

| Quoi | Pourquoi |
|---|---|
| Le jour du téléphone, sans exception | Qui a commencé Complies à 23 h 50 les perdrait à minuit |
| Un jour qui change à 3 h ou 4 h pour tous | L'app semblerait dire à quel jour appartient une heure. Et des Matines dites à minuit seraient de la veille |
| Demander le jour à l'ouverture | Une question avant chaque prière, pour un cas rare |

## Premier lancement : installer les textes

Les textes sont livrés avec l'app (environ 19 Mo). Le téléphone doit les copier une fois, sans réseau, avant le premier
écran. La copie recommence quand une nouvelle version de l'app apporte d'autres textes.

1. **Pendant la copie** : la lampe descend le long du fil. Le pourcentage et les mégaoctets sont les vrais. Aucun chiffre
   n'est estimé : sans mesure, l'écran n'en montre pas.
2. **Contrôle** : la copie n'entre en service que si son empreinte (MD5) est celle des textes de l'app. Une coupure ne
   laisse rien d'à moitié fait : l'app recommence au lancement suivant.
3. **Ensuite** : l'app s'ouvre sur l'accueil. Aux lancements suivants, cet écran n'apparaît plus.
4. **La bibliothèque** (Bibles, textes français, églises) s'installe après, pendant qu'on prie déjà. L'onglet Bible montre où elle en
   est, et le psautier latin se lit en attendant. Si elle manque, le reste de l'app marche, avec le même dessin.

Il faut environ 30 Mo libres, et 160 pour la bibliothèque. S'il en manque, l'écran dit combien en libérer. « Réessayer » est
toujours là. Pour une autre panne, « Voir le détail » ouvre un texte technique, à copier ou à partager soi-même. Il ne dit rien
de la prière, et rien ne part seul.

Si de **nouveaux** textes ne s'installent pas, les anciens restent en service. L'accueil, la page de la messe et celle de
l'office le disent, avec « Réessayer » et « Voir le détail ».

## Rechercher

Depuis Découvrir, « Chercher ». D'abord ce que l'app contient, par son nom : une prière, un chapelet, une heure, un saint, un livre
de la Bible. Dessous, « Dans la messe, en latin » : les textes de la messe qui ont ces mots, s'il y en a. Un écran que l'app n'a pas,
faute de ses textes, ne se propose pas. La Bible a sa propre recherche, dans son onglet. « Livres » donne les titres trouvés dans les
livres à lire, puis « Chercher ce mot dans les livres ». Ce qui suit vaut pour les textes de la messe.

- **Ce qu'on écrit** : un mot, un titre de fête ou une référence (« Luc 1, 26 »). Deux lettres au moins. Les accents ne
  comptent pas, ni « j » pour « i », ni « ae » pour « æ ». Le dernier mot peut être incomplet.
- **Où** : le champ est en haut, sous le titre.
- **Rien d'écrit** : « Pour commencer » propose ce qu'on ouvre le plus.
- **Ce qu'on lit** : le titre de la fête, la partie de la messe, la couleur, un extrait avec les mots trouvés, et le
  prochain jour où ce texte se dit. « mémoire » ou « commun » précise pourquoi il se dit ce jour-là.
- **Les prières de l'ordinaire** (« Unde et memores », « Munda cor meum ») portent le nom de leur partie et le mot
  « ordinaire ». L'app les cherche dans quelques messes, qui disent ensemble tout l'ordinaire de l'année : celle
  d'aujourd'hui, celle du prochain dimanche, un jour proche qui a le Gloria si ce dimanche ne l'a pas (Avent, de la
  Septuagésime à Pâques), les prochains Défunts, Pâques et le Jeudi saint. Une même prière ne sort qu'une fois, avec la
  première de ces messes qui la dit. Les rubriques en rouge ne se cherchent pas : ce ne sont pas des prières, « sacerdos »
  ou « altare » y reviennent sans cesse, et un réglage peut les cacher.
- **Où cela mène** : à la messe de ce jour. Une prière de l'ordinaire ouvre la messe à sa ligne, et le lecteur d'écran y
  va ; un propre l'ouvre en haut. Si une autre place attendait d'être reprise, « Revenir à » y ramène, comme après un saut
  dans la page. Un jour à plusieurs messes (Noël), une prière qu'elles ont toutes s'ouvre dans celle qu'on suivait, sinon
  dans celle que l'app montre d'abord. La recherche se ferme alors : on ne revient pas aux résultats. Un texte sans messe dans
  l'année qui vient le dit, et n'ouvre rien.
- **L'ordre** : d'abord les textes qui se disent dans l'année, et les prières communes. Parmi eux : les titres, puis les
  mots dans l'ordre écrit, puis les mots dans le désordre. À chacun de ces deux derniers rangs, l'ordinaire passe avant les
  autres textes, et une prière qui commence par les mots cherchés passe avant celle qui les contient. Quarante résultats au
  plus ; au-delà, l'app propose d'ajouter un mot.
- **Ce qui est gardé** : rien. Ni la recherche, ni un historique.

L'index se construit sur le téléphone, une fois par version des textes, après le premier affichage. On peut écrire
avant qu'il soit prêt.

## Bible

- L'onglet ouvre le dernier chapitre lu ; la première fois, le premier chapitre de S. Jean.
- **Changer de passage** : le nom du chapitre, en haut, ouvre les livres et leurs chapitres. En bas de page, le chapitre d'avant et
  celui d'après.
- **« Lu à la messe » et « Chez les Pères »**, au bas d'un chapitre : les messes qui le lisent, avec leur prochain jour, et les livres qui le citent. Rien à montrer,
  rien d'affiché ([livres.md](livres.md), « Renvois »).
- **Changer de Bible** : son nom, en haut, à côté du chapitre. On peut en lire deux ensemble : chaque verset, puis le même dans l'autre.
- **Introduction du livre** : un mot sous le titre du chapitre, quand un commentateur en a écrit une.
- **Commentaires** : une petite icône rouge suit le dernier verset de chaque passage commenté. La toucher ouvre la feuille : la
  référence, les versets, puis le commentaire. De là, on passe au passage commenté d'avant ou d'après sans fermer.
  - Dans les quatre évangiles, elle porte le nombre de citations et ouvre la **Chaîne d'or** de S. Thomas d'Aquin (*Catena aurea*) : une
    carte par citation, avec le nom du Père et son ouvrage s'il est connu. Un alinéa que le livre ne signe pas reste sans nom, sauf
    s'il suit une phrase coupée : il est alors la suite de la même carte.
  - Les Pères commentent souvent plusieurs versets ensemble : la feuille le dit, et chacun de ces versets y mène, une fois choisi, par
    « Commentaire ».
  - Un autre commentateur se choisit en haut de la feuille. Dans un évangile, pour cette fois seulement ; ailleurs, l'app le retient.
  - Chaque commentaire suit les numéros de sa propre Bible. Dans une Bible numérotée autrement, l'app cherche le chapitre qui répond
    verset à verset : le psaume 23 de l'hébreu montre le commentaire du psaume 22. Quand rien n'est sûr, il n'y a ni icône ni sommaire.
  - Les options de lecture, en haut, cachent ou remontrent les icônes. Le commentateur choisi et l'introduction du livre restent.
- **Toucher un verset** le choisit : cinq couleurs de surlignage, une note, un partage. Le signet garde un chapitre. Un verset
  partagé, en texte ou en image, dit sa référence, sa Bible, et la mention que porte la fiche de cette Bible.
- **Une note** commencée se garde quand on quitte la page ; vidée, l'ancienne reste, et seul « Supprimer » l'ôte. Dans le texte, une
  plume marque la note du lecteur, la bulle un commentaire.
- **À 3 000 marques**, l'app refuse la suivante et le dit ; elle n'en ôte jamais une ancienne.
- **« Mes versets »** réunit surlignages, signets et notes, de la Bible ou des livres (un choix en haut). Ils restent sur le téléphone, et entrent dans la sauvegarde.
- Quelles Bibles : celles que l'app contient. Leurs droits : [ADR 0011](decisions/0011-choix-de-la-bible-francaise.md).

## Livres

Règles et format : [livres.md](livres.md).

- **La liste** dit le titre, l'auteur et le traducteur. On y va par « Découvrir ».
- **La table** d'un livre : « Commencer la lecture », ou « Reprendre la lecture » et le nom du chapitre où l'on en est. Ses parties se
  déplient ; celle qu'on lit est ouverte, et « Vous en êtes là » y marque le chapitre.
- **La lecture** : un chapitre par page, à la taille de texte de l'app, réglable sans quitter la page. En bas, le chapitre suivant, puis le
  précédent. « Retour » ramène à la table.
- **Chercher** : en haut de la liste et des « Pères de l'Église », ou par la loupe d'un livre, qui ne cherche que dans ce livre et propose « Tous les
  livres ». Chaque résultat dit le livre, le chapitre et l'extrait ; il ouvre le passage, mot marqué. « Retour » ramène à la liste.
- **On reprend à la même ligne**, app fermée ou non, sans limite de temps : un livre se lit en plusieurs mois. « Reprendre là où j'étais »,
  dans les réglages, l'arrête.
- **Toucher une phrase** la choisit, comme un verset : cinq couleurs, une note, copier, partager avec l'auteur, le titre, le chapitre et le traducteur. Le signet,
  en haut, garde le chapitre. Tout se retrouve dans « Mes versets », côté « Livres ».
- **« À propos de ce livre »**, au bout de la table : édition, licence, source, ce qui n'y est pas.

## Écouter

« Écouter », un haut-parleur en haut de la page : un chapitre de livre ou de la Bible, l'évangile du jour, la lectio (lire et méditer), une prière en français.
Règles et limites : [ecoute.md](ecoute.md).

- **Les commandes** sont au bas de la page : vitesse, phrase d'avant, pause ou reprise, phrase d'après, arrêt. La vitesse ouvre une feuille, avec « S'arrêter à
  la fin du chapitre ».
- **La phrase lue** est sur un fond plus foncé, et la page la suit. Un doigt qui fait défiler la page l'en délivre, jusqu'à la prochaine commande.
- Dans un livre et dans la Bible, la lecture part de ce qui est à l'écran, et le chapitre suivant s'enchaîne.
- Quitter la page arrête la voix. Un appel, une autre app ou l'écran verrouillé la mettent en pause.
- Sans voix française dans le téléphone, l'app dit comment en installer une. Le latin n'a de bouton que si le téléphone a une voix latine.

## Lectio divina

Si l'app a une Bible en français. Une lecture de la Bible en 260 jours, sans date : « Rien ne presse ». Un jour manqué ne se dit pas.

- **Le plan** est celui de la bibliothèque, s'il est entier et si la Bible lue a tous ses passages. Sinon l'app calcule le sien : un
  chapitre du Nouveau Testament par jour, l'Ancien Testament à côté.
- **Quatre temps**, l'un après l'autre : lire (l'Ancien Testament, puis le Nouveau ; toucher un verset le garde), méditer (des questions,
  et une note), prier, contempler (un silence de 3, 5 ou 10 minutes).
- **« Terminer »** : la note va dans le cahier, les versets gardés dans « Mes versets », et le jour est lu.
- « Continuer d'ici » reprend le plan à un autre jour.

## Confession

Depuis Découvrir, Moi (le cahier et le rappel) et la tuile « Examen ».

- **L'examen de conscience**, si l'app l'a : des questions à cocher, chacune avec sa gravité et un nombre. On peut écrire une faute à
  soi. « Ma liste » les réunit, les graves d'abord.
- **« Je me suis confessé »** demande confirmation, puis efface les fautes pour de bon. Il ne reste que la date.
- **« Se confesser pas à pas »** suit le déroulement.
- **Mon cahier** : résolutions, conseils reçus, pénitences, notes. 500 au plus ; plein, l'écran le dit et n'ôte rien. Supprimer une
  note demande confirmation.
- **Le rappel** : éteint au départ. Rythme, jour et heure au choix. Sur l'écran verrouillé, il est **discret** au départ : « Le moment que
  vous avez choisi ». **Précis**, il nomme la confession, et l'église la plus proche si un lieu a été choisi. L'écran montre d'avance
  ce que le téléphone affichera.

L'examen, le cahier et la date de la dernière confession vont dans un coffre chiffré ([vie-privee.md](vie-privee.md)). Android ne l'a pas
encore : quand on ouvre l'examen ou le cahier, l'app dit qu'ils ne sont pas chiffrés. Pas encore de verrou.

## Où se confesser

Si l'app a les églises. Règles et sources : [eglises.md](eglises.md).

- À la première ouverture, le téléphone demande si l'app peut lire la position. L'écran le dit : elle ne quitte pas ce téléphone. Après un
  refus, l'app ne la redemande pas d'elle-même : « Autour de moi », ou une ville, écrite à la main.
- **L'église la plus proche où l'on confesse bientôt** vient d'abord. Si une autre est plus proche, elle est dite dans la même carte,
  sous les boutons, avec son heure ou « Heures de confession à demander sur place ». Puis les autres, pour un jour au choix.
- **Toutes les églises de Confessio**, même sans horaire connu. « Confession : » précède chaque heure de la liste, et la date du relevé
  est écrite.
- **Sans fond de carte dans la bibliothèque** (c'est le cas aujourd'hui), l'écran n'a que la liste, avec « Chercher plus loin ». La
  carte revient avec le fond.
- **« Messe traditionnelle »** ne garde que les églises connues pour elle.
- **Aucun lieu de la FSSPX** : ni liste, ni carte, ni recherche, ni proposition (choix du propriétaire).
- La page d'une église : l'itinéraire, son site, les prochaines confessions, les horaires habituels, d'où ils viennent, et
  « Vérifiez avant de partir ».
- Les horaires changés viennent de Confessio, une fois par jour ; une mise à jour coupée reprend à l'ouverture suivante. Hors ligne,
  l'app garde ceux qu'elle a.

## Moi

- **Un prénom et une image**, si l'on veut. Le prénom se lit à l'accueil, ici et dans Réglages.
- **« Votre cierge »** : les jours de la semaine où l'on a prié avec l'app, et « 3 jours de suite ». Point ouvert, plus bas.
- **Favoris**, posés par le cœur d'une prière ou d'un chapelet. Une heure de l'office n'a plus de cœur.
- **Mes intentions** : une phrase. On peut la marquer exaucée.
- **Mes écrits** : le cahier, les versets gardés, le rappel de confession.

Rien ne quitte le téléphone, sauf dans une sauvegarde que l'on crée : l'écran dit ce qu'elle contient. L'examen, le cahier et la date de
la dernière confession n'y entrent que si on le demande, chaque fois. « Effacer mes données » efface tout.

## Réglages

De haut en bas : « Clair ou sombre, comme le téléphone » ; lumière, taille du texte et interligne, avec un exemple ; la langue ; la
messe ; Moi ; les heures ; le chapelet ; le confort ; mes données ; à propos.

- **Une seule police de lecture** : aucun choix de lettre.
- Un réglage qui ne changerait rien ne se montre pas : la langue sans texte français, les gestes et les notes sans le missel, la forme du
  chapelet sans ses textes.
- **Diocèse** : à la première ouverture d'une messe, l'app dit qu'elle cherche l'évêque du lieu, puis le téléphone demande si elle peut lire la
  position. « Non merci », ou un refus : elle ne redemande plus d'elle-même. Réglages
  montre le diocèse et son évêque ; la liste le change, « Selon ma position » le retrouve. Un nom écrit à la main l'emporte
  ([dioceses.md](dioceses.md)).
- **« Écoute : s'arrêter à la fin du chapitre »**, dans « Confort », sur « Non » au départ. La vitesse se règle pendant l'écoute.
- « Mystères lumineux », sur « Non » au départ. Tant qu'il y reste, l'app n'en parle nulle part ailleurs.

## États

| État | Ce que la personne voit |
|---|---|
| Installation des textes | « Nous préparons les textes sur votre téléphone. Cela n'arrive qu'une fois, sans réseau. », avec une vraie progression |
| Place insuffisante | « Il manque de la place pour installer les textes. Libérez environ [n] Mo, puis réessayez. » |
| Fichier abîmé | « Les textes n'ont pas pu être installés. Rien n'est perdu sur votre téléphone. » |
| Nouveaux textes abîmés | « Les nouveaux textes n'ont pas pu être installés. La version précédente reste en service. Vous pouvez prier avec elle. » |
| Recherche pas encore prête | « La recherche se prépare. Vous pouvez déjà écrire : les résultats viendront seuls. » |
| Recherche en panne | « La recherche n'a pas pu se préparer. Tout le reste de l'app marche. », avec « Réessayer » |
| Aucun résultat | « Aucun résultat. Essayez un mot plus court, ou un seul mot. » |
| Texte trouvé, sans messe à ouvrir | « Aucune messe dans l'année qui vient. », ou « Texte sans jour propre. » pour une prière commune que les messes cherchées ne disent pas (Te Deum) |
| Traduction absente | « Les traductions françaises arrivent plus tard. Le latin est complet. » |
| Texte absent | « Ce passage manque dans nos textes. Prenez votre missel pour celui-ci. » |
| Bibles pas encore installées | « Les Bibles s'installent sur votre téléphone. », avec le pourcentage ; le psautier latin se lit dessous |
| Place insuffisante pour les Bibles | « Il manque de la place pour installer les Bibles. », avec « Réessayer » |
| App construite sans aucune Bible | Le psautier latin seul, sans un mot ; la lectio divina n'est pas dans Découvrir |
| App construite sans les églises | « Cette version de l'app n'a pas la liste des églises. » |
| Examen et cahier qui ne s'ouvrent pas | « Ils ne s'ouvrent pas pour l'instant, et rien n'est effacé. », avec « Réessayer ». Ce qu'on ajoute reste à l'écran d'ici là |
| Examen et cahier illisibles (clé perdue) | L'écran le dit, avec « Repartir de zéro », qui demande confirmation |
| Téléphone sans coffre (Android) | « Sur ce téléphone, votre examen et votre cahier ne sont pas encore chiffrés. », une fois par ouverture de l'app |
| Changement que le téléphone n'a pas gardé | « Votre dernier changement n'est qu'à l'écran. Réessayez avant de fermer l'app. » |
| Cahier plein | « Votre cahier est plein : 500 notes. », et la demande d'en supprimer une |
| Marques de la Bible au complet | « Vous avez déjà 3 000 marques. Ôtez-en une pour en ajouter une autre. » |
| Jour que l'accueil ne calcule pas | « Nous n'avons pas pu préparer ce jour. », avec « Ouvrir le calendrier » |
| Évangile qui ne se prépare pas | « Nous n'avons pas pu préparer cet évangile. » |
| Erreur du calcul de la messe | « Nous n'avons pas pu préparer cette messe. », avec un détail technique à copier, sans donnée de prière |
| Année hors de 2020-2050 | « Non vérifié pour cette année. » |
| Heure qui ne se prépare pas | La date et le nom de l'heure, puis « Nous n'avons pas pu préparer cette heure. », avec un détail technique à copier, sans donnée de prière |
| Lien vers une adresse inconnue | L'accueil |
| Mode avion | Rien : c'est le cas normal |

## Dévotions et rappels (phase 6, en cours)

Codé : la liste des prières, la page d'une prière, le chapelet, l'écran de l'Angélus et du *Regina cæli*,
les neuvaines sans rappel, la sauvegarde. Les rappels sont décidés, pas encore codés : aucun écran n'en
propose ; Réglages ne les nomme que s'ils viennent d'une sauvegarde. Le rappel de confession est à part, et il
sonne (« Confession », plus haut).

Conception : [ADR 0012](decisions/0012-devotions-et-rappels.md). Textes, et prières de chaque pas du chapelet :
[devotions.md](devotions.md). Les phrases entre guillemets sont à valider.

| Besoin | Chemin | Gestes |
|---|---|---|
| Dire le chapelet | Accueil, « Chapelet » : les mystères du jour | 1 |
| Choisir une autre série | Accueil, « Chapelet », puis la série, au premier pas | 2 |
| Méditer un seul mystère | Découvrir, « Chapelets », la série, puis le mystère | 4 ; 3 dans la série du jour |
| Passer au grain suivant | Toucher n'importe où, sans regarder ; une vibration répond, l'écran reste allumé | 1 |
| Revenir d'un grain | « Précédent », ou glisser | 1 |
| Reprendre un chapelet interrompu | Ouverte par son icône, moins de trois heures après | 0 |
| Dire une prière | Découvrir, « Prières », puis son nom | 3 |
| Dire l'Angélus ou le *Regina cæli* | Le premier bouton de l'accueil, à midi, si l'app a son texte ; au temps pascal, à toute heure (une tuile hors de midi). Sinon « Prières », puis « Angélus et Regina cæli » : l'app montre celui du jour, l'autre est à une touche si la bibliothèque a l'Angélus | 1 ; 3 |
| Ouvrir la prière d'un rappel | Toucher le rappel | 1 |
| Commencer une neuvaine | Découvrir, « Prières », « Nouvelle neuvaine », la fête, « Commencer » ; ou, dans le calendrier, un jour puis « Neuvaine avant ce jour » | 5 |
| Dire la prière de la neuvaine en cours | Découvrir, « Prières », première ligne des dévotions | 3 |
| Ajouter un rappel | Réglages, « Rappels », la prière, l'heure | 4 |
| Garder ses réglages, ses intentions et ses notes dans un fichier | Réglages, « Créer une sauvegarde » | 2, puis le choix d'un dossier (Android) ou la feuille de partage (iOS) |
| Y mettre aussi son examen et son cahier | Réglages, « Y mettre aussi mon examen et mon cahier », à chaque fois | 1 de plus |
| Reprendre ses réglages sur un autre téléphone | Réglages, « Restaurer une sauvegarde », le fichier, « Oui, restaurer » | 4 |
| Tout effacer | Réglages, « Effacer mes données », « Oui, tout effacer » | 3 |

Une prière de la liste demande trois gestes, deux de plus que l'objectif. Celles du matin et du soir sont à un geste, sur l'accueil. Quand
l'app n'a pas l'examen, « Prières » est une tuile de l'accueil : un geste de moins.

**Prières**
- En tête, celles du matin et du soir ; celle du moment est entourée de rouge. Puis les dévotions, les prières par occasion, si l'app
  les a, et celles de la base, par groupe.
- Une prière dont le latin n'a pas de source connue ne montre que son français.

**Chapelet**
- **Une prière par page, jamais deux** : son nom, son texte, et le grain allumé sur le chapelet dessiné.
- **Une page par mystère**, avant sa dizaine : sa gravure et son nom ; si l'app les a, son fruit, le passage de l'Écriture et la
  méditation. « Prier la dizaine » continue.
- **Mystères du jour** : joyeux, douloureux, glorieux, selon le jour et le temps liturgique. Les lumineux se demandent dans Réglages ; ils
  viennent alors le jeudi, et parmi les séries au choix. Sinon l'app n'en parle pas.
- **Chapelet de la Miséricorde**, si l'app l'a : juste sous celui du jour, dans « Chapelets ».
- **Langue** : celle des prières, dans Réglages. Une prière qui n'existe qu'en latin se montre en latin.
- **Forme** : « Simplifié » ou « Complet », dans Réglages, si l'app a les documents du chapelet. En changer fait repartir du début.
- Trois vibrations différentes, quand on avance : *Ave*, un coup bref ; *Pater*, deux coups ; *Glória Patri*, un coup long.
  Rien en reculant. Un réglage les coupe, dans Réglages. Force à essayer en main.
- Une app ne sent pas les touches quand l'écran est éteint. « Sans regarder » veut dire écran allumé.
- Une touche avance, quelle que soit sa durée ; un pouce qui bouge un peu compte pour une touche. Glisser vers la droite
  recule, vers la gauche avance. Deux touches à moins d'un tiers de seconde n'en font qu'une (à essayer), sur la page comme
  sur « Suivant » et « Précédent ».
- Lecteur d'écran : la page est un seul bouton, dont le nom dit la prière, le rang et le mystère. Une touche double avance et dit le
  grain suivant, une fois.
- Un téléphone qui économise sa batterie peut ne pas vibrer (un iPhone ne vibre pas) : le réglage le dit.
- L'app rouvre ce qu'on a quitté en dernier, la messe, l'office ou le chapelet. Un chapelet peut passer minuit. Resté au premier
  grain, il ne se rouvre pas seul : rien n'a encore été dit.
- Au dernier pas, « Suivant » devient « Terminer ». Toucher la page n'y fait plus rien : on ne sort pas sans le vouloir.
- À la fin, rien ne félicite. La place s'efface.

**Neuvaine**
- L'app dit quel jour on est, d'après la date. Elle ne demande pas si l'on a prié et ne dit jamais qu'un jour manque.
- Fête à moins de neuf jours : la neuvaine s'ouvre à son jour du moment.
- « Changer de jour » reprend où l'on veut. Le neuvième jour passé, la neuvaine s'efface à l'ouverture suivante, sans un mot.
- La base n'a aucun texte de neuvaine : la personne choisit ses prières, ou aucune si elle prie avec son livre.
- Trois neuvaines au plus. La quatrième demande d'en arrêter une.
- « Le neuvième jour est la veille de la fête » ne se lit que si c'est vrai : le premier jour se change à la main.

**Rappels**
- Rien au premier lancement. Le téléphone demande son autorisation quand on allume un premier rappel.
- Le rappel est discret au départ : il ne nomme pas la prière. Il ne contient jamais le texte d'une prière.
- L'écran dit « vers 7 h » : le téléphone peut retarder un rappel.
- Un rappel dans les heures silencieuses ne sonne pas. L'écran le dit à côté de lui.
- Un rappel oublié ne revient pas. Aucune pastille, aucun compte.

| État | Ce que la personne voit |
|---|---|
| Angélus et *Regina cæli* | Une seule page. Si la bibliothèque a l'Angélus : celui du jour d'abord, l'autre à une touche, toute l'année. Sinon : le *Regina cæli* seul, sans choix ; l'app ne dit pas qu'un texte manque |
| Chapelet que l'app n'a pas, ouvert par un lien | « Ce chapelet n'est pas dans cette version de l'app. », avec « Prier le chapelet du jour » |
| Mystère sans passage ni méditation | Sa gravure et son nom |
| Autre prière sans texte | Rien : elle n'est pas dans la liste |
| Neuvaine que le téléphone refuse de garder ou d'effacer | « Votre téléphone n'a rien enregistré : rien n'a changé. Libérez un peu de place, puis réessayez. » L'écran ne change pas |
| Intention que le téléphone refuse de garder | « L'intention n'a pas pu être gardée. » La feuille reste ouverte, avec les mots tapés |
| Liste d'intentions pleine | « Votre liste est pleine : 200 intentions. Supprimez-en une pour en confier une autre. » Les mots tapés restent |
| Rappels refusés par le téléphone | « Votre téléphone n'autorise pas les rappels de l'app. », avec un bouton vers ses réglages |
| Toujours, en bas de l'écran « Rappels » | Le téléphone peut retarder un rappel, et en taire si l'app reste longtemps fermée : l'ouvrir de temps en temps |
| File des rappels pleine (pas avant les rappels de l'office) | « Rappels posés jusqu'au [date]. Ouvrez l'app avant ce jour pour poser les suivants. » |
| Avant de créer une sauvegarde | Ce que le fichier contient, ce qui n'y est pas, puis « Ce fichier n'est pas protégé par un mot de passe : gardez-le où vous seul pouvez le lire. » |
| Examen et cahier ajoutés à la sauvegarde | « Qui ouvrira ce fichier pourra lire votre examen, votre cahier et la date de votre dernière confession. Aucun mot de passe ne les protège. » |
| Sauvegarde écrite dans le dossier choisi (Android) | « Votre sauvegarde est dans le dossier que vous avez choisi. » Rien si la personne renonce au dossier |
| Dossier qui refuse le fichier | « La sauvegarde n'a pas pu être écrite dans ce dossier. Choisissez-en un autre, ou libérez un peu de place. » |
| Après l'envoi à une autre app | Rien : le téléphone ne dit pas à l'app si le fichier a été gardé |
| Sauvegarde qui n'a pas pu être envoyée | « La sauvegarde n'a pas pu être créée. Libérez un peu de place, puis réessayez. » |
| Avant de restaurer | Le jour du fichier, ce qu'il remplace et qui sera perdu, ce qu'un fichier plus ancien n'a pas et laisse tel quel, ce que l'app n'a pas su y lire |
| Fichier qui n'est pas une sauvegarde, ou trop grand | « Ce fichier n'est pas une sauvegarde de Vigilia. Rien n'a changé. » |
| Sauvegarde d'une version plus récente | « Cette sauvegarde vient d'une version plus récente de l'app. Rien n'a changé. » |
| Fichier que le téléphone n'ouvre pas (dans un nuage, hors ligne) | « Votre téléphone n'a pas pu ouvrir ce fichier. Rien n'a changé. » |
| Restauration interrompue | « La restauration n'a pas abouti : rien n'a changé. Libérez un peu de place, puis réessayez. » |
| Sauvegarde avec des rappels | « Ce fichier contient des rappels. Cette version de l'app ne les fait pas sonner : elle les garde seulement. » |

## Ce que l'app ne fait pas

Pas de badge, de rappel culpabilisant, de demande de note, de fenêtre de don pendant une prière. À la fin de la messe, rien ne
félicite ni ne compte.

**Une exception, à trancher** : la carte « Votre cierge » de l'onglet Moi écrit « 3 jours de suite ». La spécification écarte
les « séries à ne pas casser » (question plus bas).

## Questions encore ouvertes (au propriétaire)

- **« Votre cierge »** : la carte compte les jours de suite, ce que la spécification écarte. (a) Garder les sept cierges de la
  semaine et ôter le compte : **recommandé**, la carte reste belle et ne met personne en dette. (b) Garder le compte, et changer la
  règle de la spécification.
- Titres français des fêtes : aucun dans la base publique. Ceux de la bibliothèque sont à relire par un prêtre.
- Explications courtes pour les novices : qui les écrit, qui les relit ? D'ici là, l'app n'en promet pas.
- « Signaler une erreur » : adresse de réception.
- Chapelet : les noms des mystères sont ceux de la maquette acceptée. Restent les droits des textes français
  ([ADR 0012](decisions/0012-devotions-et-rappels.md), 1.1).
- Phase 6 : vingt et un points, chacun avec deux options et une recommandation
  ([ADR 0012](decisions/0012-devotions-et-rappels.md), section 11). Le premier : le texte de l'Angélus.
- Phase 8, confession : l'examen, le cahier et le rappel sont là ; le verrou et le coffre d'Android restent à faire. Dix-huit points
  ([ADR 0013](decisions/0013-carnet-de-confession.md), sections 8 et 13).
