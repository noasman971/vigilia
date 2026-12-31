# Publication

État : **aucune app n'est publiée, aucun build n'existe.** Le dépôt GitHub est public depuis le 18 décembre 2026 ; le
propriétaire a décidé des droits du latin le 28 décembre 2026 ([ADR 0006](decisions/0006-divinum-officium-reference-latine.md)).
Rien n'est publié ni soumis sans l'accord explicite du propriétaire.

## Builds

| Étape | Outil | État |
|---|---|---|
| Développement | Expo Go (SDK 58) : `npm run android -w @vigilia/mobile` | **Vérifié le 3 décembre 2026**, avec l'app vide de la phase 0 : ouverte dans Expo Go 58.0.6 sur l'AVD `Pixel_9` (Android 16). Bundle Android produit par `npx expo export --platform android`. L'app de la phase 3 : [README de l'app](../apps/mobile/README.md) |
| Build de développement | `expo-dev-client`, par EAS Build ou `npx expo run:android` | À venir : `modules/device-guard` est absent d'Expo Go. En attendant, Gradle (ligne suivante) |
| Android local | Gradle, avec `JAVA_HOME` sur un JDK 17 ou plus | **Fait le 29 décembre 2026** sur un Mac M1, « debug » et « release », pour l'émulateur ; signé par la clé d'essai, donc pas pour un store ([README de l'app](../apps/mobile/README.md)). Sur le poste Windows, `java` du PATH est une 1.8 : `JAVA_HOME` doit pointer vers un JDK récent |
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
      Depuis `apps/mobile`, `node scripts/measure-export.mjs dist --check` ouvre chaque base de l'export et refuse toute base qui
      n'est pas publique. Le lancer après chaque export fait à la main.
- [ ] **Bibliothèque publique relue** : elle n'a que les sources `libre` et `licence_ouverte`. Pour en ajouter une, prouver ce que
      dit le champ `toProve` de sa fiche, puis changer son statut. Liste : [sources-et-droits.md](sources-et-droits.md), « La
      bibliothèque ». Accords écrits à demander :
  - La Porte Latine, pour la Bible de Tours. Pour Fillion et Crampon 1894, relire les mentions légales de Scriptura juste avant la
    diffusion : elles demandent de le citer avec l'édition ;
  - l'abbaye du Barroux et son éditeur, pour leur français de la messe. Sans eux, l'app garde celui de 1882, de 1905 et de 1913.
- [ ] **Français de la messe** (1882, 1905 et, pour le canon, 1913) relu par une personne, livre en main : copie de Claude, fautes d'impression gardées.
- [ ] **Origine inconnue**, à établir : les passages et méditations des mystères, la Vulgate, l'annuaire d'Ember, les villes de France.
- [ ] **Textes écrits ou traduits par Claude** relus par un prêtre : prières, saints, jours, chapelets, examen.
- [ ] **Chaîne d'or** de saint Matthieu, saint Luc et saint Jean : reprise d'une lecture automatique du livre de 1868, à relire ;
      d'abord les mots rétablis avec la version de Charles Duyck.
- [ ] **Glaire (CC BY-SA 4.0)** : compatibilité de la licence avec les conditions de l'App Store
      ([ADR 0011](decisions/0011-choix-de-la-bible-francaise.md), section 8).
- [ ] **Bases sous ODbL** : pouvoir envoyer la base dérivée à qui la demande par une « issue », comme le dit « Sources et licences ».
- [ ] **Poids** : la bibliothèque publique fait 29 Mo le 28 décembre 2026, sans le fond de carte (45 Mo). L'App Store prévient au-delà de 200 Mo sur le réseau mobile (**supposé**, à vérifier).
- [ ] L'app essayée avec toute la bibliothèque, puis avec une bibliothèque vide.
- [x] Conditions des numérisations du latin : les réponses publiques de Divinum Officium suffisent au propriétaire (28 décembre 2026,
      [ADR 0006](decisions/0006-divinum-officium-reference-latine.md)). Aucun courrier.
- [x] Statut du latin dans un dépôt public : `licence_ouverte`, décidé le même jour.
- [ ] **L'app est gratuite**, sans achat ni publicité : la numérisation de 1888 est annoncée pour un usage non commercial.
- [ ] Fidélité du latin au livre imprimé de 1962 contrôlée ([fidelite.md](fidelite.md)).
- [ ] Chaque texte français publié a une fiche complète et une relecture.
- [ ] `THIRD_PARTY_LICENSES.md` complet : contenus, polices, images, dépendances.
- [ ] Licences des dépendances contrôlées : pas de GPL ni d'AGPL (`verifier-droits`, automatique).
- [ ] Avis de licence complets des dépendances embarquées dans l'app (MIT et autres), par exemple dans un
      écran « Licences ».
- [ ] Contenu de la base publique trié : ni anglais, ni ordinaire de 1970 (voir l'ADR 0006).
- [ ] Permissions Android relues : `VIBRATE` pour le chapelet (rétablie en phase 6), position pour « Où se confesser » et
      pour trouver le diocèse à l'ouverture d'une messe, notifications pour le rappel de confession, `allowBackup` à `false`.
- [ ] Accord pour l'app et accord pour le dépôt public notés séparément, quand il y a un accord.

### Vie privée et dons

- [ ] Page de confidentialité relue par une personne compétente (voir [vie-privee.md](vie-privee.md)).
- [x] **Module qui garde la clé du coffre sur Android** (ADR 0013, lot C6, `device-guard`) : compilé, et essayé à l'émulateur sous Android 16
      et 11, le 29 décembre 2026 ; manifeste identique avant et après, sans permission de plus. Sans lui, l'examen, le cahier et la date de
      confession restent en clair dans les préférences. La CI ne le compile pas : refaire les essais de l'« État des lots » de l'ADR 0013 quand
      il change, et à chaque montée du SDK.
- [ ] **Coffre essayé sur de vrais téléphones** : iPhone avec et sans code, nouvel iPhone, effacement ; et, avant tout build Android diffusé,
      les huit essais de l'ADR 0013 sur au moins un vrai téléphone Android.
- [ ] **Horaires des paroisses** : l'app lit un fichier sur GitHub, qui voit l'adresse IP. À dire aux mêmes endroits que Confessio.
- [ ] **Horaires de Confessio** : l'app appelle `confessio.fr`, qui voit l'adresse IP. À dire dans la page de confidentialité et dans les
      formulaires des stores.
- [ ] **Firebase**, venu avec `expo-notifications` : capture du réseau faite, choix confirmé par le propriétaire
      ([ADR 0012](decisions/0012-devotions-et-rappels.md), point 12).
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
- [ ] Taille de l'app relevée. Plafond des bases : 99,5 Mo dans `apps/mobile/export-budget.json`, pour 90,4 Mo mesurés le 29 décembre
      2026 (textes et bibliothèque publique) ; les Bibles Fillion et Crampon en font 42. À relever si le fond de carte entre. Code et autres actifs : à remesurer sur un export.
      La bibliothèque privée, avec tous les textes, fait 102 Mo le même jour.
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
- la visibilité du dépôt GitHub, et les réglages de protection de `main` : protégée depuis le 23 décembre 2026, avec les trois
  contrôles de CI obligatoires (« Qualité », « Contenu » et « Liturgie ») ;
- la décision de publier ou de soumettre une version.
