# Étude : la carte des messes

Étude pour la phase 10, écrite le 23 décembre 2026. Aucun code. Trois questions pour le propriétaire à la fin.

Elle cherche comment obtenir **légalement** les lieux et les horaires des messes selon le missel de 1962.
Aucun annuaire n'a été copié. Personne n'a été contacté. Ce n'est pas un avis juridique.

Chaque fait porte une marque :

- **lu** : écrit sur la page officielle de la source, lue le 23 décembre 2026 ;
- **mesuré** : compté dans OpenStreetMap le même jour (des totaux seulement) ;
- **supposé** : probable, sans preuve ;
- **pas testé** : à vérifier plus tard.

## En bref

1. **Aucune source ouverte trouvée ne donne les horaires des messes de 1962.** Les annuaires qui les ont sont
   protégés (**lu**).
2. OpenStreetMap est libre et connaît les églises, mais presque pas les horaires : 734 lieux chrétiens sur
   59 433 en France en ont, et **aucun horaire n'y mentionne le latin ou 1962** (**mesuré**).
3. MessesInfo, le service des évêques de France, a une API avec clé. Ses conditions de réutilisation ne sont
   pas publiées dans les pages lues.
4. La voie la plus sûre est donc de **demander** : une liste propre à Vigilia, faite avec l'accord écrit de
   ceux qui publient les horaires.
5. Le fond de carte ne pose pas de problème de droits, mais il en pose un petit de vie privée : le serveur
   de la carte sait quelle zone est affichée.

Choix proposés, **à confirmer par le propriétaire** :

| Question | Choix proposé |
|---|---|
| 1. D'où viennent les données | A : une liste propre à Vigilia, avec accords écrits |
| 2. Quels lieux montrer | Pas de recommandation : c'est une question d'Église |
| 3. Ce que couvre l'accord | A : l'app et le dépôt public, sous une licence ouverte |

## Ce que demande la spécification

« Données collectées légalement, date de vérification visible, signalement d'erreur. Ne copie la base d'aucune
app ou d'aucun annuaire sans accord. » (`PROMPT_CLAUDE_CODE.md`, section 6). La phase 10 est finie quand la
recherche par lieu marche hors ligne, fond de carte excepté, avec les sources affichées (section 7).

Il faut donc des données **que l'app peut embarquer**. Un service qui ne répond qu'en ligne ne suffit pas.

## Le cadre légal

| Règle | Ce qu'elle dit | Effet pour Vigilia |
|---|---|---|
| Droit du producteur de base de données (CPI, L342-1) [L1] | Le producteur peut interdire de prendre ou de rediffuser une partie **substantielle** de sa base | Pas de copie d'annuaire, même si chaque horaire est un simple fait |
| Même droit (L342-2) [L1] | Il peut aussi interdire les petites prises **répétées et systématiques** | Pas de copie « un peu à la fois » |
| RGPD, article 9 [L2] | Les données qui révèlent des convictions religieuses sont protégées, avec des exceptions | Prudence avec tout nom de personne |
| RGPD, article 14 [L2] | Une personne dont on prend les données ailleurs que chez elle doit en principe en être informée | Même effet |

Les articles L342-1 et L342-2 ont été lus dans l'extrait d'un moteur de recherche : Légifrance refuse la
lecture automatique. **À relire sur le site, puis par un juriste.**

Choix technique proposé : **aucun nom de prêtre, aucun téléphone ni courriel personnel** dans les données. Un
lieu, une adresse, des horaires, un lien vers le site officiel suffisent.

## Les sources, une par une

### Annuaires de messes

| Source | Licence et conditions | Fraîcheur | Contact | Sans accord |
|---|---|---|---|---|
| **MessesInfo** (évêques de France) [M1] à [M4] | Aucune licence ni condition de réutilisation trouvée. API avec clé, dont les droits sont donnés par diocèse ou paroisse (**lu**) | Mis à jour par les diocèses et les paroisses (**lu**) | Lien « écrivez-nous » du [site](https://www.messes.info/) | Non |
| **Latin Mass Directory** (monde) [D1] [D2] | Tous droits réservés ; interdit de republier, copier ou redistribuer (**lu**) | Tenu par des bénévoles ; signalements relus à la main (**lu**) | [Page de contact](https://www.latinmassdir.org/contact-us/) | Non |
| **La Porte Latine** (FSSPX, France) [D3] | Protégé par la loi sur les bases de données ; extraction et réutilisation interdites ; accord à demander (**lu**) | Non dite dans les pages lues | Association de Défense du Patrimoine Chrétien, adresse dans les [mentions légales](https://laportelatine.org/mentions-legales) | Non |
| **Carte mondiale de la FSSPX** [D4] | Pas lue : le site a répondu par un contrôle anti-robot, non contourné | Annonce une source et une date de mise à jour pour les horaires (**lu**) | [Page de contact](https://fsspx.news/fr/contact) de FSSPX Actualités | Non |
| **FSSP, France** [D5] | Contenus réservés ; reproduction commerciale des pages interdite (**lu**) | Non dite | [Page de contact](https://www.fssp.fr/contact/) | Non |
| **Institut du Christ Roi, France** [D6] | Aucune condition de réutilisation dans les mentions légales (**lu**). Ce silence n'est pas un accord | Non dite | Secrétariat, dans les [mentions légales](https://icrspfrance.fr/?page=legal-notice) | Non |
| **Institut du Bon Pasteur** | Pas lue : le site a refusé la lecture automatique | — | — | Non |
| **MassTimes** (monde, toutes messes) [D7] | Données protégées ; ni usage ni téléchargement sans permission écrite (**lu**) | Tenu avec les diocèses, les paroisses et des bénévoles (**lu**) | [Site](https://masstimes.org/) | Non |

À savoir sur MessesInfo :

- En 2012, son aide montrait un exemple d'affichage limité à « la forme extraordinaire à Paris » [M3]. La
  liste des types d'horaires de 2025 ne parle ni de 1962 ni de forme de la messe [M4]. Savoir si l'on peut
  encore trier ces messes est **une question à leur poser**.
- L'API décrite sert surtout à **écrire** des horaires. Une lecture existe aussi, avec la même clé [M2].
- Un module « Ajouter sur mon site » est offert aux autres sites [M3]. Il ne marche qu'en ligne et pose des
  cookies de fonctionnement [M1] : il ne convient pas à une app hors ligne.

### Données ouvertes

| Source | Licence et conditions | Ce qu'on y trouve | Fraîcheur | Contact |
|---|---|---|---|---|
| **OpenStreetMap** [O1] à [O6] | ODbL : usage libre, mention visible, et partage sous la même licence d'une base dérivée (**lu**) | Églises et positions ; très peu d'horaires (**mesuré**) | Modifiable chaque jour ; aucune garantie sur les horaires | [Fondation OSM](https://osmfoundation.org/wiki/Contact) |
| **Base Adresse Nationale** [O7] | Licence Ouverte 2.0 : citer la source et la date (**lu**) [O8] | Des adresses et leur position, pas les messes | À relever au moment du téléchargement | [Page du jeu](https://www.data.gouv.fr/datasets/base-adresse-nationale) |
| **Jeux « lieux de culte » des villes** [O9] | Licence Ouverte le plus souvent ; un jeu sur les huit regardés n'a pas de licence indiquée (**lu**) | Des bâtiments, ville par ville. Pas d'horaires de messe attendus (**supposé**) | Très inégale : de 2015 à décembre 2026 (**lu**) | Chaque ville |
| **Wikidata** [O10] | CC0 : aucune condition (**lu**) | Des églises et leur position ; pas d'horaires attendus (**supposé**) | Variable | Page du projet |

### Ce qu'OpenStreetMap sait vraiment

Compté le 23 décembre 2026 vers 17 h 27 UTC, sur la France telle qu'OpenStreetMap la délimite :

| Compte | Nombre |
|---|---|
| Lieux de culte chrétiens | 59 433 |
| … avec des horaires (`service_times`) | 734, soit 1,2 % |
| Lieux de culte dont les horaires citent « latin », « 1962 » ou « tridentin » | **0** |

Limite de la mesure : seule l'étiquette `service_times` a été cherchée. Une mention peut se trouver dans une
note ou un autre champ. La clé `mass_times`, propre aux catholiques, est seulement proposée [O4] et sert
22 fois dans le monde entier [O5].

La règle de partage est à bien comprendre. D'après la fondation OpenStreetMap, une liste **à nous**, posée à
côté des données d'OSM sans s'y mélanger, n'a pas à passer sous ODbL. Mais prendre dans OSM la position d'une
partie des églises et la nôtre pour les autres mélange les deux : notre liste pourrait alors devoir passer
sous ODbL [O3]. D'où l'intérêt de tirer **toutes** nos positions d'une autre source : le lieu lui-même, ou la
Base Adresse Nationale.

## Le fond de carte

La spécification laisse le choix. Les deux viennent d'OpenStreetMap et demandent sa mention visible.

| | OpenFreeMap [F1] [F2] [F3] | Protomaps [F4] |
|---|---|---|
| Fonctionnement | Serveur public gratuit, sans compte ni clé | Un fichier à héberger soi-même |
| Limite | « Tel quel », sans garantie ; 50 Mo et 3 000 tuiles par zone gardée hors ligne | Monde entier : environ 120 Go. Un extrait pour la France reste à mesurer (**pas testé**) |
| Vie privée | Pas de cookie ; adresses IP absentes du journal d'accès, possibles dans le journal d'erreurs | Dépend de notre hébergeur |

Choix technique proposé : **OpenFreeMap** pour commencer, car il n'y a rien à héberger. Le style reste
remplaçable si le service s'arrête.

**Un écart à signaler.** `docs/vie-privee.md` dit que la position n'est jamais envoyée à un service. Or une
carte centrée sur l'utilisateur demande au serveur les images de **sa zone**. Proposition :

- la liste et le tri par distance se calculent dans le téléphone, sans réseau ;
- la carte s'ouvre sur la France ou sur le lieu cherché, jamais seule sur la position ;
- le bouton « autour de moi » dit clairement que la zone affichée sera demandée au serveur de la carte.

La phrase de `docs/vie-privee.md` serait à préciser en phase 10.

## Les deux options

### Option A, recommandée : une liste propre à Vigilia, avec accords écrits

Le propriétaire (ou l'association) écrit aux communautés et aux annuaires. Seuls les lieux couverts par un
accord entrent dans l'app. Chaque ligne porte sa source et sa date de vérification.

- **Pour** : droits clairs ; information venue de ceux qui célèbrent ; utilisable hors ligne ; aucune règle de
  partage imposée.
- **Contre** : c'est lent, et la carte sera incomplète au début. Il faut quelqu'un pour tenir la liste à jour.
- **En attendant** : pas de carte à moitié vide, mais une page de liens vers les annuaires officiels, ouverts
  dans le navigateur. Le Latin Mass Directory encadre aussi les liens [D1] : lui demander avant.

Ce que la demande d'accord devrait préciser :

1. les données voulues : nom du lieu, adresse, horaires, lien officiel, sans nom de personne ;
2. l'usage : app gratuite, sans publicité, qui fonctionne hors ligne ;
3. si l'accord vaut aussi pour le dépôt public, et sous quelle licence (question 3) ;
4. comment les mises à jour arrivent, et à quel rythme ;
5. comment retirer un lieu ou mettre fin à l'accord.

### Option B : partir d'OpenStreetMap

L'app embarque les églises d'OpenStreetMap et leurs horaires. Les contributeurs ajoutent les messes de 1962
directement dans OpenStreetMap, d'après ce qu'ils constatent sur place.

- **Pour** : légal dès aujourd'hui, sans demander d'accord ; utile à tous.
- **Contre** : aucune messe de 1962 n'y est repérable aujourd'hui ; aucune étiquette convenue trouvée pour le
  missel ; n'importe qui peut modifier un horaire ; la base tirée d'OSM reste sous ODbL.
- **Risque** : montrer 59 000 églises dont presque aucune n'a la messe cherchée.

**Pourquoi A.** Un horaire faux fait manquer la messe. A donne moins de lieux, mais des lieux confirmés. B peut
venir plus tard, en complément, dans une base séparée.

Écarté : copier un annuaire, même en partie ou à la main ; lire les sites automatiquement.

## Garder les horaires justes

Ces règles valent pour les deux options :

- la date de vérification est visible sur chaque lieu ;
- passé un délai (6 mois, **proposition**), l'app écrit « horaires à confirmer » et montre le lien officiel ;
- l'app rappelle toujours que les fêtes et les vacances changent les horaires ;
- le signalement d'une erreur ouvre un courriel déjà rempli, que l'utilisateur relit et envoie lui-même. Aucun
  serveur, aucune donnée envoyée en silence ;
- un lieu sans horaire connu s'affiche « horaires non fournis ». Rien n'est deviné ;
- chaque source a sa fiche dans `content/sources/`, avec l'accord noté comme preuve.

## Questions pour le propriétaire

**1. D'où viennent les lieux et les horaires ?**
- **A (recommandée)** : une liste propre à Vigilia, avec accords écrits. Des liens en attendant.
- **B** : OpenStreetMap, avec sa licence de partage et ses horaires presque absents.

Si A : qui écrit, et à qui d'abord ? Les courriers reviennent au propriétaire (spécification, section 9).

**2. Quels lieux montrer ?** Le Latin Mass Directory, par exemple, n'inscrit que des messes approuvées par
l'évêque du lieu et écarte la Fraternité Saint-Pie X [D2]. La Porte Latine liste, elle, les lieux desservis par
cette Fraternité et par des communautés amies [D8].
- **A** : tous les lieux dont les responsables donnent leur accord, avec leur rattachement écrit clairement.
- **B** : seulement les lieux où la messe est célébrée avec l'accord de l'évêque du lieu.

Cette étude ne recommande rien ici : ce n'est pas une question technique. Dans les deux cas, écrire la règle
dans l'app.

**3. Que doit couvrir l'accord demandé ?** Le dépôt est public : une donnée qui y entre est lisible par tous.
- **A (recommandée)** : l'app **et** le dépôt public, sous une licence ouverte (par exemple la Licence Ouverte 2.0).
  C'est ce que la liste blanche du projet accepte aujourd'hui.
- **B** : l'app seulement. Plus facile à obtenir, mais les données restent hors du dépôt, et les règles de
  `docs/sources-et-droits.md` sont à compléter.

## À vérifier plus tard

- Les articles du CPI et du RGPD, par un juriste, avant tout envoi de courrier.
- Les conditions de la carte mondiale de la FSSPX et de l'Institut du Bon Pasteur, à lire à la main.
- La lecture et le tri dans l'API de MessesInfo : aucun essai fait, aucune clé demandée.
- La taille d'un extrait de carte pour la France, et le rendu de MapLibre sur de vrais téléphones.

## Sources

Lues le 23 décembre 2026. Entre parenthèses, la date affichée par la page, quand elle en a une.

**Loi**

- [L1] [Code de la propriété intellectuelle, L342-1 à L342-6](https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006069414/LEGISCTA000006161661/), lu par extrait
- [L2] RGPD sur le site de la CNIL : [chapitre 2, article 9](https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre2) ;
  [chapitre 3, article 14](https://www.cnil.fr/fr/reglement-europeen-protection-donnees/chapitre3)

**MessesInfo**

- [M1] [Mentions légales](https://aide.egliseinfo.catholique.fr/mentions-legales)
- [M2] [Documentation de l'API](https://aide.egliseinfo.catholique.fr/api/documentation-api-messesinfo-ajout-horaires) (10 juillet 2025)
- [M3] [Intégration des horaires sur un autre site](https://aide.egliseinfo.catholique.fr/nouvelle-gestion-messesinfo/responsable-dioceses/integration-des-horaires) (6 novembre 2012)
- [M4] [Valeurs possibles pour un horaire](https://aide.egliseinfo.catholique.fr/api/messesinfo-liste-et-imbrication-des-valeurs-possibles-pour-saisie-horaire) (10 juillet 2025)

**Annuaires**

- [D1] [Latin Mass Directory, conditions](https://www.latinmassdir.org/terms-and-conditions/)
- [D2] [Latin Mass Directory, présentation](https://www.latinmassdir.org/about/)
- [D3] [La Porte Latine, mentions légales](https://laportelatine.org/mentions-legales) (27 octobre 2025)
- [D4] [FSSPX Actualités, annonce de la carte mondiale](https://fsspx.news/fr/news/une-nouvelle-carte-mondiale-des-lieux-de-messe) (26 octobre 2026)
- [D5] [FSSP France, mentions légales](https://www.fssp.fr/mentions-legales/) (26 mars 2026)
- [D6] [Institut du Christ Roi, mentions légales](https://icrspfrance.fr/?page=legal-notice) (30 novembre 2026)
- [D7] [MassTimes, présentation](https://masstimes.org/components/about/about.html)
- [D8] [La Porte Latine, lieux](https://laportelatine.org/lieux) : seule la phrase de présentation a été lue

**Données ouvertes**

- [O1] [OpenStreetMap, droits et licence](https://www.openstreetmap.org/copyright)
- [O2] [Règles de mention](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) (10 septembre 2026)
- [O3] [Règle des bases réunies](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) (31 juillet 2016)
- [O4] Wiki : [`service_times`](https://wiki.openstreetmap.org/wiki/Key:service_times) (31 octobre 2026) et
  [`mass_times`](https://wiki.openstreetmap.org/wiki/Key:mass_times) (16 janvier 2025)
- [O5] [Taginfo, usage de `mass_times`](https://taginfo.openstreetmap.org/keys/mass_times) (données du 23 décembre 2026)
- [O6] [Overpass API](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html), service utilisé pour les comptes
- [O7] [Base Adresse Nationale](https://www.data.gouv.fr/datasets/base-adresse-nationale)
- [O8] [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0)
- [O9] Recherche « lieux de culte » sur data.gouv.fr ; par exemple la [Métropole de Lyon](https://www.data.gouv.fr/datasets/lieux-de-culte-de-la-metropole-de-lyon) (22 décembre 2026)
- [O10] [Wikidata, licence](https://www.wikidata.org/wiki/Wikidata:Licensing) (24 septembre 2026)

**Fond de carte**

- [F1] [OpenFreeMap](https://openfreemap.org/)
- [F2] [OpenFreeMap, conditions](https://openfreemap.org/tos/) (19 décembre 2026)
- [F3] [OpenFreeMap, vie privée](https://openfreemap.org/privacy/) (17 décembre 2026)
- [F4] [Protomaps, téléchargements](https://docs.protomaps.com/basemaps/downloads)
