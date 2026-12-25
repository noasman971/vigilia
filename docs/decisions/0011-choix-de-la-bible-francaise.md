# 0011. Choix de la Bible française

- Date : 2026-12-25
- Statut : **proposée**. Le choix par l'utilisateur est demandé par le propriétaire (25 décembre 2026) ; les
  téléchargements, la licence CC BY-SA et les accords à demander attendent sa réponse (section 8)
- Phase : 7, « Français » ; sert aussi à la phase 8 (Bible)
- Liens : ADR [0003](0003-sqlite-embarque-et-liste-blanche-des-droits.md), [0007](0007-schema-definitif-du-contenu.md),
  [0009](0009-architecture-de-l-app.md) ; [sources-et-droits.md](../sources-et-droits.md)

« Vérifié » : lu sur la page citée le 25 décembre 2026, puis contrôlé par une seconde recherche. « Supposé » : le reste.
Aucun texte de Bible n'a été téléchargé pour cette étude. Ce n'est pas un avis d'avocat.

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
