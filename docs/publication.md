# Publication

État : **aucune app n'est publiée, aucun build n'existe.** Le dépôt GitHub est public depuis le 18 décembre 2026 ; la
validation des droits du contenu n'est pas encore notée ([ADR 0006](decisions/0006-divinum-officium-reference-latine.md)).
Rien n'est publié ni soumis sans l'accord explicite du propriétaire.

## Builds

| Étape | Outil | État |
|---|---|---|
| Développement | Expo Go (SDK 58) : `npm run android -w @vigilia/mobile` | **Vérifié le 3 décembre 2026**, avec l'app vide de la phase 0 : ouverte dans Expo Go 58.0.6 sur l'AVD `Pixel_9` (Android 16). Bundle Android produit par `npx expo export --platform android`. L'app de la phase 3 : [README de l'app](../apps/mobile/README.md) |
| Build de développement | `expo-dev-client`, par EAS Build ou `npx expo run:android` | À venir, dès qu'un module natif absent d'Expo Go arrive |
| Android local | Gradle, avec `JAVA_HOME` sur un JDK 17 ou plus | Sur la machine actuelle, `java` du PATH est une 1.8 : `JAVA_HOME` doit pointer vers un JDK récent |
| iOS | EAS Build, dans le cloud (pas de Mac) | Demande un compte Apple Developer. **iOS n'est pas testé** |
| Site | Astro, statique | Phase 11 |

## Checklist avant publication

### Identité

- [ ] Nom définitif de l'app et de l'association (« Vigilia » est provisoire, disponibilité non vérifiée).
- [ ] Identifiants `org.vigilia.app` (iOS et Android) confirmés : ils ne changent plus après la première publication.
- [x] Images du modèle Expo (logo d'Expo) remplacées par un dessin du projet (23 décembre 2026 ; `apps/mobile/ASSETS.md`).
- [ ] Captures et fiches des stores originales.

### Droits

- [ ] `npm run verifier-droits` vert, en local et en CI.
- [ ] **L'app exportée porte la bonne bibliothèque.** Lancer `npm run contenu:bibliotheque`, lire ce qu'elle dit manquer, puis
      `npm run contenu:app -- --publique` juste avant l'export ou le build. `verifier-droits` contrôle
      `content/build/bibliotheque.sqlite`, pas la copie de l'app (`apps/mobile/assets/content/bibliotheque.db`).
- [ ] **Chaque source au statut `retenu_par_nadleycode`** : prouver ce que dit le champ `toProve` de sa fiche, ou mettre
      `a_clarifier` pour la retirer. Liste : [sources-et-droits.md](sources-et-droits.md), « La bibliothèque ». D'abord :
  - le français de la messe, qui vient du missel de l'abbaye du Barroux : accord écrit de l'abbaye et de l'éditeur ;
  - les passages et méditations des mystères : auteur et traductions inconnus ;
  - la Vulgate : la phrase de l'auteur du fichier ;
  - l'annuaire d'Ember et la liste des villes de France : origine inconnue.
- [ ] **Textes écrits ou traduits par Claude** relus par un prêtre : prières, saints, jours, chapelets, examen, lectio.
- [ ] **Chaîne d'or** de saint Matthieu, saint Luc et saint Jean : reprise d'une lecture automatique du livre de 1868, à relire.
- [ ] **Glaire (CC BY-SA 4.0)** : compatibilité de la licence avec les conditions de l'App Store
      ([ADR 0011](decisions/0011-choix-de-la-bible-francaise.md), section 8).
- [ ] **Bases sous ODbL** : l'adresse donnée dans « Sources et licences » mène au dépôt public, branche `main`.
- [ ] **Poids** : la bibliothèque fait 145 Mo. L'App Store prévient au-delà de 200 Mo sur le réseau mobile (**supposé**, à vérifier).
- [ ] L'app essayée avec toute la bibliothèque, puis avec une bibliothèque vide.
- [ ] Conditions des numérisations du latin clarifiées (voir [sources-et-droits.md](sources-et-droits.md)).
- [ ] Statut du latin dans un dépôt public décidé par le propriétaire
      ([ADR 0006](decisions/0006-divinum-officium-reference-latine.md), « Note du 23 décembre 2026 »).
- [ ] Chaque texte français publié a une fiche complète et une relecture.
- [ ] `THIRD_PARTY_LICENSES.md` complet : contenus, polices, images, dépendances.
- [ ] Licences des dépendances contrôlées : pas de GPL ni d'AGPL (`verifier-droits`, automatique).
- [ ] Avis de licence complets des dépendances embarquées dans l'app (MIT et autres), par exemple dans un
      écran « Licences ».
- [ ] Contenu de la base publique trié : ni anglais, ni ordinaire de 1970 (voir l'ADR 0006).
- [ ] Permissions Android relues : `VIBRATE` pour le chapelet (rétablie en phase 6), `allowBackup` à `false`.
- [ ] Accord pour l'app et accord pour le dépôt public notés séparément, quand il y a un accord.

### Vie privée et dons

- [ ] Page de confidentialité relue par une personne compétente (voir [vie-privee.md](vie-privee.md)).
- [ ] **Avant tout build Android diffusé** : le module qui garde la clé du coffre (ADR 0013, lot C6). Sans lui, l'examen, le cahier et la date
      de confession restent en clair dans les préférences.
- [ ] **Coffre essayé sur de vrais téléphones** : iPhone avec et sans code, nouvel iPhone, effacement.
- [ ] **Chiffrement** : formalités d'export des stores (ADR 0013, section 11).
- [ ] **Avant tout build iOS** : sauvegarde iCloud réglée. La base des préférences est dans Documents, que cette
      sauvegarde copie (lu dans `expo-sqlite`, pas testé). L'exclure, ou changer « Tout reste sur ce téléphone. » sur iOS.
- [ ] **Avant de diffuser un build Android** : transfert direct essayé entre deux téléphones. `allowBackup` à `false` ne l'empêche pas
      sous Android 12 et suivants. Nos règles sont codées, pas essayées ([ADR 0013](decisions/0013-carnet-de-confession.md), lot T, essai E9).
- [ ] Carnet de confession : formalités du chiffrement (Apple, Google, ANSSI) réglées par le propriétaire, et essais de fin
      de phase passés ([ADR 0013](decisions/0013-carnet-de-confession.md), sections 10 et 11).
- [ ] Formulaires de confidentialité des stores remplis selon le comportement réel de l'app. **À vérifier** :
      noms et contenu actuels de ces formulaires chez Apple et Google.
- [ ] Dons : lien HelloAsso ouvert dans le navigateur, sans contrepartie. Aucune promesse de réduction
      d'impôt avant un rescrit fiscal favorable.
- [ ] Règles Apple et Google **en vigueur** relues (dons, doublons d'apps, confidentialité), au lieu de se
      fier à la mémoire.

### Qualité

- [ ] Ouverture à froid en moins de 2 s sur un Android modeste (mesure rapportée).
- [ ] Taille de l'app relevée. `apps/mobile/export-budget.json` compte ensemble la base et la bibliothèque : 164 Mo avec tous les
      textes, plafond 181 Mo (27 décembre 2026).
- [ ] Mode avion, très grand texte, lecteur d'écran, thèmes clair, sombre et « église ».
- [ ] Manifeste Android final relu, celui du build : permissions bloquées bien retirées, `allowBackup` à `false`,
      `dataExtractionRules` et `fullBackupContent` posés. Celui d'`expo prebuild` l'est déjà ; Gradle y ajoute ceux des bibliothèques.
- [ ] Bêta fermée : TestFlight et test interne Google, sur des appareils réels Android **et** iPhone.
- [ ] Tag de version et `CHANGELOG.md` à jour.

### Signature

- [ ] Clés de signature détenues par l'association, jamais dans le dépôt (`.gitignore` exclut `*.keystore`,
      `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`, `.env`).

## Ce que le propriétaire fait lui-même

Claude peut préparer des brouillons et des checklists, mais ne fait pas :

- la création de l'association, le compte bancaire, HelloAsso, la demande de rescrit fiscal ;
- les comptes Apple et Google, au nom de l'association, et l'acceptation de leurs conditions ;
- les courriers aux ayants droit ;
- le choix des relecteurs ;
- les mots de passe, clés et jetons ;
- la visibilité du dépôt GitHub, et les réglages de protection de `main` : protégée depuis le 23 décembre 2026, sans
  contrôle de CI obligatoire (possible : rendre « Qualité », « Contenu » et « Liturgie » obligatoires) ;
- la décision de publier ou de soumettre une version.
