# CLAUDE.md

Mémoire du projet pour les prochaines sessions. À tenir à jour à chaque phase.

## Le projet

Vigilia (nom provisoire) : app de prière selon les livres de 1962, gratuite, open source, hors ligne,
sans compte. Expo + TypeScript, Android et iOS. Spécification complète : `PROMPT_CLAUDE_CODE.md`.
Historique des réflexions : `docs/reflexions-initiales.md`.

**Le mélange des deux versions** (28 décembre 2026, branche `feature/app-melange`) : ADR 0016, choix du propriétaire écran par écran entre sa maquette D
(ADR 0014) et la version de Nadleycode (PR `noasman971/vigilia#30`, ADR 0015). Le code vient de Nadleycode, sans ses textes.
- **Dix textes de la bibliothèque dans le dépôt, et eux seuls** (propriétaire, 28 et 29 décembre 2026) : `bible-fillion`, `bible-crampon-1894`, `bible-glaire`,
  `chaine-d-or-marc`, `chaine-d-or-peronne`, `meditations-chapelet` (CC BY-SA 4.0), `messe-gueranger` (explications de la messe), `messe-paroissien-1905`, `messe-paroissien-1913` et `messe-caloen-1882` (français de la messe), dans `content/bibliotheque/`. Liste blanche : `isVersioned` (`library-sources.ts`) et `.gitignore`, comparés par un test.
  Les autres, un dossier par source, dans `content/private/bibliotheque/` (hors de Git), une fiche par source.
  Fillion et Crampon : citer Scriptura et l'édition partout où le texte sort (fiche, `credit`, `LICENCE.md`). Tours reste privée (La Porte Latine).
  `npm run contenu:bibliotheque -- --prive` fait la bibliothèque d'essai, sans option la publique (`libre` et `licence_ouverte` seulement).
  L'app d'essai : `npm run start:prive -w @vigilia/mobile`. Ne jamais merger les branches de Nadleycode : `content/bibliotheque/` y est versionné (83 Mo).
- **Le même dessin avec ou sans textes.** Un texte absent laisse la place au texte public, latin compris ; sinon son élément se masque. Test :
  `apps/mobile/test-ui/without-texts.test.tsx`. Le français de la messe vient de trois vieux livres (ordinaire de 1905, canon de 1913, propre de 1882), document `mass/french` ; restent en latin saint Joseph au canon (`pieces`), les *Communicántes* et *Hanc ígitur* des grandes fêtes, et les fêtes d'après 1882 (`docs/messe.md`). Celui du
  Barroux (`mass/words`, accord écrit à obtenir) prend toute la place dans l'app d'essai : une seule traduction à la fois.
  Les explications publiques sont de Dom Guéranger ; celles de la maquette restent privées, et les remplacent dans l'app d'essai (`standsInFor`).
- **Pape nommé d'office** : Léon XIV, `REIGNING_POPE` (`preferences/settings.ts`), seul nom que l'app écrive en français. L'évêque selon la position : demandé le 29 décembre 2026, source à trouver.
- **Examen, cahier et date de confession** : dans le coffre chiffré de l'ADR 0013, par `companion/diary-store.ts`. Les écrans passent par
  `useDiary` et `changeDiary`, jamais par le coffre. Un build Android les garde encore en clair (lot C6).
- **Églises** : `docs/eglises.md`. Toutes celles de Confessio, même sans horaire, par morceaux (`churches/c<n>`). Un lieu d'OpenStreetMap sans communauté nommée reste dehors. La position ne quitte jamais le téléphone ; aucun lieu de la FSSPX dans l'app, ni carte ni liste (propriétaire, 28 décembre 2026).
- **Vitesse** (1er janvier 2027) : `docs/performance.md`, chaque écran mesuré avant et après, causes, pièges (section 3). Jamais sur un vrai téléphone.
  Une page lit les réglages par `useSettings`, une commande par `useSettingControls` ; une longue page se monte par `useStagedPage` ; un long calcul se coupe par
  `device/free-time.ts` ou `computeInSlices` (`isBackground` si rien à l'écran ne l'attend). L'accueil prépare la messe du jour (`prepared-mass.ts`).
  Un gain se mesure avant et après sur la même machine, et s'écrit dans son commit.
- **Diocèse et évêque du lieu** (propriétaire, 29 décembre 2026) : `docs/dioceses.md`. La France d'abord. `bishops.json` se tient à la main et se contrôle avant chaque version : une nomination n'est pas une prise de possession. Un prénom latin garde « N. » tant qu'il n'est pas relu par une personne (`review`). La Rochelle, sièges vacants, administrateurs : au propriétaire.

- **Chercher dans les livres** (31 décembre 2026) : `docs/livres.md`. Règles des mots et tranches partagées avec la Bible (`src/search/word-match.ts`,
  `use-sliced-search.ts`) : ne pas les recopier. Un passage d'un livre s'adresse par `book-address.ts` ; ses places se comptent dans `readLineText`. Une phrase
  `missing` ne répond jamais. Pas d'index : la base livrée est presque à sa taille maximale. Les textes se replient une fois, tant que l'écran est
  ouvert (`folded-lines.ts`).
- **Marques dans les livres** (31 décembre 2026) : `docs/livres.md`. `book-notes.v1`, à part de `bible-notes.v2`. Une place, jamais un mot du livre ; l'empreinte est
  celle du chapitre (`digestChapter`) : changer `readLineText` ou `digestText` rendrait toutes les marques introuvables. Les phrases (`sentences.ts`) servent
  aussi à la lecture à voix haute.
- **Renvois** entre Bible, messe, livres et Chaîne d'or (31 décembre 2026) : `docs/livres.md`. Un lien seulement si le missel ou le livre l'écrit. Tables `links/…`
  de la base des livres, des adresses seulement (`content-builder/src/links/`, contrôlées par `verifier-droits`). Numéros de la Vulgate : l'app les traduit par
  `chapter-match.ts`. Une forme nouvelle entre dans `text-markup/src/scripture/bible-names.ts` ; dans le doute, `UNSURE_NAMES`.
- **Parole d'un Père** (31 décembre 2026) : `docs/livres.md`. 366 passages, `content-builder/daily-quotes.json` : adresses et empreintes, **jamais une phrase** ; la construction s'arrête
  si un passage a changé. Corriger un livre peut donc demander de refaire une empreinte, après avoir relu. Pas encore relues par une personne ; les textes : `content/private/citations-a-relire.md`,
  hors de Git. Seulement des livres publiables avec `father` ; jamais de lien annoncé avec la fête.
- **Écouter** (31 décembre 2026) : `docs/ecoute.md`. `src/listening/` et `device/speech-port.ts`, seul fichier qui touche `expo-speech` ; un seul lecteur
  (`listeningPlayer`). Les phrases viennent du texte montré, jamais d'ailleurs, et leurs places le marquent (`spoken-text.ts`). Une voix en ligne ne se
  prend jamais : Android ne dit pas laquelle l'est, on ne le lit que dans son nom. Jamais essayé sur un vrai téléphone. L'aperçu web de React Native dit qu'un
  lecteur d'écran est allumé : la page n'y suit donc pas la voix.
- **Livres à lire** (issue 28, 29 décembre 2026) : `docs/livres.md`. *L'Imitation* et les livres des Pères (`/peres` ; seize prévus, un par PR) : saint Clément, saint Ignace, saint Cyprien, saint Justin (*Apologies*, *Tryphon*), saint Irénée (*Contre les hérésies*), tirés de Wikisource, et saint Athanase (*Vie de saint Antoine*, `a_clarifier`) et saint Basile (*Hexaéméron*), de la Bibliothek der Kirchenväter de Fribourg (dix secondes entre deux pages, jamais ses images), et saint Augustin (*Confessions*), de Project Gutenberg, que l'app ne doit pas nommer (`docs/livres.md`), et sa *Cité de Dieu*, moitié de Wikisource, moitié de Fribourg, et saint Jean Chrysostome (*Du sacerdoce* et *Homélies sur saint Matthieu*, `a_clarifier`) et le *De la Trinité* de saint Augustin (`a_clarifier`), de Fribourg, et la *Didachè*, d'un auteur inconnu (`ancient`, jamais « des apôtres »), de Wikisource, traduite par l'abbé Laurent (`a_clarifier` : sa mort n'est pas trouvée), et saint Grégoire le Grand (*Dialogues*, édition abrégée, livre IV absent) et saint Cyrille de Jérusalem (*Catéchèses*), dont le texte relu est un fichier hors de Git (`content/private/livres-relus/`, `reviewed-text.ts` ; à demander à qui a fait la PR) ; tous par `contenu:livres`, hors de Git. Un texte de Fribourg peut être retouché sans le dire, ou lu à la machine et jamais relu : le comparer mot à mot à une édition imprimée, puis contrôler à part ses guillemets, ses capitales, ses renvois et ses numéros de chapitres, que cette comparaison ne voit pas ; le dire dans `notices`. Une page de Wikisource dite validée peut sauter une ligne (*Didachè*, II, 3) : la comparer aussi à l'image. Un renvoi à des notes que l'app n'a pas s'ôte par `removed`, un par un. Un traducteur ancien peut sauter des pages sans le dire (Genoude, Irénée) : comparer la longueur de chaque chapitre à une autre traduction entière. Un passage que l'édition n'a pas se dit à sa place (`missing`) ; une faute de copie se corrige sur l'image de la page, et se note (`corrections`). **Leur base est à part** (30 décembre 2026) : `livres.sqlite`, sources marquées `isBook`, lue par `useBookLibrary` et jamais par `useLibrary`. Une recette par livre
  (`content-builder/src/books/`), empreinte du texte contrôlée. Une quarantaine de fautes de la transcription restent, montrées telles quelles : à corriger sur
  Wikisource, jamais ici. Écran recouvert : iOS lui envoie `onMomentumScrollEnd` ; ne garder une place que si la page est devant (`use-chapter-place.ts`).

**Phase 8 préparée, carnet de confession** (25 décembre 2026), branche `feature/phase-8-carnet` : ADR 0013, proposé ; lots T (règles de transfert d'Android) et C1 (logique pure, `src/confession/`) codés, montrés nulle part, jamais essayés sur un
téléphone. **Point 1 décidé par le propriétaire le 25 décembre 2026 : chiffrement du téléphone (AES-GCM, `expo-crypto`), plus SQLCipher.** Suite : C2, puis C3 et
C4, puis C5. Attendent sa réponse : C0 (outils de compilation à télécharger), les textes (point 8).

**Phase 6 en cours, dévotions et rappels** (25 décembre 2026), première partie mergée (PR `noasman971/vigilia#23`, merge `626c5b4`). Conception, lots D0 à D12, état de chacun
(section 9.5) et points du propriétaire (section 11) : ADR 0012. Textes : `docs/devotions.md`.
- Codé : 42 prières (D1, D2), chapelet, sa vibration et sa reprise (D3 à D5), Angélus et *Regina cæli* (D6), neuvaines (D7), logique des
  rappels (D8), sauvegarde, restauration, « Effacer mes données » (D10). Tout est relu et corrigé.
- Reste : D9, rappels confiés au téléphone, **bloqué** par le point 12 (`expo-notifications` embarque Firebase, de Google). D'ici là, aucun écran ne
  règle ni n'annonce un rappel : il ne sonnerait pas. D11, prières longues, après la phase 5. D12, bilan sur de vrais téléphones, une semaine.
- Essayé sur l'émulateur Android (Expo Go) : garder une sauvegarde dans un dossier, effacer, restaurer. Jamais : vrai téléphone, force des vibrations,
  iOS.
- Le plus utile au propriétaire : désigner un livre (Angélus, noms et jours des mystères, début et fin du chapelet, litanies).

**Phase 5 commencée, l'office divin** (24 décembre 2026), fondations mergées (PR `noasman971/vigilia#22`, merge `eec1ea0`). Règles : `docs/office.md` ; conception, 20 lots
(L0 à L19), contrats et fichiers de chacun : ADR 0010. Première heure visée : Complies ; Matines en dernier.
- Faits, relus, corrigés et fusionnés ici (25 décembre 2026) : L0 (gabarits), L1 (règles, types), L2 (oracle des heures, 167 clés ;
  activer une clé : `tools/reference/README.md`), L3 (mots de la [Rule], `office-rule.ts`), L4 (textes, `office/texts/`),
  L5 (psaumes et prières, `office/psalms/`, `office/prayers/`).
- Réunis, relus et corrigés sur `feature/phase-5-heures` (25 décembre 2026) : L6 (office de chaque heure, `computeHourOffice`,
  `src/concurrence/`), L8 (assemblage, `composeHour` ; une partie vient d'un fournisseur, `office/hour-provider.ts`), L9
  (petites heures et Complies, `office/minor-hours/`, `office/compline/`), L10 (Laudes et Vêpres,
  `office/lauds-vespers/`) et L14 (Prime, martyrologe, `office/prime/`). De la date à l'heure : `computeHour`.
- L7 et L11 faits, relus, corrigés, réunis aux précédents sur `feature/phase-5-reunion-sept-heures` (même jour) : L7 (mémoires,
  semaine, couleur, treize décisions de la concurrence ; registre à 85 entrées), L11 (oraison, mémoires dites, conclusions,
  litanies, `office/orations/`).
- L12, L13 (Matines, `office/matins/`) et L17 (commande `hour`, mesure des heures) réunis aux précédents sur
  `feature/phase-5-huit-heures` (même jour). **Les huit heures entières, égales à DO** : 90 584 sur 90 584 en 2020-2050,
  politique de fidélité, office, mémoires et textes choisis par le moteur (`npm run liturgie:heures`) ; sous les réglages
  courants, 25 heures ont un autre texte, chacune par une décision du registre. 156 clés actives, 0 écart. Vingt décisions
  des heures, toutes mesurées.
- L15 (jours à part) fait sur la même branche (même jour) : `docs/office.md`, section 10, refaite ; un exemple par
  genre de jour aux huit heures (`liturgy-cli/test-content/special-days.test.ts`) ; comparé à DO hors de 2020-2050 aussi
  (section 10.3). Huit heures et L15 relus sous deux angles et corrigés (même jour), aucun texte changé : textes manquants dits
  absents (10.1), usages de DO contre le Code sous leur règle (`isDoOnly`), points 33 à 35.
- L18, écran d'une heure (`feature/phase-5-piste-ecran`, même jour), relu, essayé sur l'émulateur Android et corrigé. Puis les huit heures dans l'app (`feature/phase-5-ecran-huit-heures`, même jour), relues et corrigées, **pas encore vues à
  l'écran** : Matines rangées par nocturne, « Heure suivante », premières ou secondes Vêpres dites à la tête. À valider par le
  propriétaire : noms français des parties (`hour-part-names.ts`), table de l'heure du moment
  (`docs/parcours-utilisateur.md`, « Office »). Signes affichés : `docs/office.md`, 4.6.
- Calcul des huit heures mergé (PR `noasman971/vigilia#24`, merge `71acdb2`, 26 décembre 2026). Ensuite : L19 (bilan). Qui fournit quoi : `office/hour-parts.ts`.
- L16, Petit Office de la Sainte Vierge (`feature/petit-office`, 29 décembre 2026) : un livre à part, `computeLittleOfficeHour`
  (`office/little-office/`) ; `computeHour` ne change pas. Oracle : `liturgie:oracle -- --hours --votive C12`. Dans l'app :
  `/office?livre=vierge`. Égal à DO sur les 8 768 heures de 2028, 2035 et 2038 (`liturgie:heures -- --votive C12`). Règles : `docs/office.md`, section 12.
  Au propriétaire : litanies des Rogations les 30 avril 2035 et 2046, dites aussi au Petit Office, comme DO (`aprilRogationLitanies`) ; aucun livre désigné.
  Une copie de travail par lot. Ce que chacun reçoit des précédents, et comment brancher une heure : ADR 0010, 5.2.
- Attend le propriétaire : ADR 0010, section 10 (points 17 à 35 : rubriques relevées par L2 à L6, L11 à L15 et la relecture des huit
  heures ; seuls 19 et 23 ont leur entrée au registre ; les autres suivent DO, même contre un Code explicite).
- Notes d'étude : `.cache/phase-5/understand/` ; rapports : `.cache/phase-5/bilans/` (hors Git ; copie à tenir dans `vigilia-reprise`).

**Phase 4, première partie mergée** (24 décembre 2026 ; PR `noasman971/vigilia#19` pour Expo, `#20` pour la phase) : temps liturgique d'un jour
(`computeLiturgicalSeason`, CR n. 71-77 ; `docs/calendrier.md`) ; prières de l'ordinaire dans la recherche (`src/search/ordinary.ts`,
messes témoins dans `witness-dates.ts`). Pas de tag `phase-4` : attend le propriétaire (messe entière en mode avion sur un vrai téléphone ; source du
jeûne et de l'abstinence).

**Bible française au choix de l'utilisateur** (demande du propriétaire, 25 décembre 2026) : proposition, ADR 0011, mergée (PR `noasman971/vigilia#21`). Aucun
téléchargement sans son accord.

**Phase 3 finie (l'app)** : PR `noasman971/vigilia#12` mergée le 24 décembre 2026 (merge `a1f5f8b`), tag `phase-3`. Le propriétaire a
accepté la maquette C le 23 décembre 2026 (« Oui, code l'app ») : la page de missel de A, la lumière et la
navigation de B. Décisions : ADR 0009, `docs/design-system.md`, `docs/parcours-utilisateur.md`.
- Fait : Aujourd'hui, messe entière en latin (ordinaire et propre au fil), calendrier, recherche, réglages, installation
  contrôlée des textes, trois thèmes, écran couché, tablette, 200 %. Relu sous quatre angles, chaque défaut vérifié à part.
- Moteur : `composeOrdinary` (`src/mass/ordinary/`), identique à DO sur les 11 592 messes de 2020-2050. 42 clés comparées,
  3 écarts classés, 3 275 écarts des réglages attribués ; 36 options. Registre :
  82 entrées (29 `provisional`, 53 `pending`), dont neuf de l'ordinaire et dix-neuf de l'office. Catalogue : 136 règles, source `OM` (rubriques de l'Ordo).
- Essayé sur l'émulateur Android (Expo Go) seulement. Jamais essayés : iPhone, TalkBack et VoiceOver, vrai téléphone.
- Un collaborateur (Mac, iOS, site) travaille par PR : ne pas lui prendre `apps/website`, ses études (`docs/etudes/`) ni les
  correctifs propres à iOS.
Phase 2 finie : PR `noasman971/vigilia#5` mergée le 23 décembre 2026 (merge `c433e4c`), tag `phase-2`.

**Reprendre sur un autre poste** : cloner ce dépôt, `npm ci`, `npm run contenu` (télécharge la copie
épinglée de Divinum Officium, puis construit la base), `npm run contenu:app` (la copie dans l'app).

Phase 0 : PR `noasman971/vigilia#1`, tag `phase-0`. Phase 1 : PR
`noasman971/vigilia#2` mergée le 4 décembre 2026, tag `phase-1`. CI verte et même empreinte de base
sous Linux (`sha256:1f7470f6…`) : **rapporté** par la session du merge, non revérifié depuis (hors
ligne) ; à confirmer par `gh pr checks 2`.

État de la phase 2 :
- Conception faite : ADR 0008 (`docs/decisions/0008-moteur-du-calendrier-et-de-la-messe.md`), registre
  des décisions de rubriques (`docs/decisions-rubriques.md` : 54 entrées au lot P00, 55 depuis la
  correction de P07, 62 depuis la fusion des pistes P13 et P14), `docs/calendrier.md`. Lot P00 committé.
- Plan de travail en 18 lots (P00 à P17, trois PR) : `.cache/phase-2/design/plan.md` (hors Git ; copie
  des notes de compréhension dans `.cache/phase-2/understand/`). Si ce dossier manque, l'ADR 0008 et le
  registre suffisent à reprendre.
- Réponses du propriétaire (4 décembre 2026) : politique de rubriques **A** (les *Rubricæ generales*
  priment là où elles sont explicites, DO ailleurs ; chaque écart classé et soumis point par point) ;
  numéros du Code pris dans la traduction de l'aide de DO, « à vérifier » ; jeûne et abstinence selon la
  discipline actuelle par défaut (source à fournir, rien inventé) ; R1 : `do-latin.json` couvre
  `Tabulae/Tempora/Generale.txt` ; R2 : code MIT de DO porté avec son avis, comme en phase 1 ; R3 :
  tableau d'occurrence transcrit depuis les images de l'aide de DO, « à vérifier ».
- Relecture adverse de P00 faite, défauts corrigés (9 décembre 2026 ; ADR 0008, section 15).
- Lots P00 à P05 faits et relus (état de chacun : plan, et ADR 0008). P01 (oracle Perl) et P02
  (comparaison liturgique, job CI « Liturgie ») ont été faits dans la piste parallèle « oracle »
  (branche `feature/phase-2-piste-oracle`, gardée ; copie de travail retirée), fusionnée le 10 décembre
  2026 (merge `6fcc450`) et revérifiée : V-std, V-contenu, V-liturgie à 0.
- Lot P06 fait le 10 décembre 2026, relu et corrigé le même jour : schéma 2, table
  `temporal_substitutions` (25 lignes de `Generale.txt`, égales à celles de l'oracle), fiche
  `do-latin` étendue (R1), `pendingR1` à 0, textes inchangés (0 `changed` face à
  `public-p04.sqlite`). Correction : la lecture de l'oracle garde une version « 0 » (oracle
  recalculé, identique) ; `test:oracle` confronte les deux lectures à `load_tempora`.
- PR 1 (P00 à P06) : `noasman971/vigilia#3`, mergée le 10 décembre 2026 (merge `02d49df`). PR 2 (P07
  à P12) : `noasman971/vigilia#4`, mergée le 11 décembre 2026 (merge `b34194d`). La PR 3 (P13 à P17)
  se prépare sur `feature/phase-2-messe`, partie de `b34194d`.
- Lots P07 et P08 faits le 10 décembre 2026, en parallèle, et relus deux fois chacun. P07 (dates)
  dans la piste « dates » (branche `feature/phase-2-piste-dates`, gardée ; copie de travail retirée),
  P08 (registre des décisions, politiques, `applyDecision`, explication) sur `feature/phase-2-moteur`.
  Piste fusionnée le même jour (merge `8d34493`) ; `monthWeeksOctoberNovember` (P07) transcrite
  dans `decision-register.ts` à la fusion (55 entrées).
- Lot P09 fait le 10 décembre 2026 sur `feature/phase-2-moteur` (commit `def6d13`), relu (deux
  angles) et corrigé le même jour : en-têtes (`src/data/`), transferts T1 à T17 par règles (70 tables
  de DO sur 70), candidats du temporal et du sanctoral (`src/calendar/`), douze points de décision.
  `liturgy-cli` porte les tests du moteur avec la base (`test-content/`) ; `liturgie:comparer` ouvre la
  base (`--base`). Correction (`fabe1f1`, `9e3d82c`, puis la documentation) :
  `annunciationAndJosephAfterEaster` consultée aussi les 19 et 25 mars (jour d'arrivée de
  l'explication, 8 jours) ; trois `appliesOn` du registre comptés en jours. Second tour : trois
  modèles de phrase corrigés (vigile omise, T11, 24 décembre) ; jours de consultation gardés par
  `liturgy-cli/test-content/decision-days.test.ts` (égaux à `appliesOn`).
- Lot P10 fait le 10 décembre 2026 sur `feature/phase-2-moteur` (commit `cf318de`) : occurrence,
  préséance, classe (`src/precedence/`, `src/compute-day.ts`), tableau n. 91 en étiquettes, inversions
  latentes, neuf points de décision et la branche c3. `horas.winner`, `horas.classNumber`,
  `horas.classLabel` à 0 écart (11 323 jours) ; 4 écarts des réglages attribués
  (`saturdayJanuary12Office`). Tests avec base : invariant n. 91 (69 types d'année), tableau
  d'occurrence transcrit (OCC, « à vérifier »). Relu (premier tour, deux angles) et corrigé le même
  jour : garde des retraits (`hc` l. 239 : remplacement du temporal, pas la ligne de transfert du
  jour) ; trois règles à part pour des issues de décision que le modèle de phrase contredisait ;
  invariant n. 91 qui confronte aussi les perdants ôtés (7 862 paires) ; tests sans base ajoutés
  (vigile de l'Avent à la messe, `computeLiturgicalDay`, `readCommuneReference`, garde, vigile de
  Noël) ; numéros du Code dans la TSDoc des branches ; lignes de DO corrigées. Second tour (même
  jour) : `saturdayOfficeClass` consultée dans toute la branche du commun C10, donc aussi les samedis
  16 juillet (`07-16sab`) : 364 jours ; test de la clause « octave ôtée en Carême » de la garde ;
  lignes du bloc du sanctoral (`hc` l. 201-292) relues et corrigées.
- Lot P11 fait le 10 décembre 2026 sur `feature/phase-2-moteur` : commémoraisons de Laudes et de la
  messe (`src/commemorations/`, `src/precedence/temporal-commemoration.ts`, `commemoration-limit.ts`),
  cinq points de décision (`seasonCommemoration`, `commemorationOrder`, `massCommemorationLimitChoice`,
  `commemorationCountLowerClasses`, `rogationsGreaterLitanies`). `horas.laudesCommemorations` et
  `missa.commemorations` à 0 écart (11 323 jours, 11 592 messes ; numéros de messe empruntés) ; 34
  écarts des réglages attribués (`missionSundayCollect` 26, `rogationsGreaterLitanies` 8). Test avec
  base : `liturgy-cli/test-content/commemoration-days.test.ts`. Relu (premier tour, deux angles) et
  corrigé le même jour : dispense de l'octave de Noël (`nooctnat`) gardée sous l'option `do` de
  `massCommemorationLimitChoice` seulement (point écrit au registre, soumis au propriétaire) ; tests
  sans base de branches sans cas en 2020-2050 (28 mutations détectées ; le second tour a trouvé 29
  autres branches sans garde) ; avis MIT de `commemoration.ts` ; lignes de DO et documents corrigés.
  Second tour (même jour) : tests sans base de ces 29 branches et des 8 autres mutations survivantes
  de la relecture (grandes litanies déjà incluses, semaine du mois, codes 1 et 11 de `setcc`…) :
  98 mutations sur 98 détectées (la 99e ne s'applique pas ; ADR 0008, « Vérifié ») ; lignes de DO
  revues une à une dans la copie et corrigées ; égalité de n. 91 sous `precedence-table` départagée
  par les clés de chaque domaine : Laudes et messe omettent des mémoires différentes 6 jours sur
  1900-2300, tous des 14 avril, aucun en 2020-2050 (registre, question au propriétaire, réglage
  gardé ; test avec base du 14 avril 2079) ; description de `getrefs` (`Octava`, `$ita`) et TSDoc de
  `formatPerlNumber` corrigées.
- Lot P12 fait le 10 décembre 2026 sur `feature/phase-2-moteur` : plan de la messe (`src/mass/`,
  `planMass` ; règles dans `docs/messe.md`) : jour de la messe, messes du jour (numéros calculés,
  emprunt à l'oracle retiré), formulaire, Gloria, Credo, préface, Communicantes, Hanc igitur,
  renvoi, dernier Évangile, couronnement (réglage `papalCoronation`). Douze points de décision
  branchés et testés dans les deux sens, nombres mesurés au registre. Clés de la messe à 0 écart
  (11 592 messes) ; 953 écarts des réglages, tous attribués. Test avec base :
  `liturgy-cli/test-content/mass-plan.test.ts`. Relu (premier tour, deux angles) et corrigé le
  11 décembre 2026 : jour du renvoi du couronnement écrit comme question ouverte (n. 450 à la lettre,
  codé, ou n. 363b, recommandé ; registre) ; 29 février refusé par le réglage ; clés `massChoice`,
  `rankLine`, `rule`, `commune` comparées (0 écart ; 968 écarts des réglages, tous attribués) ;
  tests sans base des branches sans cas en 2020-2050 (mutations relancées) ; phrases du Gloria et du
  Credo neutres ; délai de 30 s des tests Git de `content-builder`. Second tour corrigé le même jour :
  nom du pape de DO décrit juste (réglage « Pope », défaut « Leone » ; l'oracle, sans réglage, rend
  « N. ») ; nom du réglage `papalCoronation` sous chaque option, « N. » sans lui ; jours où les
  lectures (a) et (b) du renvoi diffèrent (toute fête de Ire classe hors des n° 1, 2, 3, 8 après
  l'empêchement) et fenêtre de (b) (13 jours, mesurée sur 1583-4099) ; phrase de la préface absente ;
  journaux de mesure de P11 et P12 (`docs/fidelite.md`, README de `tools/reference`).
- Lot P13 fait le 11 décembre 2026 dans la piste « propres » (`D:/vigilia-wt/propres`, branche
  `feature/phase-2-piste-propres` ; commits `de9f790`, `97cf264`) : composition des
  propres de la messe, `composeMass(plan, massNumber, data, texts, settings)` (dix sections, textes
  de la base assemblés comme DO ; `docs/messe.md`), lecture des textes du jour (`src/text/` :
  variantes, conditions, renvois gardés). Fidélité : 0 écart sur les dix sections (11 592 messes ;
  273 identiques aux lignes vides près). Correction de P11 : mémoire de `Commune/Propaganda` le
  20 octobre un dimanche. Relu (deux angles) et corrigé le même jour (`139978f`, `9f130ed`) :
  nom du pape sous deux formes données, aucune déclinaison ; `nonRubrica1960Condition` consultée par
  la liste des mémoires de la messe (31 jours, chaque vigile de l'Ascension) ; branche morte de P11
  ôtée (T17 sous `sub-unica`) ; tests de chaque branche de `get_tempus_id` et
  `get_dayname_for_condition`. Second tour (`b2de9da`, `04c9c6c`) : listes de la secrète et de
  la postcommunion refaites pour chaque oraison, comme DO (`src/mass/oration-commemorations.ts`) ;
  entrées `secretPostcommunionCommemorations` (désaccord, 4 jours) et `coronationOnMissionSunday`
  (latente, décidée au plan, `PlannedMass.propagation`) ; réglages `popeName` et `bishopName` à
  part, deux formes chacun, `papalCoronation` ne garde que le jour ; la comparaison lit les
  décisions de la composition (`VigiliaComposedMass`).
- Lot P14 fait le 11 décembre 2026 dans la piste « couleur » (`D:/vigilia-wt/couleur`, branche
  `feature/phase-2-piste-couleur` ; commit `b003618`) : couleur de l'office
  (`LiturgicalDay.color`) et de chaque messe (`PlannedMass.color`), avec ses parties
  (`ColorAssignment`, `src/color/`, CR n. 117-132 ; code écrit pour Vigilia, aucun code de DO
  porté ; règles dans `docs/calendrier.md`). Clés `horas.color` (0 écart) et `missa.color` (3 écarts
  classés `divinum-officium-bug` : coquille « Epiiphaniam » d'`Epi4-1`, 3 février 2020, 2025,
  2031). Relu (deux angles) et corrigé le même jour (`0fb0822`, `c194fa2`) : lectures de la
  couleur séparées en entrées du registre (`triduumOfficeColor`, `pentecostVigilOfficeColor` :
  `provisional` ; `easterVigilMassColor`, `trinityAndCorpusChristiColor` : `pending` ;
  `litaniesProcession` : hors phase) ; `dayColorSource` réduite à 108 jours ; semaines `Epi…`
  d'octobre et de novembre (n. 127b) ; fêtes de Noël par le temps de Noël. Second tour (`918b7b0`,
  `c61b792`) : `sacredHeartColor` devient un désaccord et une question ouverte (DO ne marque
  « Festum Domini » que l'office) ; recommandations opposées de `lordsFeastsList` et des deux
  décisions de la couleur, écrites au registre.
- Fusion des pistes P13 et P14 le 11 décembre 2026 sur `feature/phase-2-messe` (merges `3288c1f`,
  `0b660e3` ; corrections `d19aafc`, `8e772dd`, puis la documentation). Les deux pistes partaient
  de `f51a869`, avant la relecture de P12 : nom du pape de P13 (réglage `popeName`, deux formes)
  servi sous chaque option, comme le veut cette relecture ; 29 février refusé ; registre réuni à 62
  entrées (29 `provisional`, dont 19 sur une autre option que `do` ; 33 `pending` ; 0 `decided`) ;
  `DECISION_POINTS_PENDING` vide ; 33 clés comparées. V-std, V-contenu (non-régression face à
  `public-p04` et `prive-p04` : 0 `changed`), V-liturgie à 0 : passe de fidélité, 3 écarts (classés) ;
  passe des réglages, 2 237 écarts, dont 2 234 hors fidélité, tous attribués. Relecture de la fusion
  (11 décembre 2026), corrigée (documentation seule) : README racine (état), README des paquets et de
  `tools/reference` (nom du pape par `popeName`, journaux de mesure de P13, P14 et de la fusion),
  `docs/fidelite.md`, `docs/architecture.md`, registre (`roseVestments` 186, `pentecostVigilOfficeColor`
  35), CI sous Linux de la PR 2 notée comme rapportée, deux pièges de P13. Second tour (même jour,
  documentation et un commentaire) : « N. » du couronnement comparé dans `Oratio`, `Secreta`,
  `Postcommunio` depuis P13 (`docs/messe.md`, registre) ; `missa.color` 66 écarts des réglages, dont
  63 attribués et 3 classés (3 février) ; mesures réunies de `docs/messe.md` ; états de
  `docs/architecture.md` (job « Liturgie ») et de `docs/calendrier.md`.
- Lot P15 fait le 11 décembre 2026 dans la piste « options » (`D:/vigilia-wt/options`, branche
  `feature/phase-2-piste-options` ; commit `ee3043a`). Aucune option manquante : 34 entrées
  de la phase 2 à deux options ou plus, toutes codées. Exemples avec la base
  (`liturgy-cli/test-content/rubric-decisions.test.ts`, 34 exemples de 33 entrées, une fois par
  option, valeurs de `do` égales à l'oracle, sauf deux sans valeur d'oracle) ; le méta-test qui les
  exige n'est plus sauté. Rapports d'impact au schéma 2 (`impact-<id>-<option>.json`), 35 options et `written-rubrics` mesurées,
  tableau au registre ; `lordsFeastsList` : `disagreesOn` mesuré à 0. Dossier pour le propriétaire :
  `docs/validation-des-rubriques.md` (62 sections, une par entrée). Relu deux fois et corrigé
  (`afae259`, `12a51f7`, `b961a18`, puis `19b0166`, `ca1c3b2` le 22 décembre) : dossier refait depuis
  le registre, notes entières, contrôlé ligne à ligne par
  `tools/reference/test/liturgy/validation-dossier-files.test.ts` ; une option doit être exercée par
  son test sans base, pas seulement nommée ; cinq lectures (et non trois) sans effet en 2020-2050 ;
  procédure d'une réponse du propriétaire écrite au registre (« Modifier ce registre »).
- Lot P16 fait le 11 décembre 2026 dans la piste « cli » (`D:/vigilia-wt/cli`, branche
  `feature/phase-2-piste-cli` ; commit `a323fb4`) : `liturgy-cli day <date> [--explain]` et
  `mass <date>` (ADR 0008, section 9), avec `--json`, `--policy` (`current` par défaut), `--rubric`,
  `--db`, `--mass-number`, `--structure`. Codes : 0, 1 calcul, 2 usage, 3 base. `runCommandLine` est
  pure (ouverture de la base injectée). Blocs « Décision à valider » et « Décision en attente » lus au
  registre. Cas limites de l'ADR 10.3 avec la base (valeurs de DO relevées le 11 décembre 2026) ;
  fuseaux horaires sans base. Relu et corrigé (`02a6be6`, `56410e6`, `31a46b0`) : note du Code à la
  fin de `day`, titre des blocs juste sous toute politique, valeur d'option vide refusée (code 2),
  301 cas limites (300 jours), forme de la Propagation dans la clé.
- Fusion des pistes P15 et P16 le 22 décembre 2026 sur `feature/phase-2-messe` (merges `db1748b`,
  `cba7f7b`, puis la documentation). Conflits de documentation seulement (README racine,
  `docs/architecture.md`, `docs/fidelite.md`, README de `liturgy-cli`), deux côtés gardés ; aucun
  correctif de code. V-std, V-contenu (non-régression face à `public-p04` et
  `prive-p04` : 0 `changed`) et V-liturgie à 0, nombres inchangés : fidélité 3 écarts (classés),
  réglages 2 237, dont 2 234 hors fidélité, tous attribués ; plus aucun test sauté. Relu et corrigé
  le 23 décembre 2026 (tests et documentation, aucun code) : en-têtes et blocs de `day` et `mass`
  testés ligne par ligne (`liturgy-cli/test/render-headers.test.ts`, `decision-blocks.test.ts`,
  `open-engine.test.ts` ; 68 mutations du rendu sur 68 détectées) ; tests de `liturgy-cli` qui ne
  figent plus l'état ni le réglage courant d'une entrée (35 options et une validation simulées : aucun
  échec reproductible ; un échec passager, jamais revenu en 19 relances, cause inconnue) ; procédure
  d'une réponse complétée (« Modifier ce registre »).
- Lot P17 fait le 23 décembre 2026 (commits `8fe265e`, `1596ecd`, puis la documentation) :
  `liturgie:mesurer` (durée d'un jour, rapport seulement ; `tools/reference/src/liturgy/measure-*.ts`),
  étape de CI sur quatre années, transaction de lecture dans `openContentDatabase`. 2020-2050, textes
  relus chaque jour, médiane et 95e centile : 0,4 et 0,9 ms sous Node, 2,4 et 4,3 ms sous
  `--jitless` (refait à la relecture ; budgets : 5 et 20 ; `docs/calendrier.md`, « Performance »). Moteur inchangé. V-std,
  V-contenu (mêmes empreintes, 0 `changed`), V-liturgie et `test:oracle` à 0. Critère de fin de
  l'ADR 0008 (section 8.8) atteint sous Windows : 33 clés, 3 écarts classés, 2 234 écarts des réglages
  attribués, `pendingR1` 0, 70 tables sur 70. État final : `docs/fidelite.md`. Relu et corrigé le même
  jour : le temps liturgique n'est pas rendu par le moteur (dette, phase 4 ; les documents disaient le
  contraire) ; la mesure refuse un mode de Node non appliqué ; commande testée de bout en bout sur une
  base vide (32 mutations, 31 détectées, la dernière sans effet) ; 115 920 sections des propres
  comparées, et non 162 288 (lues dans l'oracle) ; durées refaites avec la charge du poste.
- Parties ajoutées avant et après la messe faites le 23 décembre 2026 (livrable de la phase qu'une
  critique de complétude a trouvé manquant) : `[Prelude]` (Chandeleur, Cendres, Rameaux, messe
  chrismale ; seule les vendredi et samedi saints, « Full text ») et `[Post Missam]` (Jeudi saint),
  `src/mass/added-parts.ts`, `PlannedMass.addedParts`, `ComposedMass.prelude` et `postMissam` ; oracle
  recalculé (seize lignes de propres par messe) ; 217 textes sur 217 identiques. Titre et rang
  (`horas.`, `missa.`) actifs et bloquants. 39 clés, 3 écarts classés, 2 252 écarts des réglages
  attribués ; impact des 35 options remesuré (3 lignes changées). Règles : `docs/messe.md`, « Parties
  ajoutées avant et après la messe ». Relu en deux tours et corrigé le même jour ; second tour :
  documentation et un test (rang bloquant), aucun changement du moteur.
- Gloria et Credo d'une messe « Full text » corrigés le 23 décembre 2026 : `mass` disait « Gloria : non »
  le Samedi saint (31 jours), contre CR n. 431c et contre le texte de `[Prelude]`. `gloria`, `credo` et
  `coronation` valent `null` dans le plan, sans étape ni décision ; `gloria` et `credo` aussi dans l'oracle,
  recalculé : 62 messes changées, ces deux clés seulement ; nombres attendus : 31 empreintes, aucun compte.
- Copies de travail des pistes : `oracle` et `dates` n'existent plus ; `propres`, `couleur`, `options`
  et `cli` (`D:/vigilia-wt/`) se retirent après le merge de la PR 3 (`git worktree remove`). Les six
  branches `feature/phase-2-piste-…` sont gardées. État réel : `git worktree list`.
- Reste : PR 3 (`noasman971/vigilia#5` ; le 23 décembre 2026, jobs « Contenu » et « Liturgie » verts sous
  Linux, « Qualité » rouge pour la seule alerte `plist`, corrigée depuis), CI verte, merge, tag `phase-2`, retrait des quatre copies de travail.
  Questions au propriétaire : `docs/validation-des-rubriques.md` et section « Décisions ouvertes »
  plus bas.

## Façon de travailler

- **Délégation du 3 décembre 2026.** Le propriétaire a délégué les décisions techniques et le merge :
  « fais tout attend pas ma relecteure et auto merge les pr ». **Elle ne vaut que pour les sessions du propriétaire**
  (compte GitHub `noasman971`). Une session d'un collaborateur ouvre une PR et s'arrête là : elle n'approuve ni ne
  merge rien, et pose ses questions au propriétaire. Donc, pour le propriétaire :
  - décision technique : choisir l'option recommandée, l'écrire (ADR ou doc) avec ses raisons, avancer ;
  - PR : on la merge soi-même quand la CI est **verte** (`gh pr checks`), jamais rouge ni en attente ;
    on tague chaque phase après son merge (`phase-1`, `phase-2`…), et on n'attend pas de relecture ;
  - **restent à demander au propriétaire** : tout téléchargement de contenu (textes, audio, images,
    partitions, données), toute question de rubriques, toute question de droits, et ce que liste la
    section 9 de la spécification (association, banque, comptes, conditions, courriers, relecteurs,
    mots de passe et clés).
- **Pousser à chaque avancée** (demande du propriétaire, 24 décembre 2026) : committer et pousser sa branche à chaque lot,
  correction ou document fini, sans redemander ; jamais directement sur `main`.
- Phase par phase (spec, section 7). À la fin : `typecheck`, `lint`, `format:check`, `test`,
  `verifier-droits` passent (et, si le contenu change : `contenu`, `test:contenu`, `contenu:comparer`,
  `contenu:non-regression` ; si le moteur ou le comparateur change : `liturgie:oracle`,
  `liturgie:comparer -- --check`) ; résumé (ce qui marche, test manuel, ce qui reste) ; PR, CI verte, merge, tag.
- **Relecture allégée (9 décembre 2026, choix du propriétaire, pour aller plus vite).**
  - Double relecture adverse (deux angles, deux tours au plus) seulement pour les lots du moteur
    liturgique : phase 2, P07 à P14 ; phase 5, moteur des heures.
  - Un seul tour ailleurs ; aucun pour un lot de documentation seule.
  - Les lots indépendants passent en parallèle, chacun dans sa copie de la branche : `git worktree`
    sur D:, par exemple `D:/vigilia-wt/oracle`. Dans la copie : `npm ci --offline` (30 s), et
    `.cache/divinum-officium` relié à celui du dépôt par une jonction (`mklink /J`).
  - Puis fusion (`--no-ff`) dans la branche de la PR, et revérification complète.
- Question réservée au propriétaire : **2 options avec une recommandation**, puis demander.
- Vérifier versions et API réelles (`npm view`, `node_modules`, `--help`, `npx expo install`,
  `npx expo-doctor`). Ne pas deviner.
- Distinguer **vérifié**, **supposé**, **pas testé**.
- Une fonctionnalité n'est pas finie tant que sa documentation (`docs/`) n'est pas à jour.

## Règles absolues

- **Textes** : n'inventer, ne compléter, ne corriger, ne « moderniser » aucun texte liturgique ou
  biblique. Un texte absent s'affiche absent. Traduction proposée : depuis le latin, marquée `brouillon`,
  publiée seulement après relecture humaine notée (relecteur, date). On choisit seulement ce qui entre
  dans la base (règles d'exclusion), jamais ce qu'un texte dit.
- **Rubriques** : ne jamais trancher seul. Citer la règle (*Rubricæ generales* 1960 ou fichier de
  Divinum Officium) et demander.
- **Droits** : liste blanche `libre`, `licence_ouverte`, sans exception, bibliothèque comprise (ADR 0016). Rien sans fiche dans `content/sources/`.
  `verifier-droits` doit passer.
- **Téléchargements** : demander avant tout texte, audio, image, partition ou donnée (source, taille,
  licence). `npm run contenu:sources` ne récupère que le commit épinglé, sans le français ;
  `-- --prive` ajoute le français, jamais en CI.
- **Jamais versionnés** : bases SQLite, `content/private/`, `content/build/`, `.cache/`, le français de
  Divinum Officium, secrets et clés.
- **Ce que fait le propriétaire** : association, banque, HelloAsso, rescrit, comptes de stores, conditions,
  courriers aux ayants droit, relecteurs, mots de passe et clés, publication.

## Architecture

Monorepo npm workspaces (`packages/*`, `apps/*`, `tools/*`). Détails : `docs/architecture.md`.

| Paquet | Rôle | État |
|---|---|---|
| `@vigilia/liturgy-engine` | Moteur, TypeScript pur, zéro I/O, sans types Node | Conditions de rubriques (`evaluateCondition`, `processConditionalLines`) ; renvois et substitutions à la façon de Perl (`src/text/perl-substitution.ts`, lot P03) ; échappement « ~ » appliqué par le constructeur (`src/text/escapes.ts`, lot P04) ; dates : Pâques, Avent, lettres dominicales, semaines, clés du temporal et du sanctoral (`src/dates/`, lot P07) ; registre des décisions de rubriques, politiques, point de décision `applyDecision`, explication (`src/rubric-decisions/`, `src/explanation/`, `src/settings.ts`, lot P08) ; en-têtes d'un fichier (`[Rank]`, `[Rule]`, domaine lu, `src/data/`), transferts par règles, temporal, sanctoral, `officestring` : candidats du calendrier d'un jour (`src/calendar/`, lot P09) ; occurrence, préséance, classe, n. 91, inversions latentes (`src/precedence/`, `computeDayInDomain`, `computeLiturgicalDay`, lot P10) ; commémoraisons de Laudes et de la messe (`src/commemorations/`, `computeLaudesCommemorations`, `computeMassCommemorations`, lot P11) ; plan de la messe (`src/mass/`, `planMass`, lot P12) ; composition des propres (`composeMass`) et lecture des textes du jour (`src/text/`, lot P13) ; parties ajoutées avant et après la messe (`src/mass/added-parts.ts`) ; couleur de l'office et de chaque messe, avec ses parties (`src/color/`, lot P14) ; office divin (`src/office/`, phase 5) : [Rule] (L3), textes (L4), psaumes et prières (L5), office et mémoires de chaque heure (`src/concurrence/`, L6 et L7), assemblage d'une heure (L8), petites heures et Complies (L9), Laudes et Vêpres (L10), oraison et mémoires dites (L11), Matines (L12, L13), Prime (L14) ; les huit heures entières |
| `@vigilia/content-schema` | Statuts, fiches (zod), manifeste des actifs, schéma SQL version 2 (`temporal_substitutions`, P06), contrat du moteur (`engine-data.ts`, types) | Fait |
| `@vigilia/content-builder` | Copie de Divinum Officium, construction des bases, tri, contrôle de langue, droits, comparaison de deux bases (Node) | Fait |
| `@vigilia/content-reader` | Lecture de la base : synchrone pour le moteur, adaptateur Node dans `./node` | `readCalendarData`, `createTextLookup`, mémoire, `openContentDatabase` (lot P05 ; transaction de lecture jusqu'à la fermeture, lot P17) ; `ContentReader` (app) sans implémentation |
| `@vigilia/liturgy-cli` | Commandes `day`, `mass` et `hour` ; tests du moteur avec la base | `day` et `mass` (lot P16) ; `hour` (phase 5, lot L17) ; `test-content/` (lot P09 ; invariant n. 91 et OCC, lot P10 ; jours des décisions des commémoraisons, lot P11 ; plan de la messe, lot P12 ; composition, lot P13 ; couleur, lot P14 ; exemples des décisions de rubriques, lot P15 ; cas limites et ligne de commande, lot P16) : le moteur ne dépend pas du lecteur, même en test |
| `@vigilia/reference-comparison` | `tools/reference` : comparaison avec le moteur Perl de DO, non-régression (Node, Perl) | Textes : fait. Oracle du calendrier et de la messe (`liturgie:oracle`, P01) ; comparaison jour par jour à deux passes (`liturgie:comparer`, P02 ; côté du moteur depuis P07 : clé `temporal`, office et messe, numéros de messe empruntés à l'oracle de P07 à P11 ; registre lu depuis P08 : attribution des écarts aux décisions, `decisionDisagreements`, `--decision` ; depuis P09 : base ouverte, `--base`, candidats et traces du moteur ; depuis P10 : `horas.winner`, `horas.classNumber`, `horas.classLabel` ; depuis P11 : `horas.laudesCommemorations`, `missa.commemorations` ; depuis P12 : `planMass`, clés de la messe `winner`, `gloria`, `credo`, `isFullText`, `preface`, `communicantes`, `hancIgitur`, `dismissal`, `lastGospel`, `coronatio` ; depuis sa relecture : `massChoice`, `rankLine`, `rule`, `commune` ; depuis P13 : les dix sections des propres, `missa.propers.*`, et les décisions de la composition ; depuis P14 : `horas.color`, `missa.color` ; depuis P15 : rapports d'impact par option, avec les jours, et méta-tests du dossier de validation ; depuis le 23 décembre 2026 : `missa.propers.Prelude`, `missa.propers.PostMissam`, `rank` et `title` de l'office et de la messe, 39 clés, toutes bloquantes). Mesure de performance (`liturgie:mesurer`, P17) |
| `@vigilia/text-markup` | D'un texte de la base aux blocs à afficher (rubrique, verset, croix, titre), sans perdre un caractère ; pur, sans dépendance | Fait pour la messe (phase 3) et pour l'office (`showOfficeSigns`, phase 5) |
| `@vigilia/mobile` | Expo SDK 58, Expo Router. Logique pure dans des `.ts` testés par Vitest ; écrans testés par Jest (`test-ui/`) | Phase 3 : Aujourd'hui, messe entière en latin, calendrier, recherche, réglages (`apps/mobile/README.md`, ADR 0009). Phase 6 commencée : prières, chapelet, neuvaines ; rappels à venir. Phase 5 : les huit heures de l'office, en latin ; leur français en phase 7 |
| `@vigilia/website` | Astro (phase 11) | Emplacement |

Chaque paquet exporte `./src/index.ts`, sans compilation (`content-reader` aussi `./node`, jamais
importé par l'app). Dépendances internes en version `"0.0.0"`.
Schéma et chiffres de la base : `docs/modele-de-donnees.md` ; décision : ADR 0007.

## Commandes (racine)

```
npm install                              # une fois ; recrée les liens node_modules/@vigilia/*
npm run typecheck | lint | format | format:check | test
npm run verifier-droits                  # code 1 : problème ; code 2 : contrôle impossible
npm run contenu                          # copie si besoin, puis content/build/public.sqlite et son rapport
npm run contenu -- --prive               # le même avec le français : content/private/prive.sqlite
npm run contenu:sources                  # .cache/divinum-officium au commit épinglé, sans le français (réseau)
npm run contenu:sources -- --prive       # ajoute le français, pour la base privée (réseau)
npm run contenu:construire               # content/build/public.sqlite ; ne télécharge jamais
npm run contenu:construire -- --prive    # content/private/prive.sqlite (le « -- » est nécessaire)
npm run test:contenu                     # exige la base publique
npm run contenu:comparer                 # base publique face au moteur Perl de DO (tools/reference) ; -- --check en CI
npm run contenu:comparer -- --update-expected-counts   # réécrit tools/reference/expected-counts.json ; relire le diff
npm run contenu:non-regression           # deux bases texte par texte (--reference, --candidate, --output)
npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary   # oracle Perl de DO, jour par jour ; cache par manifeste (ordinaire compris : long sans cache)
npm run liturgie:comparer -- --check     # Vigilia face à l'oracle, deux passes (fidélité, réglages) ; CI (job « Liturgie »)
npm run liturgie:comparer -- --update-expected-counts   # réécrit tools/reference/liturgy-expected-counts.json ; relire le diff
npm run liturgie:comparer -- --decision <id>=<option>   # impact d'une option (.cache/reference/liturgy/impact/) ; relancer --check après
npm run liturgie:oracle -- --hours       # les huit heures de chaque jour, avec le Perl de DO (année courante par défaut ; reprise par mois)
npm run liturgie:comparer -- --hours     # heures de Vigilia face à l'oracle, clés actives seulement (156 sur 167) ; --check, --from, --to
npm run liturgie:heures                  # heures entières (Laudes à Complies) face à l'oracle ; --office oracle : juge la composition seule
npm run liturgie:mesurer                 # durée d'un jour, Node et --jitless (2 min, poste au repos) ; --from, --to ; jamais d'échec sur un temps
npm run liturgie:mesurer -- --hours --from 2026 --to 2026   # les huit heures de chaque jour ; dit la charge du poste et les jours où chaque heure est entière
npm start -w @vigilia/liturgy-cli -- day 2026-10-07 --explain    # jour calculé, avec ses règles (exige la base publique)
npm start -w @vigilia/liturgy-cli -- mass 2026-10-07             # messe du jour ; --json, --policy, --rubric id=option, --structure
npm start -w @vigilia/liturgy-cli -- hour 2026-10-07 compline    # heure de l'office (matins … compline), et ce qui lui manque ; mêmes options, --priest
npm run contenu:bibliotheque             # assemble la bibliothèque depuis content/bibliotheque et content/private/bibliotheque : sources publiables ; -- --prive : toutes. Dit ce qui manque
npm run contenu:eglises                  # refait les relevés d'églises (Confessio, OpenStreetMap ; réseau) ; puis reconstruire la bibliothèque (docs/eglises.md)
npm run contenu:dioceses                 # limites des diocèses (OpenStreetMap ; réseau), liste des évêques, différences avec Wikidata (docs/dioceses.md)
npm run contenu:livres                   # livres à lire, depuis Wikisource, Fribourg et Gutenberg (réseau, deux heures pour tous ; « -- <livre> » pour un seul) ; s'arrête si le texte a changé ; puis reconstruire la bibliothèque (docs/livres.md)
npm run contenu:app                      # copie la base publique dans l'app (assets/content/, ignoré) ; fait seul avant start et android
npm run test:ui                          # tests des écrans de l'app (Jest ; exige la base copiée par contenu:app)
npm run test:oracle                      # tests de l'oracle (Perl et copie exigés ; hors de npm test)
npm run android -w @vigilia/mobile       # Expo Go ; poser $env:EXPO_NO_TELEMETRY = "1" avant
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
```

Un seul paquet : `npm run test -w @vigilia/<paquet>`, `npx eslint packages/<paquet>`.
`npm test` n'exige jamais la base, le réseau ni Perl.

## Emplacement des données

| Quoi | Où | Git |
|---|---|---|
| Commit épinglé, corpus, dossiers lus, règles de tri | `packages/content-builder/divinum-officium.json` | suivi |
| Exceptions au contrôle de langue | `packages/content-builder/language-check-exceptions.json` | suivi |
| Classement des écarts avec DO | `tools/reference/classifications.json` | suivi |
| Nombres attendus de la comparaison (sans texte) | `tools/reference/expected-counts.json` | suivi |
| Copie de Divinum Officium | `.cache/divinum-officium` (ne pas la modifier à la main) | ignoré |
| Fiches de sources, manifeste des actifs | `content/sources/*.json` (`do-latin`, `do-french`, `assets.json`) | suivi |
| Textes de la bibliothèque admis dans le dépôt (jamais aussi dans `content/private/bibliotheque/`) | `content/bibliotheque/` | suivi |
| Base publique et son rapport | `content/build/public.sqlite`, `public-report.json` | ignoré |
| Bibliothèque et livres à lire (`isBook`), publics et privés | `content/build/` et `content/private/` : `bibliotheque.sqlite`, `livres.sqlite` | ignoré |
| Base privée (français) et son rapport | `content/private/prive.sqlite`, `prive-report.json` | ignoré, jamais diffusé |
| Bases de la phase 0 (ne pas supprimer) | `.cache/reference/public-phase-0.sqlite`, `prive-phase-0.sqlite` | ignoré |
| Copies de référence de la phase 2 (plan, section 0.3) | `.cache/reference/public-phase-1.sqlite`, `public-p04.sqlite` (et `prive-…`) | ignoré |
| Rapports de comparaison | `.cache/reference/fidelity/`, `.cache/reference/non-regression/` | ignoré |
| Classement des écarts liturgiques, nombres attendus (sans texte) | `tools/reference/liturgy-classifications.json`, `liturgy-expected-counts.json` | suivi |
| Oracle du calendrier et de la messe (avec textes, environ 135 Mo) | `.cache/reference/liturgy/oracle/` | ignoré, jamais en artefact de CI |
| Rapports de la comparaison liturgique | `.cache/reference/liturgy/` (`summary.json`, `report.md`, `differences.json`) | ignoré |
| Registre des décisions de rubriques (fait foi), dossier de validation du propriétaire | `docs/decisions-rubriques.md`, `docs/validation-des-rubriques.md` | suivi |
| Rapports d'impact des options | `.cache/reference/liturgy/impact/` | ignoré |
| Mesure de performance (sans texte) | `.cache/reference/liturgy/performance.json` ; résumé dans `docs/calendrier.md` | ignoré |
| Schéma SQL | `packages/content-schema/src/database-schema.ts` | suivi |

## Conventions

- **Git** : jamais sur `main` ; branches `feature/`, `fix/`, `content/`, `docs/`, `refactor/`, `test/`,
  `chore/` ; Conventional Commits avec le pourquoi ; PR claire ; merge par soi-même seulement avec la
  CI verte (délégation ci-dessus) ; un tag par phase ; `CHANGELOG.md` à jour. Pas de hook pre-commit :
  la CI est le garde-fou (décidé le 3 décembre 2026). Dépôt GitHub public depuis
  le 18 décembre 2026 (constaté le 23) ; la validation des droits par le propriétaire n'est pas notée
  (ADR 0006). Vérifier la visibilité avant de pousser un contenu nouveau.
- **Langue** : code, identifiants, champs JSON, tables et colonnes en anglais ; commentaires et `.md` en
  français, phrases courtes. Restent en français : scripts npm imposés (`verifier-droits`,
  `contenu:…`, `test:contenu`), option `--prive`, valeurs de statut (`libre`, `licence_ouverte`,
  `a_clarifier`, `autorisation_requise`), marque `⟦manquant …⟧`, `prive.sqlite`, messages affichés.
- **Nommage** : verbe + complément (`computeEasterDate`), booléens en question (`isPaschaltide`), types
  métier précis (`LiturgicalDay`). Termes latins gardés quand ils sont précis.
- **TypeScript** : `strict`, pas de `any`, imports relatifs en `.ts`, `import type`, ni `enum` ni
  `namespace` ni propriétés de paramètre. TSDoc sur le public. Pas de `Date` avec heure dans le moteur.
- **Tests** : Vitest. `test/` sans base (dont `content-reader/test/node`, petite base temporaire) ;
  `test-content/` de chaque paquet avec la base (`content-builder`, `content-reader`, `liturgy-cli`),
  lancé par `npm run test:contenu` à la racine.
- **Format** : Prettier, sauf les `.md` (écrits à la main). Lancer `npm run format` après avoir écrit
  un `package.json`.
- **Lint** : config racine pour `packages/*` et `tools/*` ; `apps/mobile` a la sienne et son script `lint`.
- **Médias** : toute image, police, audio, vidéo, partition, document ou fichier binaire entre dans
  `content/sources/assets.json`, avec un statut publiable et son SHA-256. Sous `content/`, seuls les
  fiches `content/sources/*.json`, les `README.md` et les sources admises de `content/bibliotheque/` (`.json`, `LICENCE.md`) entrent.
- **Schéma** : une base de contenu n'est jamais migrée, elle est reconstruite. Changer le schéma : ADR,
  `CONTENT_DATABASE_SCHEMA_VERSION` + 1, lecteurs, `docs/modele-de-donnees.md`, tests, dans la même PR.

## Pièges rencontrés

- **FTS5** : `node:sqlite` de Node 22.14 n'a pas FTS5 (« no such module: fts5 »). L'index de recherche
  sera créé par l'app.
- **Git Bash et chemins** : un argument qui commence par `/` est converti en chemin Windows
  (`/web/www/` devient `C:/Program Files/Git/web/www/`). Pour `git sparse-checkout` à la main, préfixer
  par `MSYS_NO_PATHCONV=1`. Les scripts npm ne sont pas touchés (ils appellent Git depuis Node).
- **Antislashs** : certains outils réduisent `\\` en `\` dans les commandes. Écrire les fichiers qui en
  contiennent avec l'outil d'écriture de fichiers, pas avec un heredoc.
- **`\uXXXX` dans un fichier écrit par l'outil d'écriture** : il devient le caractère lui-même. Écrire
  `String.fromCharCode(0x…)`.
- **Java** : `java` sur le PATH est une 1.8. Un JDK 21 est installé (Temurin dans
  `C:\Program Files\Eclipse Adoptium\`, et le `jbr` d'Android Studio). Gradle lit `JAVA_HOME` : il doit
  désigner un JDK 17 ou plus.
- **APK sous Windows** : CMake échoue sur les chemins de plus de 260 caractères (« ninja: mkdir … No such file or directory »). Compiler dans un
  dossier court (`D:/vapk`), avec `-DCMAKE_OBJECT_PATH_MAX=250` (29 décembre 2026).
- **Disque C: presque plein** (0,9 Go libres le 3 décembre 2026, 5,6 Go après le déplacement de l'AVD).
  L'émulateur refuse alors de démarrer (« not enough disk space »). L'AVD `Pixel_9` est donc sur D:
  (`D:\Android\avd\Pixel_9.avd`, désigné par `path=` dans `%USERPROFILE%\.android\avd\Pixel_9.ini`).
  L'APK d'Expo Go 58.0.6 est gardé dans `D:\Android\telechargements\expo-go-58.0.6\`. Préférer D: pour
  tout gros fichier.
- **OneDrive** : le dépôt est dans OneDrive ; `node_modules` et `.cache` y sont synchronisés. Verrous
  de fichiers (EPERM) possibles. Le déplacer hors de OneDrive (par exemple `C:\dev\vigilia`) est conseillé.
- **npm et `--`** : `npm run contenu:construire -- --prive`. Sans `--`, npm prend `--prive` pour lui.
- **`npm run … --workspaces`** échoue par « No workspaces found » s'il n'existe aucun workspace.
- **ESLint 9** n'utilise qu'une configuration par exécution : celle trouvée en remontant depuis le
  dossier courant. Passer un fichier ignoré en argument donne un avertissement, donc un échec avec
  `--max-warnings 0`.
- **PowerShell 5.1** : `scripts/setup-windows.ps1` doit rester en UTF-8 **avec BOM** et CRLF, sinon les
  accents sont abîmés.
- **Expo CLI** envoie de la télémétrie : `$env:EXPO_NO_TELEMETRY = "1"`.
- **Lockfile** : ajouter une dépendance (même entre paquets `@vigilia/*`) demande `npm install`, sinon
  `npm ci` échoue en CI.
- **Téléchargements implicites dans `.cache/divinum-officium`** : la copie est partielle et garde GitHub
  comme « promisor remote ». `git ls-files --eol`, `git show`, `git log -p`… y téléchargent les fichiers
  absents sans prévenir (vu pendant une relecture : 43 petits paquets). Toujours `git --no-lazy-fetch`
  (ou `GIT_NO_LAZY_FETCH=1`) dans ce dossier ; le code le fait déjà.
- **Alerte `npm audit` sur `plist`** (GHSA-rwwr-mcmf-whxp, « high », vue à la PR 3 de la phase 2) : `simple-plist`
  1.3.1 (outils iOS d’Expo, par `xcode`) demande `plist` ^3, sans version corrigée. `package.json` impose
  `plist` ^5.2.2 à ce seul paquet (`overrides`). Effet mesuré : une valeur `<data>` relue est un `Uint8Array`, plus un
  `Buffer`. À ôter quand `simple-plist` suivra. npm n’applique un `overrides` ajouté après coup qu’avec
  `npm update plist`, pas avec `npm install`.
- **React en double** : les « peer dependencies » d'`expo-router` (`react-dom`, gesture-handler,
  reanimated, worklets) doivent être déclarées dans `apps/mobile/package.json` aux versions du SDK, sinon
  npm installe un second React. Après tout ajout : `npx expo install <paquet>`, puis `npx expo-doctor`.
- **Sauvegarde Android** : Expo met `allowBackup` à `true` par défaut ; `app.json` le met à `false`
  (données sensibles). `VIBRATE` est bloquée : à rétablir en phase 6 pour le chapelet.
- **Perl** : celui de Git pour Windows (5.38, `<Git>\usr\bin\perl.exe`) est dans le PATH de Git Bash,
  pas dans celui de PowerShell ; `tools/reference` le trouve par `git --exec-path`. Sa sortie fait
  environ 14 Mo : la lire en flux (`spawn`), jamais par `execFileSync` (tampon de 1 Mio).
- **Perl et JavaScript dans les substitutions de DO** : un texte inclus finit par un saut de ligne ;
  `$` sans `/m` vaut aussi avant lui ; `\w` de JavaScript est ASCII. Le moteur traduit les motifs
  (`translatePerlPattern`, `liturgy-engine/src/text/perl-substitution.ts` depuis le lot P03 ; le
  constructeur l'importe). Un motif non pris en charge est refusé et noté au rapport. Une sélection de
  lignes suit `splice` de Perl (« 4-2 », fin « 0 ») ; un début « 0 » est refusé (`docs/fidelite.md`).
- **`setupstring` supprime `__preamble`** (psaumes, ordinaire) : le rappeler avec `'resolve@' => 0`.
  Divinum Officium affiche d'ailleurs ces fichiers par `do_read`, pas par `setupstring`.
- **Non-régression par défaut** : la référence est la base de la phase 0. Depuis la correction des
  substitutions, les renvois gardés et le lot P04 (relecture comprise), `npm run contenu:non-regression`
  rend 1 avec 409 `changed` (base privée : 431, dont 22 français) : attendu (`docs/fidelite.md`). Avant
  un changement de contenu, copier la base courante et la passer en `--reference` (après P04 :
  `.cache/reference/public-p04.sqlite` et `prive-p04.sqlite`, refaites après sa relecture). Une
  référence au schéma 0 ou 1 ne compare pas `temporal_substitutions` (lignes du candidat seulement
  comptées) : pour comparer la table, prendre une copie au schéma 2.
- **Héritage lu depuis le domaine du lecteur** : DO lit le parent d'un préambule « @Parent » dans le
  dossier du lecteur (`setupstring($calledlang, …)`, SetupString.pl l. 796-802), comme un renvoi.
  Un fichier de l'office que la messe lit (`C\d`, fichier absent de `missa`) peut donc hériter d'un
  autre texte pour la messe. Comparer un fichier dans son seul domaine ne le voit pas.
- **`expected-counts.json`** : un changement de contenu voulu fait échouer `contenu:comparer -- --check`
  (code 1) si un nombre de la comparaison bouge, ou si un texte marqué non comparé entre, sort ou change
  de statut. Relancer `-- --update-expected-counts` (base publique seulement), relire le diff, le
  justifier dans le commit. La liste est un objet (clé → statut), pas un tableau : Prettier remet un
  tableau court sur une ligne, et `format:check` échouerait après la mise à jour.
- **Vitest lancé par un agent** (`std-env` voit `AI_AGENT`, `CLAUDECODE`…) : rapporteur « minimal »,
  qui tait la console des tests réussis. Un test qui affiche une mesure demande `--silent=false`
  (script `test:contenu` de `content-reader`). Dans un terminal ou en CI, rapporteur par défaut.
- **Rapports dans `.cache/reference/`** : ils contiennent des textes. Pour un essai, écrire ailleurs
  (`--output`) plutôt que d'écraser la dernière mesure.
- **Oracle Perl de DO** (`liturgie:oracle`) : DO parcourt des hachages avec `each`. `run-oracle.ts`
  pose `PERL_HASH_SEED=0` et `PERL_PERTURB_KEYS=0` ; un script lancé à la main sans eux peut donner un
  autre ordre. La copie partielle a `horas.dialog`, `horas.setup`, `missa.dialog` et `missa.setup`
  depuis le 10 décembre 2026 (accord du propriétaire) ; leur absence n'avait aucun effet sur l'oracle
  2020-2050 (**mesuré** : mêmes empreintes, `tools/reference/README.md`). Une copie plus ancienne :
  `npm run contenu:sources` les ajoute. Les sorties
  contiennent des textes (propres) : jamais versionnées, jamais en artefact de CI.
- **Réglages de l'utilisateur absents de l'oracle** : l'oracle n'appelle ni `loadsetup` ni
  `set_runtime_options` (`missa.pl` l. 102-111) ; `$pope` et `$bishop` restent vides, et `replaceNpb`
  rend « N. ». Le site de DO, avec `missa.setup` (`$pope='Leone,Leo'`), rend « Leonem » le 18 mai. Le
  « N. » de l'oracle n'est donc pas le rendu par défaut de DO (`tools/reference/README.md`).
- **Plateforme de référence de l'oracle** : `win32-x64` (empreintes de `liturgy-expected-counts.json`).
  Sous Linux (CI) : job « Liturgie » vert à la PR 2 (`noasman971/vigilia#4`), mêmes nombres que
  sous Windows, `platformDependentDays` vide : **rapporté** par la session du merge, non revérifié
  (hors ligne ; à confirmer par `gh pr checks 4`). Si une sortie diffère un jour : procédure de
  l'ADR 0008, section 8.9 (`--compare-fingerprints`, `platformDependentDays`).
- **Deux lectures de `Generale.txt`** : `content-builder/src/temporal-substitutions.ts` écrit la table ;
  `tools/reference/src/liturgy/temporal-substitutions-1960.ts` sert l'oracle et entre dans sa clé de
  cache (le modifier fait tout recalculer, environ 4 min). Même algorithme, écrit deux fois : elles ne
  sont pas indépendantes. `liturgie:comparer` contrôle qu'elles s'accordent (code 1 sinon), pas
  qu'elles sont fidèles à DO. Fidélité : `npm run test:oracle` (`test-oracle/temporal-substitutions.test.ts`
  les confronte à `get_from_directorium` de DO). Changer l'une : changer l'autre, relancer ce test.
- **`liturgy-expected-counts.json`** : objets, jamais de tableau (Prettier), comme `expected-counts.json`.
  Chaque lot du moteur active ses clés à la main dans `comparedKeys` ; `--update-expected-counts` ne
  les touche pas.
- **Jours de consultation des décisions** (`liturgy-cli/test-content/decision-days.test.ts`, avec
  base) : ceux de `computeDayInDomain` sur 2020-2050 doivent égaler `appliesOn` (« measured » : sous
  la politique de fidélité seulement, une option pouvant changer le gagnant ; « examples » : inclus).
  Un lot qui y branche une décision met à jour `CALENDAR_DECISIONS`. La comparaison avec DO ne voit
  pas les confirmations (options jamais divergentes) : ce test seul garde leurs jours.
- **Invariant n. 91 et OCC** (`liturgy-cli/test-content/precedence-invariant.test.ts`,
  `occurrence-table.test.ts`) : un écart nouveau fait échouer ; chaque écart connu est attribué à une
  décision ou à une règle écrite. Le rattachement aux numéros du tableau est supposé
  (`precedence-table.ts`) : le corriger peut déplacer des écarts, jamais les cacher. Un perdant ôté
  par un retrait (c1 à c5, b1, b2) est confronté d'après son candidat du calendrier (relecture de P10).
- **Modèle de phrase d'une règle** (`rule-catalogue.ts`) : il vaut pour chaque étape notée avec cette
  règle. Une ligne de table dont le jour n'est pas celui que dit le modèle (vigile `X/X`, 24 décembre)
  prend une règle à part (relecture de P09) ; de même une issue de décision que le modèle contredit
  (saint ou dimanche gardé, office du samedi malgré le seuil ; relecture de P10). Contrôle :
  `listPhraseContradictions` (`liturgy-engine/test/support/liturgical-day.ts`, chaque jour des tests
  sans base) et `decision-days.test.ts` (avec base) ; une règle nouvelle qui dit « ôté » entre dans
  leurs deux tables.
- **Pistes parallèles** : une piste ne touche ni `CLAUDE.md` ni `CHANGELOG.md` (fichiers partagés) ;
  la fusion les complète. Fait pour chaque piste depuis « oracle » (10 décembre 2026).
- **Protection de branche** : `main` est protégée depuis le 23 décembre 2026, à la demande du propriétaire :
  une approbation d'un propriétaire du code (`.github/CODEOWNERS`), périmée par un nouveau push ; push forcé
  et suppression interdits ; administrateurs exemptés. La règle « CI verte obligatoire sur main » (même jour) exige
  « Qualité », « Contenu » et « Liturgie » verts, sans exception, propriétaire compris : renommer un de ces jobs
  bloque tout merge tant que la règle ne suit pas. La règle « protect main » (18 décembre
  2026) ne vise aucune branche.
- **`python3` dans Git Bash** ne rend pas la main (alias du Microsoft Store, **supposé**) : écrire les
  scripts jetables en Node.
- **Restaurer un fichier par Git** (`git restore`, `git checkout -- …`) : demander d'abord au propriétaire,
  surtout pour `PROMPT_CLAUDE_CODE.md`, son document.
- **`String.prototype.replace` dans un script jetable** : `$&`, `` $` `` et `$'` du texte de
  remplacement sont interprétés (un fichier a été abîmé ainsi). Écrire `s.replace(a, () => b)`.
- **Renvois gardés** : dans un texte `is_day_dependent = 1`, une ligne `@Fichier:Section[:subs]` est un
  renvoi à résoudre le jour connu (`docs/modele-de-donnees.md`). Ne jamais appliquer
  `processConditionalLines` à un `__preamble`. DO résout les renvois imbriqués avec le nom du fichier
  **le plus externe** (`$fname` de `setupstring`) : c'est lui qui décide du commun pascal (test
  `/C[123]/` : `C10` à `C12Q` comptent aussi).
- **Renvoi après une condition** (`(feria 2) @:Feria2 Ant 2`) : DO ne l'ancre pas (`SetupString.pl`,
  l. 353-358) et le résout dans le fichier de la ligne. Ne pas l'ancrer à la construction.
- **Développer un renvoi dans une section à conditions** change la portée des conditions (« sed » n'ôte
  que la ligne qui précède). Seule une cible fixe d'une ligne **non vide** peut l'être
  (`expandOutsideTarget`) : une ligne vide ou « _ » seul (`BLANK_LINE_PATTERN`) arrête un bloc
  « versus » ou « omittitur », le renvoi non.
- **Renvoi relatif dans une section `[Commemoratio…]`** : `setupstring_parse_file` ancre `@:X` au
  fichier lu (`SetupString.pl`, l. 352-357) avant `getrefs`. Pour les règles de `getrefs`, `@:X` et
  `@Fichier:X` sont le même renvoi (`isReadByGetrefs`).
- **Statut `unresolved-by-reference`** : donné « quel que soit notre côté ». Il a caché 7 marques
  `⟦manquant` de Passau (la 8e était `absent-from-reference`) et 12 commémoraisons dont la base ne
  gardait que l'oraison (`@Fichier:Oratio`, que `getrefs` complète d'une antienne et d'un verset). Les
  deux règles de `getrefs` les ont corrigées. La liste des marques non comparées (`summary.json`,
  `expected-counts.json`) rend maintenant visible le premier genre de cas, pas le second (texte sans
  marque) : relire le code de DO pour tout renvoi que `setupstring` laisse en « @ ». Le côté Vigilia
  de ces clés n'est vu que par `vigiliaTextCounts` de `expected-counts.json` (un texte retiré y fait
  échouer `--check`).
- **Fin d'un fichier de DO** : sa dernière section n'a pas de ligne vide finale, et la base ne garde pas
  cette fin. La composition en met une après chaque section : 273 sections de la messe identiques à DO
  aux lignes vides près (lot P13 ; correction possible : un `TextLookup` qui donne la dernière
  section d'un fichier).
- **`Sancti/../Commune/Propaganda`** (code 2 d'une mémoire) : normaliser le chemin avant tout test
  de section (correction de P11 au lot P13).
- **Communs « C<n> » de l'office lus par la messe** (`setupstring_layers`) : dans un test sans base,
  mettre leurs textes dans `horas`.
- **Décisions de la composition** : `composeMass` trace ses propres décisions
  (`secretPostcommunionCommemorations`, confirmations relues comme `septemberEmberDays`) ; la
  comparaison les lit par `VigiliaComposedMass`. Un point de décision ajouté à la composition entre
  dans `decisionDisagreements` : relancer `--update-expected-counts`.
- **Attribution des écarts** : par jour, à chaque décision dont les options divergent ce jour-là. Un
  écart de l'office du Vendredi saint compte aussi pour `dayColorSource`, consultée par la messe ; le
  couronnement du 18 mai 2024 compte pour `pentecostVigilOfficeColor`. Et un écart compte une fois
  par clé active : réunir des pistes qui activent des clés différentes change les nombres de
  `decisionDisagreements` sans écart nouveau (fusion de P13 et P14 : six nombres, jours inchangés).
- **Couleur et fêtes du Seigneur** : n. 120a n'est cité sans décision que pour les fêtes que DO marque
  « Festum Domini » dans les deux domaines (`08-06`, `10-DUr`). Ailleurs, l'option `do` d'une
  décision suit la marque de la `[Rule]` du domaine (`dedicationFeasts`,
  `trinityAndCorpusChristiColor`, `sacredHeartColor`).
- **`node -e "…"` dans Git Bash** : des accents graves dans le code sont exécutés par le shell
  (substitution de commande). Écrire un script `.mjs`.
- **Entrée nouvelle ou réponse au registre** : suivre « Modifier ce registre »
  (`docs/decisions-rubriques.md`), tout dans le même commit. Le dossier
  (`docs/validation-des-rubriques.md`) se tient à la main, avec une section par entrée : `npm test`
  échoue s'il diffère du registre ou des nombres attendus, et cite la ligne attendue. Rien ne contrôle
  `docs/calendrier.md` ni l'ADR. Une entrée de la phase 2 à deux options ou plus demande aussi un
  exemple dans `liturgy-cli/test-content/rubric-decisions.test.ts`, une fois par option, et un test
  sans base qui exerce chaque option (`decision-register-files.test.ts`, qui lit le texte des tests
  sans les exécuter). Si l'option change, les tests du moteur et de `tools/reference` qui calculent
  sous `policy: 'current'` échouent : étape 3 de la procédure.
- **Tests de `liturgy-cli` et réponses du propriétaire** : ne jamais y figer l'état ni le réglage
  courant d'une entrée. Politique `written-rubrics` ou `divinum-officium`, option par `--rubric`
  (`overrides`), état donné par le test (`test/support/register-state.ts`, qui remplace
  `findRubricDecision` par `vi.mock`). Contrôle : simuler une réponse dans une copie jetable.
- **`null` des deux côtés est « identique »** : une clé à 0 écart ne prouve rien des unités où les deux
  côtés n'ont rien. Les dix sections des 62 messes « Full text » (620 unités) ont caché que le moteur ne
  rendait pas leur texte. Avant de conclure sur un jour, vérifier qu'une clé y porte une valeur
  (`docs/fidelite.md`, « État final »).
- **Une valeur que DO calcule sans la montrer** : 0 écart ne la rend pas juste. Messe « Full text » : DO
  évalue Gloria et Credo, puis `ordo` jette la réponse ; l'oracle la rendait, le moteur la suivait, et la
  CLI l'affirmait. Avant d'ajouter une clé à l'oracle, vérifier que DO affiche ce qu'elle dit.
- **Rendu de la CLI** : un champ nouveau de `day` ou de `mass` entre dans `render-headers.test.ts` (une
  valeur différente par champ) et dans les en-têtes de `test-content/command-line.test.ts` (valeurs
  lues dans l'oracle).
- **Lecteur du registre** : une section placée avant « ## Vue d'ensemble » est ignorée ; après, toute
  section « ### <id> » est lue comme une entrée.
- **`liturgie:comparer` avec `--decision` ou `--policy`** réécrit `summary.json` et `report.md` sans
  les nombres mesurés : relancer `--check` après. Le rapport d'impact ne voit que les clés comparées :
  règle citée et parties de la couleur, messe montrée d'abord n'y apparaissent pas.
- **`--db` relatif de la CLI** : lu depuis `INIT_CWD` (dossier de l'appelant), car `npm start -w` lance
  dans le dossier du paquet. La base par défaut est celle du dépôt. Pour un JSON sans l'en-tête de npm :
  `npm run --silent start -w @vigilia/liturgy-cli -- day <date> --json`.
- **Test qui lance `cli.ts` par `spawnSync`** : Node charge le moteur en retirant les types, plusieurs
  secondes sur un poste chargé ; donner un délai explicite (60 s ; échec vu à 5 s pendant `npm test`).
- **Délai d'un test avec base** : le défaut de Vitest est de 5 s. Un test de `test:contenu` qui
  parcourt 2020-2050 ou compose une année entière donne un délai explicite (`compose-mass.test.ts` :
  `300_000` pour les messes de 2026 ; 120 à 180 s pour les jours de consultation des décisions).
- **Durée affichée d'une comparaison** : fausse si le poste se met en veille pendant le calcul (une
  mesure du lot P14 a affiché 13 h, pour 15 s d'ordinaire ; cause **supposée**). Relancer avant de
  noter une durée.
- **`node --jitless` et TypeScript** : ce mode n'a pas WebAssembly, dont Node 22 se sert pour retirer les
  types (« WebAssembly is not defined »). Retirer les types avant, dans un processus normal, et servir
  les sources par `--import` (`tools/reference/src/liturgy/stripped-sources.ts`). Un fichier `.ts` que
  charge le processus mesuré doit être dans `MEASURED_SOURCE_DIRECTORIES` ; `npm test` le vérifie
  (`measure-liturgy.test.ts` lance la commande sous les deux modes, sur une base vide).
- **Copie jetable d'un paquet pour des mutations** : ôter son `tsconfig.json`, dont l'`extends` ne se
  résout plus. Sinon chaque test échoue, et chaque mutation paraît détectée. Lancer d'abord la copie
  sans mutation, et n'accepter qu'un échec qui compte des tests.
- **SQLite sous Windows, hors transaction** : chaque requête prend et rend un verrou de fichier,
  0,1 à 0,2 ms mesurés ici (moins de 0,01 dans une transaction). Lire beaucoup : `BEGIN` d'abord.
  `openContentDatabase` le fait ; il bloque donc toute écriture jusqu'à `close()`. Même
  précaution pour `expo-sqlite` (phase 3, **supposé**).
- **Lire une mesure de performance** : mesurer sur un poste au repos, et relancer avant de conclure. Un
  processeur saturé fait dépasser le budget, quelle que soit la plage (95e centile de 6 ms, contre
  environ 2). Regarder d'abord le départ à froid : 80 à 160 ms d'ordinaire, plus de 180 ms à 100 % de
  charge. Avec les textes gardés, la médiane baisse un peu quand la plage s'allonge. Sous Node,
  les maximums sont du bruit : les jours changent d'une fois à l'autre.
- **Une touche autour d'un défilement (Android)** : jamais de `Pressable` autour d'un `ScrollView`. La vue qui
  tient le geste l'intercepte avant ses enfants (`JSResponderHandler`), et la page ne défile plus une fois sur
  deux. Donner la touche aux blocs, dans le défilement (`apps/mobile/src/reading/use-text-press.ts`).
- **`flexWrap: 'wrap'` et `aspectRatio`** : une rangée qui passe à la ligne et étire ses enfants (le défaut) leur ôte leur proportion ; ils
  prennent la hauteur de leur contenu. Écrire `alignItems: 'flex-start'` (`src/screens/books/books-screen.tsx`).
- **`flexWrap: 'wrap'` et hauteur minimale** : la ligne se range en haut de sa case ; ajouter
  `alignContent: 'center'` (`src/sheets/parts-sheet.tsx`).
- **Metro sur un poste chargé** : « Failed to start watch mode » (surveillance des fichiers trop lente) ; il gèle
  aussi pendant un `npm install`. `CI=1 npx expo start --port 8090 --max-workers 4` se passe de la surveillance ;
  le relancer alors après chaque correction.
- **Essai à l'écran sans toucher au téléphone** : `adb shell am start -a android.intent.action.VIEW -d
  'exp://127.0.0.1:8090/--/messe?date=2026-12-25' host.exp.exponent` ouvre un jour (accueil :
  `exp://127.0.0.1:8090`, sans `/--`). Changer `font_scale` relance Expo Go.
- **Oracle avec `--ordinary`** : 21 min à 6 processus sur un poste partagé. Le manifeste ne s'écrit qu'à la fin d'un
  lancement : sur un poste chargé, lancer par lots d'années avec les mêmes options, puis la commande entière (tout vient
  du cache).
- **Relever Expo** : `npx expo install --fix` échoue si `jest-expo` et `@react-native/jest-preset` ne suivent pas React Native ; il
  laisse aussi un second React Native (`npm ls react-native`) et reformate `app.json`. Aligner les deux, ôter du lockfile les
  entrées de React Native et de Metro, `npm install`, puis `npx expo-doctor` et un essai dans Expo Go.
- **`Redirect` d'Expo Router** empile une seconde copie des onglets ; `router.push` empile deux fois le même écran sur un
  double appui. Employer `router.dismissTo` et `router.navigate`.
- **Reanimated sous Jest** : le simulacre recrée les `useSharedValue` à chaque rendu ; un test qui suit le défilement refait une
  mise en page (`test-ui/search-in-open-mass.test.tsx`).
- **`adb` qui ne répond plus** : le serveur du port 5037 sert aussi aux autres appareils, ne pas le tuer. En lancer un à soi :
  `adb -P 5047 start-server`, puis `adb -P 5047 connect 127.0.0.1:<port de l'émulateur + 1>`.
- **Autre date sur l'émulateur** : `adb shell "settings put global auto_time 0; cmd alarm set-time <ms>"`, puis remettre `auto_time 1`.
- **`typecheck` qui échoue sur `apps/mobile/.expo/types/router.d.ts`** : fichier généré par Expo, périmé, ignoré par Git.
  L'écarter (le déplacer hors du dossier) et relancer ; Expo le refait.
- **Oracle des heures périmé** : changer `tools/reference/perl/hours-oracle.pl` change sa clé. `liturgie:comparer -- --hours`
  le refuse (code 2) jusqu'à `npm run liturgie:oracle -- --hours`.
- **Clé des heures activée** : elle périme les lignes `hours.…` du registre et du dossier. `npm test` ne le voit pas ;
  `npm run test:oracle` (`hour-decision-impact.test.ts`) échoue et donne les nombres.
- **Mot nouveau dans une [Rule]** : l'ajouter à `RULE_WORDS` avec sa raison et la ligne de Perl. Une ligne nouvelle des tableaux
  11.1 à 11.4 de `docs/office.md` demande un exemple dans `office-rules.test.ts`.
- **Fichier porté de DO** : si son avis renvoie à `THIRD_PARTY_LICENSES.md`, il lui faut sa ligne là-bas, chemin et nom, sinon
  `npm test` échoue.
- **Conditions de l'office** : sans sujet écrit, une condition lit `tempore` ; `KNOWN_CONDITIONS` (`office-texts.test.ts`) la
  relève aussi. Condition nouvelle sur `tempore`, `die` ou `ad` : compléter cette liste et la table du soir. `$dayname[1]`
  contient aussi la ligne du commun (« vide Commune … »).
- **Un `null` qui se tait** : dans l'office, une section que la règle ou un autre texte appelle et que la base n'a pas se rend
  `HourAbsence`, jamais `null` ni un repli muet ; les offices qui ne l'ont vraiment pas sont nommés dans le code. L'égalité avec DO
  ne le voit pas (rien ne manque). Contrôle : `hideSection`, `special-days.test.ts`.
- **Décision qui ne change que le texte d'une heure** : l'office reste le même, `computeHourOffice` ne la voit pas. Lire
  `explanation.decisions` de l'heure **et** de son office (`listChangedHours`, `compute-hour.test.ts`).
- **`findProperText`** : `null`, la section n'existe pas, prendre le défaut ; texte vide, ne rien dire. Ne pas y chercher une
  leçon de Matines.
- **Fournisseur d'une partie de l'office** (`hour-provider.ts`) : ni `parts: []`, ni ligne de titre « #… » (le calcul s'arrête). Il
  fait d'abord ce que DO fait au texte ; un texte changé garde la source de ce qu'on ajoute. Un test lit la table
  (`HOUR_PROVIDERS`, ou celle du lot), pas la fonction : un mauvais branchement passait tous les tests.
- **Contexte d'une heure** (`openHourContext`) : un par composition, son carnet donne l'explication. `describeOfficeTextDay` ne prend
  de ses « détails » que trois champs : les reprendre tous y mettrait le commun de la ligne de [Rank], pas son fichier.
- **Lignes de DO citées par une règle** : l'explication les montre, et elles étaient fausses à plusieurs endroits.
  `minor-hour-rule-citations.test.ts` (`test:oracle`) relit celles des petites heures et de Complies dans la copie ; faire de
  même pour un autre catalogue.
- **Point de décision de l'office** : l'écrire dans `DECISION_POINTS_NOT_MEASURED` (`decision-points-pending.ts`), avec son test
  sans base ; ne pas élargir les méta-tests. Il passe dans `DECISION_POINTS_OF_THE_HOURS` avec son impact mesuré, et ses exemples
  dans `hour-decision-days.test.ts` (liturgy-cli), qui compose les heures de chaque jour pour garder ses nombres.
- **Règle ajoutée ou ligne de DO changée au catalogue de Laudes et Vêpres** : compléter `EXPECTED` de
  `lauds-vespers-rule-citations.test.ts`, et le nombre de règles de `docs/fidelite.md`.
- **`liturgie:comparer -- --hours`** lit deux oracles : celui des heures (`--hours-oracle`) et celui du calendrier (`--oracle`),
  pour le contrôle de Laudes. Dans une copie de travail sans oracle, donner les deux chemins, sinon code 2.
- **Ce que la comparaison des heures ne voit pas** : `normalizeHourText` réduit les lignes vides, et aucune clé ne voit
  `parentheses` : 0 écart ne prouve rien là. Un texte de l'office passe par `createScriptText`, qui dit ses parenthèses.
- **`applyDecision`** : écrire l'identifiant en toutes lettres dans l'appel. `decision-register-files.test.ts` lit le texte des
  sources, sans les exécuter : une constante lui cache le point de décision.
- **`settleAlleluias`** (office) s'applique en dernier, après la marque « ‡ », et reconnaît une antienne à son « Ant. » : ne pas
  l'ôter avant.
- **1ʳᵉ, 2ᵉ** : EB Garamond a ces exposants, pas Cormorant. « 1re » en chiffres elzéviriens se lit « Ire ».

- **Commentaire d'un chapitre de la Bible** : ne jamais lire `commentary/<auteur>/<livre>/<chapitre>` au numéro de la Bible ouverte ; passer par
  `findCommentaryChapter`, et donner `bible` à `useChapterComments` et à `CommentarySheet`.
- **Vitest garde les modules transformés sur disque** (`fsModuleCache`) : une mutation faite par un greffon semble sans effet. Mettre
  `test: { fsModuleCache: false }` dans la configuration de l'essai, et contrôler que la mutation s'applique.
- **Coffre de l'examen et du cahier** : ne jamais ôter l'ancienne copie de `diary.v1` avant d'avoir relu le coffre (`dropFormer`). Les tests des
  écrans en ont un en mémoire (`test-ui/support/fake-diary-vault.ts`) ; le vrai s'essaie dans `diary-store.test.ts` et `device-vault.test.ts`.
- **Ce qu'efface `clearAll`** : tout le contenu des préférences, quelle que soit la clé. Une donnée nouvelle se nomme dans `describeErasure` et
  `describeErased` (`screens/settings/my-data-words.ts`, montrées par `erase-data.tsx`), et dans `docs/vie-privee.md`.
- **Sauvegarde** : `readBackup` exige chaque partie et chaque liste, même vide ; une partie nouvelle doit être facultative, ou changer
  `BACKUP_VERSION` avec sa migration. Tout nom du pape ou de l'évêque passe par `cleanName` avant d'être gardé : un nom fait de blancs ôterait « N. »
  du canon.
- **`writeStoredJson` rend faux si le téléphone refuse** : un écran dont le travail se perdrait doit le dire. `setAll` lève une erreur, et n'écrit rien.
- **Adresse d'une prière** : la changer aux deux endroits, `prayer-catalogue.ts` et les tableaux de `docs/devotions.md` ; un test les compare. Sa clé,
  elle, ne change plus : elle est dans les neuvaines et les sauvegardes.
- **Fuseau changé, app ouverte** : Hermes garde l'ancien décalage (**supposé** ; à prouver au lot D9, ADR 0012, 6.3).
- **Propriété calculée à la demande et React Compiler** : il lit d'avance `objet.propriété` si une fonction du composant s'en sert, donc à chaque dessin.
  Passer l'objet entier à une fonction de module. Les autres pièges de vitesse : `docs/performance.md`, section 3.
- **Étapes d'une page sous Jest** : `test-ui/support/setup.ts` les ôte, chaque page s'y monte d'un coup. Un test qui les veut reprend le vrai module
  (`staged-page.test.tsx`), et redit la hauteur du texte après le dernier morceau, comme le téléphone.
- **Port d'un module natif** : le remplacer dans `test-ui/support/setup.ts` par un faux. Le vrai s'essaie à part, sur un module simulé
  (`test-ui/backup-port.test.ts`, `haptics.test.ts`).
- **Fichier choisi par la personne** (`File.pickFileAsync`) : iOS donne une copie, Android le fichier lui-même. Ne jamais l'effacer sur Android.
- **`npx expo install`** reformate `app.json`, y ajoute parfois un greffon, et récrit d'autres entrées de `package-lock.json` : relire les deux diffs.

## Dette connue

- Traits sans graduel : `missa/Sancti/01-27` et `01-31` `[Tractus]` (même lacune chez DO). L'app le dit
  (`src/screens/mass/lone-tracts.ts`) ; un test avec la base échoue quand la lacune est comblée : ôter alors le fichier de
  la liste. Texte à fournir par le propriétaire (`docs/fidelite.md`, « Ce que cela ne prouve pas »).
- iOS : la sauvegarde iCloud copierait la base des préférences (**supposé**, lu dans `expo-sqlite`). À régler avant tout
  build iOS (`docs/publication.md`).
- Langue latine non déclarée à TalkBack (ADR 0009).
- App, Expo Go 58.0.6 seulement : un paragraphe qui remplit sa ligne au point près peut prendre une ligne de plus que sa case, et
  chevaucher le suivant. À 411 dp et au corps 20, les trois « Dómine, non sum dignus » de chaque messe. Mesuré : 34 paragraphes sur
  19 746, en 18 réglages. Le code de React Native 0.88.2 le corrige (**lu**, pas essayé dans une app compilée) : aucun contournement.
  Un Expo Go plus récent ou un build : à télécharger avec l'accord du propriétaire.
- App : chapelet redressé (écran couché, puis debout), la mise en page couchée reste 0,3 à 0,6 s dans la fenêtre debout, puis tout est
  juste (émulateur, Expo Go, mode développement ; app compilée pas essayée). Pas de petit remède trouvé.
- App : un lien touché dans la première seconde du démarrage se perd encore, React Native le jette avant que l'app n'existe
  (« onNewIntent while context is not ready », émulateur, Expo Go). Ensuite, `navigation/early-address.ts` le garde. App
  installée : pas essayée.
- « N. » reste dans quelques oraisons du commun (mémoire de S. Marc le 7 octobre, secrète du 18 août ; 27 jours chacune en
  2020-2050) : le fichier de messe de DO n'a pas de `[Name]`, et DO rend « N. » aussi. L'office a le nom, à d'autres cas.
- Fidélité à DO (`docs/fidelite.md`) : 3 écarts classés `vigilia-bug`, non corrigés
  (`horas/Sancti/Bavaria/06-05` `[Officium]` et `[Rank]`, `horas/Sancti/Brasilia/07-09-ReginaPacis`
  `[Rank]`) : une section propre sous condition masque la section héritée, il manque la variante de
  repli. Le même défaut touche **26 clés** : 24 de `horas/Commune/Votiva/V4` (« nisi tempore paschali »,
  parent `Tempora/Pasc2-3`), `Sancti/Bavaria/06-05 [Officium]`, `Sancti/aliquibus locis/10-11 [Lectio8]`
  (« feria 1 »). Liste dans `docs/fidelite.md`. Statuts : 24 comparées sans jour et comptées
  identiques (dans les 36 036 et les 25 « identiques sous condition »), 1 dépendant du jour
  (`V4 [Versum Tertia]`), 1 classée (`Bavaria/06-05 [Officium]`). Seuls les écarts `different` se
  classent : les 25 autres restent hors de `classifications.json`. Correction : PR à part (elle ajoute
  des lignes à la base).
- Renvois gardés (351 textes, 473 lignes) : résolus pour la messe par le moteur (lot P13, `src/text/`) et pour
  l'office (lot L4 de la phase 5, `src/office/texts/` ; les huit heures entières) ; cas (variante,
  conditions, commun pascal, repli messe ↔ office, renvoi relatif après une condition, renvoi de
  domaine résolu dans le domaine du lecteur : 24 textes depuis P04, dont 4 en-têtes `[Rule]` ou
  `[Name]` de propres locaux ; héritage de domaine, « @Parent:Section » : 138 textes depuis la
  relecture de P04, dont 109 en-têtes `[Rule]`, `[Name]`, `[Rank]`, `[Officium]` ; après
  `[Officium]`, réappliquer le titre à `[Rank]`, SetupString.pl l. 845-848). Lignes « ~ » remises
  par la construction (P04) :
  `processConditionalLines` les ôte, sans autre étape. 12 visent
  `SanctiM/01-07`, hors des dossiers lus (`Tempora/Nat07` à `Nat12 [Responsory2]`) : `(sed rubrica
  1960)` les ôte toujours en 1960 (testé). 22 se résolvent à l'affichage, selon l'heure (`getrefs`) :
  la messe n'en lit aucune (mesuré, 2020-2050), l'office les lit par `expandInsertedReferences` (L4) ; 10 vers `Octava` (Passau)
  et 12 `@Fichier:…Oratio…` des sections `[Commemoratio…]`
  (antienne « Ant $ind », verset « Versum $ind », `$Oremus`, oraison ; `orationes.pl`, l. 1026-1135).
  Le repli messe ↔ office (26 textes que DO dit « is missing! ») n'est pas comparé fichier par fichier ;
  la messe n'en lit qu'un (`C10b [Lectio]`, identique à DO jour par jour) ; reste l'office (phase 5).
- Héritage de domaine, limites non corrigées (relecture de P04, `docs/modele-de-donnees.md`) : 373
  sections de 61 fichiers que seule la messe hérite (`Introitus`, `Secreta`…) manquent à la base ;
  1 217 que seul l'office hérite gardent le texte de l'office ; 5 `[Rank]` propres gardent le titre de
  l'`[Officium]` de l'office (le moteur en corrige 4 ; `aliquibus locis/Quad4-5-SanguisDNJC` reste
  faux pour la messe). Propres locaux, autres versions, office votif `Commune/Votiva/V4` et fichiers
  que rien ne cite (`Tempora/XPRex`, `Quad5-5Feriarc`) : hors de la phase 2 (ADR 0008, section 1.2).
  À reprendre avec les propres locaux (vue de la messe des fichiers de l'office).
- Messe (lot P13) : 273 sections identiques à DO aux lignes vides près (fin de fichier, voir « Pièges ») ;
  oraison pour plusieurs papes (`Oratio91`) absente de `Commune/C4b`, non testée ; canon (« N.p »,
  « N.b » d'`Ordo/Ordo.txt`) composé en phase 3. Parties ajoutées : rendues telles que la base les
  donne. À faire à l'affichage (phase 3 ; `docs/messe.md`) : leur mise en page ; « N.p » et « N.b » du Te
  igitur de la Vigile pascale (`Quad6-6r [Prelude]` ; `popeName`, `bishopName`), que DO montre tels
  quels ; ôter les marques d'édition `wait<n>` et l'accent grave, comme DO (`webdia.pl`, `setcell`) ;
  lire `&Alpha;`, `&Omega;` et `&Psi;` comme des entités HTML, pas des jetons.
- Orthographe du latin (second tour, 23 décembre 2026) : le moteur rend celle de la base, où « j » et « i »
  se mêlent. En 1960, DO la change à l'affichage (`setcell`, `spell_var`, `horascommon.pl` l. 2300-2316 :
  « i » pour « j », « Per eúndem » pour « Per eúmdem »). La comparaison, faite avant l'affichage, ne le
  voit pas. Phase 3 : question au propriétaire (« Décisions ouvertes » ; `docs/messe.md`, « Orthographe »).
- Couleur (lot P14) : processions des litanies (n. 130a) non modélisées (`litaniesProcession`, hors
  phase) ; sept commémoraisons à commun de martyrs, jamais gagnantes en 2020-2050 (`01-18r`, `02-15`,
  `05-03r`, `07-20o`, `09-01cc`, `10-21cc`, `11-04cc`) : rouge chez nous (n. 124e) ; le titre de DO
  donnerait blanc à la messe, et à l'office pour quatre d'entre elles.
- Explication (relevé au lot P15) : un 18 octobre, dimanche des Missions, avec un couronnement réglé ce
  jour-là et `sub-unica`, la trace de `coronationOnMissionSunday` dit sous `do` « Propagation de la foi
  dite en mémoire » ; la limite des mémoires l'ôte pourtant (S. Luc). Elle décrit la forme que le plan
  retient, pas le résultat (`liturgy-engine/src/mass/mission-sunday-coronation.ts`). Sans effet sur la
  comparaison.
- Performance (lot P17) : téléphone non mesuré (phase 3) ; rapport entre `--jitless` et Hermes inconnu.
  `createLiturgicalEngine` et son mémo par année (ADR 0008, section 3.5) non écrits, le budget étant
  tenu ; à revoir en phase 3. Levier laissé : index sur `section` pour `readCalendarData` (75 à
  130 ms à froid, l'essentiel du départ de la ligne de commande ; l'app lit les en-têtes à la demande, `openCalendarData`).
- Ligne de commande (lot P16) : pas d'option pour `popeName`, `bishopName` ni `papalCoronation` (« N. »
  dans l'oraison) ; une date fausse est redite sans zéro (« 2026-13-1 », message de `parseCivilDate`).
- Dossier de validation : remarques sur la mesure, dates des lignes d'impact, lignes « Tests » et
  recommandations ne sont pas contrôlées par le méta-test (écrit dans son en-tête).
- Base privée, non traité : `horas/Sancti/01-06 [Ant Matutinum]` (fr) garde
  `⟦manquant SanctiM/01-06:AntMatutinumM⟧` (pas de `Francais/SanctiM/01-06`). Phase 7.
- Calendrier : la ligne `01-00` (`Sancti/01-00`, « Sanctissimi Nominis Iesu », `Kalendaria/1939.txt`
  l. 3) n'est pas une date, mais la convention de DO pour une fête sans date fixe. Placée au lot P09
  comme DO (règle T1 ; `docs/calendrier.md`). Le jour retenu : entrée `holyNamePlacement` du registre
  (lecture CR n. 17a, même issue que DO ; provisoire, à valider par le propriétaire).
- `calendar_entries` égal au calendrier fusionné de DO (`get_from_directorium` ; 280 clés, 336 fichiers,
  même ordre) : vérifié le 23 décembre 2026 par un script jetable seulement
  (`.cache/phase-2/work/P17/kalendar.*`, hors Git) ; aucune commande ne le refait. À ajouter à
  `test:oracle` si le tri du calendrier change.
- `contenu:comparer` : les messages de Perl sur la sortie d'erreur autres que les diagnostics ne font
  pas échouer ; avec `--check`, `report.md` et `differences.json` restent ceux de la mesure précédente.
- 366 textes identiques à DO aux espaces près, pas à l'octet : lignes vides que `$InclusionRegex` de DO
  avale avant un renvoi. Documenté, non reproduit.
- Calendrier : `rank` brut, dont ` Mart"` (`11-11`) ; titre `05-26` position 1 en anglais, gardé par une
  exception (`calendarTitles`). Ni le moteur ni la CLI ne se servent de ces deux colonnes : rien ne les montre
  (`docs/modele-de-donnees.md`) ; l'app non plus ne doit pas les montrer (phase 4).
- Lignes conditionnelles des psaumes et de l'ordinaire : comment DO les affiche (`do_read`) reste à
  établir : phase 3 pour l'ordinaire de la messe, phase 5 pour les psaumes. D'ici là, jamais
  `processConditionalLines` sur un `__preamble`, sauf les six gabarits des heures (`horas/Ordinarium` ; ADR 0010, 4.1).
- Base privée : la règle `sections` de `horas/Sancti/04-23 [Lectio94]` retire aussi la leçon française
  (perte écrite dans l'ADR 0007, section 4.3). Champ `language` par règle : phase 7.
- Schéma version 2 : de `Tabulae`, seuls `Kalendaria` et `Tempora/Generale.txt` (1960) entrent dans la
  base ; les transferts sont des règles du moteur (ADR 0008, section 5.2). Une clé `MM-JJ` ou une
  valeur « ~ » dans `Generale.txt` arrête la construction (aucune au commit épinglé).
- Fichiers techniques gardés dans la base (`Psalterium/tts`, `Revtrans`, `Common/Translate`,
  `Psalterium/Comment`) : usage à voir en phases 3 et 5.
- Le dossier `Francais` contient des textes latins (ex. `missa/Sancti/08-26pl`) : phase 7.
- CI de la phase 1 (PR #2 : `npm ci`, dossiers publics de DO, comparaison sous `ubuntu-latest`) :
  verte d'après la session du merge, **non revérifié** depuis (hors ligne) ; `gh pr checks 2`.
  Pas testé en local : `npm ci` après les changements de la phase 1, téléchargement réel depuis GitHub.

## Décisions ouvertes (au propriétaire)

- Rubriques de la phase 2 : répondre point par point avec le dossier
  `docs/validation-des-rubriques.md` (lot P15 : une section par entrée, jours touchés par chaque
  option, recommandation ; lire ses « Entrées liées : à répondre ensemble »). Registre
  `docs/decisions-rubriques.md` (seul à faire foi) et ADR 0008, « Points laissés au propriétaire ».
  Valider **point par point** les 29 lectures `provisional` (d'abord les 19 réglées sur une autre
  option que `do`, dont 5 sans effet en 2020-2050, mesuré au lot P15, et
  `dedicationFeasts`, qui ne change que la règle citée ; `triduumOfficeColor`, office des Jeudi et
  Vendredi saints violet, n. 128b, DO blanc et noir, et `pentecostVigilOfficeColor`, office de la
  vigile de la Pentecôte blanc jusqu'à la messe, n. 119b et 123, DO rouge : relecture de P14 ;
  `massCommemorationLimitChoice` couvre aussi, depuis la relecture de P11, la limite d'une mémoire à
  la messe du 25 au 31 décembre, que DO n'applique pas ; `commemorationOrder` : égalité de n. 91,
  clés de DO de chaque domaine ou un même départage aux deux, recommandation : le premier, relecture
  de P11, second tour ; `papalCoronationAnniversary` : jour du renvoi de l'oraison empêchée, n. 450
  à la lettre, codé, ou n. 363b, recommandé, relecture de P12 ; et anniversaire un 29 février, refusé
  par le réglage : où le dire les années communes ? Notes du registre) ;
  répondre aux 42 questions `pending` (33 à la fin de la phase 2, neuf de l'ordinaire de la messe, `docs/messe.md`, « Questions au
  propriétaire » ; réglage `do` en attendant ; `monthWeeksOctoberNovember`,
  semaines omises en octobre et en novembre, vient de la relecture de P07 ; relecture de P13 :
  `secretPostcommunionCommemorations`, recommandation `same-as-collect`, et
  `coronationOnMissionSunday`, recommandation `coronation-only` ; relecture de P14 :
  `easterVigilMassColor`, recommandation `do`, `trinityAndCorpusChristiColor` et `sacredHeartColor`,
  recommandation `lords-feast`, opposée à celle de `lordsFeastsList` (`do`) : notes du registre ;
  `litaniesProcession`, hors phase) ; forme de l'option `sub-unica` de `missionSundayCollect`
  (notes du registre ; recommandation : la forme codée, Propagation jointe sans « _ » ni `$Oremus`) ;
  sept commémoraisons à commun de martyrs, jamais gagnantes (rouge par n. 124e, sans entrée au
  registre ; à confirmer, ADR 0008, point du lot P14) ; Q-E1 : édition latine du Code
  (numéros « à vérifier », n. 109 absent) ; source des normes du jeûne et de l'abstinence (rien dans
  le dépôt, rien à télécharger sans lui) ; relecture humaine de la transcription de l'OCC, à faire
  (transcription faite au lot P10 par l'agent, sans case illisible ; données
  `liturgy-cli/test-content/occurrence-table-1960.ts`, test `occurrence-table.test.ts` ; sens du code
  0 supposé, absent de la légende ; début de l'en-tête de la colonne 1 coupé dans les deux images, à
  lire sur une autre source).
- Noms du pape et de l'évêque (pas une question de rubriques) : à saisir dans les réglages `popeName`
  et `bishopName`, chacun sous deux formes latines (accusatif, ablatif ; par exemple « Leonem » et
  « Leone »). Le moteur ne les décline pas ; sans eux, « N. ».
- Orthographe du latin à l'affichage (phase 3 ; `docs/messe.md`, « Orthographe ») : (a) celle de la base,
  ou (b) celle que DO affiche en 1960 (« i » pour « j »), base inchangée. Recommandation : (a) tant que le
  missel de référence n'est pas désigné.
- Droits des numérisations du latin : **décidé** le 28 décembre 2026, les réponses publiques de Divinum Officium suffisent au propriétaire
  (ADR 0006, note du même jour). Pas de courrier. L'app doit rester gratuite : la numérisation de 1888 est annoncée non commerciale.
- Rubriques relevées par la comparaison : « non rubrica 1960 » (10 clés) : avec le contexte complet du
  jour, notre moteur rend faux, comme DO ; proposition de clore (`nonRubrica1960Condition`, point écrit
  au lot P13, consulté 31 jours en 2020-2050 : chaque vigile de l'Ascension). Sens de la
  condition « (196) » sans sujet (`horas/Sancti/Brasilia/07-09-ReginaPacis`) : non tranché
  (`condition196WithoutSubject`).
- Rubriques relevées par la seconde relecture de la phase 1 : les commémoraisons de
  `Tempora/Bavaria/Passaviensis` (`Nat1-0`, `Nat29` à `Nat31`) s'appliquent-elles en 1960 ? Non tranché
  (`passauCommemorations1960`). Jour de « 01-00 » (Sanctissimi Nominis Iesu) : `holyNamePlacement`
  (lecture CR n. 17a, même issue que DO, à valider).
- Questions de la spec : missel et bréviaire de référence, relecteurs, propres diocésains (les propres
  locaux de DO sont gardés en attendant), nom définitif.
- Dépôt dans OneDrive : le déplacer, par exemple dans `C:\dev\vigilia` (bases et `.cache` y sont
  synchronisés dans le cloud).

Décisions techniques à prendre dans leur phase (déléguées) : matrice Node 22.x en CI (optionnelle ; `.nvmrc` fixe 22.14.0), forme des variantes de repli (les 3 écarts
non corrigés de `docs/fidelite.md` et les 26 clés masquées). Décidé au lot P13 : noms du pape et de
l'évêque saisis sous deux formes, sans déclinaison (`docs/messe.md`, « Noms du pape et de l'évêque »).
