# 0013. Carnet de confession

- Date : 2026-12-25
- Statut : **proposé**. Aucun code n'est écrit. Les points de la section 13 attendent le propriétaire.
- Phase : 8, « Bible, confession et bibliothèque » (spécification, sections 1, 6 et 7)
- Liens : ADR [0002](0002-sans-backend-ni-compte.md), [0004](0004-licence-mpl-2-0.md),
  [0009](0009-architecture-de-l-app.md), [0012](0012-devotions-et-rappels.md) ; [vie-privee.md](../vie-privee.md),
  [parcours-utilisateur.md](../parcours-utilisateur.md), [design-system.md](../design-system.md),
  [publication.md](../publication.md)

Marques : **vérifié**, lu le 25 décembre 2026 dans le code publié ou une documentation officielle (section 15) ;
**supposé** ; **pas testé**. Rien n'a été essayé, ni à l'émulateur ni sur un téléphone.

## 1. En bref

- Le carnet est un aide-mémoire qui sert une fois. Il garde des notes, rien d'autre, et propose de tout effacer dès que la
  confession est faite.
- Il vit dans une base à part, chiffrée. La clé est dans le stockage sûr du téléphone et n'en sort pas. **Sans la clé, les
  notes sont perdues pour tout le monde, nous compris.** L'app le dit avant la première note.
- Un verrou s'ajoute, facultatif : celui du téléphone (empreinte, visage ou code).
- Le propriétaire a retenu SQLCipher le 3 décembre 2026. Des faits relevés depuis font recommander une autre voie, le
  chiffrement du téléphone lui-même. **Sa décision tient tant qu'il n'en change pas** (section 5, point 1).
- L'examen de conscience et le déroulement sont des contenus doctrinaux : absents, et dits absents, tant que le propriétaire
  n'a pas donné une source relue par un prêtre.

## 2. Ce qui est déjà décidé

| Décision | Source |
|---|---|
| Sur l'appareil seulement ; base chiffrée séparée ; clé dans le stockage sûr ; verrou biométrique facultatif ; contenu masqué dans l'aperçu des apps ; hors des sauvegardes en ligne ; effacement total en un geste | Spécification, section 1 |
| Préparation, examen relu par un prêtre, carnet privé, déroulement | Spécification, section 6 |
| Sauvegarde locale : sans le carnet par défaut | Spécification, section 6 ; ADR 0012, section 7 |
| Phase finie quand les données sont illisibles hors de l'app et l'effacement total testé | Spécification, section 7 |
| Rester sur Expo Go jusque-là ; SQLCipher en phase 8 | Propriétaire, 3 décembre 2026 (ADR 0009) |

## 3. Ce que le carnet garde

| Donnée | Gardée ? | Où | Disparaît |
|---|---|---|---|
| Notes écrites par la personne, dans son ordre | Oui | Base chiffrée | Quand elle les efface, ou avec le carnet |
| Jour de la dernière écriture | Oui : il sert à demander si de vieilles notes sont encore utiles | Base chiffrée | Avec les notes |
| Jour de la dernière confession | Non au départ ; seulement si elle le demande (point 5) | Base chiffrée | À la main, ou avec le carnet |
| Verrou allumé ou éteint | Oui | Stockage sûr, à côté de la clé | Avec le carnet |
| Effacement commencé, pas fini | Le temps de finir | Base des préférences | À la fin de l'effacement |

**Jamais gardé, ni en clair ni chiffré** : nombre de confessions, historique, statistiques, nom du confesseur, lieu,
questions de l'examen lues ou touchées, avancement dans l'examen, recherche, brouillon effacé.

**Ce qui se voit quand même.** Un fichier existe dès la première note. Qui lit les fichiers du téléphone sait donc que le
carnet a servi, pas ce qu'il dit. Rien n'est créé avant la première note : ouvrir l'écran ne laisse pas de trace.

### Après la confession

1. À la fin du déroulement, ou depuis le carnet : « Ma confession est faite ». L'app demande : « Effacer mes notes », ou
   « Garder pour l'instant ». Rien ne s'efface sans ce geste (point 4).
2. « Effacer mes notes » suit le même chemin que l'effacement total (section 9) : la clé est détruite, pas seulement le
   texte. Une ancienne copie du fichier ne s'ouvrirait plus.
3. Si la personne garde le jour de sa dernière confession, une **nouvelle** clé et une base neuve reçoivent ce jour seul.
4. Notes gardées : après trente jours sans écriture, le carnet demande une fois, à son ouverture, si elles sont encore utiles
   (point 6). Jamais de rappel, jamais de notification.

L'app ne félicite pas, ne compte pas, ne dit rien de la confession elle-même.

## 4. Menaces

**Protégé** : la menace n'atteint pas les notes. **Réduit** : elle les atteint plus difficilement. **Pas protégé** : l'app n'y
peut rien, et le dit.

| N° | Menace | Ce que fait Vigilia | Verdict |
|---|---|---|---|
| 1 | Téléphone perdu ou volé, verrouillé | Notes chiffrées, clé gardée par le système. Sur iOS, la clé ne se lit que téléphone déverrouillé (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). Sur Android, le stockage sûr ne pose pas cette condition (vérifié) ; le chiffrement du téléphone reste devant | Protégé, autant que le code du téléphone est bon |
| 2 | Téléphone volé ou prêté, **déverrouillé** | Verrou du carnet ; il se referme dès qu'on quitte l'app | Protégé si le verrou est allumé et si l'autre ignore le code du téléphone |
| 3 | Téléphone sans aucun code | L'app le dit à l'ouverture du carnet. Elle ne refuse pas | **Pas protégé** |
| 4 | Proche qui connaît le code du téléphone | Le verrou accepte ce code | **Pas protégé** avec le verrou recommandé ; voir point 2 |
| 5 | Proche qui ouvre l'app | Rien sur Aujourd'hui. « Confession » figure dans Prières pour tout le monde. Avant l'ouverture, l'écran ne dit pas s'il y a des notes | Protégé si le verrou est allumé |
| 6 | Capture d'écran, enregistrement, diffusion sur un autre écran | Android : fenêtre marquée `FLAG_SECURE` pendant le carnet. iOS : l'aperçu est caché, la capture reste possible | Android : protégé. iOS : **pas protégé** |
| 7 | Aperçu des apps récentes | Android : `FLAG_SECURE`. iOS : un cache opaque posé par le système d'événements natif, avant l'image que prend iOS | Protégé (**pas testé**) |
| 8 | Quelqu'un qui regarde, ou photographie l'écran | Rien | **Pas protégé** |
| 9 | Sauvegarde Android en ligne | `allowBackup` à `false`, déjà posé | Protégé |
| 10 | Transfert direct vers un autre téléphone Android | `allowBackup="false"` **ne l'empêche pas** chez certains fabricants, Android 12 et suivants (vérifié). Il faut des règles `dataExtractionRules`. Celles d'`expo-secure-store` n'emportent que les préférences natives, sans son propre fichier (vérifié) : la base du carnet reste | Protégé, à prouver (essai E9) |
| 11 | Sauvegarde iCloud, ou sur un ordinateur | Fichier marqué « à exclure ». Apple dit que cette marque guide le système et ne garantit rien (vérifié). Donc la clé, elle, ne part pas (`THIS_DEVICE_ONLY`) : un fichier copié reste illisible | Protégé par la clé, réduit pour le fichier |
| 12 | Restauration sur un autre appareil | La clé n'y est pas. Le carnet s'annonce illisible (section 6) | Protégé ; les notes sont perdues |
| 13 | Clavier qui apprend les mots | Correction, suggestions et remplissage automatique coupés. Sur Android, `IME_FLAG_NO_PERSONALIZED_LEARNING` en plus : une **demande** au clavier, pas une garantie (vérifié). React Native 0.88 ne la propose pas (vérifié) : module natif | Réduit. Un clavier ajouté par la personne peut tout lire ; de même la dictée vocale |
| 14 | Presse-papiers | Aucun bouton « Copier » ; menu de copie caché (`contextMenuHidden`, présent sur Android, vérifié). Conséquence : on ne colle pas non plus | Réduit : un clavier physique peut encore copier |
| 15 | Notifications | Aucune, jamais. La confession n'est pas une destination de rappel | Protégé |
| 16 | Journaux et rapports d'erreur | Aucun texte, aucun nom parlant. `expo-secure-store` écrit le nom de la clé dans le journal d'Android quand elle est perdue (vérifié) : le nom choisi est neutre (`vault`). « Voir le détail » ne montre qu'un code d'erreur | Protégé |
| 17 | Fichiers temporaires | Aucun fichier en clair. SQLite garde ses calculs en mémoire (`SQLITE_TEMP_STORE=2`, vérifié) et ne reçoit que du chiffré. Android peut garder le texte d'un champ dans l'état de l'écran, hors de l'app (**supposé** : React Native n'y touche pas) : le module natif l'en retire | Protégé, à prouver |
| 18 | Mémoire de l'app | À la fermeture du carnet, l'app oublie le texte et la clé. JavaScript ne permet pas d'écraser une chaîne : une trace peut rester jusqu'à l'arrêt | Réduit |
| 19 | Accès root, logiciel espion, service d'accessibilité malveillant | Rien d'efficace : il lit l'écran ou se sert de la clé à la place de l'app. La clé du système ne s'extrait pas du téléphone (vérifié), mais elle s'y emploie | **Pas protégé** |
| 20 | Lecteur d'écran | Il lit les notes à voix haute. L'app conseille des écouteurs | Réduit |
| 21 | Personne contrainte d'ouvrir son téléphone | L'effacement total reste possible sans ouvrir le carnet (point 7) | **Pas protégé** |
| 22 | Lien d'une autre app vers le carnet | Il ouvre l'écran fermé, jamais les notes | Protégé |

**Dit à la personne**, avant la première note et sous « Ce qui protège ce carnet » (mots à valider) :

> Vos notes restent sur ce téléphone, chiffrées. Elles ne sont ni sauvegardées ni envoyées.
> Si vous changez de téléphone ou désinstallez l'app, elles sont perdues. Personne ne peut les retrouver.
> Ce carnet ne protège pas de quelqu'un qui connaît le code de votre téléphone, ni d'un téléphone piraté.

### Pourquoi un petit module natif, et pas `expo-screen-capture`

Le paquet d'Expo sait poser `FLAG_SECURE`. Mais, sur Android :
- son manifeste ajoute `READ_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES` et `DETECT_SCREEN_CAPTURE` (vérifié). Google Play limite
  la deuxième (vérifié) ;
- il s'inscrit pour **détecter** les captures dès le lancement, sans qu'on le demande (vérifié : `OnCreate`, et Expo crée tous
  ses modules au départ). Sur Android 14 et suivants, le système prévient alors la personne à chaque capture, dans toute
  l'app. Une app de prière semblerait la surveiller ;
- ôter la permission `DETECT_SCREEN_CAPTURE` ferait sans doute échouer cette inscription (**supposé**).

Un module local à l'app (`apps/mobile/modules/private-screen`) fait le peu qu'il faut, sans aucune permission :

| Fonction | Android | iOS |
|---|---|---|
| Cacher l'écran | Pose et ôte `FLAG_SECURE` | Cache opaque quand l'app cesse d'être active |
| Exclure un fichier des sauvegardes | — (règles du manifeste) | `isExcludedFromBackup`, reposé à chaque écriture, comme Apple le demande |
| Champ discret | `IME_FLAG_NO_PERSONALIZED_LEARNING` ; champ hors de l'état d'écran (`setSaveEnabled(false)`) | — |
| Détruire la clé du système | Ôte l'entrée du Keystore (section 9) | — |

Aucun module Expo installé n'offre l'exclusion des sauvegardes d'iOS (vérifié dans `expo-file-system` et `expo-sqlite`). Le même
module réglerait donc aussi la dette iCloud des préférences.

## 5. Chiffrement

### 5.1 Trois options réelles

| | A. SQLCipher, par `expo-sqlite` | B. AES-GCM du système, par `expo-crypto` | C. Tout dans `expo-secure-store` |
|---|---|---|---|
| Principe | SQLite chiffre lui-même le fichier, page par page | L'app scelle les notes en un seul bloc, rangé dans une base SQLite à part | Les notes tiennent dans le trousseau |
| Expo Go | **Non** (vérifié) | **Oui** (vérifié) | Oui |
| Moteur | Android : OpenSSL embarqué. iOS : CommonCrypto (vérifié) | Android : `javax.crypto`. iOS : CryptoKit (vérifié) | Android : Keystore. iOS : Keychain |
| Versions | `expo-sqlite` 58.0.20 : SQLCipher 4.17.0 community, SQLite 3.53.3 (vérifié) | `expo-crypto` 58.0.9 | 58.0.4 |
| Licences | SQLCipher : BSD, avis à montrer dans l'app. OpenSSL 3 : Apache 2.0 (le fichier Maven annonce l'ancienne licence). `verifier-droits` ne voit ni l'un ni l'autre | MIT | MIT |
| Poids | Bibliothèque OpenSSL de 11 Mo avant tri, toutes architectures réunies ; poids réel dans l'app **pas mesuré** | Très faible : rien d'embarqué (pas mesuré) | Nul |
| À écrire nous-mêmes | Ouverture, contrôle, clé | L'enveloppe : format, bourrage, contrôle. Une centaine de lignes (estimation) | Découpage des notes |
| Écueil | Voir 5.2 | Une enveloppe à soi se relit de près | Au-delà de 2 Ko environ, d'anciens iOS ont refusé l'écriture (vérifié) ; sur iOS, les données survivent à la désinstallation (vérifié) |

### 5.2 Ce qui n'avait pas été dit le 3 décembre

- **Sans SQLCipher dans le build, `PRAGMA key` ne fait rien et ne dit rien** : la base s'écrit en clair (vérifié, documentation
  d'Expo). Un oubli de configuration suffit. Il faut contrôler `PRAGMA cipher_version` avant toute écriture.
- **L'OpenSSL embarqué sur Android n'est plus tenu à jour.** `expo-sqlite` 58.0.20 lie `io.github.ronickg:openssl:3.3.2-1`, publié
  par un particulier ; la branche 3.3 n'est plus soutenue depuis le 9 avril 2026 (vérifié). La branche principale d'Expo a la
  même ligne ce jour (vérifié). Une 3.5.10-1 existe (branche 3.5, soutenue jusqu'en avril 2030) : l'imposer est possible,
  **pas testé**.
- **SQLCipher remplace SQLite pour toute l'app**, base des textes et préférences comprises. Expo compile alors SQLite depuis les
  sources (vérifié). Vitesse et taille seraient à mesurer de nouveau.
- SQLCipher écrit ses avertissements dans le journal du téléphone (vérifié) ; à couper par `PRAGMA cipher_log_level = NONE`.
- **`expo-crypto` chiffre en AES-GCM, dans Expo Go**, avec un exemple officiel qui range la clé dans `expo-secure-store`
  (vérifié).

### 5.3 Recommandation : B

1. Le besoin est petit : quelques kilooctets, lus et écrits d'un bloc, sans recherche. SQLCipher sert les grandes bases.
2. Le chiffrement est celui du téléphone, que le système met à jour. L'app n'embarque aucune bibliothèque à surveiller.
3. Tout se code et s'essaie dès maintenant, dans Expo Go. Le build natif ne sert plus qu'aux protections d'écran et de
   sauvegarde.
4. Pour les stores, le cas est plus simple (section 11).
5. La demande du propriétaire reste tenue sur le fond : une base à part, chiffrée, illisible sans la clé.

**Contre B** : le format est à nous. Donc il est petit, écrit, testé avec un vrai AES-GCM, et relu sous deux angles, comme un lot
du moteur. **Pour A** : un format connu, et rien à inventer. Si le propriétaire garde A, seul le lot C2 change.

### 5.4 Le coffre (option B)

Base `vault.db`, une table, une ligne :

| Colonne | Contenu |
|---|---|
| `id` | Toujours 1 |
| `format` | Version de l'enveloppe, 1 |
| `box` | Nonce (12 octets), texte chiffré, marque d'authenticité (16 octets) |

- **Clair** : JSON en UTF-8, complété jusqu'à un multiple de 4 096 octets. La taille du fichier ne dit donc pas combien on a
  écrit, seulement à 4 Ko près.
- **Chiffre** : AES-256-GCM. Nonce tiré au hasard à chaque écriture, par `expo-crypto`, jamais fourni par l'app.
- **Donnée liée** (`additionalData`) : nom et version du format. Un bloc d'un autre format est refusé.
- **Écriture** : SQLite remplace la ligne en une transaction ; une coupure laisse l'ancienne. `secure_delete` allumé.
- **Limite** : 64 Ko de clair. Au-delà, l'app refuse la suite et le dit, sans rien perdre.
- **Bloc abîmé** : AES-GCM le refuse. L'app dit que le carnet ne s'ouvre pas ; elle ne montre jamais un texte partiel.
- Une ancienne copie du fichier remise à sa place s'ouvrirait, si la clé vit encore : le format ne le voit pas. Sans gravité ici.

Si le propriétaire garde l'option A : `useSQLCipher: true` dans `app.json`, build natif, contrôle de `cipher_version`, clé brute de
64 caractères hexadécimaux (`PRAGMA key = "x'…'"`), lecture de `sqlite_master` pour savoir si la clé est bonne, OpenSSL 3.5
imposé, avis de licence dans l'app.

## 6. Clé

| Sujet | Choix |
|---|---|
| Création | À la première note. 256 bits, tirés par `AESEncryptionKey.generate()` |
| Lieu | `expo-secure-store` ~58.0.4, service à part (`vault`). Android : chiffrée par une clé AES du Keystore, qui n'en sort pas. iOS : trousseau, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, à passer **à chaque écriture** |
| Ordre | Écrire la clé, la relire, comparer ; ensuite seulement écrire la base |
| Liée à l'empreinte ? | Non (`requireAuthentication: false`) ; voir point 2 |
| Récupération | **Aucune.** Ni question secrète, ni copie, ni code maître, ni envoi. L'app le dit avant la première note |

**`null` et une erreur ne disent pas la même chose.** `getItemAsync` rend `null` si la clé n'existe pas ou n'est plus valable ;
elle lève une erreur si le téléphone n'a pas pu répondre (vérifié). Une erreur ne doit donc **jamais** mener à un effacement.

| Clé | Base | Sens | Ce que voit la personne |
|---|---|---|---|
| Lue | Présente | Normal | Ses notes |
| `null` | Absente | Jamais servi, ou effacé | Carnet vide |
| Lue | Absente | iOS, après une réinstallation : le trousseau survit | Carnet vide ; une nouvelle clé remplace l'ancienne à la première note |
| `null` | Présente | Clé perdue | « Ces notes ne peuvent plus être lues sur ce téléphone. Personne ne peut les retrouver. » « Effacer et recommencer », ou « Plus tard » |
| Erreur | Présente ou non | Passager | « Votre téléphone n'a pas pu ouvrir le carnet. Rien n'est effacé. Réessayez. » |

| Événement | La clé | Les notes |
|---|---|---|
| Empreinte ou visage ajouté, ôté | Reste : elle n'y est pas liée | Restent |
| Code du téléphone changé ou ôté | Reste (**supposé** ; l'option d'iOS qui l'efface, `WHEN_PASSCODE_SET…`, n'est pas employée) | Restent |
| Désinstallation, Android | Perdue (vérifié) | Perdues |
| Désinstallation, iOS | Peut rester, seule (vérifié) | Perdues |
| « Effacer les données » de l'app, dans les réglages d'Android | Perdue | Perdues |
| Nouveau téléphone, restauration | Ne suit pas | Perdues ; carnet vide, ou illisible si le fichier a suivi |
| Mise à jour de l'app ou du système | Reste ; une panne du Keystore est possible, rare (**supposé**) | Restent |

## 7. Verrou

| Option | Ce qu'elle protège | Limite |
|---|---|---|
| **a. Verrou du téléphone** (`expo-local-authentication` ~58.0.3) : empreinte, visage, ou code du téléphone | Un proche à qui l'on prête le téléphone ouvert | Qui connaît le code du téléphone ouvre le carnet. C'est l'app qui ferme la porte ; la clé n'en dépend pas |
| b. Clé liée aux empreintes (`requireAuthentication`) | Aussi le proche qui connaît le code : ajouter son empreinte détruit la clé, donc les notes, sans les lire | Une empreinte ajoutée par la personne elle-même détruit ses notes. Demande une biométrie forte (vérifié) ; impossible dans Expo Go sur iPhone (vérifié) |
| c. Code propre à l'app | Le même proche | Un code de plus, qu'on oublie, donc des notes perdues ; freiner les essais ; un secret court à étirer. Beaucoup de code sensible |

**Choix proposé : a**, allumé au départ quand le téléphone a un code, et facultatif. L'option b peut s'ajouter plus tard sans
changer le format. L'option c est écartée.

- **Se referme** dès que l'app passe à l'arrière-plan, et après deux minutes sans toucher l'écran. Dans le déroulement, où
  l'écran reste allumé, cinq minutes.
- **La demande d'empreinte rend elle-même l'app inactive** : ne pas la prendre pour un départ, sinon le carnet se referme
  aussitôt ouvert. Le cas a son test.
- **Écrire avant de fermer** : le texte se scelle après une courte pause, et au départ de l'app. Si l'écriture échoue, l'app le
  dit au retour.
- **Téléphone sans code** : Android et iOS répondent qu'il n'y a rien à demander. Le carnet s'ouvre, avec la phrase :
  « Votre téléphone n'a pas de code : qui l'ouvre peut lire ce carnet. »
- **Toute autre réponse laisse fermé** : refus, trop d'essais, capteur en panne.
- **Éteindre le verrou demande de l'ouvrir d'abord.** Le réglage est dans le stockage sûr, pas dans les préférences :
  restaurer une sauvegarde ne peut donc pas l'éteindre. Réglage illisible : fermé.
- Garder le niveau `weak` d'`expo-local-authentication`, sa valeur de départ : « biométrie forte ou code » n'est pas permis sur
  Android 9 et 10 (vérifié).
- Android : `USE_BIOMETRIC` et `USE_FINGERPRINT` s'ajoutent, accordées sans question. iOS : une phrase pour Face ID, à écrire en
  français dans `app.json`.

## 8. Écrans et parcours

Entrée : onglet Prières, ligne « Confession ». **Rien ailleurs** : ni sur Aujourd'hui, ni au calendrier, ni dans la recherche, ni
à la reprise au lancement, ni dans les rappels (point 10). Aucune maquette n'existe : captures à montrer, comme en phase 6.

| Écran | Contenu | Aujourd'hui, faute de source |
|---|---|---|
| Confession | Quatre lignes : préparation, examen, carnet, déroulement | Une phrase : « L'examen de conscience et le déroulement ne sont pas encore dans l'app. Prenez votre livre. » |
| Préparation | Prières avant la confession, d'une source donnée | Absente. L'acte de contrition manque aussi à la base ([devotions.md](../devotions.md)) |
| Examen | Questions d'une source relue par un prêtre, avec sa fiche | Absent |
| Carnet, fermé | « Carnet », « Ouvrir », « Ce qui protège ce carnet », « Effacer ». Rien ne dit s'il y a des notes | Codable |
| Carnet, ouvert | Une note par ligne ; ajouter, corriger, déplacer (par boutons aussi), ôter ; « Ma confession est faite » | Codable |
| Déroulement | Les étapes, d'une source donnée, et les notes en grand | Les notes seules, écran gardé allumé |

| Besoin | Chemin | Gestes |
|---|---|---|
| Écrire une note | Prières, « Confession », « Carnet », « Ouvrir » et l'empreinte | 4, puis écrire |
| Relire au confessionnal | Le même chemin, puis « Déroulement » depuis le carnet | 5 |
| Tout effacer | « Confession », « Carnet », « Effacer », « Oui, tout effacer » | 4 depuis Prières ; un seul depuis l'écran fermé, et sa confirmation |

- L'examen, une fois donné, n'a ni case à cocher ni avancement. « Noter » ouvre une ligne vide dans le carnet. L'app ne retient
  pas quelle question était à l'écran.
- Thème, taille du texte et 200 % : ceux de l'app. Le thème Église se choisit comme ailleurs.
- Lecteur d'écran : le cache posé au départ de l'app cache aussi le contenu à TalkBack et VoiceOver.
- **Aucun exemple de péché** nulle part : ni dans l'écran, ni dans les tests, ni dans les captures. Le champ vide dit « Écrire une
  note ». Les tests emploient une phrase neutre.
- « Mes données » nomme le carnet **toujours**, qu'il ait servi ou non : « … et le carnet de confession, s'il existe ».

## 9. Effacement total

Un geste et sa confirmation, depuis le carnet fermé ou ouvert. « Effacer mes données » fait la même chose, puis vide les
préférences.

| Ordre | Étape | Pourquoi à cette place |
|---|---|---|
| 0 | Noter « effacement commencé » dans les préférences (`vault-erasure.v1`) | Une coupure se répare au lancement suivant, et ne passe pas pour une clé perdue |
| 1 | Oublier le texte et la clé en mémoire, fermer la base | `expo-sqlite` refuse d'effacer une base ouverte (vérifié) |
| 2 | Ôter la clé et le verrou du stockage sûr, puis les relire : `null` attendu | **Dès ici, les notes sont illisibles**, même si la suite échoue |
| 3 | Android : détruire la clé du Keystore | `expo-secure-store` l'y laisse (vérifié) : une vieille copie du stockage sûr s'ouvrirait encore |
| 4 | Effacer `vault.db` et ses fichiers voisins (`-journal`, `-wal`, `-shm`) | `deleteDatabaseAsync` ôte les quatre (vérifié). Sur Android, il se tait si un fichier voisin résiste, et refuse d'agir si la base n'est déjà plus là (vérifié) : à la reprise, ôter les voisins un à un avec `expo-file-system`, déjà installé |
| 5 | Relire le dossier : plus aucun fichier `vault.db…` | Ne rien dire sans l'avoir constaté |
| 6 | Ôter la note de l'étape 0, dire « Votre carnet est effacé. » | |

- Échec à l'étape 2 : l'app s'arrête. « L'effacement n'a pas abouti. Réessayez. »
- Échec ensuite : « Vos notes ne peuvent plus être lues. L'app finira d'ôter le fichier à sa prochaine ouverture. »
- « Effacer mes données » : le carnet d'abord. S'il échoue, les préférences ne sont pas vidées, et l'app le dit.
- **Limite dite** : une sauvegarde faite par la personne hors de l'app (copie d'écran sur iPhone, photo) ne s'efface pas. Les
  cellules de la mémoire du téléphone peuvent garder un temps d'anciens blocs : chiffrés, et sans clé.

## 10. Plan d'essai

**Fin de phase** : E1 à E12 passés sur l'émulateur, E2, E3, E6, E7 et E9 refaits sur un vrai téléphone Android, I1 à I5 sur un
vrai iPhone. Aucune commande ci-dessous n'a encore été lancée.

Conditions :
- Build de développement : `run-as` y donne les fichiers de l'app. **Expo Go ne convient pas** : son manifeste n'est pas
  « debuggable » et autorise la sauvegarde (vérifié sur l'APK 58.0.6). N'y écrire **aucune vraie note**.
- L'AVD `Pixel_9` a une image avec Google Play (vérifié) : pas d'accès root (**supposé**). E11 et E12 demandent une autre image
  (point 12).
- Lancer depuis Git Bash, avec `MSYS_NO_PATHCONV=1`. PowerShell 5.1 abîme un fichier binaire redirigé par `>`.
- Deux phrases sans aucun sens : `CONTROLE-4K9Z-BLEU`, écrite en clair exprès ;
  `TEMOIN-7Q2X-ORANGE`, le témoin, écrite dans une note.
- Tirer aussi `vide.tar` avant la première note, pour comparer.

| N° | Essai | Commande ou geste | Attendu |
|---|---|---|---|
| E1 | **Le contrôle voit bien un texte en clair** | Écrire la phrase de contrôle dans le nom du pape (Réglages), puis E2 | Phrase de contrôle **trouvée**. Sinon, l'essai ne prouve rien |
| E2 | **Fichiers illisibles hors de l'app** | Écrire le témoin dans une note, fermer le carnet. `adb exec-out run-as org.vigilia.app tar -cf - . > avant.tar`, puis `node scripts/search-marker.mjs avant.tar` | Témoin absent de **tous** les fichiers, en UTF-8, UTF-16, base64 et hexadécimal. Aucune suite de 64 chiffres hexadécimaux qui ne soit déjà dans `vide.tar` : pas de clé en clair |
| E3 | La base seule ne sert à rien | Ouvrir `vault.db` tiré de `avant.tar` avec le SQLite de Node ; essayer une autre clé | Une ligne, un bloc de 4 096 octets ou un multiple, plus 28 ; déchiffrement refusé |
| E4 | Journaux | `adb logcat -d > journal.txt` après avoir écrit, fermé, rouvert, perdu la clé, effacé | Ni témoin, ni « confession », ni « carnet » |
| E5 | Écran | `adb exec-out screencap -p > ecran.png`, carnet ouvert ; puis la vue des apps récentes ; puis la page de la messe | Carnet : noir. Apps récentes : vide. Messe : visible |
| E6 | Verrou | `adb emu finger touch 1` ; refus ; quitter et revenir ; deux minutes d'attente ; téléphone sans code | Une seule demande par ouverture ; jamais de note derrière la demande |
| E7 | **Effacement total** | Garder `avant.tar`, effacer, refaire `apres.tar` | Plus de `vault.db…`, plus d'entrée du carnet dans `shared_prefs/SecureStore.xml`, témoin absent |
| E8 | **L'effacement tient face à une ancienne copie** | Remettre par `run-as` le `vault.db` et le `SecureStore.xml` d'`avant.tar`, rouvrir l'app | « Ces notes ne peuvent plus être lues ». Si elles s'ouvrent, l'étape 3 ne marche pas |
| E9 | Sauvegarde et transfert | `adb shell bmgr backupnow org.vigilia.app` ; puis le mode d'essai du transfert décrit par Android (`backup_enable_d2d_test_mode`) | Sauvegarde refusée ; après le transfert, ni base du carnet, ni clé |
| E10 | Coupure | Arrêter l'app (`adb shell am force-stop`) pendant une écriture et pendant un effacement | Ancien ou nouveau texte, jamais un mélange ; effacement fini au lancement suivant |
| E11 | Build « release », image sans Google Play, accès root | Refaire E2, E4 et E7 en lisant `/data/data/org.vigilia.app`, et les aperçus gardés par le système | Mêmes résultats. `run-as` doit être refusé sur ce build |
| E12 | Ce qui n'est **pas** protégé | Avec root, lire la mémoire de l'app, carnet ouvert | Témoin sans doute lisible : c'est ce que dit la ligne 19. À noter, pas à cacher |

| N° | iPhone | Attendu |
|---|---|---|
| I1 | Simulateur : lire le dossier de l'app (`xcrun simctl get_app_container booted org.vigilia.app data`), chercher le témoin | Absent |
| I2 | Marque d'exclusion présente sur `vault.db`, après chaque écriture | Présente |
| I3 | Apps récentes, appel entrant, centre de contrôle | Cache opaque |
| I4 | Face ID refusé, accepté, permission ôtée | Fermé ; code du téléphone proposé |
| I5 | Sauvegarde, puis restauration sur un autre iPhone | Carnet vide ou illisible, jamais lisible |

Chaque essai se note avec le téléphone, la version du système, la date, et le résultat brut. Les fichiers tirés du téléphone
restent hors de Git.

## 11. Formalités du chiffrement

Rien ici n'est un avis juridique. Le propriétaire répond, ou fait répondre (point 11).

| Où | Ce que dit la source | Option B | Option A |
|---|---|---|---|
| App Store | Chiffrement limité à celui du système d'Apple : aucun document. Algorithme standard fourni hors du système : déclaration française, si l'app est distribuée en France (vérifié) | CryptoKit : aucun document (**supposé** : à confirmer dans le questionnaire) | CommonCrypto sur iOS : sans doute pareil (**supposé**) |
| `app.json` | `ios.config.usesNonExemptEncryption` répond d'avance au questionnaire (vérifié) | `false`, si le propriétaire confirme | Idem |
| Google Play | Une app qui chiffre peut relever du droit américain, même si son code est public ; à l'éditeur d'en juger (vérifié) | À lire par le propriétaire | OpenSSL embarqué : cas plus net |
| États-Unis, 15 CFR 742.15(b) | Un code source public, à chiffrement standard, n'est pas soumis à ces règles, sans notification (vérifié). Pour l'app compilée : **supposé** | Dépôt public | Dépôt public |
| France, décret n. 2007-663, art. 3 et 4 | Fournir un moyen de cryptologie qui sert à la confidentialité se déclare à l'ANSSI, un mois avant. Aucune dispense de l'annexe 1 ne vise clairement une app comme celle-ci (vérifié sur le texte de 2007 ; **version en vigueur pas lue**) | Une app qui appelle le chiffrement du système en est-elle un ? **Pas tranché** | Elle embarque son chiffrement : la question se pose plus fort |

## 12. Ce qui se fait sans build natif, et les lots

| Sujet | Expo Go | Build de développement |
|---|---|---|
| Coffre, clé, effacement (option B) | Oui, sauf la destruction de la clé du Keystore | Oui |
| SQLCipher (option A) | Non | Oui |
| Verrou | Android : oui. iPhone : Touch ID et code ; **pas Face ID** (vérifié) | Oui |
| Écrans, phrases, tests | Oui | Oui |
| `FLAG_SECURE`, cache d'iOS, clavier discret, exclusion iCloud, règles de transfert | Non | Oui |
| Preuve de fin de phase | **Non** | Oui |

Sans le module natif, un build diffusé **refuse d'ouvrir le carnet** et le dit. Seul le mode développement s'en passe, avec un
avertissement à l'écran.

**Ce que cela demande au propriétaire**
- Android : aucun compte. `npx expo run:android` compile sur le poste, qui a déjà le JDK 21, le NDK 27.1 et CMake 3.22.1 (vérifié).
  Il manque les build-tools 37 (vérifié). Gradle les téléchargerait avec ses dépendances (**supposé**), taille **pas mesurée** :
  à accepter. Compiler depuis `D:`, chemin court, hors de OneDrive.
- Un téléphone Android, un câble, le débogage USB allumé. L'émulateur suffit pour coder.
- iPhone : le Mac du collaborateur, Xcode, un iPhone et un compte Apple. Ce qu'un compte gratuit permet est **à vérifier**.
- Pas d'EAS : il enverrait le projet à un service. Pas de compte Expo.

| Lot | Contenu | Fichiers (`apps/mobile/`, sauf mention) | Preuves | Dépend de |
|---|---|---|---|---|
| C0 | Build de développement à blanc : l'app actuelle, son manifeste, son poids | `docs/publication.md` | App ouverte ; permissions relues | Accord sur les téléchargements |
| C1 | Logique pure : document, bornes, vieilles notes, états du carnet, phrases | `src/confession/notebook.ts`, `vault-session.ts`, `notebook-words.ts` | Vitest : chaque état ; demande d'empreinte prise pour un départ ; aucun mot de reproche (liste fermée) | rien |
| C2 | Coffre, clé, effacement | `src/confession/sealed-box.ts`, `vault-port.ts`, `device-vault.ts`, `erase-vault.ts` ; `package.json`, `app.json` ; la ligne de `vault-erasure.v1` dans `docs/vie-privee.md` et `test/documents/kept-data.test.ts`, qui échoue sans elle | Vitest avec le vrai AES-GCM de Node : aller et retour, un octet changé, mauvais format, taille ; les cinq cas clé et base ; panne à chaque étape de l'effacement ; bloc témoin relu sur Android | C1 ; **point 1** |
| C3 | Verrou | `src/device/phone-lock.ts`, `src/confession/use-vault-session.ts` ; `test-ui/support/fake-vault.ts` ; `package.json`, `app.json` (phrase de Face ID) | Chaque réponse du téléphone ; tout ce qui n'est pas un accord laisse fermé | C1, C2 ; point 2 |
| C4 | Écrans du carnet | `src/app/confession/carnet.tsx`, `src/screens/confession/*.tsx` | `test-ui/confession.test.tsx` ; captures dans les trois thèmes, à 100 et 200 % | C3 |
| C5 | Page « Confession », déroulement sans texte | `src/app/confession/index.tsx`, `deroulement.tsx` ; `src/screens/prayers/prayer-list.ts` | Contenu absent dit absent ; rien sur Aujourd'hui, la recherche, la reprise, les rappels | C4 |
| C6 | Module natif et manifeste | `modules/private-screen/` (Kotlin, Swift, TypeScript), `app.json` | E5, E9 ; refus d'ouvrir sans module hors développement | C0, C2 |
| C7 | « Mes données » et documents | `src/screens/settings/erase-data.tsx`, `my-data-words.ts`, `src/backup/clean-up-at-launch.ts` ; `docs/vie-privee.md`, `parcours-utilisateur.md`, `THIRD_PARTY_LICENSES.md` ; `test/documents/kept-data.test.ts` | Le carnet n'est jamais dans une sauvegarde ; restaurer n'éteint pas le verrou ; effacement repris au lancement | C2, C4 |
| C8 | Preuve sur Android, bilan | `scripts/search-marker.mjs` | E1 à E12 | C5, C6, C7 |
| C9 | iPhone, par le collaborateur | `modules/private-screen/ios/` | I1 à I5 | C6 ; un Mac |
| C10 | Examen, préparation, déroulement : un lot `content/` par source | `content/sources/`, base, écrans | `verifier-droits` ; relecteur et date dans la base | Source et relecture (point 8) |

```
sans réponse        : C1
après le point 1    : C2, puis C3, C4, C5, C7 (dans Expo Go)
après l'accord C0   : C0, puis C6, C8, C9
après la source     : C10
```

- `package.json` et `app.json` servent à C2, C3 et C6 : ces lots ne se font jamais en même temps.
- Relecture : **deux angles** pour C2, C3 et C6 (cryptographie et vie privée) ; un tour ailleurs.
- Une dépendance de plus par paquet : `expo-crypto`, `expo-secure-store`, `expo-local-authentication`, toutes sous MIT, toutes
  présentes dans Expo Go (vérifié).
- La CI ne compile pas l'app native. Les tests n'y voient donc ni le module natif, ni le manifeste : E1 à E12 se font à la main,
  et se refont à chaque montée du SDK.
- Les notes et surlignages de la Bible (même phase) ne vont **pas** dans ce coffre : autre base, autre protection.

## 13. Points du propriétaire

| N° | Point | (a) | (b) | Recommandé | D'ici là |
|---|---|---|---|---|---|
| 1 | Chiffrement | SQLCipher, comme décidé le 3 décembre | Chiffrement du téléphone (AES-GCM, `expo-crypto`), dans une base à part | (b) : rien à embarquer ni à surveiller, essai possible dans Expo Go (section 5) | (a) tient ; C2 n'est pas commencé |
| 2 | Verrou | Celui du téléphone, code compris ; qui connaît le code entre | Clé liée aux empreintes : une empreinte ajoutée détruit les notes | (a), puis (b) en option plus tard | (a) |
| 3 | Verrou, au départ | Allumé si le téléphone a un code | Éteint, à allumer soi-même | (a) | (a) |
| 4 | Après la confession | L'app propose d'effacer, la personne décide | Les notes s'effacent seules, après un délai choisi | (a) : ne rien perdre sans l'avoir voulu | (a) |
| 5 | Jour de la dernière confession | Gardé, chiffré, si la personne le demande | Jamais gardé | (a) : il sert au début de la confession suivante ; rien n'est compté | (b) |
| 6 | Notes de plus de trente jours | Une question, dans le carnet ouvert | Rien | (a) | (a) |
| 7 | Effacer sans ouvrir le verrou | Oui, avec confirmation : un proche pourrait effacer, pas lire | Non : il faut s'identifier d'abord | (a) : le secret passe avant la conservation | (a) |
| 8 | Examen de conscience | Un seul, d'une édition que vous désignez, relu par un prêtre nommé | Plusieurs, selon l'âge ou l'état de vie | (a) d'abord | Dit absent |
| 9 | Carnet sans l'examen | Livré seul ; la page dit que l'examen manque | Attendre l'examen | (a) | (a), sans diffusion |
| 10 | Place dans l'app | Onglet Prières seulement | Aussi sur Aujourd'hui, si la personne l'allume | (a) | (a) |
| 11 | Formalités françaises | Demander à l'ANSSI, par écrit, avant toute diffusion | S'en tenir au questionnaire d'Apple | (a) ; vous signez, nous préparons le brouillon | Aucune diffusion |
| 12 | Essai avec accès root (E11, E12) | Seconde image d'émulateur, sans Google Play, à télécharger | S'en passer : `run-as` sur le build de développement | (a) : seule façon de juger le build diffusé ; taille et source dites avant | (b) |
| 13 | Carnet dans une sauvegarde | Jamais | En option, chiffré par un mot de passe | (a) : la spécification dit « par défaut », mais ces notes ne servent qu'une fois | (a) |

**Le plus utile** : répondre au point 1, et désigner l'examen avec son relecteur (point 8).

## 14. Ce qui n'est pas prouvé, et conséquences

**Pas prouvé**
- Tout le comportement sur un appareil : aucun essai n'a été fait.
- Le cache d'iOS posé avant l'image que prend le système.
- Le respect, par chaque clavier, de la demande de ne pas apprendre.
- Ce qu'Android garde du champ de texte dans l'état de l'écran, et le moyen de l'en retirer.
- Les règles de transfert d'un téléphone à l'autre, qui changent selon les fabricants.
- La destruction de la clé du Keystore, et l'effet d'une grande mise à jour d'Android sur elle.
- Le poids ajouté à l'app, et la durée d'ouverture du carnet.
- La réponse de l'ANSSI, celle d'Apple, le texte en vigueur du décret.

**Conséquences**
- L'app quitte Expo Go **pour être diffusée et prouvée**, pas pour être codée. Le collaborateur devra compiler sur son Mac.
- Un module natif à nous : du Kotlin et du Swift à tenir, quelques dizaines de lignes (estimation).
- [vie-privee.md](../vie-privee.md) dit la sauvegarde Android « coupée ». C'est vrai pour Google Drive ; le transfert direct entre
  téléphones ne l'est pas chez tous les fabricants. À corriger **sans attendre la phase 8**, pour les préférences aussi.
- « Tout reste sur ce téléphone. » reste vrai pour le carnet.
- Une phrase de plus à la page de confidentialité : ce que le carnet ne protège pas.

## 15. Sources lues le 25 décembre 2026

- **Dans `node_modules`** : `expo-sqlite` 58.0.20 (`android/build.gradle`, `shouldUsePublication.groovy`, `ios/ExpoSQLite.podspec`,
  `SQLiteModule.kt`, `SQLiteHelpers.kt`, `DatabaseFileUtils.swift`, `plugin/build/withSQLite.js`, `vendor/sqlcipher/sqlite3.c`) ;
  `expo-modules-core` (`ModuleRegistry.kt`) ; `expo/bundledNativeModules.json` ; React Native 0.88.2 (`ReactTextInputManager.kt`,
  `ReactEditText.kt`).
- **Paquets publiés, pas installés**, lus en ligne aux versions que demande le SDK 58 : `expo-secure-store` 58.0.4, `expo-crypto`
  58.0.9, `expo-local-authentication` 58.0.3, `expo-screen-capture` 58.0.6. Licences et versions : `npm view`.
- **Expo**, documentation du SDK 58 : SQLite, SecureStore, Crypto, LocalAuthentication, ScreenCapture, configuration de l'app, modules
  locaux, développement local.
- **SQLCipher** : documentation de l'API, licence. **OpenSSL** : `endoflife.date`, politique de versions ; fichier Maven de
  `io.github.ronickg:openssl`.
- **Android** : sauvegarde automatique, essai du transfert, détection des captures, `EditorInfo`, Keystore, `BiometricPrompt`.
- **Apple** : conformité à l'exportation du chiffrement, tableau des documents demandés, données et sauvegarde iCloud.
- **Droit** : décret n. 2007-663 du 2 mai 2007 (Journal officiel du 4 mai 2007) ; 15 CFR 742.15(b) ; aide de Google Play sur
  l'exportation.
- **Sur le poste** : image de l'AVD, outils Android installés, manifeste de l'APK d'Expo Go 58.0.6.
