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

## À décider par le propriétaire

- Accord écrit de Scriptura pour les Bibles Fillion, Tours et Crampon de 1894, avant toute diffusion.
- Textes à faire relire : examen de conscience, vies de saints et prières écrits par une IA dans la version de Nadleycode.
- `expo-notifications` et Firebase (ADR 0012, point 12), avant toute diffusion.
- Sauvegarde : l'examen et le cahier peuvent-ils y entrer, en clair, si la personne le demande ? L'ADR 0013 (point 13) proposait
  « jamais ». État actuel : l'option existe, éteinte à chaque fois. La copie d'une sauvegarde envoyée s'ôte du cache au retour dans
  l'app et après « Je me suis confessé ».
- Numéros de téléphone et noms de prêtres dans les annuaires d'églises : les garder ou les ôter. Les adresses électroniques sont déjà
  ôtées ([eglises.md](../eglises.md)).
- Fond de carte : télécharger ou non celui d'OpenFreeMap (45 Mo, ODbL).
