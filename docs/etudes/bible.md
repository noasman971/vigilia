# Étude : la Bible

Étude pour la phase 8, écrite le 24 décembre 2026. Aucun code, aucun texte biblique. Six questions pour le
propriétaire à la fin.

Elle dit si l'écran Bible proposé est possible, et à quelles conditions. Personne n'a été contacté. Ce n'est
pas un avis juridique.

Chaque fait porte une marque :

- **lu** : écrit sur la page de la source, lue le 24 décembre 2026 ;
- **mesuré** : compté ce jour-là dans une liste de fichiers ou une table de numéros ;
- **supposé** : probable, sans preuve ;
- **pas trouvé** : cherché, sans résultat ;
- **pas testé** : à vérifier plus tard.

## En bref

1. **La Vulgate clémentine est possible.** Ceux qui l'ont saisie l'ont versée dans le domaine public (**lu**).
2. **Fillion est possible, sous condition.** L'œuvre est libre en France, mais le fichier trouvé vient d'un ePub
   dont l'origine n'est pas dite (**lu**).
3. **Crampon est possible sous une licence ouverte**, CC BY-SA 4.0. Deux textes existent : la « néo-Crampon
   Libre » de 2022 et l'édition de 1923. Ce ne sont pas les mêmes : l'app doit dire laquelle elle montre.
4. **Les commentaires ne sont pas possibles aujourd'hui.** Le latin en ligne vient d'éditions de 1951 à 1953, et
   le site qui le publie réserve tous ses droits (**lu**).
5. **La numérotation diffère dans 42 livres sur 73** (**mesuré**), pas seulement dans les psaumes, et sans
   compter Esther. Pour Tobie, Judith et l'Ecclésiastique, un affichage verset sous verset n'est pas sûr.
6. **La place n'est pas un obstacle** : environ 6 Mo par Bible (**supposé**), pour une app de 27 Mo.

## Le cadre

- En France, une œuvre est protégée jusqu'à 70 ans après la mort de l'auteur, et une œuvre collective ou anonyme
  70 ans après sa publication (code de la propriété intellectuelle, L123-1 à L123-3). Une traduction a son
  propre auteur.
- L'œuvre et le fichier numérique se contrôlent séparément (spécification, section 5).
- **Une édition moderne d'un texte ancien peut être protégée.** La Cour de justice de l'Union européenne l'a jugé
  en mars 2026, si l'éditeur a fait des choix libres et créatifs [1] [2]. Seul son travail est protégé, pas le
  texte ancien. La cour d'appel de Paris avait demandé à l'éditeur de prouver cette originalité [3]. J'ai lu des
  articles sur ces décisions, pas les décisions elles-mêmes.

## Les textes, un par un

« App » : statut proposé pour l'app. « Dépôt » : statut proposé pour le dépôt public. Aucun de ces textes n'y
serait versionné : le dépôt garde la fiche, et la construction va chercher le fichier.

| Texte | App | Dépôt | Ce qui manque |
|---|---|---|---|
| Vulgate clémentine | `libre` | `libre` | L'accord du propriétaire sur la réserve ci-dessous |
| Fillion | `a_clarifier` | `a_clarifier` | L'origine du fichier |
| Néo-Crampon Libre (2022) | `licence_ouverte` | `licence_ouverte` | Rien pour la licence ; ses effets sont à accepter |
| Crampon 1923 | `a_clarifier` | `a_clarifier` | Les noms des réviseurs de 1923 |
| Glaire | `a_clarifier` | `a_clarifier` | La licence du fichier |
| *Catena aurea*, latin | `autorisation_requise` | `autorisation_requise` | Un accord écrit, ou une autre édition |
| Saint Thomas sur saint Matthieu et saint Jean, latin | `autorisation_requise` | `autorisation_requise` | Idem |

### Vulgate clémentine

| | |
|---|---|
| Œuvre | *Biblia Sacra Vulgatæ editionis*, édition vaticane de 1598 |
| Fichier | *Clementine Vulgate Project*, par M. Tweedale et d'autres, 2002 à 2005, corrigé jusqu'en 2017 |
| Copie étudiée | `lb42/vulgClem`, commit `4aab02b` (28 mars 2017), 73 livres en XML |
| Licence de l'œuvre | Domaine public (texte du XVIᵉ siècle) |
| Licence du fichier | Versé dans le domaine public par le projet. Il **demande**, sans l'imposer, de citer la source, de signaler les fautes et de dire les modifications [4] |
| Taille | 5,0 Mo en XML (**mesuré**) |

- Preuve : la page du projet n'existe plus (erreur 404). Sa copie archivée de décembre 2017 porte la déclaration
  [4], et l'en-tête du fichier `vulgClem.xml` la reprend [5]. Le dépôt n'a pas de fichier de licence.
- À ne pas confondre : la licence GPL de SourceForge vise le **logiciel** VulSearch, pas le texte [4] [6].
- **Réserve 1.** Le texte est tiré surtout de l'édition Colunga et Turrado (Madrid, 1946), puis contrôlé sur
  Vercellone (1861) et Hetzenauer (1914) [4]. Colunga est mort en 1962 [7]. Les mots sont anciens, mais la coupe
  des vers de poésie suit cette édition [4]. Le plus prudent : ne pas reprendre cette coupe.
- **Réserve 2.** Il reste des fautes de frappe : le projet Wulfila en signale dans saint Luc [6]. L'app ne corrige
  aucun texte. Il faudra une règle : montrer tel quel, ou corriger d'après un fac-similé avec un relecteur.
- L'app a déjà les psaumes latins de l'office, avec accents et coupes pour le chant. Ils restent à part.

### Fillion

| | |
|---|---|
| Œuvre | *La Sainte Bible*, texte latin et traduction française, Letouzey et Ané, Paris |
| Auteur | Louis-Claude Fillion (1843-1927) [8], mort le 12 octobre 1927 [9] |
| Fichier | `janvier-s/bible-fillion`, commit `e2d366d` (29 août 2025), 73 livres |
| Licence de l'œuvre | Protection finie en France depuis le 1ᵉʳ janvier 1998 (70 ans après 1927, calcul) |
| Licence du fichier | CC0 1.0, déclarée par l'auteur du dépôt [10] |
| Taille | 5,7 Mo en SQLite, 5,4 Mo en USFM (**mesuré**) |

- **Réserve 1.** Le dépôt dit « 1904 » et part d'un ePub, sans dire qui l'a fait [10]. On ne peut donner en CC0
  que ce que l'on possède : la licence ne prouve rien sur le travail de l'ePub.
- **Réserve 2.** La fidélité au livre imprimé n'est pas prouvée. Des fac-similés permettent de la contrôler :
  volumes datés de 1889 et des années 1920 sur Internet Archive [11] (**pas testé**).
- Le même texte est sur magnificat.ca [9] et levangile.com [12], qui le dit dans le domaine public. Je n'ai pas
  trouvé d'où vient leur saisie.
- Fillion traduit la Vulgate. Ses versets doivent donc suivre ceux du latin (**supposé**).

### Crampon

**Néo-Crampon Libre (2022)**

| | |
|---|---|
| Œuvre | Modernisation de la traduction d'Augustin Crampon (1826-1894) |
| Titulaire | Fraternité de Tibériade, © 2022 |
| Fichier | Dépôt GitLab de CrossWire, commit `8714ae86` (3 octobre 2023) [13] ; eBible.org, fichiers du 7 décembre 2026 [14] |
| Licence | **CC BY-SA 4.0**, pour l'œuvre et le fichier [13] [14] |
| Taille | 3,7 Mo en USFM compressé (**mesuré**) |

- Preuve : l'avis de licence est dans le dépôt du projet [13] et chez eBible [14]. Sur la liste de discussion de
  CrossWire, eBible confirme au porteur du projet que ces droits sont clairs [15].
- La copie `nthfv/lectio` (commit `f3e2c94`) porte des modifications faites pour une autre app, dont le code est
  réservé. **Prendre la source, pas cette copie.**
- Réserve : le dépôt GitLab et eBible n'ont pas la même date. Prendre la version d'eBible, plus récente, et noter
  son empreinte.
- Ce texte suit les langues originales, pas la Vulgate, et emploie « Yahweh » [16]. Dans une app de 1962, le
  propriétaire doit le savoir.

**Crampon 1923**

- Texte complet et **validé** par les relecteurs de Wikisource, d'après un fac-similé (Desclée, 1923) [17]. Le
  site est sous CC BY-SA 4.0. **C'est donc un fichier fidèle, mais pas un fichier aux droits prouvés.**
- L'édition fut révisée par des Pères de la Compagnie de Jésus, avec des professeurs de Saint-Sulpice [18]. Leurs
  noms : **pas trouvé**. Si l'œuvre est collective, la protection est finie. Si un réviseur nommé est mort en
  1956 ou après, elle ne l'est peut-être pas.
- Aucun fichier structuré par verset : **pas trouvé**. Il faudrait l'extraire. Taille : **pas trouvé**.
- **À écarter** : les éditions suivantes, revues par Bonsirven (mort en 1958) et Tricot (mort en 1971) [19], et la
  révision de 2023 chez Téqui.

**Ce qu'impose CC BY-SA** [20] [21] :

1. **Citer** : le nom du texte, le titulaire, la licence avec son lien, et nos modifications.
2. **Partager à l'identique** : un texte modifié reste sous CC BY-SA 4.0.
3. **La base** : une base qui reprend une part importante du texte peut devenir elle-même une adaptation. D'où une
   règle simple : **ce texte a son propre fichier SQLite**, sous CC BY-SA, sans aucun autre texte dedans.
4. **L'app** : son code reste sous MPL 2.0 si le texte est dans un fichier à part (**supposé**).
5. **Pas de verrou** : on ne peut pas ajouter de protection qui empêche de copier le texte. Les magasins d'apps en
   ajoutent parfois. Réponse proposée : offrir aussi le fichier, sans verrou, sur GitHub. Si cela suffit :
   **supposé**, à faire confirmer.

### Glaire, en secours

- Jean-Baptiste Glaire (1798-1879) [22] : l'œuvre est libre. Comme Fillion, il traduit la Vulgate.
- `MarjorieBurghart/VulgateGlaire`, commit `9f57b7e` (2017), 6,2 Mo : le README dit la traduction dans le domaine
  public, sans licence pour le fichier [23].
- Wikisource : édition de 1905, validée, CC BY-SA 4.0 [24]. Il faut en ôter les notes de Vigouroux (1837-1915),
  comme le veut la spécification.

### Les commentaires latins

| | *Catena aurea* | Saint Thomas |
|---|---|---|
| Contenu | Les quatre Évangiles, par les Pères | Saint Matthieu, saint Jean |
| Édition du texte en ligne | Marietti, Turin, 1953, par A. Guarienti [25] [26] | Marietti : 1951 et 1952 [25] [27] |
| Fichier | Corpus Thomisticum | Corpus Thomisticum |
| Licence du fichier | © Fundación Tomás de Aquino, **tous droits réservés** [25] | Idem |
| Taille | Environ 5,5 Mo de latin (**supposé**, par soustraction) | Matthieu : 3,0 Mo avec l'anglais ; Jean : **pas trouvé** |

- `Geremia/AquinasOperaOmnia` (commit `8a671bc`) n'a **aucune licence**. Il copie `dhspriory.org`, qui a retiré ses
  textes anglais pour une question de droits [28]. Il renvoie au Corpus Thomisticum pour le latin.
- Guarienti est né en 1912 [7]. Date de mort : **pas trouvé**. Son édition ne peut pas être dite libre.
- Sur saint Matthieu, le texte réunit deux prises de notes d'élèves, avec des lacunes [27] : « en partie » est
  juste.
- **Une autre voie existe.** Des éditions plus anciennes sont en fac-similé sur Internet Archive : Parme
  (Fiaccadori, à partir de 1852) et Paris (Vivès, à partir de 1871) [29]. La *Catena* y occuperait les tomes 11
  et 12, et 16 et 17 (**supposé**) [30]. Il n'y a que des images et une lecture automatique : tout serait à
  relire ligne à ligne. Un texte déjà saisi et libre : **pas trouvé**.

**En français.** Rien n'est traduit ici, et rien ne doit l'être par une machine. Trois voies :

1. Le latin seul, avec la mention « français : à fournir ». Possible dès que le latin est autorisé.
2. Une traduction ancienne aux droits finis. Celle de l'abbé Péronne (1823-1892) est à chercher ; notice et
   fichier : **pas trouvé**.
3. Une traduction nouvelle, faite et relue par des personnes compétentes, avec cession des droits.

## La numérotation

### Ce qui diffère

J'ai comparé deux tables de numéros, celle de la Vulgate et celle des éditions hébraïque et grecque, publiées par
l'Alliance de Copenhague [31]. Elles ne contiennent aucun texte. **42 livres sur 73** ont un écart (**mesuré**).
Esther s'y ajoute : la table n'en dit rien, mais ses ajouts grecs changent de place selon les éditions
(**supposé**).

Attention : ces tables décrivent « la Vulgate » en général, pas notre fichier. Elles comptent par exemple 52
chapitres à l'Ecclésiastique. Chaque livre est donc à recontrôler sur le fichier choisi.

| Livre | Vulgate | Numérotation hébraïque ou grecque |
|---|---|---|
| Psaumes | 9 | 9 et 10 |
| | 10 à 112 | 11 à 113 (un de plus) |
| | 113 | 114 et 115 |
| | 114 et 115 | 116 |
| | 116 à 145 | 117 à 146 (un de plus) |
| | 146 et 147 | 147 |
| Joël | 3 chapitres ; 2, 28-32 | 4 chapitres ; 3, 1-5 |
| Malachie | 4 chapitres ; 4, 1-6 | 3 chapitres ; 3, 19-24 |
| Daniel | 3, 24-90 dans le chapitre ; 13 et 14 | À part dans la table ; 5, 31 devient 6, 1 |
| Esther | Ajouts grecs à la fin (10 à 16) | Placés autrement selon les éditions |
| Ecclésiaste | 7, 1 | 6, 12 ; puis un verset de décalage au chapitre 7 |
| Baruch | 6 chapitres | Le 6ᵉ est parfois un livre à part |
| Job | 39, 31 à 41, 25 | 40, 1 à 41, 26 |
| Genèse, Exode, Lévitique, Nombres, Deutéronome | Décalages courts | Par exemple Nombres 16, 36-50 devient 17, 1-15 |
| Josué, Juges, Rois (1 à 4), Paralipomènes, Néhémie | Décalages courts | Idem |
| Cantique, Isaïe, Jérémie, Ézéchiel, Osée, Amos, Jonas, Michée, Nahum, Aggée, Zacharie | Décalages courts | Idem |
| Sagesse, 1 et 2 Maccabées | Versets coupés autrement | Idem |
| Matthieu, Marc, Jean, Actes | Un verset d'écart | Marc 8, 39 devient 9, 1 ; Jean 6, 52 devient 6, 51 |
| **Tobie, Judith, Ecclésiastique** | **Pas de correspondance** | Autre texte de départ, dit la source [31] |

Pour la néo-Crampon, j'ai regardé quels chapitres existent chez eBible, sans lire le texte (**mesuré**) : Joël en a
4, Malachie 3, Daniel 14, Esther 16, et ses psaumes suivent la numérotation hébraïque. Elle **mélange** donc deux
systèmes. Une règle générale ne suffit pas : il faut une table par édition.

### Un identifiant de verset stable

Proposition : **la référence de la Vulgate clémentine sert d'identifiant**, car c'est le texte principal.

- Forme : `LIVRE.chapitre.verset`, avec les codes de livres USFM. Exemple : `PSA.22.1`, `JOL.2.28`, `MAL.4.1`.
- Chaque édition garde **sa** numérotation à l'écran. Une table relie chaque verset à un ou plusieurs identifiants,
  avec un lien : `exact`, `groupe` (un verset pour plusieurs) ou `aucun`.
- **Affichage en parallèle** : `exact`, le français sous le verset ; `groupe`, sous le dernier verset du groupe ;
  `aucun`, chapitre en face du chapitre, avec un avertissement. L'app ne devine jamais.
- **Surbrillances** : on garde l'édition, la référence vue et l'identifiant. Avec un lien `exact`, la surbrillance
  peut apparaître dans toutes les éditions, psaumes de Crampon compris. Sinon, elle reste sur son édition.
- Un identifiant publié ne change plus. Si une édition est corrigée, c'est la table qui change.

Pour bâtir la table, la source la plus simple est celle de STEPBible : elle couvre le latin, l'hébreu et le grec,
sous **CC BY 4.0**, sans partage à l'identique (5,8 Mo) [32]. Celle de Copenhague est sous CC BY-SA 4.0 [31].
L'une sert de base, l'autre de contrôle, puis on vérifie sur nos fichiers. Relecture humaine nécessaire pour les
psaumes, Esther et Daniel.

## Ce que l'écran devra faire (étape D2)

| Besoin | Proposition |
|---|---|
| Toucher un ou plusieurs versets | Un appui choisit, un autre ajoute. Barre d'actions en bas. Chaque verset est un bouton pour le lecteur d'écran, avec sa référence |
| Surligner en cinq couleurs | Cinq couleurs nommées, avec un signe en plus de la couleur. Contraste à mesurer en clair et en sombre |
| Enregistrer, annoter | Seconde base SQLite, à part des textes, avec migrations testées. Rien ne quitte le téléphone |
| Copier, partager | Texte, référence, nom de l'édition, puis l'attribution de la fiche. Impossible de l'oublier : l'app l'ajoute |
| Chercher un mot | Index FTS5 construit sur le téléphone, comme la recherche de l'app (PR 12). Mots pliés : accents, « æ », « œ », « j » et « i » |
| Chercher une expression | Mots entre guillemets |
| Chercher une référence | « Mt 5, 3 », « Joël 2, 28 », en latin et en français. L'app dit quelle numérotation elle a comprise |
| « Mes versets » | Une liste par livre, avec filtre par couleur, notes et enregistrés. Si le texte manque : « texte introuvable », jamais effacé |

Attribution proposée au partage :

| Texte | Ligne ajoutée |
|---|---|
| Vulgate | « Vulgate clémentine, Clementine Vulgate Project » (demandé, non imposé) |
| Fillion | « Trad. L.-Cl. Fillion », puis la source du fichier |
| Néo-Crampon | « Sainte Bible néo-Crampon Libre, © 2022 Fraternité de Tibériade, CC BY-SA 4.0 », le lien, et « modifié » s'il y a lieu |

Points à prévoir :

- Un verset enregistré peut révéler une vie de prière. La base des notes doit suivre les règles de
  `docs/vie-privee.md`, y compris pour la sauvegarde iCloud, encore ouverte.
- « Partager » ouvre la feuille du téléphone : c'est l'utilisateur qui envoie.
- Tout marche dans Expo Go : aucune dépendance nouvelle n'est prévue (**supposé**).

## La place

L'app exportée pèse environ **27 Mo** (PR 12 : code 5,2, textes 18,9, polices 3,1).

| Ajout | Taille | Total |
|---|---|---|
| Vulgate | environ 6 Mo (**supposé**, d'après Fillion) | 33 Mo |
| et Fillion | 5,7 Mo (**mesuré**) | 39 Mo |
| et néo-Crampon | environ 6 Mo (**supposé**) | 45 Mo |
| et la *Catena* | environ 5,5 Mo (**supposé**) | 50 Mo |

Sur le téléphone, compter le double : la base livrée est copiée avant d'être ouverte. L'index de recherche s'y
ajoute (**pas testé**).

| | Livrer avec l'app | Télécharger une fois |
|---|---|---|
| Pour | Hors ligne dès le début, aucune adresse IP envoyée, rien à entretenir | App plus légère, un texte se corrige sans nouvelle version |
| Contre | App plus lourde | Il faut un hébergeur, contrôler l'empreinte, gérer les échecs ; ce tiers voit l'adresse IP |

**Conseil** : livrer la Vulgate et une Bible française avec l'app. Une seconde Bible attend que la première marche.

## Ce qu'il faut changer dans le projet

- Une **base à part par licence**, jamais versionnée. La base publique actuelle refuse tout texte qui n'est pas
  latin, et c'est bien ainsi.
- `verifier-droits` devra contrôler aussi ces bases. C'est le paquet du propriétaire : à lui de le faire, ou de le
  confier.
- Un ADR pour l'identifiant de verset et les bases séparées.
- Une fiche par texte dans `content/sources/`, écrite **après** l'accord du propriétaire.

## Recommandation

1. D'abord la Vulgate seule : identifiant, surbrillances, notes, recherche, partage.
2. Puis Fillion sous le latin, dès que l'origine du fichier est connue et qu'un échantillon est conforme au livre.
3. Puis la néo-Crampon, sous son vrai nom, dans son propre fichier.
4. Les commentaires plus tard, après un accord écrit.

L'écran peut être construit et testé avant ces accords, avec des versets inventés marqués « exemple ».

## Questions pour le propriétaire

**1. La Vulgate.** Acceptes-tu la déclaration archivée comme preuve, et le téléchargement du fichier
`lb42/vulgClem` (5,0 Mo) à l'étape D2 ?
- A : oui, sans reprendre la coupe des vers de Colunga et Turrado.
- B : non, on saisit ou on contrôle tout d'après Vercellone (1861).
- *Conseil : A.*

**2. La première Bible française.**
- A : Fillion, après avoir demandé l'origine de l'ePub à l'auteur du dépôt et comparé un échantillon au fac-similé.
- B : la néo-Crampon tout de suite, car sa licence est claire.
- *Conseil : A. Fillion suit la Vulgate, donc le latin affiché au-dessus. B si l'origine reste inconnue.*

**3. Quel Crampon ?**
- A : la néo-Crampon Libre, nommée ainsi, avec les conditions de CC BY-SA.
- B : l'édition de 1923, après recherche de ses réviseurs et extraction du texte.
- *Conseil : A. Fais confirmer par une personne compétente le point des verrous des magasins d'apps.*

**4. Les commentaires.**
- A : écrire à la Fundación Tomás de Aquino pour demander un accord, app et dépôt séparément.
- B : transcrire une édition du XIXᵉ siècle, avec relecture ligne à ligne.
- *Conseil : A, et ne pas retenir la phase 8 pour cela. Le courrier est à toi.*

**5. La table de numérotation.** Acceptes-tu le téléchargement de la table de STEPBible (CC BY 4.0, 5,8 Mo) ?
- A : oui, puis contrôle sur nos fichiers.
- B : non, on écrit la table à la main.
- *Conseil : A. À la main, le risque d'erreur est plus grand.*

**6. Où mettre les textes ?**
- A : la Vulgate et une Bible française livrées avec l'app.
- B : la Vulgate livrée, le reste à télécharger une fois.
- *Conseil : A. Environ 12 Mo de plus, et aucun serveur.*

## Sources

Pages lues le 24 décembre 2026.

1. [IPKat, sur l'arrêt C-649/23](https://ipkitten.blogspot.com/2026/03/cjeu-rules-that-derivative-works-enjoy.html)
2. [Livres Hebdo, éditions critiques et droit d'auteur](https://www.livreshebdo.fr/article/la-protection-des-editions-critiques-par-le-droit-dauteur)
3. [Le Monde du droit, textes anciens, cour d'appel de Paris](https://www.lemondedudroit.fr/pi-tic/278-propriete-intellectuelle-industrielle/54700-la-reconstitution-de-textes-anciens-ne-releve-pas-dune-creation-originale-adefaut-dempreinte-de-son-auteur.html)
4. [Clementine Vulgate Project, copie du 18 décembre 2017](https://web.archive.org/web/20171218071531/http://vulsearch.sourceforge.net/gettext.html)
5. [`lb42/vulgClem`, en-tête du fichier](https://github.com/lb42/vulgClem/blob/4aab02b/vulgClem.xml)
6. [Projet Wulfila, page des droits](https://www.wulfila.be/project/copyright/)
7. [IdRef](https://www.idref.fr/) : « Colunga Cueto, Alberto (1879-1962) », « Guarienti, Angelici (1912-....) »
8. [IdRef, Fillion](https://www.idref.fr/033804826) et catalogue de la BnF
9. [magnificat.ca, Bible Fillion et notice de l'auteur](https://magnificat.ca/textes/bible/listefichiersbible.htm)
10. [`janvier-s/bible-fillion`](https://github.com/janvier-s/bible-fillion/tree/e2d366d)
11. [Internet Archive, Fillion, 1889](https://archive.org/details/lasaintebibletex01fill) et [1923](https://archive.org/details/sainte-bible-fillion-t.-1-1923)
12. [levangile.com, Fillion](https://www.levangile.com/bible-FIL-40-1-1-complet-contexte-non)
13. [Néo-Crampon Libre, dépôt du projet](https://gitlab.com/crosswire-bible-society/neo-crampon-libre) (`frenlc.conf`)
14. [eBible.org, droits](https://ebible.org/francl/copyright.htm)
15. [Liste sword-devel, mai 2024](https://crosswire.org/pipermail/sword-devel/2024-May/050083.html)
16. [eBible.org, présentation](https://ebible.org/details.php?id=francl)
17. [Wikisource, Crampon 1923](https://fr.wikisource.org/wiki/Bible_Crampon_1923)
18. [BnF, édition de 1923](https://catalogue.bnf.fr/ark:/12148/cb319787847)
19. [BnF, édition de 1967](https://catalogue.bnf.fr/ark:/12148/cb329216177)
20. [CC BY-SA 4.0, résumé](https://creativecommons.org/licenses/by-sa/4.0/deed.fr) et [texte complet](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en), sections 2, 3 et 4
21. [Creative Commons, questions fréquentes](https://creativecommons.org/faq/)
22. [IdRef, Glaire](https://www.idref.fr/030728835)
23. [`MarjorieBurghart/VulgateGlaire`](https://github.com/MarjorieBurghart/VulgateGlaire/tree/9f57b7e)
24. [Wikisource, Glaire 1905](https://fr.wikisource.org/wiki/La_sainte_Bible_selon_la_Vulgate_(J.-B._Glaire))
25. [Corpus Thomisticum](https://www.corpusthomisticum.org/) ; notices de la [*Catena*](https://www.corpusthomisticum.org/cmt01.html) et de [saint Jean](https://www.corpusthomisticum.org/cih01.html)
26. [Corpus Thomisticum, meilleures éditions](https://www.corpusthomisticum.org/reoptedi.html)
27. Corpus Thomisticum, saint Matthieu : [texte](https://www.corpusthomisticum.org/cma01.html) et [note](https://www.corpusthomisticum.org/cma00n.html)
28. [dhspriory.org](http://dhspriory.org/thomas/) et [`Geremia/AquinasOperaOmnia`](https://github.com/Geremia/AquinasOperaOmnia/tree/8a671bc)
29. Internet Archive, [Parme](https://archive.org/details/sanctithomaeaqui11thom) et [Vivès](https://archive.org/details/doctorisangelici17thom)
30. [Bodleian Library, notice de la *Catena*](https://textinc7-person.bodleian.ox.ac.uk/catalog/tit00225000) (vu dans un résultat de recherche ; le site n'a pas répondu)
31. [Alliance de Copenhague, tables de numérotation](https://github.com/Copenhagen-Alliance/versification-specification) (données CC BY-SA 4.0)
32. [STEPBible-Data](https://github.com/STEPBible/STEPBible-Data), dossier `Versification`
