# Réflexions sur le projet

État au 1er décembre 2026. Ce document n'est pas un avis juridique.

> Document d'origine, écrit avant le monorepo. Il était dans `socle-liturgique/REFLEXIONS.md`.
> Ses chemins (`donnees/`, `src/`) sont ceux du prototype. Emplacements actuels : voir
> [architecture.md](architecture.md) et [modele-de-donnees.md](modele-de-donnees.md).
> Le reste du texte est gardé tel quel.

Niveaux de certitude : **[vérifié]** lu ou mesuré pendant ce travail, **[mémoire]** non revérifié en ligne, **[déduit]** raisonnement à confirmer.

## 1. Le projet

Une app de prière selon les livres de 1962, **gratuite, open source, financée par les dons d'une association loi 1901**.

Fonctionnalités visées : messe du jour, office divin, chapelet, neuvaines, Angélus, confession, Bible latin-français, calendrier, carte des messes, rappels, chant grégorien, bibliothèque.

La référence observée, Iter Fidei, est gratuite avec abonnement (9,99 $/mois, 80 $/an, 129,99 $ en formule famille), sur iPhone et iPad, iOS 15 minimum **[vérifié]**. On peut reprendre des fonctionnalités, mais pas son nom, son logo, son design, ses textes rédigés, ses captures ni sa base de lieux. Apple peut refuser les copies (règle 4.1) **[mémoire]**.

## 2. Décisions

| Sujet | Décision | Raison |
|---|---|---|
| Plateformes | iOS et Android | Un seul code |
| Framework | Expo + TypeScript | Builds iOS depuis Windows, outils de chant en JavaScript |
| Backend et comptes | Aucun au départ | Données religieuses sensibles (RGPD, art. 9), coût, hors ligne |
| Contenu | SQLite embarqué | Hors ligne, recherche rapide |
| Référence | Latin de 1962 | Texte réellement prié |
| Français | Interchangeable, source affichée | Pas de traduction unique, droits variables |
| Dons | Lien HelloAsso externe, sans contrepartie | Règles des stores |
| Licence du code | MPL 2.0 | Ouverte et compatible avec l'App Store |

## 3. Stack

| Besoin | Choix |
|---|---|
| App | Expo (React Native), Expo Router, TypeScript |
| Textes et recherche | `expo-sqlite`, base préremplie, FTS5 créé par l'app |
| Calendrier 1962 | Module TypeScript pur, testé contre Divinum Officium |
| Affichage latin/français | FlashList, Cormorant et EB Garamond embarquées |
| Partitions | GABC converti en SVG à l'avance, `react-native-svg` |
| Audio | `expo-audio`, fichiers sur Cloudflare R2, à la demande |
| Carte | MapLibre, lieux dans SQLite, OpenFreeMap ou Protomaps sur R2 |
| Rappels | `expo-notifications` en local, file rechargée à chaque ouverture |
| Carnet de confession | Sur l'appareil, SQLCipher, clé dans `expo-secure-store` |
| Préférences | MMKV |
| Site et dons | Astro statique, HelloAsso ouvert dans le navigateur |
| Builds | EAS (offre gratuite) ou GitHub Actions |

Alternatives, notées sur 25 selon mon jugement pour ce projet : Expo 24, Flutter 22, Capacitor 21, PWA 19, Kotlin Multiplatform 17, natif 16, Tauri 2 16, Dioxus 12.

- **Flutter** reste le vrai second choix : meilleur rendu identique, mais web moins adapté et Mac cloud à configurer.
- **Rust** ne se justifie pas : l'app affiche du texte, et l'écosystème mobile est jeune.
- **RevenueCat et Supabase** sont écartés.

## 4. Association et dons [mémoire]

1. Créer l'association : 2 personnes, statuts, déclaration, publication au Journal officiel.
2. Ouvrir un compte bancaire, puis HelloAsso.
3. Mettre à son nom les comptes Apple et Google (D-U-N-S), le domaine, le dépôt et la marque.
4. Clarifier les droits sur le code, y compris ceux des contributeurs.
5. Demander l'exonération des 99 $/an d'Apple si l'association est éligible.

Points délicats :

- **Objet religieux :** le culte relève de la loi de 1905. L'objet doit refléter l'activité réelle.
- **Reçus fiscaux :** être une association loi 1901 ne suffit pas. Demander un **rescrit fiscal** avant d'en émettre.
- **Apple :** sans approbation comme organisme à but non lucratif, les dons se font hors de l'app. Même prudence chez Google.
- **Rémunération :** remboursement des frais justifiés possible ; payer un dirigeant est encadré.
- **Licence :** éviter GPL/AGPL avec des contributeurs externes. Une licence ouverte autorise aussi une reprise payante.

Ordre conseillé : développer, créer l'association avant les comptes de stores, HelloAsso à la sortie, reçus seulement après un rescrit favorable.

## 5. Textes latins

Source : [Divinum Officium](https://github.com/DivinumOfficium/divinum-officium), licence MIT **[vérifié]**.

« Exact » veut dire ici **fidèle à Divinum Officium**, pas encore au livre imprimé. Il reste à comparer avec un missel et un bréviaire de 1962, puis à faire relire. Les propres diocésains et d'ordres sont un sujet à part.

Deux psautiers : Vulgate par défaut, Pie XII en option.

Partitions : [GregoBase](https://gregobase.selapa.net/?page_id=2) publie ses transcriptions en CC0 ; les scans et certaines sources ne sont pas forcément couverts **[vérifié]**.

## 6. Textes français

### Couverture dans Divinum Officium [vérifié]

| Contenu | Sections en français |
|---|---|
| Messe, propre du temps | 99,7 % (1517/1522) |
| Messe, fêtes du calendrier 1960 | 99,4 % (1084/1090) |
| Office, fêtes du calendrier 1960 | 97,6 % (2519/2582) |
| Office, propre du temps | 93,7 % (3110/3318) |
| Office, communs | 81,4 % (759/932) |
| Office, psautier | 74,4 % (466/626) |
| Messe, communs | 10 sur 22 |
| Martyrologe | 367 fichiers sur 367 |

Le script compte la présence des sections, pas leur qualité. Les communs et le psautier sont probablement sous-estimés, car d'autres rites y sont mêlés **[déduit]**.

### Contraintes de droits

La licence MIT du dépôt ne suffit pas : ses crédits citent des sources différentes. En France, la durée est de 70 ans après la mort de l'auteur (CPI, L123-1), ou 70 ans après publication pour une œuvre collective (L123-3) **[vérifié]**.

| Texte | Sert à | Situation | Verdict |
|---|---|---|---|
| Fillion (m. 1927) | Bible | Retouche de Sacy (m. 1684), selon sa préface **[vérifié]** | Libre a priori |
| Fillion, *Nouveau psautier*, 1917 | Psaumes de l'office | Très proche de Sacy, modifiée | Libre a priori |
| Glaire (m. 1879) | Bible | Notes de Vigouroux à exclure | Libre a priori |
| Guéranger (m. 1875) et Fromage (m. 1916) | Propres, hymnes | Date de Fromage : une seule source, un blog ; autres continuateurs non vérifiés | Libre a priori, à contrôler |
| Van Caloen (m. 1932), *Missel des fidèles*, 1882 | Propres | Compile aussi Guéranger et Carrières ; ordinaire non littéral | Libre a priori, à contrôler |
| Crampon (m. 1894) | Nouveau Testament | Révisions 1904, 1923, 1939 et passage au « vous » à attribuer | À clarifier |
| Labergerie 1934 | Office | Hugueny (m. 1942), collaborateur principal l'abbé Obert, décès inconnu ; psaumes selon l'hébreu | En attente |
| Labergerie 1956 | Office | Libre le 1er janvier 2027 **si** œuvre collective ; aucune numérisation trouvée | En attente |
| Sancta Missa | Ordinaire | Conditions non vérifiées | À remplacer |
| Introibo.fr | Hymnes | Aucune licence trouvée, site réduit à un répertoire | À remplacer |
| Martyrologe français | Martyrologe | Source non identifiée | Ne pas publier |
| Barroux | Propres | « l'œuvre et la propriété » de l'abbaye, selon les crédits **[vérifié]** | Accord écrit |
| Dom Lefebvre (m. 1966) | Missel | Protégé jusqu'à fin 2036 s'il est l'auteur **[déduit]** | À étudier |
| Feder | Missel | À traiter comme protégé **[mémoire]** | Accord nécessaire |
| AELF | Lectures entendues à la messe | Protégé, lectionnaire actuel **[mémoire]** | Option plus tard |
| Nouvelle traduction | Trous, fêtes récentes | Depuis le latin, sans paraphraser, puis relue | Contrôle maximal |

Les lectures de l'app peuvent donc différer de celles entendues en paroisse. Enfin, une numérisation peut avoir ses propres conditions même si le texte est libre.

### Numérisations repérées (aucune intégrée)

| Texte | Lien | Remarque |
|---|---|---|
| Fillion | <https://github.com/janvier-s/bible-fillion> | Structuré, CC0 ; ePub d'origine non précisé |
| Glaire | <https://fr.wikisource.org/wiki/La_sainte_Bible_selon_la_Vulgate_(J.-B._Glaire)> | Presque tout relu, CC BY-SA 4.0 |
| Glaire, XML | <https://github.com/MarjorieBurghart/VulgateGlaire> | Annoncé du domaine public, sans fichier de licence |
| Psautier de 1917 | <https://archive.org/details/lenouveaupsautie00gl> | OCR |
| Guéranger | archive.org, `lanneliturgiqu01gu` à `lanneliturgiqu15gu` | OCR, colonnes mêlées ; seul le volume 14 a été ouvert |
| Van Caloen | <https://archive.org/details/missel-des-fideles-2> | OCR moyen |
| Labergerie 1934 | <https://archive.org/details/le-breviaire-romain-000001439> | Liberius.net, autre copie, interdit la vente |

Gallica a refusé l'accès automatique : à consulter à la main.

### Combinaison recommandée

- **Lectures :** Fillion, contrôlé avec Glaire. Placement par les références du missel ; coupures et formules à vérifier.
- **Psaumes :** Fillion 1917.
- **Oraisons et chants :** Guéranger/Fromage et Van Caloen, relus face au latin.
- **Ordinaire :** nouvelle traduction relue.
- **Office restant :** Labergerie 1934 si Obert est clarifié, sinon nouvelle traduction.
- **Fêtes récentes :** nouvelle traduction, ou Barroux avec son accord.

## 7. Ce qui est construit

Voir le [README](../README.md) pour l'usage.

- `donnees/public.sqlite` : 36 982 textes latins, 280 jours de fêtes fixes de 1960. Éditions latines à contrôler avant publication.
- `donnees/prive.sqlite` : la même chose plus 19 891 textes français. **Ne pas diffuser.**
- Un test vérifie qu'aucun texte aux droits non clarifiés n'entre dans la base publique.

Comparaison avec le moteur Perl de Divinum Officium, sur les propres et communs, aux espaces près **[vérifié]** :

- 31 366 sections identiques sur 31 374 comparables ;
- 8 différences : 6 dans des propres locaux, 2 de mise en forme ;
- 144 sections non comparées, car elles dépendent du jour ;
- 79 sections écartées (renvois non résolus par le moteur dans le test) ;
- 21 renvois introuvables, aucun dans les fichiers du calendrier de 1960 selon les tests ;
- 6 tests réussis sur 6.

**Non comparés :** psautier, martyrologe, ordinaire, français.

## 8. Risques

| Risque | Réponse |
|---|---|
| Droits du français | Statut par source, filtre automatique, deux bases |
| Erreur de calendrier | Tests jour par jour sur plusieurs années contre Divinum Officium |
| Erreur dans un texte | Relecture, bouton « Signaler une erreur » |
| Limite de 64 notifications iOS **[mémoire]** | File rechargée, rappels prioritaires d'abord |
| Horaires de messe périmés | Collecte légale, date de vérification affichée, contributions |
| OCR de mauvaise qualité | Relecture face au latin, jamais de publication automatique |
| Dons faibles | Coûts fixes réduits : domaine et comptes de stores |

## 9. Suite proposée

1. **Moteur du calendrier :** Pâques, temps, préséances, commémoraisons, transferts. Aucun téléchargement nécessaire.
2. **Messe du jour en latin**, de bout en bout.
3. **Lectures et psaumes français** (Fillion), quand le téléchargement sera décidé.
4. **Office**, puis chapelet, neuvaines et rappels.
5. **Oraisons françaises** et relecture.
6. **Carte, audio, site et dons.**

## 10. Questions ouvertes

- Quel missel et quel bréviaire servent de référence pour le contrôle du latin ?
- Qui relit les textes (prêtre, latiniste) ?
- Écrit-on à l'abbaye du Barroux ?
- Quand l'abbé Obert est-il mort, et Labergerie 1934 est-il une œuvre collective ?
- D'où vient la traduction française du martyrologe ?
- Quels propres diocésains inclure ?
- Quel nom pour l'app et l'association ?
- D'où viendront les lieux et horaires de messe, et les enregistrements audio ?
