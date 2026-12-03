# Publication

État : **rien n'est publié, aucun build n'existe.** Le dépôt reste privé jusqu'à la validation des droits
du contenu par le propriétaire. Rien n'est publié ni soumis sans son accord explicite.

## Builds

| Étape | Outil | État |
|---|---|---|
| App vide, phase 0 | Expo Go (SDK 58) : `npm run android -w @vigilia/mobile` | **À vérifier** : pas encore ouverte. L'AVD `Pixel_9` démarre, mais Expo Go n'y est pas installé (téléchargement à faire avec l'accord du propriétaire). Bundle Android produit par `npx expo export --platform android` |
| Build de développement | `expo-dev-client`, par EAS Build ou `npx expo run:android` | À venir, dès qu'un module natif absent d'Expo Go arrive |
| Android local | Gradle, avec `JAVA_HOME` sur un JDK 17 ou plus | Sur la machine actuelle, `java` du PATH est une 1.8 : `JAVA_HOME` doit pointer vers un JDK récent |
| iOS | EAS Build, dans le cloud (pas de Mac) | Demande un compte Apple Developer. **iOS n'est pas testé** |
| Site | Astro, statique | Phase 11 |

## Checklist avant publication

### Identité

- [ ] Nom définitif de l'app et de l'association (« Vigilia » est provisoire, disponibilité non vérifiée).
- [ ] Identifiants `org.vigilia.app` (iOS et Android) confirmés : ils ne changent plus après la première publication.
- [ ] Images du modèle Expo (logo d'Expo) remplacées par une identité originale.
- [ ] Captures et fiches des stores originales.

### Droits

- [ ] `npm run verifier-droits` vert, en local et en CI.
- [ ] Conditions des numérisations du latin clarifiées (voir [sources-et-droits.md](sources-et-droits.md)).
- [ ] Chaque texte français publié a une fiche complète et une relecture.
- [ ] `THIRD_PARTY_LICENSES.md` complet : contenus, polices, images, dépendances.
- [ ] Licences des dépendances contrôlées : pas de GPL ni d'AGPL (`verifier-droits`, automatique).
- [ ] Avis de licence complets des dépendances embarquées dans l'app (MIT et autres), par exemple dans un
      écran « Licences ».
- [ ] Contenu de la base publique trié : ni anglais, ni ordinaire de 1970 (voir l'ADR 0006).
- [ ] Permissions Android relues : `VIBRATE` rétablie si le chapelet vibre (phase 6), `allowBackup` à `false`.
- [ ] Accord pour l'app et accord pour le dépôt public notés séparément, quand il y a un accord.

### Vie privée et dons

- [ ] Page de confidentialité relue par une personne compétente (voir [vie-privee.md](vie-privee.md)).
- [ ] Formulaires de confidentialité des stores remplis selon le comportement réel de l'app. **À vérifier** :
      noms et contenu actuels de ces formulaires chez Apple et Google.
- [ ] Dons : lien HelloAsso ouvert dans le navigateur, sans contrepartie. Aucune promesse de réduction
      d'impôt avant un rescrit fiscal favorable.
- [ ] Règles Apple et Google **en vigueur** relues (dons, doublons d'apps, confidentialité), au lieu de se
      fier à la mémoire.

### Qualité

- [ ] Ouverture à froid en moins de 2 s sur un Android modeste (mesure rapportée).
- [ ] Taille de l'app relevée.
- [ ] Mode avion, très grand texte, lecteur d'écran, thèmes clair, sombre et « église ».
- [ ] Manifeste Android final relu : permissions bloquées bien retirées.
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
- le passage du dépôt GitHub en public, et les réglages de protection de `main`
  (par exemple : vérifications « Qualité » et « Contenu » obligatoires) ;
- la décision de publier ou de soumettre une version.
