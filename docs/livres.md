# Livres

Lire un livre entier, hors ligne, et reprendre où l'on s'est arrêté (issue 28 du dépôt). Dix-sept livres pour l'instant : *L'Imitation de
Jésus-Christ*, traduite par Lamennais, l'*Épître aux Corinthiens* de saint Clément de Rome, les *Lettres*
de saint Ignace d'Antioche, les deux *Apologies* et le *Dialogue avec Tryphon* de saint Justin, *De l'unité de l'Église* de saint Cyprien et *Contre les hérésies* de saint Irénée, traduits par Genoude, les
*Homélies sur l'Hexaéméron* de saint Basile, traduites par l'abbé Auger, *Les Confessions* de saint Augustin, traduites par Louis Moreau, sa *Cité de Dieu*, traduite par Émile Saisset, *Les Dialogues* de saint Grégoire le Grand, abrégés et traduits par l'abbé Henry, *Les Catéchèses* de saint Cyrille de Jérusalem, traduites par Antoine Faivre, et, dans l'app d'essai seulement, la *Vie de saint Antoine* de saint Athanase, d'après Arnauld d'Andilly, *Du sacerdoce* de saint Jean Chrysostome, traduit par J.-B. Jeannin, *De la Trinité* de saint Augustin, traduit par MM. Duchassaing et Devoille, les *Homélies sur saint Matthieu* de saint Jean Chrysostome, traduites par J.-B. Jeannin, et *La Didachè*, d'un auteur inconnu, traduite par l'abbé Auguste Laurent. Code : `apps/mobile/src/books/`, écrans `apps/mobile/src/screens/books/`, commande
`packages/content-builder/src/books/`. Choix des livres et droits : [etudes/bibliotheque.md](etudes/bibliotheque.md).

## Règles

- **Le texte se montre tel que sa source le donne.** Rien n'est modernisé, corrigé ni complété ; un passage absent s'affiche absent.
- **Aucun texte de livre dans Git.** La commande va le chercher et l'écrit dans `content/private/bibliotheque/`. Les tests ont un livre
  inventé.
- **Rien au bas des écrans.** L'édition, la licence et ce qui manque sont dans « À propos de ce livre ».
- **Un livre par PR**, avec sa fiche dans `content/sources/`.

## Dans l'app

| Écran | Adresse | Ce qu'on y fait |
|---|---|---|
| Livres | `/livres` | La liste : titre, auteur, traducteur. En tête, « Pères de l'Église », avec leur nombre de livres. Au-dessus de l'étagère de l'app d'essai |
| Chercher dans les livres | `/livres/recherche` | Un titre ou un mot, dans tous les livres ou dans un seul ; plus bas, « Chercher dans les livres » |
| Pères de l'Église | `/peres` | Chaque Père, du plus ancien au plus récent : nom, siège, dates, et ses livres. À la fin, « Auteur inconnu » : les livres de l'Église ancienne que personne n'a signés |
| Table | `/livre/imitation` | « Commencer la lecture », puis « Reprendre la lecture » ; les parties se déplient, sauf s'il n'y en a qu'une ; « Vous en êtes là » marque le chapitre |
| Lecture | `/livre/imitation/3.21` | Un chapitre par page. En bas, le chapitre suivant et le précédent. En haut, « Écouter » ([ecoute.md](ecoute.md)), la taille du texte, l'interligne et la lumière |
| Note | `/livre/imitation/note?chapitre=3.21&passages=4.0.120` | Écrire, changer ou ôter la note d'un passage |
| À propos | `/livre/imitation/a-propos` | Édition, lien, ce qu'il faut savoir du texte avant de s'y fier (« À savoir », `notices`), historique de chaque page de la source (qui a transcrit le texte, `histories`), licence, ce qui reste à vérifier, ce qui n'y est pas, fautes d'impression corrigées par la source, fautes de copie corrigées par Vigilia ; au-delà de vingt, leur liste se déplie quand on la demande |

- **Reprise** : la place est la première ligne visible, et la part déjà passée de cette ligne. Elle tient donc si la taille du texte change. Une
  place par livre, sans limite de temps. Gardée à l'ouverture d'un chapitre, à chaque arrêt de la page et quand l'app passe derrière une autre.
- **Un chapitre recouvert par un autre se tait** : iOS lui dit « défilement fini » quand une page le couvre, et sa place aurait remplacé
  celle qu'on lit (vu sur l'iPhone simulé, tenu par un test).
- Couper « Reprendre là où j'étais » oublie les places ; « Effacer mes données » aussi. Elles ne sont pas dans la sauvegarde
  ([vie-privee.md](vie-privee.md)).
- **Un passage que l'édition n'a pas** se dit à sa place, en rouge : ces mots sont de l'app, pas du livre. Une partie entière absente (`absent`, le livre quatrième des *Dialogues*) a sa ligne dans la table, « Absent de cette édition ».
- **Livre absent** (un clone, la CI) : il n'est pas dans la liste, et son adresse dit qu'il n'est pas dans cette version. Pendant
  leur installation, l'écran dit que les livres s'installent ; arrêtée, il dit pourquoi, avec « Réessayer ».

### Signets, surlignages et notes

Depuis le 31 décembre 2026. Les gestes, les cinq couleurs et les feuilles de la Bible, sur les mêmes pièces (`verse-actions.tsx`, `note-editor.tsx`,
`passage-share-sheet.tsx`). Code : `src/screens/books/book-notes.ts`, `book-line.tsx`, `chosen-sentences.tsx`.

- **On touche une phrase**, une ou plusieurs dans le même chapitre. La coupe est dans `src/books/sentences.ts` : elle ne tombe ni dans une abréviation
  (« S. Paul ») ni dans une référence (« Rom. VIII, 3 ») ; dans le doute, deux phrases restent ensemble. Un numéro de paragraphe et une phrase de Vigilia
  ne se touchent pas. Avec un lecteur d'écran, chaque phrase a sa ligne.
- **Ce qui se garde** (`book-notes.v1`, à part de la Bible) : des places, jamais un mot du livre. L'empreinte est celle du **chapitre** : une faute corrigée
  dans un autre chapitre ne fait rien perdre. Dans celui-ci, la marque reste dans « Mes versets », dite « Texte introuvable » ; elle ne se pose pas ailleurs.
  Un signet tient au chapitre : il ne se perd pas.
- **Copier, partager** : le passage, puis l'auteur, le titre, le chapitre, le traducteur, et ce que la fiche demande de dire (CC BY-SA, ou la provenance de
  Fribourg ; `readBookCredit`). « […] » marque une phrase passée.
- **« Mes versets »** a deux côtés, « Bible » et « Livres ».

### Chercher dans les livres

Depuis le 31 décembre 2026. Un champ en haut de « Livres » et de « Pères de l'Église », une loupe dans la table et dans la lecture, et dans « Chercher »,
une partie « Livres ». Code : `src/books/search-books.ts` (la recherche), `book-excerpt.ts` (l'extrait), `book-address.ts` (l'adresse d'un passage).

- **Adresse** : `/livres/recherche`, avec `mots`, et `livre` pour un seul livre. Un passage : `/livre/x/3.21?ligne=4&debut=120&fin=180&mots=…` ; les places
  se comptent dans l'alinéa montré, sans ⟦ ⟧ (`readLineText`).
- **Titres** : titre du livre, auteur, traducteur, titre d'une partie ou d'un chapitre. **Texte** : tous les livres de l'app, ou celui d'où l'on vient.
- **Mêmes règles que la Bible, même code** (`src/search/word-match.ts`) : ni accents ni capitales, « œ » vaut « oe », un début de mot suffit, tous les mots
  dans le même alinéa. Les mots écrits à la suite passent d'abord.
- **Une phrase de Vigilia (`missing`) ne répond jamais.** Un livre `a_clarifier` n'est pas dans la base publique : il ne peut pas y répondre.
- **Pas d'index dans la base.** Quand l'écran de recherche s'ouvre, l'app lit chaque chapitre une fois et le garde replié (sans accents ni capitales), un par
  tranche, tant que le téléphone est libre ; un mot se cherche ensuite dans ces longues chaînes (`src/search/folded-lines.ts`, partagé avec la Bible). Tapé avant la
  fin, il lit lui-même ce qui manque. Un mot nouveau arrête la recherche d'avant. Tout s'oublie quand l'écran se ferme. Mesuré sous Hermes, dans les
  dix-sept livres ([performance.md](performance.md)) : préparation, 0,5 s par tranches de 12 ms au plus ; puis tous les résultats d'un mot 85 ms après la lettre, attente
  voulue de 60 ms comprise ; 10 Mo de mémoire, 4 dans l'app publique. **Pas mesuré sur un téléphone.**
- **Le retour ramène à la liste**, à la même place. Regarder un passage trouvé ne déplace pas « Vous en êtes là » dans un livre commencé ; passer au
  chapitre suivant, si.

### Renvois entre la Bible, la messe et les livres

Depuis le 31 décembre 2026. **Un renvoi n'existe que si une source le dit** : une référence écrite dans le missel latin ou dans un livre. Rien par ressemblance,
rien de mémoire. Une référence qui ne se lit pas avec certitude reste telle quelle dans le texte.

| Où | Ce qui s'ouvre |
|---|---|
| Sous un chapitre de la Bible, « Lu à la messe » | Les messes de 1962 qui le lisent ou le chantent, et leur prochain jour ; la messe de ce jour |
| Sous un chapitre de la Bible, « Chez les Pères » | Les livres qui le commentent, puis ceux qui le citent ; le livre, au passage |
| La référence au-dessus d'un texte de la messe | La Bible, au premier verset |
| Une référence écrite dans un livre, en rouge | La Bible, au verset. Avec un lecteur d'écran, elle a sa ligne sous la phrase |
| Le titre d'une homélie sur saint Matthieu, souligné | Le passage qu'il donne |
| « L'évangile du jour », « Lire un Père sur cet évangile » | L'homélie dont le titre donne ces versets |
| Un extrait de la Chaîne d'or, l'œuvre soulignée | Cette œuvre, si elle est dans l'app. Un nom de Père seul n'ouvre rien |

**Rien à montrer, rien d'affiché** : sans la base des livres, aucun de ces liens n'existe, sauf celui de la messe vers la Bible.

**Construction** (`content-builder/src/links/`), à la fin de `contenu:bibliotheque` : des tables `links/…` dans la base des livres, des adresses seulement
(types : `content-schema/src/link-documents.ts`). `verifier-droits` refuse une table qui aurait une phrase, ou un renvoi vers un livre absent de la base : un
livre `a_clarifier` n'a donc aucun renvoi dans l'app publique. La commande donne le compte, livre par livre.

- **Numéros** : ceux de la Vulgate, dans le missel comme dans les livres. L'app les traduit par `chapter-match.ts` (psaumes, Joël, Malachie). `src/links/`.
- **Messes** : composées par le moteur, jour après jour, de 2026 à 2053, et non lues fichier par fichier : seules y sont celles que le missel dit vraiment, avec
  leurs textes pris à un commun. Une férie qui redit la messe du dimanche ne se répète pas. Le prochain jour se cherche sur le téléphone, dans l'année qui vient.
- **Contrôle des références d'un livre** (`check-reference.ts`) : ces vieilles éditions se trompent souvent de numéro (« Matth. II, 18 » pour « XI, 18 »). Les
  mots rares de la phrase citée sont cherchés autour du verset, dans nos trois Bibles. Pas un n'y est, ou presque tous sont ailleurs : la référence est écartée.
  Le contrôle ne fait qu'écarter ; il ne corrige pas un numéro, et ne crée jamais un lien.
- **Homélies** (`commented-passage.ts`) : le passage du titre, « Ch. V, 1, jusqu'au verset 17 ». « Jusqu'au » s'arrête juste avant. Trois titres que l'ouverture
  de l'homélie contredit sont écartés (XXXVIII, XLV, LIII), et la fin d'un quatrième (LXXXIX).
- **Chaîne d'or** (`named-work.ts`, `named-chapter.ts`) : ses numéros viennent d'autres éditions. Quand un autre chapitre ressemble bien plus à l'extrait, ou quand
  l'homélie nommée commente d'autres versets, l'extrait n'ouvre que la table du livre.

Compte du 31 décembre 2026 :

| Livre | Trouvées | Reliées | Sans livre sûr | Hors de la Bible | Mal numérotées |
|---|---|---|---|---|---|
| *Les Catéchèses* (public) | 1 511 | 1 323 | 176 | 5 | 7 |
| *Homélies sur l'Hexaéméron* (public) | 83 | 80 | 2 | 0 | 1 |
| *Vie de saint Antoine* (essai) | 93 | 91 | 1 | 0 | 1 |
| *Du sacerdoce* (essai) | 92 | 90 | 1 | 0 | 1 |
| *De la Trinité* (essai) | 801 | 683 | 59 | 4 | 55 |
| *Homélies sur saint Matthieu* (essai) | 1 051 | 809 | 46 | 34 | 162 |

Les autres livres n'écrivent aucune référence. À quoi s'ajoutent 85 titres d'homélies (essai), 349 extraits de la Chaîne d'or (73 dans l'app publique) et
3 353 lectures de 380 messes.

**Ce qui reste faux** : le livre imprimé se trompe parfois sans que rien ne le montre (une allusion sans citation). Au dernier tirage, 2 références sur 50 dans
tous les livres, 1 sur 50 dans les livres publics (*Hexaéméron*, IV : Isaïe 40, 20 pour 40, 22). Le lien va alors où le livre le dit.

**Formes lues**, sans les points ni les virgules ; chapitres en chiffres romains ou arabes :

| Livre | Écrit |
|---|---|
| Genèse | Gen, Genes, Genès, Genèse, Gn |
| Exode, Lévitique, Nombres, Deutéronome | Exod, Ex, Exode ; Levit, Lev, Lévit ; Num, Nomb ; Deut, Deuter |
| Josué | Josue, Jos |
| Livres des Rois, à la Vulgate | 1 Reg, I Rois, 1 Rois ; 2 Reg, II Rois ; 3 Reg, III Rois ; 4 Reg, IV Rois, 4. Rois |
| Chroniques, Néhémie | 2 Paral, II Par ; 2 Esdr |
| Job, Psaumes, Proverbes | Job, Jb ; Ps, Psal, Psalm ; Prov, Proverb, Pr |
| Ecclésiaste, Cantique, Sagesse, Ecclésiastique | Eccle, Ecclé ; Cant ; Sag, Sap ; Eccli, Sirach |
| Isaïe, Jérémie, Lamentations, Baruch | Isaï, Isaïe, Is, Isa ; Jérém, Jerem, Jér, Jer ; Lament ; Bar, Baruch |
| Ézéchiel, Daniel | Ezéch, Ezech, Ezéchiel ; Dan, Daniel, Dn |
| Petits prophètes | Osée, Osee ; Joël ; Amos, Am ; Jon, Jonas ; Mich ; Nahum ; Habac, Ha ; Soph ; Agg ; Zach, Zachar ; Malach, Mal |
| Évangiles | Matth, Matt, Mt, Math ; Marc, Mc ; Luc, Lc ; Jean, Joh, Jn |
| Actes, Romains | Act, Ac ; Rom, Rm |
| Corinthiens (I ou 1, II ou 2) | Cor, Co, Corinth |
| Galates, Éphésiens, Philippiens, Colossiens | Gal, Galat ; Eph, Ephes, Ephés, Ep ; Philipp, Phil, Philip, Ph ; Coloss, Col, Colos |
| Thessaloniciens, Timothée (I ou 1, II ou 2) | Thess, Thes, Thessal, Th ; Tim, Timot, Timoth |
| Tite, Hébreux, saint Jacques | Tit, Tt ; Heb, Hebr, Hébr, Héb ; Jac, Jacq, Jacques, Jc |
| Saint Pierre, saint Jean (I ou 1, II ou 2) | Petr, Pet, Pierre ; Jean, Joh, Joan, Johan |
| Apocalypse | Apoc, Apocal |

**Rangées à part, jamais reliées** : « Ibid. », « Ib. », « Id. » (259) ; « Eccl. », « Eccles. » (14), l'Ecclésiaste ou l'Ecclésiastique ; « Cor. », « Tim. »,
« Petr. », « Pierre », « Paralip. » sans numéro (11) ; « Jud. » (1), les Juges ou saint Jude. De même un chapitre sans son livre, « (V, 3) » (64 parenthèses),
une faute du nom (« LucII », « Phi. I », « I cor. », « P. CXVIII »), un quatrième livre d'Esdras, et les renvois d'un livre à lui-même (« Catéch. VI »).

### Parole d'un Père

Depuis le 31 décembre 2026. À l'accueil, une citation par jour de l'année, 366 en tout, 29 février compris : la même pour tous, chaque année, sans connexion.
La toucher ouvre le livre à cet endroit ; « Partager » l'envoie avec sa source. Elle suit le jour choisi dans le calendrier. Sans la base des livres, rien.

**Pas encore relues par une personne.** Claude les a choisies ; un prêtre doit les relire. La liste avec les textes se garde hors de Git,
`content/private/citations-a-relire.md`.

- **Le choix** : une à trois phrases entières et voisines, mot pour mot, lues dans leur contexte. Écartées : les mots d'un adversaire que le Père rapporte, une
  objection, une citation de la Bible seule, une polémique contre un peuple, une phrase qui dit autre chose une fois seule, une faute de copie connue.
- **Les livres** : ceux des Pères de l'app publique, et eux seuls. L'app d'essai a la même liste. Une citation au plus par chapitre : le nombre de chapitres
  fait donc la part de chacun. Saint Augustin a plus de la moitié de l'année ; jamais le même livre deux jours de suite.

| Livre | Citations | Livre | Citations |
|---|---|---|---|
| *Les Confessions* | 113 | *Dialogue avec Tryphon* | 17 |
| *La Cité de Dieu* | 101 | *Lettres* de saint Ignace | 7 |
| *Contre les hérésies* | 56 | *Homélies sur l'Hexaéméron* | 6 |
| *Les Catéchèses* | 24 | *Épître aux Corinthiens* | 4 |
| *Dialogues* de saint Grégoire | 19 | *De l'unité de l'Église* | 1 |
| *Apologies* de saint Justin | 18 | | |

- **Les fêtes à date fixe** : quand un passage convient, il est ce jour-là (saint Joseph le 19 mars, saint Benoît le 21). L'app n'annonce jamais ce lien. Les
  fêtes mobiles ne comptent pas : la liste ne change pas d'une année à l'autre.
- **Dans Git, aucune phrase** : `packages/content-builder/daily-quotes.json` donne, pour chaque jour, le livre, le chapitre, l'alinéa, le début, la fin et une
  empreinte du passage. `contenu:bibliotheque` relit le passage dans le livre et **s'arrête** si l'empreinte ne correspond plus. La base ne reçoit que les adresses
  (`links/quotes`). Un livre absent du poste laisse ses jours vides, et le compte rendu le nomme.
- **Changer une citation** : changer sa ligne, avec l'empreinte du nouveau passage (`digestQuote`, `src/links/daily-quotes.ts`), puis reconstruire.

## Le format d'un livre

Trois sortes de documents, dans la base des livres. Types : `packages/content-schema/src/book-documents.ts`.

| Document | Contenu |
|---|---|
| `books` | La liste : pour chaque livre, titre, auteur, traducteur, et le Père de l'Église s'il en est un (`father`), ou la date d'un livre ancien dont l'auteur est inconnu (`ancient`). Chaque source y donne sa part (`parts`) |
| `book/<livre>` | Ce qu'est le livre (édition, lien, jour du relevé, ce qui n'y est pas, fautes corrigées par la source), ses parties et leurs chapitres |
| `book/<livre>/<chapitre>` | Le texte d'un chapitre, un alinéa par ligne. ⟦ ⟧ : italiques du livre. `{ "centered": … }` : une ligne au milieu. `{ "missing": … }` : une phrase de Vigilia, à la place d'un passage que l'édition n'a pas |

- **Ce que le livre numérote** (`unit`) : des chapitres, sauf mention contraire. `section` : l'app dit « partie 2 », « Partie suivante ». `letter` : une lettre d'un recueil,
  nommée par son titre, « Lettre suivante ». `homily` : « homélie I », « Homélie suivante ». `catechesis` : « catéchèse I », « Catéchèse suivante ».
- **Chapitre sans titre** (`title` vide) : le livre ne lui donne qu'un numéro. La table montre ses premiers mots (`start`), et la page le nomme par son numéro.
- **Repère stable** : livre, chapitre, rang de l'alinéa : `imitation`, `3.21`, 4. Un chapitre sans numéro a le rang 0 de sa partie (`4.0`). Le
  livre est lié à une édition, dont l'empreinte est contrôlée : un rang ne bouge pas sans qu'on le sache. Une autre édition prendrait un
  autre nom.

## Une base à part

Depuis le 30 décembre 2026, les livres ont leur base : `livres.sqlite`, livrée sous `livres.db`. Avant, ils étaient dans la bibliothèque.

- **Pourquoi.** Une base se remplace entière quand un seul de ses octets change. Avec les Bibles, chaque livre ajouté aurait fait
  réinstaller 120 Mo sur le téléphone. Seule la base des livres se réinstalle maintenant.
- **Même schéma, même code, mêmes règles** que la bibliothèque : fiche, statut, document `sources`, versions publique et privée,
  `verifier-droits`. Une source y va si `library-sources.ts` la marque `isBook`. La construction refuse un livre dans la bibliothèque, et
  un autre texte dans la base des livres : l'app ne l'y chercherait pas.
- **Moins de place.** Un chapitre se range sur des pages entières, et le bout de la dernière est perdu. Avec les pages ordinaires de SQLite
  (4 096 octets), *L'Imitation* prenait 1,6 octet par octet de texte ; avec les plus petites (512), 1,1. Pas un mot ne change.

| Taille des pages | *L'Imitation*, 379 Ko de textes | Rapport |
|---|---|---|
| 4 096 octets, celle de la bibliothèque | 618 Ko | 1,63 |
| 1 024 octets | 437 Ko | 1,16 |
| **512 octets, celle des livres** | 414 Ko | 1,09 |

- **Le prix** : un texte se lit quatre fois moins vite, soit 0,14 ms au lieu de 0,03 (Mac M1, mesuré sur toute la bibliothèque). Un écran ne lit
  qu'un chapitre à la fois. La bibliothèque garde ses pages : plus petites, elles la ralentiraient et ne lui feraient rien gagner (− 6 % au mieux).
- **Dans l'app** : `useBookLibrary` (`library/library-context.tsx`). Chaque base s'installe de son côté ; si celle des livres s'arrête,
  l'écran le dit et propose de réessayer, et les Bibles s'ouvrent quand même.

## Aller chercher les livres : `npm run contenu:livres`

Trois sites, une requête par page (`src/books/book-page.ts`) :

- **Wikisource**, trois secondes entre deux : il refuse les demandes trop rapprochées. Un livre dont chaque chapitre a sa page (172 pour *Contre les hérésies*) se demande plutôt par images du
  volume, une demande par partie (`volume`, `from`, `to`) : le même texte, par la même API. La lecture contrôle qu'aucune image n'y manque. Cette réponse ne dit pas si les pages sont relues : le lire avant
  d'écrire la recette (`prop=proofread`).
- **Bibliothek der Kirchenväter**, université de Fribourg (`bkv.unifr.ch`), dix secondes entre deux : son `robots.txt` le demande. Elle dit ses textes libres d'emploi et
  demande d'en indiquer la provenance (https://bkv.unifr.ch/fr/about/copyrights, lu le 30 décembre 2026). Le même `robots.txt` ferme aux programmes ses images
  de pages et ses fichiers : ne jamais les prendre là. Un chapitre par page ; un livre de cent chapitres demande un quart d'heure. Ses notes, rangées sous le texte, ne se prennent pas.
  Ses textes sont tapés à la machine : la lecture leur rend l'apostrophe et le « œ » du livre imprimé, et ôte le blanc devant une virgule, sans toucher à un mot (`restoreSigns`).
- **Project Gutenberg** : une seule page porte le livre entier. Son `robots.txt` ne ferme que sa recherche. Un livre du domaine public s'y prend, se change et se diffuse sans payer, à condition
  d'ôter toute mention du site (licence jointe à chaque livre, 1.C, lue le 30 décembre 2026) : **l'app ne le nomme donc jamais**. Elle nomme qui a transcrit le livre, et mène à l'image du livre imprimé. La fiche
  dit d'où vient le fichier, dans les champs que l'app ne lit pas (`proof`, `digitalFile`).

**Un texte relu** (`src/books/reviewed-text.ts`) : quand la lecture automatique a trop de fautes pour une liste de corrections (1 143 pour *Les Dialogues*, davantage pour *Les Catéchèses*), le livre vient d'un fichier,
`content/private/livres-relus/<livre>.txt`, que Git ne garde pas et qu'aucun site ne donne. Il faut l'y mettre à la main, depuis le `.zip` remis avec la PR du livre ; sans lui, la commande le dit et s'arrête. Un alinéa par ligne, une ligne vide entre deux ;
« # » ouvre une ligne au milieu ; « [126] » marque le début de la page imprimée 126 ; « {démous|démons} » donne une faute de l'imprimeur et le mot que l'app montre : « À propos » les liste. La commande contrôle que toutes les pages de la recette (`pages`) y sont, dans l'ordre, puis l'empreinte du livre. **Garder ce fichier en lieu sûr** : le perdre oblige à tout relire.

Un seul livre : `npm run contenu:livres -- clement-corinthiens`. Relancer ensuite `npm run contenu:bibliotheque`, puis `npm run contenu:app`.

La commande lit la page, la découpe, et **s'arrête au moindre écart** : balise inconnue, nombre ou ordre des chapitres, titre qui n'a pas les
mots de la table imprimée, numéros des alinéas, fin du texte non marquée, mot coupé par une page et absent de la liste. Ce que le livre
imprimé fait de travers est écrit un par un dans la recette, un fichier par livre (`src/books/<livre>.ts`).

- **Dix découpages.** `splitDiscourses` : un recueil de discours, chacun avec son nom, son titre et des alinéas numérotés « I. », « II. » ; la recette dit combien, et un numéro absent ou déplacé arrête tout. `splitChapters` : un livre où le titre de chaque chapitre suit son numéro, au milieu de la page ; la recette donne le nombre de chapitres de chaque partie, ceux qui n'ont pas de titre, et la place de chaque passage manquant. `splitTitled` : un livre dont chaque partie a son sommaire, et chaque chapitre son titre ; la recette ne donne que le nom des parties et leur nombre de chapitres, l'empreinte garde les titres. `splitHomilies` : un recueil d'homélies dont la source fait une page par passage numéroté ; la recette donne le titre et le nombre de passages de chacune, et l'app garde leur numéro au milieu de la page. `splitPassages` : la même source, pour un livre sans homélies ; un passage fait un chapitre, ses premiers mots tiennent lieu de titre, et la recette donne leur nombre dans chaque partie. `splitHeaded` : une ouverture, puis des chapitres qui n'ont que leur numéro pour titre (« Chapitre II ») ; la recette donne leur nombre, et les numéros que la source écrit mal. `splitNumbered` : des chapitres qui n'ont qu'un numéro, au début de leur premier alinéa ; les numéros se suivent, et la recette donne le
  dernier, avec ceux que le livre imprimé passe ou écrit mal. `splitLetters` : un recueil, une page et un titre par lettre ; la recette compte les alinéas de l'introduction du traducteur, que l'app ne
  prend pas, pour qu'aucune lettre ne perde ses premiers mots. `splitBook` : un livre aux chapitres numérotés, avec sa table imprimée. `splitSections` : un livre sans table ; la recette donne la
  forme et le nombre des titres, et la place de chaque passage manquant. Un titre absent, en trop ou déplacé arrête tout. Elle ne cite pas leurs mots, car le
  dépôt est public : l'empreinte les garde.

- **Faute de copie** : elle se corrige sur l'image de la page imprimée, jamais de mémoire. La recette en donne les mots copiés, les mots justes et la page
  (`corrections`) ; le passage doit être une seule fois dans le texte, sinon tout s'arrête. « À propos » la montre.
- **Renvoi à une note** que l'app ne prend pas, « (Notes critiques) » (*La Didachè*) : la recette l'ôte (`removed`), avec les mots qui le précèdent et sa page. Il doit y être une seule fois, sinon tout s'arrête. « Ce qui n'y est pas » le dit.
- **Comment on les cherche** : l'image de chaque page est relue par le lecteur de texte de macOS, sur le poste, puis comparée mot à mot à la copie de Wikisource. Une
  personne ou l'agent regarde sur l'image chaque mot qui diffère. Un accent ou une ponctuation mal copiés ne se voient pas ainsi. Fait pour les livres de saint Clément, de saint Ignace,
  de saint Cyprien, de saint Justin, de saint Athanase, de saint Augustin et de saint Irénée (30 décembre 2026) ; pas pour *L'Imitation*. Le livre de saint Athanase a aussi été relu en entier, par
  un second agent : une faute qui fait un autre mot juste (« changer des psaumes ») ne se voit qu'ainsi.
- **Une copie lue à la machine et jamais relue** (l'*Hexaéméron*, 30 décembre 2026) demande plus : deux lectures de l'image, celle de macOS et celle d'archive.org. Un mot que les deux
  contredisent est une faute ; un mot qu'une seule contredit, un mot inconnu, une ponctuation ou un accent où les deux s'accordent contre la copie se regardent un à un. Un passage imprimé absent de
  la copie se voit aussi : ses mots restent sans pendant.
- **Ce que ces deux lectures ne voient pas** (*La Cité de Dieu*, 30 décembre 2026) : une faute qui fait un autre mot français (« dam », « quo », « eu »), sur une page mal imprimée où aucune des deux ne lit juste. Trois passes de
  plus : les mots rares de la copie, comptés dans tous les livres ; le dictionnaire du poste ; les capitales au milieu d'un mot (« célIbat »).
- **Dernière passe, sur le texte fini** (même livre, même jour) : il est comparé d'un bout à l'autre à la lecture des images, et l'on ne regarde que les écarts entre deux mots français, les mots coupés ou collés, et les fins
  de mot redites. Vingt-six fautes de plus : « leur en verra » pour « leur enverra », « du mensonge songe », « la table » pour « la fable ». À faire pour chaque livre qui vient.
- **Page « corrigée »** (`progress: 'C'`) : Wikisource ne la dit pas encore « validée ». La recette doit le dire, et la fiche dire qui a relu chaque page.
- **Texte contrôlé** : l'empreinte du résultat est dans la recette. Si Wikisource change le texte, la commande ne l'écrit pas : elle le range
  dans `.cache/livres/`, donne la nouvelle empreinte, et une personne compare avant de l'accepter.
- **Mots coupés par la page imprimée** : la source garde le trait de fin de page (« Évan- gile »). Neuf mots, recollés d'après une liste écrite.

**Tailles** (29 décembre 2026). *L'Imitation* est mesurée en entier. Pour les trois autres livres accordés, le texte est mesuré sur les pages de
Wikisource, préfaces comprises et notes ôtées ; leur place dans la base est **calculée** avec le rapport de *L'Imitation* (1,2 octet par
octet de texte nu, depuis la base à part).

| Livre | Texte | Dans la base |
|---|---|---|
| *L'Imitation de Jésus-Christ*, 115 chapitres | 357 Ko (fichier : 381 Ko) | 421 Ko, mesuré le 30 décembre 2026 (610 Ko avant la base à part) |
| *Épître aux Corinthiens*, 6 parties | 69 Ko (fichier : 72 Ko) | 75 Ko, mesuré : la base passe de 421 à 496 Ko |
| *Lettres* de saint Ignace, 7 lettres | 71 Ko (fichier : 75 Ko) | 78 Ko, mesuré : la base passe de 496 à 574 Ko |
| *Apologies* de saint Justin, 83 chapitres | 156 Ko (fichier : 172 Ko) | 192 Ko, mesuré : la base passe de 624 à 816 Ko |
| *Dialogue avec Tryphon* de saint Justin, 136 chapitres | 417 Ko (fichier : 444 Ko) | 475 Ko, mesuré : la base passe de 816 à 1 291 Ko |
| *Vie de saint Antoine*, préface et 94 chapitres | 165 Ko (fichier : 191 Ko) | 215 Ko, mesuré : la base d'essai passe de 1 291 à 1 506 Ko |
| *Homélies sur l'Hexaéméron*, 9 homélies | 274 Ko (fichier : 310 Ko) | 316 Ko, mesuré : la base d'essai passe de 1 506 à 1 822 Ko, la publique de 1 291 à 1 606 Ko |
| *Les Confessions*, 278 chapitres | 660 Ko (fichier : 704 Ko) | 769 Ko, mesuré : la base d'essai passe de 1 822 à 2 591 Ko, la publique de 1 606 à 2 375 Ko |
| *Contre les hérésies*, 168 chapitres et 4 avant-propos | 1 266 Ko (fichier : 1 335 Ko) | 1 381 Ko, mesuré : la base d'essai passe de 2 591 à 3 972 Ko, la publique de 2 375 à 3 756 Ko |
| *La Cité de Dieu*, 661 chapitres et 4 préfaces | 2 360 Ko (fichier : 2 556 Ko) | 2 719 Ko, mesuré : la base d'essai passe de 3 972 à 6 691 Ko, la publique de 3 756 à 6 475 Ko |
| *Du sacerdoce*, 64 passages | 257 Ko (fichier : 277 Ko) | 297 Ko, mesuré : la base d'essai passe de 6 691 à 6 988 Ko, la publique ne change pas |
| *La Didachè*, 16 chapitres | 18 Ko (fichier : 22 Ko) | 27 Ko : la base d'essai entière passe de 12 816 à 12 813 Ko quand cette traduction prend la place de celle de 1885 (30 Ko) ; la publique, qui ne l'a plus, de 7 655 à 7 626 Ko |
| *Les Dialogues*, trois livres, 82 chapitres et 3 préfaces | 309 Ko (fichier : 328 Ko) | 350 Ko, mesuré : la base d'essai passe de 7 017 à 7 367 Ko, la publique de 6 505 à 6 855 Ko |
| *Les Catéchèses*, procatéchèse et 23 catéchèses | 778 Ko (fichier : 789 Ko) | 800 Ko, mesuré : la base d'essai passe de 7 367 à 8 168 Ko, la publique de 6 855 à 7 655 Ko |
| *De la Trinité*, 222 chapitres et 4 préfaces | 1041 Ko (fichier : 1 122 Ko) | 1 179 Ko, mesuré : la base d'essai passe de 8 168 à 9 347 Ko, la publique ne change pas (base entière mesurée à la réunion des deux branches : 12 815 872 octets) |
| *Homélies sur saint Matthieu*, 90 homélies | 3 177 Ko (fichier : 3 419 Ko) | 3 468 Ko, mesuré : la base d'essai passe de 9 347 à 12 815 Ko, la publique ne change pas (base entière mesurée à la réunion des deux branches : 12 815 872 octets) |
| *De l'unité de l'Église*, d'un seul tenant | 45 Ko (fichier : 48 Ko) | 50 Ko, mesuré : la base passe de 574 à 624 Ko |
| *Introduction à la vie dévote* | 612 Ko | environ 0,7 Mo |
| *Le Combat spirituel* | 343 Ko | environ 0,4 Mo |
| *Traité de la vraie dévotion à la Sainte Vierge* | 277 Ko | environ 0,3 Mo |

Les dix-sept premiers, ceux que l'app a : 12,8 Mo dans la base d'essai, 7,6 Mo dans la publique. Les trois derniers, qui n'y sont pas encore : environ 1,4 Mo. Le plafond des bases (`apps/mobile/export-budget.json`) laissait 7,3 Mo avant les
livres des Pères : il en reste entre 0,1 et 0,3 Mo (**calculé**) : le prochain livre public demandera de le relever.

## Les Pères de l'Église

Seize œuvres, une par PR : tableau et droits dans [etudes/bibliotheque.md](etudes/bibliotheque.md). Leur liste est dans `src/books/fathers.ts` du constructeur. Un nom,
un siège et une date ne s'y écrivent qu'avec leur source, ici.

| Père | Siège | Dates | Sources, lues le 30 décembre 2026 |
|---|---|---|---|
| Saint Clément de Rome | Évêque de Rome | mort vers 99 | Wikipédia, « Première épître de Clément » ; Wikidata Q42887. Années de son pontificat discutées (« vers 92 » à « vers 98 ») : l'app ne les donne pas |
| Saint Ignace d'Antioche | Évêque d'Antioche | mort martyr à Rome, vers 107 ou 113 | Wikipédia, « Ignace d'Antioche » (« probablement en 107 ou 113 ») ; Wikidata Q44170 dit 108 |
| Saint Justin | Philosophe ; il n'eut pas de siège | mort martyr à Rome, vers 165 | Wikipédia, « Justin de Naplouse » ; Wikidata Q185117 |
| Saint Irénée de Lyon | Évêque de Lyon | mort vers 200 | Wikipédia, « Irénée de Lyon » (« probablement mort à Lyon vers 200 ») ; Wikidata Q182123 dit vers 202. Le missel le fête comme martyr ; Wikipédia dit que les circonstances de sa mort ne sont pas connues : l'app n'en dit rien |
| Saint Cyprien | Évêque de Carthage | mort martyr le 14 septembre 258 | Wikipédia, « Cyprien de Carthage » ; Wikidata Q190240 |
| Saint Athanase | Évêque d'Alexandrie | mort le 2 mai 373 | Wikipédia, « Athanase d'Alexandrie » ; Wikidata Q44024 |
| Saint Basile le Grand | Évêque de Césarée | mort vers le 1er janvier 379 | Wikipédia, « Basile de Césarée » ; Wikidata Q44258 dit 378 ou 379 : l'année est discutée |
| Saint Cyrille de Jérusalem | Évêque de Jérusalem | mort en 386 ou 387 | *Catholic Encyclopedia*, « St. Cyril of Jerusalem » (« probablement » le 18 mars 386) ; Wikipédia, « Cyrille de Jérusalem » (387, d'après P. Nautin) |
| Saint Jean Chrysostome | Évêque de Constantinople | mort le 14 septembre 407 | *Catholic Encyclopedia*, « St. John Chrysostom » ; Wikidata Q43706 |
| Saint Augustin | Évêque d'Hippone | mort le 28 août 430 | Wikidata Q8018, qui renvoie à la BnF (11889551s) et à IdRef (027280896) |
| Saint Grégoire le Grand | Évêque de Rome | mort le 12 mars 604 | *Catholic Encyclopedia*, « Pope St. Gregory I » (né vers 540, mort le 12 mars 604) |

**Un livre sans auteur connu** (`ancient`) n'a ni nom, ni siège : l'app écrit « Anonyme », et le range à la fin de l'écran, sous « Auteur inconnu », avec la date où il fut écrit.

| Livre | Date montrée | Sources, lues le 30 décembre 2026 |
|---|---|---|
| *La Didachè* | écrit au Ier siècle, ou au début du IIe | Wikipédia en français, « Didachè » (entre 50 et 90 ; date débattue, des parties « au tournant entre le Ier et le IIe siècle ») ; en anglais, « Didache » (premier siècle, plus rarement deuxième) |

### *Épître aux Corinthiens* de saint Clément

- **Texte** : tome premier des *Pères de l'Église* de Genoude, 1837. Les 35 pages ont été relues par deux personnes sur Wikisource.
- **Il manque la fin du chapitre 57 et les chapitres 58 à 63**, comme dans toute traduction d'avant 1875 : la feuille était perdue dans le Codex Alexandrinus,
  seul manuscrit alors connu. Un autre, entier, fut trouvé en 1873 par Philothée Bryennios, et publié en 1875 (Wikipédia, « Codex Alexandrinus » et « Codex
  Hierosolymitanus »). L'app le dit à la place du passage. Tous les autres chapitres y sont, reconnus un à un.
- **Pas pris** : les six notes du traducteur.
- **Découpage** : l'ouverture, puis les cinq titres du livre imprimé. Il ne numérote pas les chapitres : l'app non plus.
- **Orthographe de 1837** gardée : « appaisent », « rejettant », « privilége ». Trois fautes d'impression corrigées par Wikisource.

### *Lettres* de saint Ignace d'Antioche

- **Texte** : tome premier des *Pères de l'Église* de Genoude, 1837, pages 251 à 290, sept pages de Wikisource. Des 43 pages transcrites, une seule personne en a relu
  41, et deux personnes 2 (lu le 30 décembre 2026).
- **Les sept lettres sont entières**, dans l'ordre du livre imprimé : les 91 chapitres des éditions d'aujourd'hui (21, 15, 13, 10, 11, 13 et 8) ont été cherchés un à un.
  Le livre imprimé ne les numérote pas : l'app non plus.
- **Pas pris** : l'introduction du traducteur devant chaque lettre, et ses neuf notes. « À propos » le dit.
- **Neuf fautes d'impression** corrigées par Wikisource dans les lettres. **Trois fautes de copie** corrigées face aux images : « le différents » et « viviez »
  (page 267), « des bêtes » pour « ces bêtes » (page 272). « secrettement » et
  « envoye » sont bien dans le livre imprimé (images des pages 284 et 285).
- **Le même texte que le dossier** : les 235 alinéas y sont, à ces trois mots près.

### Les deux *Apologies* de saint Justin

- **Texte** : tome premier des *Pères de l'Église* de Genoude, 1837, pages 370 à 439, deux pages de Wikisource. Des 71 pages transcrites, une seule personne en a relu
  68, et deux personnes 3 (lu le 30 décembre 2026).
- **Entières** : 68 et 15 chapitres, numérotés sans trou, comme dans les éditions d'aujourd'hui. Le livre ne leur donne pas de titre.
- **Les lettres d'Adrien et d'Antonin** restent au chapitre LXVIII de la première, où saint Justin les joint.
- **Pas pris** : la notice du traducteur et ses notes sur les discours, qui sont ailleurs dans le tome.
- **Des phrases changées** par Wikisource, pages 374, 385, 387, 392, 397, 407, 411, 422, 424 et 436 : ce sont les corrections de l'errata du livre, à la fin du
  tome (« Errata du premier volume », lu le 30 décembre 2026). « À propos » les donne avec les autres.
- **Huit fautes de copie** corrigées face aux images des pages 374, 379 (deux), 380, 419, 429, 434 et 435, dont le chapitre LXII, numéroté LXI.

### *Dialogue avec Tryphon* de saint Justin

- **Texte** : tome second des *Pères de l'Église* de Genoude, 1838, pages 1 à 184, une page de Wikisource. Une seule personne a relu chaque page (lu le 30 décembre 2026).
- **Les numéros sont ceux du livre imprimé**, de II à CXLI ; le premier chapitre n'en a pas, l'app écrit « I ». Il passe LXIV, LXXII, XCIX, CX et CXIII (images des
  pages 83 à 86, 96 à 98, 128 à 130, 141 à 144 et 145 à 148) : leur texte est là, à la fin du chapitre d'avant. Au chapitre XCIII, il écrit « CXIII ». « À propos » le dit. Les éditions
  d'aujourd'hui ont 142 chapitres : un renvoi à l'un des cinq se cherche dans le précédent.
- **Le même texte que le dossier**, à ces fautes et aux numéros près.
- **Pas pris** : la préface du tome, et la seule note du traducteur, page 72.
- **Huit fautes de copie** corrigées face aux images des pages 30, 34, 40, 62, 111, 122, 146 et 178. L'une changeait le sens : « et bon plus », pour « et non plus ».
- **123 corrections** faites par Wikisource au livre imprimé ; « À propos » les donne toutes. Il écrit « Sodôme » partout.

### *Contre les hérésies* de saint Irénée

- **Texte** : tome troisième des *Pères de l'Église* de Genoude, 1838, pages 7 à 601. Wikisource dit chaque page « corrigée » ou « validée » (lu le 30 décembre 2026). Il appelle l'ouvrage « Traité contre les hérétiques » ; l'app
  prend le titre d'usage.
- **Des titres de plusieurs phrases** : 84 dépassent 200 lettres, le plus long 520. L'app lit en petit un titre de plus de 120 lettres, et la touche qui y mène dit « Livre second, chapitre II » (`isSummaryTitle`). La table les donne entiers.
- **Tous les chapitres y sont** : 31, 35, 25, 41 et 36, comme dans les éditions d'aujourd'hui, et les avant-propos des livres I, III, IV et V. Aucune page du livre imprimé ne manque.
- **Mais le traducteur saute des passages, sans le dire.** Chaque chapitre a été comparé, paragraphe par paragraphe, à une traduction anglaise entière (Roberts et Rambaut, *Ante-Nicene Fathers*, tome I, ccel.org, lu le 30
  décembre 2026). Les livres I et II sont resserrés d'un cinquième et d'un dixième, et sept passages y manquent ; un seul dans les livres III à V. L'app les dit tous à leur place :

| Endroit | Ce qui manque |
|---|---|
| Livre I, chapitre XXX | Les paragraphes 4 à 14, sur quinze |
| Livre I, chapitre XXXI | Le paragraphe 3 |
| Livre II, avant-propos | Entier |
| Livre II, chapitres XVII et XIX | Les paragraphes 11 et 5 |
| Livre II, chapitre XXII | Les paragraphes 5 et 6, sur l'âge du Christ |
| Livre II, chapitre XXIII des autres éditions | Entier. Les chapitres XXIII à XXVI de Genoude sont donc leurs chapitres XXIV à XXVII ; il a traduit deux fois le XXVIIe |
| Livre IV, chapitre XX | La fin du paragraphe 7, sur la gloire de Dieu et la vie de l'homme |

- **Des phrases manquent aussi**, surtout au livre I : « À savoir » le dit. Le dernier paragraphe du chapitre XXIV des autres éditions tient en une phrase.
- **Comment on les trouve** : on aligne les deux textes par la longueur des paragraphes et par les mots de même racine (noms propres, « perfection », « ignorance »), puis on lit chaque endroit douteux. Compter les chapitres ne suffit pas. Le même contrôle, fait sur les autres livres de Genoude : Clément est entier ; *Tryphon* aussi, sauf une courte phrase de liaison vers la fin ; dans les *Apologies*, le chapitre V de la seconde est resserré (la faute des anges y perd ses détails).
- **« Lacune »**, entre parenthèses, au livre I, chapitres XI et XII : ces mots sont du livre imprimé.
- **Pas pris** : l'introduction du tome, l'étude « De la tradition, d'après saint Irénée », et la notice sur sa vie.
- **Sa note sur le règne de mille ans** (page 585, à la fin du livre V) est citée dans « À savoir » : une personne qui lit ces chapitres doit savoir que l'Église ne tient pas cette attente.
- **47 fautes de copie** corrigées, chacune face à son image (`src/books/irenee-corrections.ts`) ; plusieurs changeaient le sens : « le don de bien famé » pour « de bien faire », « la vérité du saint » pour « du salut ». 183 fautes d'impression corrigées par Wikisource ; « À propos » les donne toutes.
- **La lecture automatique jointe au fichier ne sert pas à les trouver** : la copie en vient, avec ses fautes. Il faut relire les images.

### *Vie de saint Antoine* de saint Athanase

- **Texte** : Bibliothek der Kirchenväter, 95 pages, relevé du 30 décembre 2026. Elle cite l'édition de 1733 des *Vies des saints Pères des déserts* d'Arnauld d'Andilly.
- **Ce n'est pas le livre imprimé, mot pour mot** : quelqu'un en a rajeuni la langue, et ne se nomme pas (« étoit » devient « était », mais aussi « divers moyens »
  « diverses tactiques »). La source ne le dit pas. L'app le dit, sous « À savoir ».
- **Droits `a_clarifier`** : Arnauld d'Andilly est mort en 1674, mais ce rajeunissement peut avoir ses propres droits. Le livre reste dans l'app d'essai ; au propriétaire de
  dire si la page « Copyrights » de Fribourg lui suffit.
- **Rien ne manque** : les 28 920 mots ont été suivis, du premier au dernier, dans les images des pages 18 à 122 de l'édition de 1736 (Josse et Delespine, tome premier ;
  archive.org, `LesViesDesSaintsPeresDesDeeserts`). La source laisse les titres des trente-trois chapitres imprimés, et suit les 94 chapitres des éditions
  d'aujourd'hui. Elle écrit mal trois numéros (« IXL », « IL », « IXC ») : l'app montre XXXIX, XLIX et LXXXIX.
- **131 fautes de copie corrigées**, chacune face à sa page (`src/books/athanase-corrections.ts`). Plusieurs changeaient le sens : « au dessus de son mérite » pour « au-dessous », « l'esprit
  d'Elie » pour « d'Elisée », « il pouvait en empêcher les autres » pour « il ne pouvait ». La règle : une correction rend le mot, ou la forme, du livre imprimé.
- **Ce qui reste** : une quinzaine de fautes d'accord, d'accent ou d'élision que la page ne tranche pas (« charité que Dieu a témoigné », « quatre-vingt ans »), ou que le livre
  imprimé a aussi (« sans dessus dessous »). Les renvois à la Bible viennent de la source, et quelques-uns semblent faux (« Ps 28, 3 » pour Ps 26, 3) : pas contrôlés.
- **Pas pris** : la seule note de la source, au chapitre LXVII.

### *Homélies sur l'Hexaéméron* de saint Basile

- **Texte** : Bibliothek der Kirchenväter, 77 pages, une par passage, relevé du 30 décembre 2026. Elle cite l'édition de Lyon, 1827, des *Homélies, discours et lettres choisis* traduits par
  l'abbé Auger, mort en 1792. Statut `libre`.
- **La source l'avait lu à la machine, sans le relire** : « calife » pour « cause », « lune » pour « l’une », « finesse » pour « masse ». **517 corrections**, mots et ponctuation, chacune avec la page de
  la même édition (archive.org, `homliesdiscour00basi`, pages 355 à 525 ; `src/books/basile-corrections.ts`, des passages de cinq mots au plus).
- **Rien ne manque aux neuf homélies** : leurs 47 743 mots ont été suivis dans deux lectures des images. La dixième du livre imprimé, sur la création de l'homme, n'est pas dans la source : l'app le dit.
- **Ce qui change du livre imprimé** : l'orthographe, que la source a modernisée (elle a laissé « avoient », « couvroit » et « auroit » par endroits), et l'italique des mots de la Bible, perdu. Les numéros des passages
  sont ceux de la source.
- **Fautes du livre imprimé que la source ne redit pas** : « aux soleil » (page 441), « la la faculté » (page 472). L'app garde les mots de la source.
- **Pas pris** : les sommaires et les notes du traducteur. Il y dit avoir laissé quelques exemples du grec (page 399) et une petite phrase (page 499) : l'app le redit. Il y relève aussi des erreurs de saint
  Basile sur le ciel et les animaux.

### *Les Confessions* de saint Augustin

- **Texte** : livre n° 67320 de Project Gutenberg, transcrit par Laurent Vogel d'après les images de la BnF ; édition Flammarion, 1914. Traducteur : Louis Moreau (1807-1881). Statut `libre`. Le dossier de départ
  cite aussi la copie de Fribourg (édition de 1864).
- **Entier** : treize livres, 278 chapitres, dans l'ordre. Leurs 114 000 mots ont été suivis dans deux lectures des images d'une autre impression du même éditeur (archive.org, `lesconfessionsde00augu_0` ; Boston
  College la date de 1900) : aucun passage ne manque.
- **Les deux impressions diffèrent** par quelques centaines de mots que l'éditeur a changés (« emporté par la frénésie », « livré sans réserve à la frénésie »). Ceux de 1914 restent : l'image de 1914 n'a pas été vue. Seule une faute
  évidente se corrige, avec le mot que l'autre impression donne.
- **38 fautes corrigées**, chacune face à son image (`src/books/augustin-corrections.ts`) : des lettres (« Mais commet le », « taire un larcin » pour « faire »), un mot oublié (« jusqu'à ce j'eusse »), neuf guillemets en trop ou absents, et cinq
  capitales de titres (« saint-esprit »). Les pages citées sont celles de l'autre impression.
- **Laissé** : « Qu'aimai-je donc » (l'autre impression dit « Qu'aimé-je »), et des guillemets que les deux impressions ne ferment pas : ce peut être le livre.
- **Les titres des chapitres et le résumé de chaque livre** sont de l'édition, pas de saint Augustin. L'app le dit, sous « À savoir ».
- **Pas pris** : la vie du saint par saint Possidius, et les notes, qui ne sont que des renvois.

### *La Cité de Dieu* de saint Augustin

- **Texte** : *Œuvres complètes de saint Augustin*, sous la direction de M. Raulx, tome treizième, 1869. Traducteur : Émile Saisset (16 septembre 1814 – 27 décembre 1863 ; BnF 12377951g). Statut `licence_ouverte`.
- **Deux sources pour un livre.** Wikisource n'a transcrit que les livres I à XI ; les livres XII à XXII viennent de Fribourg, qui a mis la même édition en ligne. Une recette peut donc mêler les deux genres de pages (`augustin-cite.ts`),
  et « À propos » mène à l'une et à l'autre (`otherSources`).
- **Entier** : vingt-deux livres, 661 chapitres et quatre préfaces, comme la table du livre imprimé. Chaque mot a été suivi dans deux lectures des images : aucun passage du livre ne manque.
- **La moitié de Fribourg a été lue à la machine, sans relecture** : « auges » pour « anges », « saris » pour « sans », « de heur propre » pour « de leur propre », des points au milieu des phrases, des alinéas coupés là où le livre change de
  page. 1 040 corrections, chacune face à son image (`augustin-cite-corrections.ts`), dont 42 dans les onze livres de Wikisource, que ce site dit pourtant relus : « cette houle » pour « cette honte », « en révélant la nature humaine » pour « en revêtant ».
- **Coupures de la copie** : un alinéa qui commence par une minuscule, ou qui suit un alinéa sans ponctuation, se recolle au précédent ; un titre de chapitre tombé au milieu d'une phrase se remet à sa place ; une note du
  traducteur glissée dans le texte s'ôte (`augustin-copy.ts`). Sept alinéas, coupés au bout d'une page ou dans une citation, se recollent d'après une liste écrite. Chaque numéro de chapitre est contrôlé.
- **Guillemets de ligne** : l'imprimeur en met un au début de chaque ligne d'une citation. La copie en laissait une centaine au milieu des phrases : ils s'ôtent. Un guillemet que le livre ne ferme pas reste ouvert.
- **Titres** : l'édition les imprime en capitales, souvent sans accents. L'app les écrit en minuscules, avec leurs accents. Les noms propres sont dans une liste (`augustin-cite-titles.ts`) ; les 661 titres ont été relus.
- **La traduction est libre.** La longueur de chaque chapitre a été comparée à une traduction anglaise entière (Dods, *Nicene and Post-Nicene Fathers*, première série, tome II, ccel.org, lu le 30 décembre 2026) : aucun chapitre ne
  manque, mais Saisset resserre souvent. Deux développements entiers sautés, au livre XV, chapitres XIII et XVI, absents aussi du livre imprimé : l'app le dit à leur place.
- **Fautes de l'imprimeur, gardées et dites** : « les sages de la grace » (livre VII, titre du chapitre XXV, pour « Grèce ») ; « De la juste damnation » (livre XIX, titre du chapitre XVI, qui parle de la juste autorité).
- **Mots rajeunis par Fribourg** : « poëte » y est « poète ». « Antéchrist » y avait pris un accent que le livre n'a pas : « Antechrist » est remis.
- **Pas pris** : l'argument en tête de chaque livre, et les notes du traducteur.

### *Du sacerdoce* de saint Jean Chrysostome

- **Texte** : *Œuvres complètes de saint Jean Chrysostome*, sous la direction de M. Jeannin, tome premier, 1863, pages 565 à 624, mis en ligne par Fribourg. Wikimedia Commons date ce volume de 1865 ; sa page de titre dit 1863.
- **Traducteur** : « par J.-B. J***, professeur au collège de l'Immaculée-Conception de Saint-Dizier » (page 624), donc Jean-Baptiste Jeannin. Sa date de mort est introuvable (BnF cb30649449v, IdRef 264612574 et 067067719) :
  statut `a_clarifier`, app d'essai seulement. La raison proposée au propriétaire est dans la fiche : l'édition est de 1863.
- **Entier** : six livres et 64 passages (9, 8, 17, 9, 8, 13). Chacun a été mesuré face à une traduction anglaise entière (*Nicene and Post-Nicene Fathers*, première série, tome IX, ccel.org, lu le 30 décembre 2026) : ni le traducteur ni la copie
  ne sautent un passage.
- **Une copie lue à la machine**, plus propre que *La Cité de Dieu* : 146 corrections (`chrysostome-sacerdoce-corrections.ts`). « Quand tin » pour « Quand un », « pouvoir, lion » pour « pouvoir, non », « appris â ».
- **Deux témoins** : l'édition de 1863, dont les images de Commons sont petites mais dont la lecture est bonne, et sa réimpression (Arras, 1887, archive.org « oeuvrescomplt01john »), page pour page, dont les images sont nettes. La première décide.
  Là où elle a une faute d'impression que la seconde n'a plus (« comme le vaisseaux », « il l'assaillent », « II Timoth. XI » pour « II »), l'app suit la seconde.
- **Treize alinéas** que la copie coupe après deux points, ou au bout d'une ligne, se recollent d'après une liste écrite. Les 56 numéros de page mêlés au texte s'ôtent (`printed-page.ts`).
- **Mots rajeunis par Fribourg** : « collége », « privilége », « complétement » y ont l'accent d'aujourd'hui. « protége » et « piége » ont gardé celui du livre.
- **Pas pris** : l'analyse en tête de chaque livre, et les notes du traducteur.
- Le passage 8 du livre II commence au milieu d'une phrase, après deux points : la source y coupe, l'app aussi.

### *La Didachè*

- **Texte** : *Les Pères apostoliques, I-II, Doctrine des Apôtres, Épître de Barnabé*, A. Picard et fils, 1907, pages 3 à 29 (les impaires : le grec est en face). Une page de Wikisource, notée « C » ; ses quatorze pages sont toutes dites validées
  (lu le 30 décembre 2026). Elle a remplacé la traduction de 1885, d'un auteur protestant (demande de Nadleycode, 30 décembre 2026).
- **Auteur inconnu** : le vieux titre nomme les douze apôtres. L'app écrit « Anonyme », ne leur attribue pas le livre, et « À savoir » dit pourquoi.
- **Traducteur** : l'abbé Auguste Laurent, curé-doyen de Bourbonne-les-Bains ; l'abbé Hippolyte Hemmer (1864-1945) a revu sa traduction. L'avertissement du livre le dit. Wikisource nomme les deux comme traducteurs.
- **Droits** : `a_clarifier`, donc dans l'app d'essai seulement. La date de mort de Laurent manque : la notice de la BnF (cb130840544) n'a que ses prénoms, « Marie Pierre Auguste ». Geneawiki a un prêtre de ces prénoms, né le 19 avril 1862 à Montlandon, curé de
  Montigny-le-Roi en 1905 et 1906, sans date de mort : sans doute lui (**supposé**). À demander aux archives de la Haute-Marne. `libre` seulement si une source prouve une mort en 1955 ou avant.
- **Comparé au livre** : le texte fini, mot à mot, à une lecture automatique (Tesseract) des images de 1907 (archive.org, `DidacheEtEpitreDeBarnabas`, pages 115 à 141 du PDF) ; puis les quatorze pages, regardées une à une.
- **Trois corrections** : dix-neuf mots du chapitre II, verset 3, que Wikisource saute entre les pages 5 et 7, bien que ces pages soient dites validées ; un point-virgule (page 3) ; le crochet du verset XVI, 5. À corriger aussi sur Wikisource.
- **Huit renvois ôtés**, « (Notes critiques) », « (Intr. Notes critiques) », « (Notes crit.) » et « (Notes) » : I, 3 ; I, 6 ; II, 7 ; IV, 4 ; IV, 6 ; VI, 3 ; XI, 11 ; XII, 1. Aucun autre mot n'est ôté.
- **Accents de Wikisource** : « Église », « Évangile », « À » ; le livre imprime « Eglise », « Evangile », « A ». Un « Eglise » reste sans accent (IX, 4). Laissé tel que la source le donne.
- **Prières des chapitres VIII à X** : en lignes courtes dans le livre ; l'app les met à la suite. Les alinéas que Wikisource coupe au bas d'une page sont recollés ; les versets 3, 5 et 6 du chapitre X commencent à la ligne, comme dans le livre.
- **Pas pris** : l'introduction, le grec, le vieux texte latin du bas des pages 3 à 15, les notes, l'*Épître de Barnabé*.

### *Les Dialogues* de saint Grégoire le Grand

- **Texte** : *Les Dialogues de S. Grégoire le Grand sur la vie et les miracles des Pères d'Italie*, traduits par l'abbé Henry, Mame, Tours, 1855, pages 25 à 283 ; images d'Internet Archive, « les-dialogues-de-saint-gregoire-le-grand-000000165 », pages 33 à 291 du PDF.
- **Édition abrégée**, et le traducteur le dit (pages 22 et 23) : il écarte des détails de mœurs, des sujets « arides ou abstraits », et le livre quatrième. L'app le dit dans « À savoir », puis à chaque place.
- **Comment on a trouvé ce qui manque** : chaque chapitre comparé, par sa longueur puis récit par récit, à une traduction anglaise entière (celle de 1608, rééditée par E. G. Gardner, Londres, 1911 ; archive.org, `dialoguesofsaint00greg`, et tertullian.org, lus le 30 décembre 2026) :

| Endroit | Ce qui manque |
|---|---|
| Livre I, chapitre IV | Le magicien Basile ; la question de Félix |
| Livre I, chapitre IX | Les deux Goths et le flacon de vin |
| Livre III, après le chapitre V | Les chapitres VI à VIII de l'ouvrage entier |
| Livre III, après le chapitre XIX | Le chapitre XXIII |
| Livre III, après le chapitre XXIX | Le chapitre XXXIV, sur la componction |
| Livre III, fin | La fin du chapitre XXXVII et le chapitre XXXVIII |
| Livre IV | Entier |

- **Un récit adouci** : au livre II, chapitre VIII, « une occasion prochaine de péché » tient lieu du piège de Florent. « À savoir » le dit. D'autres phrases peuvent être resserrées sans qu'on l'ait vu.
- **Traducteur** : Blaise Henry (1812-1863), notice FRBNF30538023 de la BnF. Statut `libre`.
- **1855, pas 1862** : la lecture automatique donne à une approbation la date du 28 février 1862. L'image agrandie montre 1852, et les 292 pages du volume sont celles de la notice de 1855.
- **Relecture** : un texte relu page par page par une première session, puis comparé ici mot à mot à deux lectures automatiques (Internet Archive, Tesseract). Tous les mots, accents et signes qui diffèrent ont été revus sur l'image : huit fautes de plus corrigées,
  dont « contrastant » pour « contristant ». Guillemets, capitales et titres contrôlés à part.
- **Laissé tel quel** : « pere » (page 143), « les infestaient les alentours » (page 218), un point pour une virgule (pages 74, 120, 128 et 156), « Intérorine » et « Intérocrine » (pages 86 et 87), les guillemets jamais fermés, « siége », « complétement », « arome ».
- **Perdu** : les italiques du livre imprimé. « À savoir » le dit.
- **Pas pris** : l'introduction, les approbations, la table, et les 315 appels de notes avec leurs notes.
- **Une mention à trancher** : une page du fichier dit « Bibliothèque Saint Libère 2007. Toute reproduction à but non lucratif est autorisée. » Rien de ce que ce site a ajouté n'est pris. Au propriétaire de dire si cela lui suffit.

### *Les Catéchèses* de saint Cyrille de Jérusalem

- **Texte** : *Œuvres complètes de saint Cyrille*, traduites par Antoine Faivre, Pélagaud, Lyon, 1844, deux tomes ; images de Google sur Internet Archive, « CyrilleDeJerusalemOeuvresCompletes1 » et « CyrilleDejerusalemOeuvresCompletes2 ». Pages 1 à 406 du premier, 1 à 382 du second.
- **Entières** : la procatéchèse et vingt-trois catéchèses. Leurs 530 alinéas numérotés se suivent sans trou, avec le compte des éditions savantes ; chacun a été comparé, par sa longueur, à la traduction anglaise d'Oxford (1839 ; archive.org, `a566189200cypruoft`, lu le 30
  décembre 2026), et les trois plus courts lus face à elle.
- **Traducteur** : Antoine Faivre (1768-1844), d'après la BnF (data.bnf.fr/10351071). Statut `libre`. Il développe souvent le texte : « À savoir » le dit, comme le passage sur les Manichéens qu'il laisse en latin (tome I, pages 229 et 230).
- **Les cinq dernières**, dites mystagogiques, sont discutées : des savants les donnent à Jean de Jérusalem. « À savoir » le dit.
- **Relecture** : le texte relu par une première session, comparé ici mot à mot à deux lectures automatiques (Internet Archive, Tesseract). Dix-neuf fautes de plus corrigées, dont un mot coupé qui perdait sa fin (« l'his- » pour « l'historien ») et quatre « P » pour
  « ? ». À part : les guillemets, les capitales, les titres, les lignes perdues au bord des pages, les numéros d'alinéa, et les renvois à la Bible (1 353 confrontés à la longueur des chapitres : cinq sont impossibles, deux vus faux sur la page). L'app les laisse.
- **34 fautes de l'imprimeur**, montrées justes et listées dans « À propos » : lettres retournées (« qni », « vons », « démous »), mots redoublés, une lettre oubliée, un accent que le livre met partout ailleurs, « XVIV » pour XXIV.
- **Laissé tel quel** : « thrône », « abyme », « phantôme », « contract », « bléreau », « œons » ; les numéros des dogmes de la catéchèse IV ; la catéchèse XII, sans numéro I ; un guillemet jamais fermé en tête de la catéchèse III.
- **Pas pris** : sommaires, notes (383 appels ôtés), dissertations, observations, vie du saint, préface, tables, le supplément à la catéchèse XVI, que le traducteur dit d'une autre main (tome II, page 192), l'homélie sur le paralytique, la lettre à l'empereur Constance et l'homélie sur la Présentation.
- **Perdu** : les italiques du livre imprimé. « À savoir » le dit.

### *De la Trinité* de saint Augustin

- **Texte** : *Œuvres complètes de saint Augustin*, sous la direction de M. Raulx, tome douzième, 1868 (page de titre vue), pages 345 à 573, mis en ligne par Fribourg.
- **Traducteurs** : M. Duchassaing pour les livres I à V, M. Devoille pour les livres VI à XV ; le livre le dit après le livre V et à la fin. Augustin Devoille est mort le 28 septembre 1870 (IdRef 03361203X). La date de mort de
  M. Duchassaing est introuvable (IdRef 196551331) : statut `a_clarifier`, app d'essai seulement. La raison proposée au propriétaire est dans la fiche : l'édition est de 1868.
- **Entier** : quinze livres, 222 chapitres et quatre préfaces ou prologues. Chaque mot a été suivi dans deux lectures des images, et chaque chapitre mesuré face à une traduction anglaise entière (*Nicene and Post-Nicene Fathers*, première
  série, tome III, ccel.org, lu le 30 décembre 2026). Deux chapitres sont nettement plus courts que l'anglais (VI, 7 ; XIV, 3) : l'édition française met leur début à la fin du chapitre d'avant.
- **662 corrections** (`augustin-trinite-corrections.ts`), chacune face à son image. Comparer les mots ne suffit pas : cette comparaison ne voit ni les guillemets, ni les capitales, ni les chiffres. Trois contrôles de plus ont trouvé une trentaine
  de guillemets perdus, une quarantaine de renvois faux sur 772, et une quinzaine de capitales (« des Sons », « Votre Esprit »).
- **Un chapitre caché** : la copie met le titre du chapitre XII du livre IX en simple alinéa, au milieu du chapitre XI. La recette le remet à sa place.
- **Notes** : les renvois et une dizaine de mots du traducteur sont au bas des pages ; la copie les met entre parenthèses dans la phrase. L'app fait de même, et « À propos » le dit.
- **Gardé comme imprimé** : « la parole des homme » (livre XV, chapitre XI), « ns sont qu'un » (livre II, chapitre XIII), un renvoi à l'Ecclésiastique sans numéro, « tout-Puissant » (livre VIII, prologue).
- **Mots rajeunis par Fribourg** : « assujetti », « avènement ». « Zoé » et « Soter », en lettres grecques dans le livre, y sont en lettres latines.
- **Pas pris** : l'avertissement du traducteur, l'argument en tête de chaque livre, les numéros des paragraphes.

### *Homélies sur saint Matthieu* de saint Jean Chrysostome

- **Texte** : *Œuvres complètes de saint Jean Chrysostome*, sous la direction de M. Jeannin, tome septième, 1865, pages 5 à 606, et tome huitième, 1865, pages 1 à 89, mis en ligne par Fribourg en 578 pages.
- **Traducteur** : Jean-Baptiste Jeannin. Son avertissement (tome VII, page 4) dit qu'il a gardé sous les yeux la traduction de 1665, parue sous le nom d'Antoine de Marsilly, qu'il attribue à Le Maistre de Sacy. Sa date de mort est
  introuvable (voir *Du sacerdoce*) : statut `a_clarifier`, app d'essai seulement. La raison proposée au propriétaire est dans la fiche : l'édition est de 1865.
- **Entier** : quatre-vingt-dix homélies. Chacune a été mesurée face à une traduction anglaise entière (*Nicene and Post-Nicene Fathers*, première série, tome X) : la française est libre, mais ne saute rien.
- **Les deux copies du dossier sont la même** : celle de Livres-mystiques et celle de Fribourg ont, sur les trente-deux premières homélies, le même texte et les mêmes fautes (43 différences, toutes de titres, de menus ou de numéros).
  L'app prend celle de Fribourg, dont l'emploi est permis.
- **3 478 corrections** (`chrysostome-matthieu-corrections.ts`), la copie la plus abîmée de toutes. Les 90 homélies ont été comparées, mot à mot, à une lecture des images ; chaque écart a été regardé sur la page. Puis des contrôles à part pour les
  guillemets, les numéros de versets, les renvois, les capitales et la ponctuation.
- **Un dernier contrôle, au correcteur d'orthographe du Mac**, sur tous les mots des deux livres : la comparaison ne voyait ni « diffIcile » ni « quoi-qu'ils », car elle ne tenait pas compte des capitales ni des traits d'union. Il a aussi trouvé
  quelques corrections fausses, où une lettre usée de la page avait été mal lue ; chacune a été revue sur l'image. Sept fautes de *De la Trinité* viennent de là. Une faute d'un mot qui fait un autre mot juste peut encore rester.
- **À reprendre** : le même correcteur, passé sur les autres livres, montre cinq mots abîmés, pas encore vus sur la page ni corrigés : « nécesSaire », « aFfranchissant », « difFicultés », « quel-qu'autre » (*Du sacerdoce*), « omme » (*Les Confessions*).
- **Ce que la recette fait elle-même** : elle ôte les 664 numéros de page mêlés au texte (`printed-page.ts`), sépare les homélies là où une page de la source en a deux (`split-homilies.ts`), et ôte les « que le livre redit au début de chaque ligne
  (`dropLineQuotes`). Là où la copie en a gardé, et que le livre ne ferme pas une citation, quatre vraies citations se disent dans une liste écrite (`KEPT_QUOTES`).
- **Les titres** sont les versets expliqués. Le livre les imprime en capitales, souvent sans accents ; l'app les écrit en minuscules, avec leurs accents. « À propos » le dit.
- **Gardé comme imprimé** : des fautes du livre dans ses titres (homélies XXII, XLV, LIII, LIV, LVIII, LXXXIX) et dans ses renvois (« Matth. II, 30 »), et une dizaine de citations qu'il ouvre sans les fermer.
- **Pas confirmé** : cinq coupures d'alinéas (homélies XX, XXXV, LVII, LXIX et LXXIII), laissées comme la copie les a.
- **Mots rajeunis par Fribourg** : quelques-uns, comme dans *Du sacerdoce*. L'italique du livre n'est pas dans la copie.
- **Pas pris** : l'avertissement du traducteur, l'analyse en tête de chaque homélie, ses notes de bas de page.
- **« À propos »** : montrer 3 478 lignes d'un coup figeait l'écran quelques secondes. La liste se range par parties de deux cents, qui se déplient une à une.

### *De l'unité de l'Église* de saint Cyprien

- **Texte** : tome cinquième bis des *Pères de l'Église* de Genoude, 1842, pages 378 à 397. Deux personnes ont relu 19 des 20 pages, une seule la vingtième ; Wikisource
  dit pourtant le livre « corrigé », pas « validé » (lu le 30 décembre 2026).
- **Entier et d'un seul tenant** : le livre imprimé ne le divise pas, l'app non plus. Les 27 chapitres des éditions d'aujourd'hui y ont été cherchés un à un.
- **Une faute de copie corrigée** : « héres », pour « héros » (image de la page 395, où une tache couvre une lettre). Une faute d'impression corrigée par Wikisource.
- **Le même texte que le dossier**, à ce mot près.

## *L'Imitation* : ce qui n'y est pas, et les fautes qui restent

- **Pas pris** : la préface et les avis de l'édition de 1890, les réflexions de Lamennais à la fin des chapitres (170 000 signes, la moitié du
  texte gardé), les notes et les renvois à la Bible. L'issue 28 veut la traduction seule.
- **Titres** : les mots du chapitre, avec les minuscules de la table imprimée. Quatre titres (III, 24, 44 et 58 ; IV, 2), que la table change
  d'un mot, sont écrits dans la recette.
- **Huit fautes d'impression** sont corrigées par Wikisource ; « À propos de ce livre » les donne toutes.

**Fautes de la transcription.** Wikisource dit ce livre « validé ». Mais page par page, 285 n'ont été relues face au livre imprimé que par une
personne, et 61 par deux (lu le 29 décembre 2026). Une quarantaine de fautes y restent, trouvées par un correcteur d'orthographe et une
recherche de mots coupés. L'app les montre telles quelles. Elles viennent sans doute de la copie, pas du livre
(**supposé** : aucune page n'a été comparée à l'image du livre). Le bon endroit où les corriger est Wikisource, page par page, face à l'image ;
il suffira ensuite de relancer la commande.

| Pages du livre imprimé | Ce que montre la transcription |
|---|---|
| 43 | « la la chair », « a grand peine » |
| 48, 52, 57, 62, 71, 74 | « su perbe », « pré munir », « se rions », « re luisait », « en tendu », « re venez » |
| 76, 82 | « pou vaient », « pou vons », « ma lice », « de mander » |
| 85 | « corur » |
| 94, 141, 296 | Une espace avant beaucoup de points et de virgules ; « tour mente », « vous - même », « coeur », « Jésus -Christ » |
| 117 | « con fesse », « es prit » |
| 120 | « douleur,parce » |
| 142 | Un point de trop : « bientôt. peut », « en vous. le mieux » |
| 164, 184, 190, 195 | « pour raient », « ré. pondrez », « se rez », « suc combe » |
| 203, 211, 212, 234 | « pas seraient », « as sez », « pour rai-je », « re posent » |
| 244, 250, 256, 264, 267 | « aupa ravant », « pé cheur », « sa gesse », « se courir », « convoi tises » |
| 288, 314, 329 | « peu ples », « doc trine », « con jure » |
| Livre IV, chapitre IV | Un point de trop : « sauver. pour » |

La liste n'est peut-être pas complète : une faute qui fait un autre mot juste ne se voit pas ainsi.

## Ce qui a été essayé

iPhone 17e simulé, Expo Go 58, le 29 décembre 2026, avec le vrai livre : la liste, la table, la lecture, « À propos » ; les trois lumières ; texte
à 200 % ; écran couché ; ce que lit le lecteur d'écran, dans l'arbre de l'app ; app fermée puis rouverte, même ligne à la même hauteur.

Le 30 décembre 2026, avec la lettre de saint Clément : la liste, l'écran des Pères, la table, l'ouverture, la partie 5 jusqu'au
passage perdu, « À propos » ; les trois thèmes ; les Pères et la table en texte très grand. Puis, avec les lettres de saint Ignace : les Pères, la table, une
lettre, « À propos ». Puis le livre de saint Cyprien : la table, la lecture, « À propos ». Puis les *Apologies* de saint Justin : la table, un chapitre, « À propos ». Puis son *Dialogue avec Tryphon* : les Pères, la table, un chapitre, « À propos ». Puis la *Vie de saint Antoine* : les Pères, la table, un chapitre, « À propos » avec « À savoir ». Puis l'*Hexaéméron* : les Pères, la table, la première homélie, « À propos » et ses 517 corrections, dépliées. Puis *Les Confessions* : les Pères, la table et ses résumés, un chapitre, « À propos ». Puis *Contre les hérésies* : les Pères, la table, un passage absent, « À propos ». Puis *La Cité de Dieu* : les Pères, la table, un chapitre, un passage absent, « À propos ». Puis *Du sacerdoce* : les Pères, la table, un passage, « À propos ». Puis *De la Trinité* : les Pères, la table, un chapitre, « À propos ». Puis les *Homélies sur saint Matthieu* : les Pères, la table, une homélie, « À propos » et ses corrections, dépliées.

*La Didachè*, *Les Dialogues* et *Les Catéchèses* n'ont pas été vus à l'écran : ils ont été faits dans le cloud, sans téléphone simulé. Les tests des écrans couvrent « Auteur inconnu » avec un livre inventé.

**Pas testé** : un vrai iPhone, Android, VoiceOver et TalkBack à la voix, un livre lu du début à la fin par une personne.
