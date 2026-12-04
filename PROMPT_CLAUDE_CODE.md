# Mission : construire « Vigilia », une app de prière de 1962, gratuite et open source, en Expo + TypeScript

> Nom provisoire : **Vigilia** (disponibilité non vérifiée). Remplace-le partout si je t'en donne un autre.

Tu es l'ingénieur principal de ce projet. Tu vas construire, phase par phase, une application
mobile **gratuite, open source, sans publicité, sans compte et sans fonctionnalité payante**, pour
prier selon les livres liturgiques de 1962. Ses trois priorités :

1. **Exactitude** : le latin des livres de 1962 est le texte de référence, le calendrier est calculé
   selon les rubriques de 1960, et chaque texte affiche sa source.
2. **Hors ligne et vie privée** : tout ce qui sert à prier fonctionne sans réseau. Aucune donnée
   personnelle ne quitte le téléphone.
3. **Droits respectés** : aucun texte, audio, image ou partition n'est diffusé sans droits clairs,
   et c'est vérifié automatiquement.

L'app vise **Android et iOS avec le même code**, plus un petit site web statique. Elle sera portée
par une **association loi 1901** et financée par des dons.

Je développe sous **Windows 11, sans Mac**. Mon shell principal est PowerShell.

---

## 0. Règles de travail (à respecter tout au long du projet)

- **Travaille phase par phase** (section 7). À la fin de chaque phase :
  1. `npm run typecheck` passe ;
  2. `npm run lint` et `npm run format:check` passent sans avertissement ;
  3. `npm test` passe ;
  4. `npm run verifier-droits` passe ;
  5. tu me fais un résumé : ce qui marche, comment le tester à la main, ce qui reste ;
  6. **tu t'arrêtes et tu attends ma validation** avant la phase suivante.
- Ne saute jamais une phase. Ne commence pas les écrans avant que le moteur sache donner la messe
  de n'importe quel jour.
- Si une décision importante n'est pas tranchée ici, **propose 2 options avec ta recommandation**
  et demande-moi, au lieu de choisir en silence.
- Si une bibliothèque ne marche pas comme prévu, dis-le, propose une alternative, ne contourne pas
  en cachette.
- Vérifie les versions réelles sur npm et la compatibilité avec le SDK Expo (`npx expo install`,
  `npx expo-doctor`). Ne devine pas.
- **Demande-moi avant tout téléchargement de texte, d'audio, d'image ou de données** : source,
  taille, licence.
- Pas de « TODO » laissé au milieu d'une fonctionnalité annoncée comme terminée.
- Distingue toujours ce que tu as **vérifié**, ce que tu **supposes** et ce que tu **n'as pas testé**.
- Maintiens `CLAUDE.md` à la racine (architecture, commandes, conventions, pièges) et `README.md`
  pour les humains.

### Règle absolue sur les textes
- **N'invente, ne complète, ne corrige et ne « modernise » jamais un texte liturgique ou biblique.**
  Un texte absent s'affiche comme absent (latin seul), il n'est pas remplacé par un à-peu-près.
- Toute traduction que tu proposes est faite **depuis le latin**, sans paraphraser une version
  protégée, et marquée `brouillon`. Elle n'entre dans l'app qu'après **relecture humaine** notée
  dans la base (relecteur et date).
- Même règle pour l'examen de conscience et tout contenu doctrinal.
- Tu ne tranches pas seul une question de rubriques : tu cites la règle et tu me demandes.

---

## 0 bis. Git : branches, commits et push

- **Ne travaille jamais directement sur `main`.** `main` doit toujours compiler et passer les tests.
- **Une branche par sujet** : `feature/<sujet>` (ex. `feature/moteur-preseances`), `fix/<sujet>`,
  `content/<sujet>` pour les textes, `docs/`, `refactor/`, `test/`, `chore/`.
- **Commits petits et cohérents**, au format Conventional Commits, avec le **pourquoi** dans le corps :
  - `feat(calendar): calcule le transfert de l'Annonciation`
  - `fix(mass): rétablit l'alléluia au temps pascal`
  - `content(bible): ajoute la source Fillion avec sa fiche de droits`
- **Avant chaque commit** : format, lint, types et tests concernés passent.
- **Ne committe jamais** : secrets, `prive.sqlite`, textes ou médias aux droits non clarifiés,
  fichiers lourds générés. Un texte retiré d'un commit reste dans l'historique : vérifie **avant**.
- **Push et dépôt distant** : pousse la branche à chaque fonctionnalité terminée. S'il n'y a pas de
  dépôt, demande-moi. Le dépôt reste **privé jusqu'à ma validation des droits** du contenu.
- **Fin de fonctionnalité** : Pull Request claire (quoi, pourquoi, comment tester, captures), CI verte.
  **Ne merge jamais toi-même.**
- Un **tag** par phase validée et un `CHANGELOG.md` à jour.

---

## 0 ter. Lisibilité du code : quelqu'un qui débarque doit tout comprendre

**La lisibilité passe avant l'astuce.**

### Nommage
- Noms clairs et complets. Fonctions : verbe + complément.
  ✅ `computeEasterDate`, `resolveOccurrence`, `findProperForDay`, `scheduleNextReminders`.
  ❌ `process`, `handle`, `calc`, `doIt`.
- Types métier : ✅ `LiturgicalDay`, `FeastRank`, `MassProper`, `TextSource`, `RightsStatus`.
  ❌ `Data`, `Manager`, `Helper`, `Item`.
- Booléens en forme de question : `isPaschaltide`, `hasCommemoration`.
- Unités dans le nom si c'est ambigu : `durationInSeconds`, `distanceInKilometers`.
- Conventions TypeScript : `camelCase`, `PascalCase`, `SCREAMING_SNAKE_CASE` pour les constantes.
- Code et identifiants **en anglais** ; termes liturgiques latins gardés quand ils sont précis
  (`Introitus`, `Graduale`) ; commentaires et `.md` **en français**. Le code existant en français
  (section 2) est à renommer en phase 1.

### Structure
- TypeScript `strict`, pas de `any`. Types forts (`FeastId`, `IsoDate`) plutôt que `string` partout.
- **Pas d'objet `Date` avec heure dans le moteur** : une date liturgique est un jour civil
  (année, mois, jour), sans fuseau horaire.
- Fonctions courtes (vise moins de 40 lignes), fichiers organisés par concept, pas de nombre magique.
- Validation des données extérieures à l'entrée (ex. `zod`), types sûrs ensuite.
- Pas de duplication, code explicite plutôt que malin.

### Commentaires
- TSDoc sur tout ce qui est public : rôle, paramètres, résultat, erreurs.
- Commente le **pourquoi**. Chaque règle du calendrier **cite sa source** : numéro des *Rubricæ
  generales* de 1960, ou fichier correspondant de Divinum Officium.

---

## 0 quater. Documentation en fichiers `.md`

En plus de `README.md`, `CLAUDE.md`, `CHANGELOG.md` et `THIRD_PARTY_LICENSES.md`, tiens `docs/` :

- `architecture.md` : paquets, dépendances, parcours d'un texte de sa source à l'écran.
- `calendrier.md` : calcul d'une journée, préséances, transferts, cas limites.
- `modele-de-donnees.md` : schéma SQLite, variantes, migrations.
- `sources-et-droits.md` : une fiche par source (auteurs, dates, édition, licence, preuve, statut).
- `fidelite.md` : ce qui a été comparé, à quoi, les écarts restants.
- `vie-privee.md` : données stockées, où, comment elles sont protégées et effacées.
- `design-system.md` et `parcours-utilisateur.md`.
- `contribuer.md` : environnement, conventions, **comment proposer ou relire un texte**.
- `publication.md` : builds, stores, signature, checklist.
- `decisions/` : une note courte (ADR) par décision importante.

**Règle** : une fonctionnalité n'est pas terminée tant que sa documentation n'est pas à jour.

---

## 0 quinquies. UI/UX : une app belle, sobre et recueillie

Le but : **ouvrir l'app et prier en moins de deux gestes**, y compris dans une église sombre, d'une
main, pour quelqu'un qui ne connaît pas le latin ou qui voit mal.

### Méthode
- **Avant de coder les écrans (début de la phase 3)**, propose les parcours puis des maquettes HTML :
  aujourd'hui, messe, office, chapelet, calendrier, réglages. **Attends ma validation.**
- **Identité entièrement originale.** Iter Fidei a servi à repérer des fonctionnalités. Ne reprends ni
  son nom, ni son logo, ni ses couleurs, ni sa mise en page, ni ses textes, ni ses captures.

### Design system
- Tokens centralisés (couleurs, espacements de 4 px, rayons, typographie, durées). Aucune valeur en
  dur dans un composant.
- Thèmes clair, sombre et **sombre « église »** (faible luminosité, peu de lumière bleue).
- Polices embarquées, licence vérifiée : Cormorant pour les titres, EB Garamond pour les textes.
  Accents latins, ligatures (æ, œ) et signes ℣ ℟ ✠ testés.
- Rubriques en rouge **et** distinguées autrement que par la couleur.
- Couleur liturgique du jour en accent discret.

### Principes UX
- **Le texte est la star** : interface qui s'efface, pas de publicité, pas de mécanique addictive,
  pas de séries à ne pas casser, pas de notification culpabilisante.
- Affichage au choix : latin seul, français seul, l'un sous l'autre, côte à côte sur tablette.
- Taille du texte et interligne réglables, position de lecture mémorisée, écran maintenu allumé.
- **Source de la traduction** accessible sous chaque texte, avec un bouton « Signaler une erreur ».
- Traduction absente : le dire simplement, montrer le latin.
- États vides, chargements et erreurs en français humain.
- Un pas à la fois pour les novices : explications courtes, facultatives, masquables.

### Accessibilité
- WCAG AA, VoiceOver et TalkBack testés, **langue `la` ou `fr` déclarée** sur les textes.
- Zones tactiles de 44 pt, texte agrandi à 200 % sans casse, mouvement réduit respecté.

### Contrôle à chaque PR visible
- Captures clair et sombre, petit téléphone, grand téléphone, tablette.
- Vérifie : mode avion, textes longs, traduction absente, très grand texte, lecteur d'écran.

---

## 1. Principes non négociables

- **100 % gratuit**, rien de verrouillé, aucun achat intégré, aucune publicité.
- **Aucun compte, aucun backend, aucune télémétrie, aucun traceur.** La pratique religieuse est une
  donnée sensible (RGPD, art. 9).
- **Hors ligne d'abord.** Le réseau ne sert qu'au fond de carte, aux audios à la demande, aux liens
  externes et aux mises à jour. Un échec réseau ne bloque jamais une prière.
- **Carnet de confession** : sur l'appareil seulement, base chiffrée séparée, clé dans le stockage
  sécurisé, verrouillage biométrique facultatif, contenu masqué dans l'aperçu des apps, exclu des
  sauvegardes cloud, effacement total en un geste.
- **Localisation** : facultative, demandée au moment utile, jamais envoyée par l'app à un service.
- **Dons** : simple lien vers HelloAsso dans le navigateur. Aucun don ne débloque quoi que ce soit.
  Pas de promesse de réduction d'impôt avant un **rescrit fiscal** favorable.
- **Licence du code** : MPL-2.0. Contenus tiers sous leur propre licence, listée. Évite les
  dépendances GPL/AGPL ; demande-moi en cas de doute.
- **Le moteur ne dépend ni d'Expo ni de React** : il tourne dans Node, l'app et le site.
- **Base publique par liste blanche** : seuls les statuts `libre` et `licence_ouverte` y entrent.

---

## 2. Point de départ existant

Le prototype `socle-liturgique/` a été repris dans le monorepo pendant la phase 0. Son `README.md`
est intégré à `docs/` ; son `REFLEXIONS.md` est devenu `docs/reflexions-initiales.md`. Lis-le avant
de coder. Le code repris garde ses noms français jusqu'au renommage de la phase 1.

Le tableau décrit l'état en fin de phase 0. La phase 1 a renommé ces fichiers en anglais : la
correspondance est dans `docs/decisions/0007-schema-definitif-du-contenu.md`, section 1.2.

| Élément | Emplacement en fin de phase 0 | État |
|---|---|---|
| Conditions de rubriques | `packages/liturgy-engine/src/conditions.ts` | Portées depuis Divinum Officium (MIT), logique à trois valeurs : vrai, faux, dépend du jour |
| Lecture des fichiers | `packages/content-builder/src/textes.ts` | Héritages, renvois `@Fichier:Section:substitutions` |
| Import vers SQLite | `packages/content-builder/src/import.ts` | Modes public et privé |
| Statuts de droits | `packages/content-schema/src/rights-status.ts` | Liste blanche : `libre`, `licence_ouverte` |
| Fiches de sources | `content/sources/*.json` | `do-latin.json`, `do-francais.json`, `actifs.json` (images) |
| Divinum Officium épinglé | `packages/content-builder/divinum-officium.json` | Copie dans `.cache/divinum-officium`, ignorée par Git |
| Base publique | `content/build/public.sqlite`, ignorée par Git | 36 982 textes latins, 280 jours de fêtes fixes de 1960 |
| Base privée | `content/private/prive.sqlite`, ignorée par Git | Le même plus 19 891 textes français aux droits mêlés : **jamais diffusée ni committée** |
| Tests du socle | `packages/liturgy-engine/test/`, `packages/content-builder/test-contenu/` | Repris en Vitest, tous réussis |

Scripts npm, à la racine : `npm run contenu:sources` (copie de Divinum Officium),
`npm run contenu:construire` (base publique ; `-- --prive` pour la base privée),
`npm run test:contenu` et `npm run verifier-droits`. Détails dans `docs/architecture.md`.

Fidélité mesurée face au moteur Perl de Divinum Officium, sur les propres et les communs, aux
espaces près : **31 366 sections identiques sur 31 374 comparables**. Les 8 écarts : 6 dans des
propres locaux, 2 de mise en forme. Détails dans `docs/fidelite.md`.

**Ce que cela ne prouve pas :**
- la fidélité au livre imprimé de 1962 ;
- les 144 sections dépendant du jour et les 79 écartées, non comparées ;
- le psautier, le martyrologe, l'ordinaire et le français, non comparés.

Le moteur de calendrier n'existe pas encore. Le script de comparaison était temporaire : recrée-le.

---

## 3. Architecture cible

Un **monorepo npm workspaces** :

```
vigilia/
├── package.json
├── CLAUDE.md  README.md  CHANGELOG.md  THIRD_PARTY_LICENSES.md
├── packages/
│   ├── liturgy-engine/      # calendrier 1960, composition messe et office. TypeScript pur, zéro I/O.
│   ├── content-schema/      # types, schéma SQLite, statuts de droits
│   ├── content-builder/     # imports, contrôles, production de la base (Node)
│   ├── content-reader/      # lecture de la base derrière une interface (Expo ou Node)
│   └── liturgy-cli/         # tester sans interface : jour, messe, office
├── apps/
│   ├── mobile/              # Expo, Expo Router
│   └── website/             # Astro statique
├── content/
│   ├── sources/             # une fiche de droits par source
│   ├── original/            # textes de l'association, relus
│   └── private/             # ignoré par Git
├── tools/reference/         # comparaison avec le Perl de Divinum Officium
└── docs/
```

### Choix techniques de départ

| Besoin | Choix | Notes |
|---|---|---|
| App | Expo, Expo Router, TypeScript strict | *Development build* : Expo Go ne suffit pas pour les modules natifs choisis |
| Textes | `expo-sqlite`, base préremplie en lecture seule | Remplacée à chaque version, vérifiée par empreinte |
| Recherche | FTS5, sans accents | Index créé par l'app : Node 22.14 n'a pas FTS5 |
| Données utilisateur | Seconde base SQLite, avec migrations | Jamais dans la base de contenu |
| Carnet chiffré | SQLCipher + `expo-secure-store` | Valide l'intégration par un prototype |
| Préférences | MMKV | Rien de sensible dedans |
| Longs textes | FlashList | Mesure sur un Android modeste |
| Rappels | `expo-notifications`, en local | iOS : environ 64 en attente ; Android : alarmes exactes à étudier |
| Audio | `expo-audio` | Arrière-plan et écran verrouillé |
| Partitions | GABC converti en SVG à la construction, `react-native-svg` | GregoBase : transcriptions CC0, scans non couverts |
| Carte | MapLibre, lieux dans SQLite | OpenFreeMap ou Protomaps ; attribution visible |
| Fichiers audio | Cloudflare R2 | Empreinte vérifiée |
| Site | Astro | Utilise `liturgy-engine` |
| Tests | Vitest, React Native Testing Library, Maestro | |
| Builds | EAS, puis GitHub Actions si utile | iOS compilé dans le cloud, sans Mac |

**Test iOS** : installer sur un iPhone physique demande un compte Apple Developer. Avant qu'il existe,
teste sur Android et dis clairement que **iOS n'est pas testé**.

Si un choix de ce tableau te semble mauvais après vérification, dis-le-moi avant de le changer.

---

## 4. Le moteur liturgique (fonctionnalité phare)

### Ce qu'il calcule
Pour une date, un calendrier (général, puis propres locaux) et des options :
- temps liturgique, semaine, fête, classe, couleur ;
- occurrence, concurrence, commémoraisons, vigiles, octaves, Quatre-Temps, transferts ;
- propre complet de la messe, préface, Gloria, Credo, parties omises ou ajoutées ;
- composition de chaque heure de l'office, de Matines à Complies ;
- jeûne et abstinence, **avec la discipline choisie clairement nommée**, car elle varie.

### Méthode
1. Écris les règles dans `docs/calendrier.md` **avec leur référence** avant de les coder.
2. Fonctions pures et déterministes : même entrée, même résultat.
3. Garde une **explication** : le moteur dit pourquoi cette fête l'emporte sur une autre.
4. Évalue au bon moment les 205 textes qui dépendent du jour.
5. Psautier de la Vulgate par défaut, celui de Pie XII en option.

### Vérification
- **Comparaison automatique avec Divinum Officium**, version « Rubrics 1960 », jour par jour de
  **2020 à 2050**. Perl est fourni avec Git pour Windows.
- Cas ciblés : Pâques précoce et tardive, année bissextile, Annonciation en Semaine sainte, 8 décembre
  un dimanche, 2 novembre un dimanche, dimanches après l'Épiphanie reportés, Avent, Quatre-Temps de
  septembre, Christ-Roi, Triduum.
- Un écart est **classé** : bug chez nous, bug chez eux, choix documenté. On ne modifie pas un test
  pour le faire passer.
- Contrôle humain d'un échantillon face à un missel et un bréviaire de 1962 que je désignerai.

### Critères de réussite
- Aucun écart inexpliqué sur la fête, la classe et les commémoraisons de 2020 à 2050.
- Propres latins identiques à la référence, hors écarts documentés.
- Une journée calculée en moins de 50 ms sur un téléphone milieu de gamme (indicatif, rapporte les
  chiffres réels).

---

## 5. Le français et les droits (point le plus risqué)

Le français de Divinum Officium est presque complet, mais **sa licence MIT ne suffit pas** : ses crédits
attribuent les propres à l'abbaye du Barroux, qui en est propriétaire, et le reste à plusieurs sources.

| Source | Usage | Statut de départ |
|---|---|---|
| Fillion (m. 1927), qui retouche Sacy | Lectures | À contrôler ; version numérique CC0 repérée (`janvier-s/bible-fillion`) |
| Glaire (m. 1879) | Contrôle, secours | À contrôler ; exclure les notes de Vigouroux ; Wikisource CC BY-SA |
| Fillion, *Nouveau psautier*, 1917 | Psaumes | À contrôler ; OCR à nettoyer |
| Guéranger (m. 1875), Fromage (m. 1916 selon une seule source) | Propres, hymnes | À contrôler ; OCR difficile |
| Van Caloen (m. 1932), *Missel des fidèles*, 1882 | Propres | À contrôler ; compile d'autres auteurs |
| Labergerie 1934 | Office | **En attente** : date de décès de l'abbé Obert inconnue |
| Labergerie 1956 | Office | **En attente** : libre au 1er janvier 2027 seulement si œuvre collective |
| Crampon modifié | Nouveau Testament | **En attente** |
| Barroux, Lefebvre, Feder, AELF | — | **Interdit sans accord écrit** |
| Sancta Missa, introibo.fr, martyrologe français | — | **Interdit tant que non clarifié** |
| Traduction de l'association | Ordinaire, trous, fêtes récentes | Autorisée après cession des droits et relecture |

### Exigences
- Chaque texte porte : source, auteur, édition, lien, licence, statut, preuve, relecteur, date.
- `npm run verifier-droits` **échoue** si un texte, une image, une police, un audio ou une partition
  publiable n'a pas de fiche complète.
- Contrôle du **fichier numérique** autant que de l'œuvre : une numérisation peut avoir ses conditions.
- Remplacer une traduction ne demande **aucun changement de code**.
- Lectures placées par référence (« Prov 8:22-24 ») : contrôle la numérotation, les coupures, les
  versets omis et les formules d'introduction, puis fais relire.
- OCR : jamais publié sans relecture ligne à ligne face au latin.
- Un accord pour l'app **ne vaut pas** accord pour le dépôt public : note les deux séparément.
- Les lectures peuvent différer de celles entendues en paroisse : dis-le dans l'app.
- Tu n'es pas juriste : signale le doute, ne conclus pas « libre » sans preuve.

---

## 6. Les autres fonctionnalités

- **Aujourd'hui** : fête, classe, couleur, prières de la journée selon les horaires choisis.
- **Chapelet** : mystères du jour, grain par grain, vibration légère, utilisable sans regarder l'écran.
- **Neuvaines** : date de début calculée depuis la fête, suivi de 9 jours, reprise possible.
- **Angélus** (*Regina cæli* au temps pascal), prières courantes, litanies.
- **Confession** : préparation, examen relu par un prêtre, carnet privé, déroulement.
- **Bible** : latin et français, surlignage et notes locales, recherche.
- **Calendrier** : à venir, mois, année ; jeûne et abstinence.
- **Rappels** : fenêtre glissante, rechargée à chaque ouverture et quand le système le permet ; les plus
  proches d'abord ; changement d'heure et voyage gérés ; heures silencieuses. **Dis à l'utilisateur**
  qu'il doit rouvrir l'app de temps en temps si la file est pleine.
- **Chant** : partitions et audio dont les droits d'enregistrement sont prouvés.
- **Carte des messes** : données collectées légalement, date de vérification visible, signalement
  d'erreur. **Ne copie la base d'aucune app ou d'aucun annuaire sans accord.**
- **Bibliothèque** : seulement des éditions et traductions aux droits établis.
- **Sauvegarde** : export et import d'un fichier local, sans le carnet de confession par défaut.
- **Langues** : interface en français d'abord, chaînes prêtes pour d'autres langues.

---

## 7. Plan par phases

### Phase 0 — Fondations
- Monorepo, paquets vides documentés, CI GitHub Actions (types, lint, tests, droits), licence, `docs/`.
- `scripts/setup-windows.ps1` vérifie Node, Git, Perl, Android Studio ou un téléphone connecté.
- Reprise de `socle-liturgique/` dans les paquets, sans `prive.sqlite`.
- ✅ Fini quand : tout passe en local et en CI, et une app vide s'ouvre sur Android.

### Phase 1 — Contenu latin et droits
- Renommage en anglais, schéma définitif, fiches de sources, `verifier-droits`, outil de comparaison.
- Comparaison étendue au psautier, au martyrologe et à l'ordinaire.
- ✅ Fini quand : la base se reconstruit en une commande et `docs/fidelite.md` donne les chiffres.

### Phase 2 — Moteur du calendrier et messe en ligne de commande
- Section 4 pour le calendrier et la messe.
- `liturgy-cli day 2026-10-07 --explain`, `liturgy-cli mass 2026-10-07`.
- ✅ Fini quand : critères de la section 4 atteints pour le calendrier et la messe.

### Phase 3 — Design et socle de l'app
- Parcours, maquettes, **validation**, puis design system, navigation, thèmes, réglages de lecture.
- Installation et mise à jour de la base, recherche.
- ✅ Fini quand : on lit un texte de la base en mode avion, dans tous les thèmes, au lecteur d'écran.

### Phase 4 — Aujourd'hui, messe et calendrier (premier vrai usage)
- Journée, messe complète (ordinaire et propre au fil), calendrier à venir, mois, année.
- ✅ Fini quand : je suis une messe entière, en latin, en mode avion, sans chercher une page.

### Phase 5 — Office divin
- Moteur des heures, psautiers, Matines à Complies, Petit Office de la Sainte Vierge.
- ✅ Fini quand : écarts avec la référence documentés, et une journée complète priée sans blocage.

### Phase 6 — Dévotions et rappels
- Chapelet, Angélus, neuvaines, prières, rappels, sauvegarde locale.
- ✅ Fini quand : rappels vérifiés sur un vrai téléphone pendant une semaine, changement d'heure simulé.

### Phase 7 — Français
Par ordre, **demande-moi avant chaque source** :
1. Lectures. 2. Psaumes. 3. Ordinaire. 4. Oraisons et chants. 5. Reste de l'office.
- Outil de relecture local : latin, français, source, accepter ou corriger.
- ✅ Fini quand : chaque texte français publié a une fiche complète et une relecture.

### Phase 8 — Bible, confession et bibliothèque
- ✅ Fini quand : carnet chiffré vérifié (données illisibles hors de l'app, effacement total testé).

### Phase 9 — Chant
- Partitions SVG, audio à la demande, gestion de l'espace.
- ✅ Fini quand : partition lisible sur petit écran et audio en arrière-plan.

### Phase 10 — Carte des messes
- Propose d'abord **comment obtenir les données légalement**, puis l'interface.
- ✅ Fini quand : recherche par lieu utilisable hors ligne (hors fond de carte), sources affichées.

### Phase 11 — Site, dons et association
- Site statique, confidentialité, mentions légales, page de dons, crédits.
- ✅ Fini quand : textes juridiques relus par une personne compétente et lien HelloAsso fourni par moi.

### Phase 12 — Publication
- Comptes de stores **au nom de l'association**, créés par moi. Vérifie les règles Apple et Google en
  vigueur (dons, doublons, confidentialité) au lieu de te fier à ta mémoire.
- Bêta fermée (TestFlight, test interne Google), corrections, fiches et captures originales.
- **Tu ne publies et ne soumets rien sans mon accord explicite.**
- ✅ Fini quand : bêta validée sur Android **et** iPhone réels, checklist complète.

---

## 8. Qualité et performance

- Ouverture à froid en moins de 2 s, défilement fluide, sur un Android modeste (rapporte les mesures).
- Taille de l'app suivie à chaque phase ; audios hors de l'app.
- Mise à jour du contenu : atomique, sans perte des données utilisateur, retour arrière possible.
- Migrations utilisateur testées depuis chaque version publiée.
- Erreurs gérées explicitement ; aucun écran blanc. Journal local, partagé seulement si l'utilisateur
  le décide, sans donnée de prière ni de confession.
- Dépendances limitées, licences et alertes de sécurité contrôlées en CI.
- Tests sous plusieurs fuseaux, autour de minuit et aux changements d'heure.

---

## 9. Ce que je fais moi-même

Ne le fais pas à ma place : création de l'association, banque, HelloAsso, rescrit fiscal, comptes Apple
et Google, signature de conditions, courriers aux ayants droit, choix des relecteurs, mots de passe et
clés. Tu peux préparer des brouillons et des checklists.

---

## 10. Pour commencer

1. Lis entièrement ce document, puis `docs/reflexions-initiales.md` et le code des paquets décrits en section 2.
2. Pose-moi les questions qui bloqueraient vraiment les phases 0 à 2 (pas plus de 5), avec ta
   recommandation pour chacune. Pense au missel et au bréviaire de référence, et aux relecteurs.
3. Vérifie mon environnement (Node, Git, Perl, outils Android) et dis-moi ce qui manque, avec les
   commandes PowerShell. N'installe et ne télécharge rien sans mon accord.
4. Démarre la **phase 0**, puis arrête-toi pour validation.
