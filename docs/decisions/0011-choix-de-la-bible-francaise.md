# 0011. Choix de la Bible française

- Date : 2026-12-25
- Statut : **acceptée en partie**, mise à jour le 26 décembre 2026.
  - Fait : la Bible entière à lire, quatre traductions au choix (section « Ce qui est fait »).
  - Toujours proposé : le français des lectures **dans la messe** (sections 3, 4 et 6).
  - Attend le propriétaire : les droits de trois textes sur quatre, et la licence du quatrième (section 8).
- Phase : 7, « Français », pour la messe ; 8, « Bible », pour l'onglet, fait en avance
- Liens : [architecture.md](../architecture.md), « La bibliothèque » ; [modele-de-donnees.md](../modele-de-donnees.md), même
  titre ; ADR [0003](0003-sqlite-embarque-et-liste-blanche-des-droits.md), [0007](0007-schema-definitif-du-contenu.md),
  [0009](0009-architecture-de-l-app.md) ; [sources-et-droits.md](../sources-et-droits.md)

« Vérifié » : lu sur la page citée le 25 décembre 2026, puis contrôlé par une seconde recherche. « Supposé » : le reste.
Aucun texte de Bible n'a été téléchargé pour cette étude. Ce n'est pas un avis d'avocat. Les sections 1 à 9 sont l'étude du
25 décembre ; leurs numéros sont cités par les fiches et ne changent pas.

## Ce qui est fait (26 décembre 2026)

Le propriétaire a fourni quatre Bibles, déjà mises en fichiers dans une page de lecture qu'il a préparée. **Le projet n'a
téléchargé aucune Bible.** Ces fichiers sont dans `content/private/bibles`, ignoré par Git : aucun verset n'est dans le dépôt.

| Bible, dans l'ordre du choix | Traduite de | Livres, chapitres, versets | Droits du fichier | Version publique |
|---|---|---|---|---|
| Fillion, 1922-1925 (proposée d'abord) | Vulgate | 73, 1 334, 35 808 | `a_clarifier` : aucune licence vue (Scriptura) | non |
| Vulgate clémentine | texte latin | 73, 1 334, 35 809 | `a_clarifier` : domaine public dit par un autre projet, page de l'auteur introuvable | non |
| Tours, 1866 | Vulgate | 73, 1 334, 35 806 | `a_clarifier` : accord écrit à demander | non |
| Crampon, révision de 2022 | hébreu et grec | 73, 1 334, 35 530 | `licence_ouverte` : CC BY-SA 4.0 | **oui, la seule** |

**Depuis le 29 décembre 2026**, Fillion et la Crampon de 1894 sont publiques, dépôt compris (ADR 0016, note de ce jour).

Comptes **mesurés** dans les bibliothèques construites ce jour-là. Preuves de droits, réserves et travail à faire :
`content/sources/bible-fillion.json`, `bible-vulgate.json`, `bible-tours.json`, `bible-crampon.json`.

- **La Crampon de l'app n'est pas celle de 1923** (section 2). C'est la « Sainte Bible néo-Crampon Libre », © 2022 Fraternité
  de Tibériade : une révision moderne.
- **Deux versions de la bibliothèque.** La publique ne prend que les fiches `libre` ou `licence_ouverte` : la Crampon seule,
  aucun texte du chapelet. La privée prend tout. Elle sert à l'essai du propriétaire sur son téléphone ; elle n'est ni
  versionnée ni diffusée.
- **Sans les fichiers** (clone du dépôt public, CI), la bibliothèque est vide et valide. L'onglet Bible montre alors le
  psautier latin de l'office, qui vient de la base de contenu.
- **Aucun mot changé.** Seuls changements : le signe d'alinéa de la Vulgate va dans une colonne, les espaces des bouts de
  verset sont ôtées, et un blanc est remis entre deux mots que le fichier avait collés. Ces endroits sont listés dans
  `packages/content-builder/src/library/glued-words.ts` (33 dans la Crampon ; étiquettes de la Vulgate). La construction
  compare chaque verset à sa source et s'arrête à la première différence.
- **L'onglet Bible** : choix de la version, deux versions l'une sous l'autre, livres et chapitres, référence tapée
  (« Jn 3, 16 »), recherche de mots, surlignages, signets et notes gardés sur le téléphone, partage. Un verset partagé porte
  sa référence, le nom de la Bible et la mention que sa licence demande.

### Ce qui diffère de l'étude

| Étude | Fait | Pourquoi |
|---|---|---|
| Premier lot : Glaire, Crampon 1923, Sacy (section 2) | Fillion, Vulgate, Tours, néo-Crampon | Les textes que le propriétaire a fournis. Glaire et Sacy restent possibles, et ont de meilleurs droits |
| Glaire proposé d'abord (section 4) | Fillion, si elle est là ; sinon la première de la bibliothèque | Pas de Glaire. Dans la version publique, c'est donc la Crampon |
| Une base par Bible (section 5) | Une base pour toutes, à part de celle du latin | Un seul fichier à installer. Une Bible s'ajoute ou se retire à la construction, sans toucher au latin du missel |
| Table de correspondance verset par verset (section 5) | Psaumes et chapitres seulement (`psalm-numbers.ts`, `chapter-match.ts`) | Suffit pour lire deux Bibles ensemble : un chapitre qui ne se répond pas verset à verset se montre entier. **Ne suffit pas pour la messe** |
| Bible dans la messe (sections 3 et 4) | Rien : la messe reste en latin | Demande la table, les contrôles de la section 6 et la relecture |

### Pas fait, pas prouvé

- **La mention CC BY-SA ne se lit que dans un verset partagé.** Réglages, « Sources et licences », ne nomme encore aucune Bible
  (`apps/mobile/src/screens/settings/credits.tsx`). À ajouter avant toute publication.
- Aucun texte n'est comparé à son livre imprimé. La Crampon l'est à l'édition en ligne pour **quatre chapitres** seulement
  (178 versets).
- La Crampon garde des fautes de son édition en ligne (Mt 19, 29 ; Jon 1, 3 et 10 ; Jon 2, 9), à soumettre au propriétaire. Fillion et
  Tours ont pu garder des mots collés : la construction les liste, elle n'y touche pas.
- Défauts connus des copies de Fillion (section 2) : non contrôlés dans ce fichier.

## 1. Contexte

- Le propriétaire veut que l'utilisateur **choisisse** sa traduction : Grande Bible de Tours, Crampon, Fulcran Vigouroux,
  Fillion, et les autres Bibles libres de droits.
- Le plan d'avant ne retenait qu'une Bible : Fillion, contrôlé avec Glaire.
- **Mesuré dans la base publique** (temporal, sanctoral et communs de la messe) : 95 à 100 % des introïts, lectures,
  graduels, traits, évangiles, offertoires et communions portent une référence biblique. Oraisons, secrètes,
  postcommunions et séquences : aucune.
- Sur 3 271 lignes de référence, **3 251 (99 %) ont une forme régulière** : 2 764 simples, 487 qui réunissent deux
  passages. 20 sont à traiter à la main. Les noms de livres ont plusieurs abréviations (« Joann », « Joannes », « John »).
- Sur les 2 764 simples, 1 373 viennent des Psaumes : la numérotation des psaumes décide de tout.

## 2. Les Bibles

| Bible | Traduite de | Droits en France | Texte numérique | Décision proposée |
|---|---|---|---|---|
| **Glaire**, édition Vigouroux de 1905 | Vulgate | Libre : Glaire m. 1879, Vigouroux m. 1915 | Wikisource : 73 livres, tout corrigé au moins une fois sur le fac-similé | **Premier lot, par défaut** |
| **Crampon 1923** | Hébreu et grec | Libre, que l'œuvre soit anonyme (1994) ou que ses réviseurs soient nommés (2015) | Wikisource : 73 livres, tout corrigé au moins une fois | **Premier lot**, avec avertissement |
| **Sacy**, éditions de 1855 et 1841 | Vulgate | Libre : Sacy m. 1684 | Wikisource : complet, presque tout corrigé ; deux éditions réunies | **Premier lot**, avec avertissement |
| **Fillion** | Vulgate ; retouche de Sacy | Libre : m. 1927, libre depuis 1998 | Quatre copies, toutes abîmées de la même façon | Second lot, après correction sur l'imprimé |
| **Grande Bible de Tours**, 1866 | Vulgate | Libre : Bourassé m. 1872, Janvier m. 1888 (une seule source, sans effet) | Texte balisé publié par Scriptura, d'après La Porte Latine ; aucune licence vue | Second lot, après accord écrit |

Pas retenues pour l'instant : Crampon 1939, 1952 et 1960 (réviseurs nommés, encore protégées en tout ou partie, au plus
tard jusqu'en 2042), Crampon 2023 (protégée), Arnaud, Bayle et Allioli (aucun texte relu). Jérusalem, Maredsous, Osty et
AELF : protégées.

### Ce qu'il faut savoir

- **« La Bible de Vigouroux » est celle de Glaire.** Vigouroux a écrit les introductions et les notes. Sa Polyglotte donne
  aussi le français de Glaire (vérifié, deux sources). L'app dit « Glaire, édition Vigouroux », jamais « Vigouroux » seul.
- **Le fichier « Glaire et Vigouroux 1902 »** qui circule (JesusMarie, dépôt `VulgateGlaire`) n'est pas prouvé être Glaire :
  le texte diffère du livre, et la responsable du dépôt dit l'origine « à confirmer ». À écarter.
- **Fillion** : les copies en ligne mettent aux pronoms divins des majuscules que le livre n'a pas (Ps 2:7, vérifié sur
  l'édition de 1924), et le psaume 17 y est abîmé. La licence CC0 du dépôt `bible-fillion` ne nomme pas l'ePub dont il part.
- **Tours** : le texte de levangile.com n'a que 66 livres (ni Sagesse, ni Ecclésiastique) et interdit la reproduction.
- **Sacy** : vient de Port-Royal et paraphrase parfois. L'édition numérisée est celle d'une société biblique protestante ;
  quatre passages témoins y sont catholiques, le reste n'est pas contrôlé.

## 3. En face du latin du missel

Une vingtaine de passages lus, choisis pour leurs pièges.

- **Glaire, Sacy, Tours et Fillion suivent la Vulgate**, donc presque toujours le missel.
- **Crampon suit l'hébreu et le grec.** Il s'écarte du chant en Is 45:8 (*Rorate*), Ps 42:4 (*Introibo* : la « jeunesse »
  n'y est pas), Ps 109:3 (graduel de minuit à Noël), Job 19:25-27. Il convient aux épîtres et aux évangiles.
- **Le pire cas est silencieux.** Eccli 24:23-31, lu aux fêtes de la Vierge, tombe chez Crampon sur un autre passage. Sans
  table de correspondance, l'app montrerait un mauvais texte sans aucune erreur.
- **Même Glaire a ses pièges** : il renumérote la fin du psaume 9, le psaume 115 et le psaume 147.
- **Des chants ne sont dans aucune Bible** : latin plus ancien que la Vulgate (« Puer natus est »), adapté (« Dum medium
  silentium »), ou composé (« Benedicta sit »). Il leur faut une traduction faite pour le missel.

## 4. Décision proposée pour l'utilisateur

Vaut pour la messe, où rien n'est codé. Dans l'onglet Bible, le choix se fait par le nom de la version, en haut de la page.

1. **Réglages, « Bible française »** : une liste. Chaque Bible montre son nom, son année, et d'où elle est traduite.
   Le choix se change aussi depuis la source affichée sous un texte.
2. **Par défaut : Glaire**, la plus littérale en face du latin, complète et relue. Son français est un peu raide : c'est le
   prix de la fidélité, et l'utilisateur peut en changer.
3. **Épîtres, évangiles et leçons : la Bible choisie**, quelle qu'elle soit.
4. **Chants : une Bible faite sur la Vulgate.** Si l'utilisateur a choisi Crampon, le chant vient de Glaire, et l'app le dit.
   Quand aucune Bible ne rend le chant, l'app dit que la traduction manque.
5. **Sous chaque texte** : « Bible Glaire, Rm 13, 11-14. Traduite de la Vulgate. » Avec Crampon : « Traduite de l'hébreu et
   du grec : le sens peut différer du latin. » Si les numéros diffèrent, l'app montre les deux.
6. **Rien n'est coupé ni retouché.** Si le missel s'arrête au milieu d'un verset, le verset entier est montré, et l'app le
   dit. « Fratres » et « In illo tempore » ne sont pas dans la Bible : l'app ne les ajoute pas.
7. **Oraisons, secrètes, postcommunions, séquences, ordinaire** : hors de ce choix. Une seule traduction pour tous.

## 5. Données

Fait le 26 décembre 2026 : une base à part, commune à toutes les Bibles, et une fiche par Bible. Reste à faire pour la messe : la
table de correspondance.

- **Une base par Bible**, à côté de la base publique, et non dedans. Raisons : licence séparée (CC BY-SA), retrait ou ajout
  d'une Bible sans reconstruire le latin, taille mesurable une par une.
- Table des versets : livre, chapitre, verset, texte, **tels que dans la source**, avec les numéros de la source.
- Table de correspondance : référence de la Vulgate vers référence de cette Bible, **verset par verset**. « Ajouter 1 au
  psaume » ne suffit pas.
- Une fiche par Bible dans `content/sources/`, avec l'édition, la page source et la date de lecture.
- Toutes les Bibles sont dans l'app : elle reste hors ligne. Taille à mesurer avant de décider (**supposé** : 5 à 10 Mo par
  Bible).
- La même table sert la phase 8 (lire la Bible entière).

## 6. Contrôles avant de montrer un texte

1. **Chaque référence du missel, dans chaque Bible** : le passage existe, sans verset manquant. Tout écart est classé.
2. Liste de pièges gardée par des tests : Ps 9, 115 et 147, Ps 109:3, Eccli 24, Is 9:6, Is 45:8, Job 19.
3. Aucun caractère perdu entre la source et la base ; aucun texte corrigé, sauf coquille prouvée sur l'image et notée.
4. **Relecture humaine** des passages du missel, face au fac-similé (spécification, phase 7). Environ 1 200 références
   distinctes par Bible : commencer par Glaire, dimanches et fêtes de Ire classe d'abord.

## 7. Conséquences

- L'app aura du français pour les lectures bien avant les oraisons : l'écran doit le dire.
- Trois Bibles, c'est trois relectures. Une Bible non relue reste marquée « non relue » en développement, et ne sort pas.
- Droit moral, sans fin : nommer le vrai traducteur, ne rien altérer.

## 8. Points du propriétaire

**À régler avant toute publication**, du plus simple au plus long :

- **La Crampon** (point 2) : accepter CC BY-SA 4.0. Dire qui a préparé le fichier, et ce que cette personne a changé. Que faire
  des fautes de l'édition en ligne : les garder, ou les signaler à l'éditeur ? Recommandation : les signaler, sans les
  corriger ici.
- **La Vulgate** : la page du *Clementine Vulgate Project* ne répond plus. L'étude du collaborateur (PR `noasman971/vigilia#13`,
  pas mergée) dit avoir lu, dans une copie archivée de 2017, que le projet verse son texte au domaine public : **rapporté**, à
  relire. Recommandation : relire cette copie, noter la phrase dans la fiche, puis choisir le statut.
- **Tours et Fillion** (points 3 et 4) : accord écrit de Scriptura, et de La Porte Latine pour Tours. La même étude rapporte que
  Scriptura accueille la réutilisation si on le cite, ce qui n'est pas une licence, et propose cinq questions à lui poser.
  Recommandation : une seule lettre pour les deux Bibles.
- **Sans réponse** : (a) publier avec la Crampon seule, ou (b) reprendre Glaire depuis Wikisource (point 1). Recommandation :
  (b), car la Crampon ne suit pas le latin du missel (section 3).

Aucune lettre n'est partie. Points de l'étude, tels que posés le 25 décembre :

1. **Télécharger Glaire 1905, Crampon 1923 et Sacy depuis Wikisource ?** Textes du domaine public ; site sous CC BY-SA 4.0 ;
   taille non affichée (**supposé** : 5 à 10 Mo chacune). Recommandation : oui, en commençant par Glaire.
2. **Admettre la licence CC BY-SA 4.0 pour ces textes ?** Wikisource dit son domaine public réutilisable « sans aucune
   restriction », mais affiche CC BY-SA sur chaque page : contradiction non résolue. Recommandation : oui, avec crédit à
   Wikisource et une base séparée par Bible. Point non réglé : la compatibilité de cette licence avec l'App Store.
3. **Tours** : écrire à La Porte Latine et à Scriptura pour leur accord et leur fichier. Sinon, refaire le texte depuis les images
   de 1866, avec relecture complète.
4. **Fillion** : corriger sur l'imprimé les passages du missel, ou attendre un meilleur texte. Recommandation : après Glaire.
5. **Sacy** : accepter une Bible liée à Port-Royal, avec une mention claire ? Recommandation : oui, jamais par défaut.
6. **Traduction des chants et des oraisons** : source encore à trouver (pistes : Guéranger, Van Caloen, traduction de
   l'association). Non étudiée ici.

## 9. Sources principales

- Glaire : <https://fr.wikisource.org/wiki/La_sainte_Bible_selon_la_Vulgate_(J.-B._Glaire)> ; images de 1905 :
  <https://archive.org/details/la-sainte-bible-traduction-par-abbe-glaire-revue-par-vigouroux-1905>
- Crampon : <https://fr.wikisource.org/wiki/Bible_Crampon_1923>. Autre voie : module CrossWire `FreCrampon` (5,09 Mo, « Public
  Domain »), mais l'auteur de la saisie la publie ailleurs sous une licence non commerciale.
- Sacy : <https://fr.wikisource.org/wiki/Bible_Sacy>
- Fillion : <https://github.com/janvier-s/bible-fillion> ; images : <https://archive.org/details/sainte-bible-fillion-t.-1-1923>
- Tours : images, <https://archive.org/details/bnf-bpt6k1044316d>. Scriptura a refusé la lecture automatique : son texte
  n'est connu que par des extraits de moteur de recherche.
- Décès de Bourassé et de Glaire : Catholic Encyclopedia. Dates de Crampon, Vigouroux et Fillion : détail et preuves dans les
  notes de travail (`.cache/phase-7/bibles-francaises.json`, hors Git).
