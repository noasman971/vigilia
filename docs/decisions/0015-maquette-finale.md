# 0015. Maquette finale

- Date : 2026-12-27
- Statut : décidé par Nadleycode sur sa branche ; remplacé en partie par l'ADR [0016](0016-le-melange-des-deux-versions.md), le choix du propriétaire
- Phase : 3, 5, 6, 8 et 10 ; touche tous les écrans
- Liens : ADR [0014](0014-design-de-la-maquette-d.md) (remplacée ici), [0012](0012-devotions-et-rappels.md),
  [0011](0011-choix-de-la-bible-francaise.md)

## Principe

**Décidé par Nadleycode, le 27 décembre 2026** : cette maquette est le seul dessin de l'app. Elle remplace la maquette D de
l'ADR 0014.

- **Le dessin ne dépend pas des textes.** L'app dessine les mêmes écrans avec ou sans la bibliothèque.
- **Un texte absent laisse la place au texte public**, latin compris. Sans texte public, son élément se masque, sans laisser de
  trou, et la recherche ne propose pas un écran qui n'aurait rien à montrer.
- **Rien ne dit « ce texte manque dans cette version »**, sauf là où la personne attend un texte précis : une prière que la base
  de contenu n'a pas, un passage de la messe.

Comment : `apps/mobile/src/companion/` rend toujours de quoi dessiner. `public-devotions.ts` donne quinze prières latines de la
base de contenu, `public-rosaries.ts` les chapelets, `mass-words.ts` des mots vides. Aucun écran ne choisit entre deux dessins.
`apps/mobile/test-ui/without-texts.test.tsx` ouvre chaque écran d'une app construite sans aucun texte.

## Ce qui change

| Sujet                   | Choix                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Messe                   | Français, gestes, attitudes et notes à côté du latin ; messe basse ou chantée                                                     |
| Écrans nouveaux         | Lectio divina, examen, confession, cahier, églises et leur carte, saints, livres, quatre chapelets, « Chercher » dans toute l'app |
| Bible                   | Commentaires, introductions et leurs notes, partage en image                                                                      |
| Calendrier de l'accueil | Le jour choisi vaut pour tout l'accueil et pour la messe                                                                          |
| Réglage « Lettre »      | Garamond, Cormorant ou Simple (Noto Sans 400), mesurées comme EB Garamond                                                         |
| Mouvements              | Les pages glissent, les blocs d'un onglet montent l'un après l'autre. « Réduire les animations » les coupe                        |
| Carte des églises       | Dessinée par l'app (`react-native-svg`), sans réseau et sans dépendance de plus                                                   |

**Note du 28 décembre 2026** ([ADR 0016](0016-le-melange-des-deux-versions.md)) : le réglage « Lettre » n'existe plus, EB Garamond est la
seule police de lecture. La carte des églises ne se montre que si la bibliothèque a son fond ; elle ne l'a pas aujourd'hui.

## Ce que l'ancien dessin avait, et où cela se trouve

| Avant | Maintenant |
| --- | --- |
| « Source » après chaque partie de la messe et de l'office | Garder le doigt sur le titre de la partie ; au lecteur d'écran, l'action « Voir la source » |
| Recherche dans le latin de la messe | Dans « Chercher », sous les noms trouvés |
| Mystères lumineux | « Chapelets », une ligne à part ; l'app ne les propose jamais d'elle-même |
| Forme simplifiée ou complète du chapelet | Réglages, « Chapelet », si les documents du chapelet sont là |
| Prières après la messe basse, repliées | À leur place, dépliées ; un réglage les masque |
| Interligne dans la feuille « Aa » de la messe | Réglages |
| Clair ou sombre, comme le téléphone | Réglages, « Confort » |
| Plusieurs messes un même jour, à l'évangile | Un choix en haut de la page, ces jours-là |

Ce qui n'a pas de place dans la maquette, et n'est plus dans l'app : le cœur d'une heure de l'office (les heures déjà gardées restent
dans Moi), « Heure suivante » au bout d'une heure (la grille des huit heures y mène), les gravures dans le texte d'une heure,
« Recommencer » et le saut à un mystère pendant un chapelet (un mystère s'ouvre par « Chapelets »).

**Note du 28 décembre 2026** ([ADR 0016](0016-le-melange-des-deux-versions.md)) : les mystères lumineux ont un réglage, éteint au départ ;
éteint, l'app n'en parle pas. L'interligne est de nouveau dans la feuille des réglages de lecture, à la messe aussi. « Clair ou
sombre, comme le téléphone » est en haut des Réglages. Les gravures sont revenues dans les heures ; le cœur, non.

## À décider par le propriétaire

- **Lettrines** : la maquette les veut en Cormorant, l'ADR 0014 en EB Garamond. Une ligne change tout : `FONT.capital`, puis
  `CAPITAL_FILE` dans `scripts/build-font-metrics.mjs`. **Tranché le 28 décembre 2026** : EB Garamond, lettrines comprises
  ([ADR 0016](0016-le-melange-des-deux-versions.md)).
- **Poids** : les gravures de Doré ajoutent environ 11,5 Mo, les polices 1,5 Mo.
- **Trois dépendances**, voulues par Nadleycode pour finir la maquette, dans un commit à part : `expo-clipboard` (« Copier »),
  `expo-location` (« Autour de moi »), `expo-notifications` (« Rappel de confession »). Toutes sous licence MIT. Pour les
  refuser, laisser ce commit.
- **Firebase** (ADR 0012, point 12) : `expo-notifications` le met dans l'app Android, dont une part sous une licence qui n'est pas
  libre. À trancher avant toute diffusion. En attendant, `app.json` bloque ses permissions, `plugins/with-firebase-off.js`
  l'empêche de démarrer seul, et `reminders/notification-port.ts` ne charge pas l'écoute des notifications à distance. **Pas
  mesuré** : aucun build Android n'a été fait, ni aucune capture du réseau.

## Rappel de confession

- Rythmes : une, deux ou quatre semaines, premier vendredi, premier samedi. « Chaque mois » vaut quatre semaines, pour garder le
  jour choisi.
- L'app confie 26 rappels datés au téléphone, et les refait à chaque ouverture. Restée fermée plus longtemps (six mois au
  rythme d'une semaine), elle se tait.
- L'église nommée est celle qui confesse le plus près **à l'heure du rappel**, d'après la bibliothèque. Un horaire peut avoir changé.
- Écart avec l'ADR 0012, qui voulait un libellé sans nom de prière : le rappel dit « Le moment de se confesser ». La personne le
  lit avant, dans l'écran. **Depuis le 28 décembre 2026**, il est discret au départ, et ne le dit que si la personne choisit
  « Précis » ([ADR 0012](0012-devotions-et-rappels.md), point 15).
- `ReminderKeeper` est monté dans toute l'app : sans rappel allumé, il ne fait que contrôler qu'il n'en reste aucun.

## Textes

**Décidé par Nadleycode, le 27 décembre 2026** : tous les textes de la maquette sont dans l'app. Ceux dont la fiche le permet sont
dans le dépôt public, `content/bibliotheque/`, un dossier par source ; les autres restent dans `content/private/bibliotheque/`.

- **Changement de règle.** Jusqu'ici, seuls `libre` et `licence_ouverte` entraient dans l'app, et rien sous `content/` hors des fiches
  n'était versionné. La bibliothèque admet aussi `autorisation_accordee` (le titulaire a dit oui) et `retenu_par_nadleycode` (gardé,
  avec ce qui reste à prouver). La base de la messe et de l'office, les images et les polices gardent l'ancienne règle.
- **Deux statuts par fiche.** `rightsStatus` : l'app. `repositoryRightsStatus` : le dépôt public. `verifier-droits` lit les deux.
- **Retirer une source** : changer `rightsStatus`, relancer `npm run contenu:bibliotheque`. L'app garde son dessin. Testé avec
  quatre vraies sources (`packages/content-builder/test-content/library-assembly.test.ts`).
- **Écarté** : une fiche unique « maquette », qui aurait mêlé des droits différents ; et des bases SQLite dans Git, illisibles dans une
  relecture.
- **Poids** : environ 82 Mo de JSON dans le dépôt, 25 Mo compressés ; 145 Mo dans l'app.
- **Constaté en rangeant** : le français des 17 messes du jour vient du même missel que le reste de la messe, pas d'une traduction
  neuve. Il reste hors du dépôt.

## Examen, cahier et date de confession : le coffre chiffré

**Décidé par Nadleycode, le 27 décembre 2026** : ces trois données vont dans le coffre de l'ADR 0013 (noasman971/vigilia#25), et les
écrans ne changent pas. Le reste de `Diary` (lectio, commentateur, lieu, rappel) reste dans les préférences.

- **Le coffre accepte un contenu** (`VaultContent`) : la page de notes de l'ADR 0013, ou l'examen et le cahier
  (`companion/diary-secrets.ts`). Chiffre, clé, base et enveloppe sont ceux de l'ADR 0013, sans changement.
- **Les écrans n'attendent pas** : `companion/diary-store.ts` garde l'état, et le coffre suit. Un changement refusé se dit en bas de
  l'écran ; il se réessaie au changement suivant et au retour de l'app.
- **Déplacement** : l'app copie dans le coffre ce qui était en clair, relit le coffre, compare, puis seulement ôte l'ancienne copie. À
  chaque échec, l'ancienne copie reste. Si une ancienne version de l'app écrit encore en clair, les deux se réunissent.
- **Effacement** (ADR 0013, section 9) : la clé, les fichiers, puis les préférences. « Effacer mes données » dit ce qui a eu lieu.
- **Pas de verrou** : l'ADR 0013 en propose un, avec une fermeture après dix minutes. Il demanderait des écrans nouveaux. Qui ouvre le
  téléphone ouvre donc le cahier, comme avant.
- **Le code du téléphone** se devine par un essai d'écriture dans le trousseau, sans `expo-local-authentication`.
- **Clé perdue** : ôter le code de l'iPhone la détruit, et elle ne passe pas à un nouvel iPhone. L'app le dit, et propose de repartir de
  zéro.
- **Build Android** : `expo-secure-store` y est exclu (ADR 0013, section 6), et le module qui gardera la clé n'existe pas. Tout y reste
  en clair dans les préférences, comme avant. À finir avant Google Play. Expo Go sur Android a le coffre.

## Bibles

La bibliothèque a cinq Bibles : Fillion, Vulgate, Tours (1866), Crampon (1894) et Glaire (1905). Cette Bible Crampon n'est pas
la Néo-Crampon Libre de l'ADR 0011 : elle suit les numéros de la Vulgate, et porte l'identifiant `crampon-1894`. Celle de Glaire
vient de Wikisource, sous CC BY-SA 4.0 : la mention part avec chaque verset copié ou envoyé, en texte et en image.
