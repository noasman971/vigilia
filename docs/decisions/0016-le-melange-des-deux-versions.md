# 0016. Le mélange des deux versions

- Date : 2026-12-28
- Statut : décidé par le propriétaire, écran par écran, devant les deux versions côte à côte
- Phase : 3, 5, 6, 8 et 10 ; touche tous les écrans
- Liens : ADR [0014](0014-design-de-la-maquette-d.md) (maquette D) et [0015](0015-maquette-finale.md) (version de Nadleycode),
  toutes deux remplacées ici là où ce document le dit ; [0013](0013-carnet-de-confession.md) (confession)

## Contexte

- Le propriétaire avait accepté la maquette D. Nadleycode a continué ce dessin, avec beaucoup d'écrans de plus (PR
  `noasman971/vigilia#30`).
- Il a voulu garder des deux. Le code de Nadleycode est la base ; les choix ci-dessous le corrigent.

## Choix du propriétaire

| Écran | Vient de Nadleycode | Gardé de la maquette D |
|---|---|---|
| Accueil | Nom français de la fête, case « Examen », phrase de l'évangile avant les cartes | Date entière, année comprise |
| Messe | S. et M. au fil du texte, bouton des réglages | « Mémoire », « Préface » et « Changer de date » en tête |
| Office | Plus de cœur | Date soulignée, gravures dans les heures |
| Bible | Lettrine rouge, icônes de commentaire, introduction du livre | Nom de la version en haut, près du chapitre |
| Découvrir | Lectio divina, Confession, Livres, Les saints | « Grandes fêtes » |
| Prières | Classement par sujet, prière du moment entourée de rouge | « Dévotions » en tête |
| Chapelets | Barre d'onglets affichée, pas de bouton de réglages | Miséricorde en haut, une prière à la fois |
| Évangile | Latin et français, choix de langue | Nom de la fête, annonce, lettrine |
| Fêtes, recherche | Noms français, recherche dans toute l'app | Bouton du calendrier |
| Réglages | Rappel de confession, versets | Une seule police, interligne, « Clair ou sombre, comme le téléphone » en haut |
| Confession | Cases à cocher, nombres, gravité | |

Demandes nouvelles :

- **Catena aurea** : toucher l'icône d'un passage montre les citations des Pères, une carte par citation, dans l'ordre du livre, avec
  le nom du Père. Le principe vient d'un site
  que le propriétaire aime ; les textes sont les nôtres (traduction Péronne, 1868). Un commentaire se cherche au numéro de sa propre
  Bible (`findCommentaryChapter`, `screens/bible/commentators.ts`). Sans correspondance sûre verset à verset, aucune icône ne
  s'affiche.
- **Mystères lumineux** : un réglage, éteint au départ. Éteint, l'app n'en parle pas : un ancien favori se saute sans s'effacer, et une
  place gardée dans ces mystères s'oublie.
- **Méditations du chapelet** : titre, fruit et méditations sur la page du mystère.
- **L'église la plus proche**, proposée par défaut, avec les horaires de Confessio.
- **Les églises de la messe traditionnelle**, par un filtre, et **toutes les églises** que l'app connaît, stockées sur le téléphone.

## Décisions techniques

| Sujet | Choix | L'autre voie, et pourquoi non |
|---|---|---|
| Reprise du code | Un seul commit, sans les textes ni leur historique | Un merge : 83 Mo de textes aux droits non réglés entreraient dans l'historique public |
| Textes de la bibliothèque | Tous dans `content/private/bibliotheque/`, hors de Git. Une construction privée pour l'essai, une publique | `content/bibliotheque/` dans le dépôt public (ADR 0015) |
| Droits | La liste blanche redevient seule : `libre`, `licence_ouverte` | Les deux statuts de l'ADR 0015 : c'est au propriétaire de les décider |
| Lectio divina | Le plan de Scriptura (FSSPX), gardé par le propriétaire le 28 décembre 2026. Il reste dans la bibliothèque privée tant que l'accord écrit manque ; sans lui, un plan calculé par l'app : 260 jours, un chapitre du Nouveau Testament par jour. Il se suit tout entier ou pas du tout : un jour abîmé, ou un passage absent de la Bible lue, et le plan calculé le remplace | Le plan calculé seul : première décision du même jour, remplacée |
| Horaires de Confessio | Le téléphone reçoit les horaires changés et cherche lui-même la plus proche | Envoyer la position à un serveur : l'API ne le demande pas, et rien ne doit sortir du téléphone |
| Églises traditionnelles | OpenStreetMap (ODbL) | Tradiz, La Porte Latine, Latin Mass Directory : aucune licence ouverte sur leurs listes |
| FSSPX | Aucun de ses lieux dans l'app : ni carte, ni liste, ni recherche, ni proposition (propriétaire, 28 décembre 2026). Tri par une règle écrite et testée, aussi sur les horaires reçus en direct | Les lister sous leur nom : première décision du même jour, remplacée |
| Police | EB Garamond pour tout ce qui se lit, lettrines comprises | Cormorant pour les lettrines : le propriétaire avait choisi EB Garamond le 26 décembre, et a demandé « qu'une seule police » |
| Fond de carte | Absent : l'app montre la liste, sans carte vide. Les tuiles d'OpenFreeMap (45 Mo) demandent son accord | Une carte sans rue ni ville : des ronds sur un aplat ne disent rien |
| Phrase de l'évangile à l'accueil | Celle que donne la bibliothèque (quinze jours seulement) ; sinon le premier verset de l'évangile, entier, dans une Bible nommée | La masquer les autres jours : la section aurait disparu le 7 janvier |
| Fin du chapelet latin | Rien après le dernier Gloria, comme avant | Le Salve Regina ajouté par la version de Nadleycode : la fin du chapelet attend le propriétaire (`docs/devotions.md`) |

**Examen** : une faute cochée garde, dans le coffre, le texte de sa question. Si l'examen a changé, l'app cherche ce texte ailleurs,
sinon montre celui qu'elle a gardé, jamais une autre question.

**Angélus et *Regina cæli*** : une seule page, celui du jour d'abord, l'autre à une touche. Sans le texte de l'Angélus, le
*Regina cæli* seul, sans choix ; l'app ne dit pas qu'un texte manque.

Conséquence : l'app fait maintenant un appel au réseau, pour les horaires des églises seulement. Hors ligne, elle garde son relevé
et en dit la date. Rien d'autre ne change : ni compte, ni mesure d'usage.

## Note du 28 décembre 2026 : quatre sources entrent dans le dépôt public

Décision du propriétaire, le même jour. Elle change la ligne « Textes de la bibliothèque » du tableau, pour ces sources seulement.

| Source | Droits | Taille |
|---|---|---|
| `bible-glaire` : la Bible Glaire et les notes de Vigouroux | CC BY-SA 4.0 ; licence et mentions dans son dossier | 10,0 Mo |
| `chaine-d-or-marc` : les Pères sur saint Marc | Domaine public | 0,8 Mo |
| `chaine-d-or-peronne` : les Pères sur saint Matthieu, saint Luc et saint Jean | Domaine public | 6,8 Mo |
| `meditations-chapelet` : les méditations des vingt mystères | CC BY-SA 4.0, choisie par le propriétaire, qui s'en déclare l'auteur | 0,02 Mo |

- **Où** : `content/bibliotheque/<id>/` ; les trois premières octet pour octet. Les autres restent dans `content/private/bibliotheque/<id>/`. La
  construction lit les deux dossiers ; une source présente dans les deux l'arrête.
- **Pourquoi** : un clone et la CI construisent maintenant une app qui a une Bible française et les Pères.
- **Une liste blanche, écrite deux fois** : `isVersioned` dans `library-sources.ts`, et les dossiers nommés dans `.gitignore`. Un test
  les compare. `verifier-droits` refuse tout autre dossier, et une source admise dont la fiche n'est pas publiable. L'autre voie,
  ouvrir tout le dossier : un texte aux droits non réglés y entrerait par un simple « git add ».
- **Des documents du chapelet, les méditations seulement** : titre du mystère, offrande, méditation. Les passages de l'Écriture et les
  prières gardent leur fiche, `chapelet-documents`, et restent dehors. Huit méditations contenaient onze citations d'une
  traduction non nommée : neuf versets viennent maintenant de la Bible Glaire (demande du propriétaire, même jour ; un test les compare
  à son texte), deux citations qui ne sont pas des versets sont marquées « […] ». Avec les textes privés, l'app montre les siennes.
- L'interdiction de merger les branches de Nadleycode reste : leurs 83 Mo de textes sont dans leur historique.

### Note du 29 décembre 2026 : les Bibles Fillion et Crampon

Décision du propriétaire. Elle remplace la condition d'un accord écrit de Scriptura, pour ces deux Bibles seulement.

| Source | Droits | Taille |
|---|---|---|
| `bible-fillion` : la traduction, les commentaires et les introductions | Domaine public ; édition numérique de Scriptura, à citer | 23,0 Mo |
| `bible-crampon-1894` : la traduction, les notes et les introductions | Domaine public ; édition numérique de Scriptura, à citer | 14,7 Mo |

- **Pourquoi** : les mentions légales de Scriptura, relues à la source ce jour-là, disent la reprise des textes par les EPUB bienvenue
  « en citant Scriptura et la source de l’édition ». Nos fichiers viennent de ces EPUB, et Scriptura a numérisé ces deux éditions
  lui-même. Preuve et phrase entière : les deux fiches.
- **La condition est tenue** à trois endroits : « Sources et licences » dans les réglages, chaque verset partagé, et `LICENCE.md` dans
  chaque dossier. Un test garde les deux premiers.
- **Limite** : une phrase de mentions légales n'est pas une licence type ; l'éditeur peut la changer. La page est datée dans les fiches.
- **Restent dehors** : Tours, dont l'édition numérique est de La Porte Latine, et le plan de lectio.
- **Effet** : la bibliothèque publique a trois Bibles, Fillion proposée d'abord, comme dans l'app d'essai.

### Note du 29 décembre 2026 : les explications de la messe, par Dom Guéranger

Demande du propriétaire, le même jour : garder les explications de sa maquette dans l'app d'essai, et prendre celles de *L'Année liturgique*
pour l'app publique.

| Source | Droits | Taille |
|---|---|---|
| `messe-gueranger` : 73 explications de l'ordinaire de la messe | Domaine public : livre de 1911, auteurs morts en 1875 et en 1916 | 0,1 Mo |

- **Pourquoi pas celles de la maquette** : leurs mots viennent d'un missel édité, dont l'abbaye demande un accord écrit. Elles restent dans
  `content/private/`, et l'app d'essai les montre à la place de celles-ci (`standsInFor: 'messe-barroux'`).
- **Ce que le livre ne donne pas** : une traduction de l'ordinaire. Dom Guéranger propose des prières dans le même esprit, sans traduire.
  L'app ne les prend pas : à côté du latin, on les lirait comme sa traduction. Le français de la messe manque donc toujours.
- **Écartés** : le *Liber Sacramentorum* de Schuster (traducteur français non trouvé, droits non prouvés) ; le missel de Dom Lefebvre (libre
  en 2037).

### Note du 29 décembre 2026 : le français de la messe, de trois vieux livres

Demande du propriétaire : prendre les anciens missels et paroissiens du domaine public, l'ordinaire et le propre en même temps.

| Source | Droits | Taille |
|---|---|---|
| `messe-paroissien-1905` : 177 textes de l'ordinaire et des préfaces | Domaine public : livre anonyme, approuvé en 1905 | 0,1 Mo |
| `messe-paroissien-1913` : 33 textes, le canon | Domaine public : livre anonyme, approuvé à Malines le 31 décembre 1913 | 0,02 Mo |
| `messe-caloen-1882` : 3110 textes, le propre surtout | Domaine public : livre de 1882, traductions reprises comprises ; auteur mort en 1932 | 1,7 Mo |

- **Document `mass/french`**, fait à trois sources (`parts`) : une clé par bloc latin, un texte, sa page. Il n'a ni geste ni consigne.
- **Un texte entre s'il rend tout le latin de l'app, et lui seul.** Copie d'après l'image, puis contrôle par un autre lecteur. Quand le latin
  du livre diffère par des mots, deux juges séparés ; un seul refus suffit. Une phrase que le livre saute fait refuser le texte.
- **Refusées : les prières libres.** En face du canon, les livres de 1882 et de 1905 donnent aux fidèles une prière à dire, pas la traduction.
  À côté du latin, on la lirait comme telle.
- **Le canon** vient donc d'un troisième livre, le *Nouveau paroissien romain* de 1913, pris avec l'accord du propriétaire (12,7 Mo). Tout
  le canon en vient, pour n'avoir qu'une voix ; seuls ses deux titres restent de 1905. Deux copies séparées, sans une différence, puis un
  contrôle contre l'image et contre le latin. Le livre traduit largement : il entre quand même, car c'est bien sa traduction de ces prières,
  approuvée comme telle, et non une prière libre.
- **Saint Joseph** n'est au canon que depuis 1962. Le livre s'interrompt là : le document donne alors des morceaux (`pieces`), et l'app laisse
  « sed et beáti Joseph, ejúsdem Vírginis Sponsi » en latin, sans rien inventer.
- **Nom du pape** (propriétaire, 29 décembre 2026) : Léon XIV est nommé d'office au canon, en latin et en français, à la place du « N. » du
  livre : la place d'un nom, pas un mot du texte. Un autre nom saisi ne paraît qu'en latin : l'app n'en tire aucun nom français. L'évêque
  du diocèse où l'on est a, lui, son prénom français ([dioceses.md](../dioceses.md)).
- **Ce qui manque encore** et les nombres : [messe.md](../messe.md).
- **Écartées** : une traduction de Claude pour combler les manques (aucun texte liturgique inventé) ; la correction des fautes d'impression.

## À décider par le propriétaire

- **Le canon de 1913 traduit largement** : il ne rend pas « rationábilem » (« comme rançon pleine et satisfaisante »), ni « sacrifícium
  laudis », ni « pro redemptióne animárum » mot à mot ; « pro multis » y est « pour la multitude ». Le garder ainsi, ou laisser ces prières en
  latin ? Il est gardé.
- **Les mots sur saint Joseph** au canon ; le *Communicántes* et le *Hanc ígitur* propres à Noël, à l'Épiphanie, au Jeudi saint, à
  Pâques, à l'Ascension, à la Pentecôte et à leurs octaves ; le *Qui prídie* du Jeudi saint ; la fin du canon à la Vigile pascale : en latin, tant qu'aucun livre libre ne les donne.
- **Fautes d'impression des livres**, gardées : au canon, « Nous vous supplions. Père très clément », « notre serviteur notre Pape » (le latin dit
  « votre serviteur ») et « enrôles » ; ailleurs, « nons », « vons », « Seigueur », « assitez-nous », « hymmes », « étoie », « et tendant des embûches » ; à l'introït des
  Rameaux, « pourquoi n'avez-vous délaissé ». Les corriger, avec une liste, ou les laisser ?
- **Petits membres de phrase que le livre ne rend pas** dans une longue lecture (« Ter virgis cæsus sum », « et inventus est justus »,
  « claritas Dei ») : gardés, le reste étant entier. Ôter ces lectures, ou les laisser ?
- **« N. » au lieu du nom du saint** : les livres l'impriment dans les messes communes, l'app a le nom en latin. 79 textes montrés en un an.
  Garder « N. », ou ne pas montrer ces textes ?
- **Relecture du français de la messe** par une personne, livre en main.
- Bible de Tours : l'accord de La Porte Latine, avant toute diffusion, dépôt public compris.
- Méditations du chapelet : l'auteur des deux citations ôtées, à la Transfiguration et à l'institution de l'Eucharistie.
- Textes à faire relire : examen de conscience, vies de saints et prières écrits par une IA dans la version de Nadleycode.
- `expo-notifications` et Firebase (ADR 0012, point 12), avant toute diffusion.
- Sauvegarde : l'examen et le cahier peuvent-ils y entrer, en clair, si la personne le demande ? L'ADR 0013 (point 13) proposait
  « jamais ». État actuel : l'option existe, éteinte à chaque fois. La copie d'une sauvegarde envoyée s'ôte du cache au retour dans
  l'app et après « Je me suis confessé ».
- Numéros de téléphone et noms de prêtres dans les annuaires d'églises : les garder ou les ôter. Les adresses électroniques sont déjà
  ôtées ([eglises.md](../eglises.md)).
- Fond de carte : le monde de loin et la France dans l'app (3,3 Mo, estimé), les autres pays au choix. Proposition du 29 décembre 2026 :
  [eglises.md](../eglises.md), « Le fond de la carte ».
