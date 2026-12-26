# Parcours utilisateur

État : parcours de la maquette D, acceptée par le propriétaire le 26 décembre 2026, puis essayée sur son téléphone
([ADR 0014](decisions/0014-design-de-la-maquette-d.md)). Aucun autre usage n'a été observé : les besoins ci-dessous sont des
**hypothèses**, à vérifier pendant la bêta.

## Objectif

**Ouvrir l'app et prier en moins de deux gestes** : au plus un geste entre l'app ouverte et le premier mot de la
prière, dans une église sombre, d'une main, pour quelqu'un qui ne connaît pas le latin ou qui voit mal.

Un geste est une touche, un glissement ou un pincement. Déverrouiller, ouvrir l'app et faire défiler en priant ne
comptent pas.

## Navigation

Cinq onglets, avec icône **et** nom : **Accueil · Bible · Découvrir · Messe · Moi**.

- L'**office** et les **prières** n'ont pas d'onglet. Ils s'ouvrent depuis Accueil et Découvrir. La barre du bas reste là, et
  Découvrir y est allumé.
- Le **calendrier** est une carte de l'accueil. Il s'ouvre en grand par « Voir le mois », par « Changer de date » dans la
  messe, et en touchant la date de l'office.
- Les **réglages** : bouton en haut de l'accueil et de Moi. Ceux de la lecture (« Aa ») : en bas du texte ; en haut de la
  page d'une prière.
- La **recherche** : en haut de Découvrir.
- **« Retour »** est en haut à gauche ; à droite dans l'office, en bas dans le calendrier. Il ramène à l'écran d'avant, ou à
  l'accueil s'il n'y en a pas.
- En lecture, les barres s'effacent en descendant et reviennent en remontant, ou d'une touche. Avec un lecteur
  d'écran, jamais.
- Quand le texte est grand, les onglets passent sur deux rangées : aucun nom n'est coupé.
- Écarté : un menu caché (un geste de plus à chaque prière).

**La barre de lecture**, au-dessus des onglets, dans la messe et dans une heure : une flèche vers le passage précédent, le lieu
lu avec ce qui suit (« Kyrie », « puis Gloria »), une flèche vers le passage suivant, « Aa ». Toucher le lieu ouvre la liste des
parties. Dans la messe, toucher l'onglet Messe déjà allumé l'ouvre aussi.

## L'accueil

De haut en bas :

1. **La gravure du moment** (matin, midi, soir, nuit), à la couleur du jour. « Bonjour, [prénom] », et les boutons « Église » et
   « Réglages ».
2. **Le jour** : la date, la couleur, la classe, et le titre latin.
3. **Deux boutons pour prier** : la prière du moment, et la messe du jour. Le matin, la prière du matin ; à midi, l'heure de
   l'office du moment ; le soir, Complies ; passé minuit, Matines.
4. **Quatre tuiles** : Messe, Chapelet, l'heure de l'office du moment, Prières. Au temps pascal, *Regina cæli* prend la place de
   Prières.
5. **Le calendrier**, une semaine ou un mois. Chaque jour est posé sur sa couleur. Toucher un jour montre sa fête, sa classe, ses
   mémoires, et « Lire la messe ».
6. **« Aujourd'hui »** : la messe, l'évangile, la fête. Puis trois prières du matin ou du soir, et le lendemain.

La date du haut ne se touche pas : le calendrier est plus bas, sur la même page. Les premiers mots de l'introït ne sont plus à
l'accueil.

## Chemins

| Besoin | Chemin | Gestes |
|---|---|---|
| Suivre la messe du jour | Onglet Messe, ou l'accueil | 1 |
| Dire l'heure de l'office du moment | Accueil, sa tuile | 1 |
| Dire une autre heure du jour | Accueil, l'heure du moment, puis l'heure voulue dans la grille | 2 |
| Passer à l'heure suivante | Au bout de la page, « Heure suivante : Laudes » | 1 |
| Dire Complies passé minuit, quand on ne les a pas commencées | Accueil, « Matines », puis « Complies d'hier » sous la grille (jusqu'à 3 h) | 2 |
| Dire la prière du matin ou du soir | Accueil : le premier bouton le matin, « Le soir » plus bas | 1 |
| Dire le chapelet | Accueil, « Chapelet » : il s'ouvre aux mystères du jour | 1 |
| Lire l'évangile du jour | Accueil, « L'évangile du jour » | 1 |
| Lire la Bible | Onglet Bible : le dernier chapitre lu | 1 |
| Reprendre après une interruption | Ouverte par son icône, l'app rouvre la messe du jour, l'heure de l'office ou le chapelet, au même endroit, si on l'a quitté depuis moins de trois heures ; une heure lue jusqu'au bout ne se rouvre pas | 0 |
| Savoir la fête, la classe, la couleur | Accueil | 0 |
| Savoir les mémoires et le nombre de messes | Accueil, sous le calendrier | 0, en descendant |
| Passer en thème Église | Bouton en haut de l'accueil ; le même bouton ramène au thème d'avant | 1 |
| Le même, en priant | « Aa », « Église » | 2 |
| Aller à une partie | Le lieu lu, au milieu de la barre, puis la partie | 2 |
| Voir d'où vient un texte | « Source », après lui | 1 |
| Savoir le temps liturgique (Avent, Carême…) | Accueil, au-dessus du calendrier ; plus long dans Découvrir | 0 |
| Préparer un autre jour | Accueil, le jour dans le calendrier, « Lire la messe » | 2 |
| Trouver une grande fête | Découvrir, « Grandes fêtes » : douze mois | 2 |
| Choisir une autre messe du jour (Noël) | Messe, puis son nom | 2 |
| Garder une prière sous la main | Le cœur, en haut de sa page ; elle se retrouve dans Moi | 1 |
| Chercher un texte ou une fête | Découvrir, « Un mot, une fête, une prière » ; le clavier est déjà ouvert | 2, puis écrire |
| Ouvrir la messe où ce texte se dit | Le résultat | 1 de plus |

## Ce que la messe dit d'elle-même

La page explique ce qui change ce jour-là, en français, à sa place. Elle ne le déduit que du texte composé.

- **Une partie omise** : « Pas de Gloria aujourd'hui. » pour la première messe du jour ; « à cette messe » pour toute
  autre. « Pas de psaume 42 ici. », « Pas de Gloria Patri ici. » : la prière peut se dire ailleurs dans la même messe.
- **Un Gloria déplacé** (mercredi et samedi des Quatre-Temps de la Pentecôte) : « Le Gloria se dit plus loin, avant la
  dernière collecte. »
- **Les signes** : une légende en tête nomme ceux de la page, et eux seuls. Dans la Passion, une autre explique les voix.
- **Un texte absent** : « Ce passage manque dans nos textes. Prenez votre missel pour celui-ci. » Une partie
  vide le dit aussi, sous son titre : elle ne disparaît jamais sans un mot. Une partie qui n'a que des rubriques s'efface si
  on les masque : rien n'y manque.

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
- **L'heure suivante** : au bout de la page, une touche, « Heure suivante : Laudes ». Le jour reste celui de l'heure lue. Après
  Complies il n'y en a pas : l'app ne passe jamais seule au lendemain.
- **Ce que l'heure dit d'elle-même** : une partie omise se dit à sa place (« Pas d'hymne ce jour-là. », « Pas de Gloria
  Patri ici. »), et la feuille des parties la garde, sans y mener. Un texte absent se dit comme à la messe.
- **« Maintenant »** : l'heure du téléphone désigne une heure de l'office. C'est elle qui s'ouvre d'elle-même, que l'accueil
  nomme, et que la grille dit « maintenant ». La table est plus bas.
- **Reprendre** : une seule place, celle d'aujourd'hui ou de la veille, pendant trois heures. Elle passe devant l'heure du
  moment. L'office d'un autre jour, seulement consulté, ne la prend pas ; une heure ouverte par la grille sans être lue non
  plus : une touche à côté ne fait rien perdre. L'app rouvre ce qu'on a lu en dernier : la messe, l'office ou le chapelet.
- **Une heure finie ne se reprend pas** : dès que sa dernière ligne est à l'écran, au-dessus de la barre, ou qu'on touche
  « Heure suivante », sa place s'oublie. L'app rouverte propose alors l'heure du moment. Rien ne garde quelle heure a été dite ;
  le jour, lui, allume « Votre cierge » dans Moi, dès que l'heure s'ouvre. Remonter dans la page redonne une place. Tant que l'app reste ouverte, la page ne change pas d'elle-même.
- **D'où vient un texte** : « Source », après chaque partie, comme à la messe.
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
4. **Les Bibles et les textes français du chapelet** s'installent après, pendant qu'on prie déjà. L'onglet Bible montre où ils en
   sont, et le psautier latin se lit en attendant. S'ils manquent, le reste de l'app marche.

Il faut environ 30 Mo libres. S'il en manque, l'écran dit combien en libérer. « Réessayer » est toujours là. Pour une
autre panne, « Voir le détail » ouvre un texte technique, à copier ou à partager soi-même. Il ne dit rien de la prière,
et rien ne part seul.

Si de **nouveaux** textes ne s'installent pas, les anciens restent en service. L'accueil, la page de la messe et celle de
l'office le disent, avec « Réessayer » et « Voir le détail ».

## Rechercher

Depuis Découvrir. Dans les textes de la messe, en latin. L'office et le français viendront avec leurs textes. La Bible a sa
propre recherche, dans son onglet.

- **Ce qu'on écrit** : un mot, un titre de fête ou une référence (« Luc 1, 26 »). Deux lettres au moins. Les accents ne
  comptent pas, ni « j » pour « i », ni « ae » pour « æ ». Le dernier mot peut être incomplet.
- **Où** : le champ est en haut, sous le titre.
- **Rien d'écrit** : « Pour commencer » propose le chapelet, Complies, l'évangile du jour et les prières.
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
- **Changer de Bible** : son nom, en haut. On peut en lire deux ensemble : chaque verset, puis le même dans l'autre.
- **Toucher un verset** le choisit : cinq couleurs de surlignage, une note, un partage. Le signet garde un chapitre.
- **« Mes versets »** réunit surlignages, signets et notes. Ils restent sur le téléphone, et entrent dans la sauvegarde.
- Quelles Bibles : celles que l'app contient. Leurs droits : [ADR 0011](decisions/0011-choix-de-la-bible-francaise.md).

## Moi

- **Un prénom et une image**, si l'on veut. Le prénom se lit à l'accueil, ici et dans Réglages.
- **« Votre cierge »** : les jours de la semaine où l'on a prié avec l'app, et « 3 jours de suite ». Point ouvert, plus bas.
- **Favoris**, posés par le cœur d'une prière, d'une heure ou d'un chapelet.
- **Mes intentions** : une phrase. On peut la marquer exaucée.
- **Mes écrits** : les versets gardés.

Rien ne quitte le téléphone, sauf dans une sauvegarde que l'on crée : elle contient tout cela, et l'écran le dit. « Effacer mes données » efface tout.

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
| App construite sans aucune Bible | Le psautier latin seul, sans un mot |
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
propose ; Réglages ne les nomme que s'ils viennent d'une sauvegarde.

Conception : [ADR 0012](decisions/0012-devotions-et-rappels.md). Textes, et prières de chaque pas du chapelet :
[devotions.md](devotions.md). Les phrases entre guillemets sont à valider.

| Besoin | Chemin | Gestes |
|---|---|---|
| Dire le chapelet | Accueil, « Chapelet » : les mystères du jour | 1 |
| Choisir une autre série | Accueil, « Chapelet », puis son nom, en haut du premier grain | 2 |
| Méditer un seul mystère | Découvrir, « Chapelets », la série, puis le mystère | 4 ; 3 dans la série du jour |
| Passer au grain suivant | Toucher n'importe où, sans regarder ; une vibration répond, l'écran reste allumé | 1 |
| Revenir d'un grain | « Précédent », ou glisser | 1 |
| Reprendre un chapelet interrompu | Ouverte par son icône, moins de trois heures après | 0 |
| Dire une prière | Accueil, « Prières », puis son nom | 2 |
| Dire l'Angélus ou le *Regina cæli* | Accueil, « Prières », puis son nom ; l'app montre celui du jour, l'autre est à une touche. Au temps pascal, une tuile de l'accueil | 2 ; 1 au temps pascal |
| Ouvrir la prière d'un rappel | Toucher le rappel | 1 |
| Commencer une neuvaine | « Prières », « Nouvelle neuvaine », la fête, « Commencer » ; ou, dans le calendrier, un jour puis « Neuvaine avant ce jour » | 4 |
| Dire la prière de la neuvaine en cours | Accueil, « Prières », première ligne des dévotions | 2 |
| Ajouter un rappel | Réglages, « Rappels », la prière, l'heure | 4 |
| Garder ses réglages, ses intentions et ses notes dans un fichier | Réglages, « Créer une sauvegarde » | 2, puis le choix d'un dossier (Android) ou la feuille de partage (iOS) |
| Reprendre ses réglages sur un autre téléphone | Réglages, « Restaurer une sauvegarde », le fichier, « Oui, restaurer » | 4 |
| Tout effacer | Réglages, « Effacer mes données », « Oui, tout effacer » | 3 |

Une prière de la liste demande deux gestes, un de plus que l'objectif. Celles du matin et du soir sont à un geste, sur l'accueil.

**Chapelet**
- **Une page par mystère**, avant sa dizaine : sa gravure et son nom ; le passage de l'Écriture et la méditation, si l'app les a.
  « Commencer la dizaine », puis un grain à la fois.
- **Mystères du jour** : joyeux, douloureux, glorieux, selon le jour et le temps liturgique. Les lumineux se choisissent, l'app ne
  les propose jamais d'elle-même.
- **Forme et langue** : « Simplifié » ou « Complet » ; latin, français, ou les deux. Ces choix ne paraissent que si l'app a les
  textes français, comme le chapelet de la Miséricorde. Sinon, le chapelet se dit en latin.
- Trois vibrations différentes, quand on avance : *Ave*, un coup bref ; *Pater*, deux coups ; *Glória Patri*, un coup long.
  Rien en reculant. Un réglage les coupe, dans la feuille « Chapelet » ou dans Réglages. Force à essayer en main.
- Une app ne sent pas les touches quand l'écran est éteint. « Sans regarder » veut dire écran allumé.
- Une touche avance, quelle que soit sa durée ; un pouce qui bouge un peu compte pour une touche. Glisser vers la droite
  recule, vers la gauche avance. Deux touches à moins d'un tiers de seconde n'en font qu'une (à essayer), sur la page comme
  sur « Suivant » et « Précédent ».
- Feuille « Chapelet » : la série, les cinq mystères où sauter, la forme, la langue, le texte montré ou masqué, la vibration,
  les réglages de lecture, et « Recommencer », après confirmation. Texte masqué, le rang de l'*Ave* se lit de loin.
- Lecteur d'écran : la page est un seul bouton, dont le nom dit la prière, le rang et la dizaine. Une touche double avance et
  dit le grain suivant, une fois. Deux autres actions : « Grain précédent » et « Lire la prière » ; sur la page d'un mystère,
  « Lire la méditation ».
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
| Angélus, hors du temps pascal | « Le texte de l'Angélus n'est pas dans l'app. Prenez votre livre. » Le *Regina cæli* est à une touche |
| Textes français du chapelet pas encore installés | « Les textes du chapelet s'installent : 40 %. », avec « Prier en latin » |
| Mystère sans méditation | Sa gravure et son nom |
| Autre prière sans texte | Rien : elle n'est pas dans la liste |
| Neuvaine que le téléphone refuse de garder ou d'effacer | « Votre téléphone n'a rien enregistré : rien n'a changé. Libérez un peu de place, puis réessayez. » L'écran ne change pas |
| Intention que le téléphone refuse de garder | « L'intention n'a pas pu être gardée. » La feuille reste ouverte, avec les mots tapés |
| Rappels refusés par le téléphone | « Votre téléphone n'autorise pas les rappels de l'app. », avec un bouton vers ses réglages |
| Toujours, en bas de l'écran « Rappels » | Le téléphone peut retarder un rappel, et en taire si l'app reste longtemps fermée : l'ouvrir de temps en temps |
| File des rappels pleine (pas avant les rappels de l'office) | « Rappels posés jusqu'au [date]. Ouvrez l'app avant ce jour pour poser les suivants. » |
| Avant de créer une sauvegarde | Ce que le fichier contient, puis « Ce fichier n'est pas protégé par un mot de passe : gardez-le où vous seul pouvez le lire. » |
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
- Titres français des fêtes : aucun dans la base. Une liste traduite et relue est à prévoir.
- Explications courtes pour les novices : qui les écrit, qui les relit ? D'ici là, l'app n'en promet pas.
- « Signaler une erreur » : adresse de réception.
- Chapelet : les noms des mystères sont ceux de la maquette acceptée. Restent les droits des textes français
  ([ADR 0012](decisions/0012-devotions-et-rappels.md), 1.1).
- Phase 6 : vingt et un points, chacun avec deux options et une recommandation
  ([ADR 0012](decisions/0012-devotions-et-rappels.md), section 11). Le premier : le texte de l'Angélus.
