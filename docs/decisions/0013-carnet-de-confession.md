# 0013. Carnet de confession

- Date : 2026-12-25, relu et corrigé le même jour
- Statut : **proposé**, sauf le point 1, **décidé** par le propriétaire le 25 décembre 2026 : chiffrement du téléphone. Les autres
  points de la section 13 l'attendent. Codés, sans rien trancher d'eux : les lots T (règles de transfert), C1 (logique pure) et C2
  (coffre et clé). Ni verrou, ni écran.
- **27 décembre 2026, décidé par Nadleycode** : sur la branche de sa maquette, le coffre du lot C2 garde l'examen, le cahier et la date de
  confession de ses écrans, et l'effacement (section 9) est codé (ADR 0015, « Examen, cahier et date de confession »). Les points de la
  section 13 restent ouverts.
- **29 décembre 2026** : la clé d'Android (lot C6, en partie) est codée, compilée et essayée à l'émulateur, jamais sur un vrai téléphone
  (section 12, « État des lots »).
- **28 décembre 2026** : dépassé par endroits, voir l'[ADR 0016](0016-le-melange-des-deux-versions.md) et les notes de ce jour
  (menace 14, lot C7, point 13).
- Phase : 8, « Bible, confession et bibliothèque » (spécification, sections 1, 3, 6 et 7)
- Liens : ADR [0002](0002-sans-backend-ni-compte.md), [0004](0004-licence-mpl-2-0.md),
  [0009](0009-architecture-de-l-app.md), [0012](0012-devotions-et-rappels.md) ; [vie-privee.md](../vie-privee.md),
  [parcours-utilisateur.md](../parcours-utilisateur.md), [design-system.md](../design-system.md),
  [publication.md](../publication.md)

Marques : **vérifié**, lu le 25 décembre 2026 dans le code publié ou une documentation officielle (section 15) ;
**supposé** ; **pas testé**. Rien n'a été essayé sur un téléphone. À l'émulateur : l'aller et retour
du lot C2, et la clé d'Android dans une app compilée (section 12).

## 1. En bref

- Le carnet est un aide-mémoire qui sert une fois. Il garde une page de notes, rien d'autre, et propose de tout effacer dès que
  la confession est faite.
- Il vit dans une base à part, chiffrée. Sa clé est gardée par le système du téléphone. **Sans la clé, les notes sont perdues
  pour tout le monde, nous compris.** L'app le dit avant la première note.
- Un verrou s'ajoute, facultatif : celui du téléphone (empreinte, visage ou code). Qui peut déverrouiller le téléphone peut
  donc ouvrir le carnet : l'app le dit.
- Le propriétaire avait retenu SQLCipher le 3 décembre 2026. Au vu des faits relevés depuis, il a choisi le 25 décembre le
  **chiffrement du téléphone** lui-même : AES-256-GCM, dans une base à part (section 5, point 1).
- Préparation, examen de conscience et déroulement sont des contenus doctrinaux : absents, et dits absents, tant que le
  propriétaire n'a pas donné une source relue par un prêtre.

## 2. Ce qui est déjà décidé

| Décision | Source |
|---|---|
| Sur l'appareil seulement ; base chiffrée séparée ; clé dans le stockage sûr ; verrou biométrique facultatif ; contenu masqué dans l'aperçu des apps ; hors des sauvegardes en ligne ; effacement total en un geste | Spécification, section 1 |
| « SQLCipher + `expo-secure-store` », « Valide l'intégration par un prototype » | Spécification, section 3 |
| Préparation, examen relu par un prêtre, carnet privé, déroulement | Spécification, section 6 |
| Sauvegarde locale : sans le carnet par défaut | Spécification, section 6 ; ADR 0012, section 7 |
| Phase finie quand les données sont illisibles hors de l'app et l'effacement total testé | Spécification, section 7 |
| Rester sur Expo Go jusque-là ; SQLCipher en phase 8 (**remplacé** le 25 décembre) | Propriétaire, 3 décembre 2026 (ADR 0009) |
| Chiffrement du téléphone au lieu de SQLCipher (point 1) | Propriétaire, 25 décembre 2026 : « oui, prends le chiffrement du téléphone » |

## 3. Ce que le carnet garde

| Donnée | Gardée ? | Où | Disparaît |
|---|---|---|---|
| Une page de notes, en texte libre (point 16) | Oui | Base chiffrée | Quand la personne l'efface |
| Jour de la dernière écriture | Oui : il sert à demander si de vieilles notes sont encore utiles | Base chiffrée ; la date du fichier le dit aussi, en clair | Avec les notes |
| Jour de la dernière confession | Non au départ ; seulement si elle le demande (point 5) | Base chiffrée | À la main, ou avec le carnet |
| Verrou allumé ou éteint | Oui | Avec la clé, dans la même entrée | Avec la clé |
| Effacement commencé, pas fini | Le temps de finir | Base des préférences | À la fin de l'effacement |

**Jamais gardé, ni en clair ni chiffré** : nombre de notes ou de confessions, historique, statistiques, nom du confesseur, lieu,
questions de l'examen lues ou touchées, avancement, recherche, brouillon effacé.

**Ce qui se voit quand même.** Un fichier existe dès la première note. Qui lit les fichiers du téléphone (accès root, menace 21)
sait donc :
- que le carnet a servi ;
- le jour et l'heure de la dernière écriture, par la date du fichier ;
- combien d'écritures il y a eu environ : SQLite les compte au début de tout fichier (octets 24 à 27, vérifié). Une écriture suit
  chaque pause : ce n'est ni un nombre de notes, ni un nombre de confessions ;
- la longueur du texte présent, à 4 Ko près. Pas celle d'un texte plus long, ôté depuis (section 5.4).

Il ne sait pas ce que disent les notes. L'app ne montre rien de cela. Chiffrer ne le cache pas ; effacer l'ôte, avec le fichier.
Rien n'est créé avant la première note, et rien ne doit rester après l'effacement (essai E7).

### Après la confession

1. Depuis le carnet ouvert : « Ma confession est faite ». L'app demande : « Effacer mes notes », ou « Garder pour l'instant ».
   Rien ne s'efface sans ce geste (point 4).
2. « Effacer mes notes » suit le même chemin que l'effacement total (section 9) : la clé est détruite, pas seulement le texte.
   Sur Android, une ancienne copie du fichier ne s'ouvre plus. Sur iPhone, une limite reste, selon le point 14.
3. Si la personne garde le jour de sa dernière confession, une **nouvelle** clé et une base neuve reçoivent ce jour seul.
4. Notes de plus de trente jours (point 6) : le carnet montre d'abord les notes. Une ligne discrète, au-dessous, dit leur âge et
   propose « Garder », sans bouton qui efface. « Garder » met le jour de la dernière écriture à aujourd'hui : rien de plus à
   retenir. Jamais de fenêtre, de rappel ni de notification.

L'app ne félicite pas, ne compte pas, ne dit rien de la confession elle-même.

## 4. Menaces

**Protégé** : la menace n'atteint pas les notes. **Réduit** : elle les atteint plus difficilement. **Pas protégé** : l'app n'y
peut rien, et le dit à la personne.

| N° | Menace | Ce que fait Vigilia | Verdict |
|---|---|---|---|
| 1 | Téléphone perdu ou volé, verrouillé | Notes chiffrées, clé gardée par le système, derrière le chiffrement du téléphone. Sur iOS, la clé ne se lit que téléphone déverrouillé | Protégé, autant que le code du téléphone est bon |
| 2 | Téléphone volé ou prêté, **déverrouillé** | Verrou du carnet ; il se referme dès qu'on quitte ses écrans ou l'app (section 7) | Protégé si le verrou est allumé et si l'autre ne peut pas déverrouiller le téléphone |
| 3 | Téléphone sans aucun code | L'app le dit à l'ouverture du carnet. Elle ne refuse pas | **Pas protégé** |
| 4 | Proche qui peut déverrouiller le téléphone : il connaît le code, ou son empreinte ou son visage y est enregistré | Le verrou accepte tout ce qui déverrouille le téléphone. Le système ne dit pas à l'app qui a répondu (vérifié) | **Pas protégé** avec le verrou recommandé ; voir point 2 |
| 5 | Proche qui ouvre l'app, sans pouvoir déverrouiller | Rien sur Aujourd'hui. « Confession » figure dans Prières pour tout le monde. Avant l'ouverture, rien ne dit s'il y a des notes | Protégé si le verrou est allumé |
| 6 | Copie d'écran | Android : fenêtre marquée `FLAG_SECURE` pendant le carnet ; les feuilles de React Native reprennent cette marque (vérifié). iOS : rien ne l'empêche | Android : protégé. iOS : **pas protégé** |
| 7 | Enregistrement ou diffusion de l'écran | Android : `FLAG_SECURE`. iOS 17 et suivants : le système dit que l'écran est enregistré ou recopié (`sceneCaptureState`, vérifié) ; l'app pose son cache. iOS 16 : à juger au lot C9 | Protégé (**pas testé**) ; iOS 16 : **pas protégé** |
| 8 | Aperçu des apps récentes | Android : `FLAG_SECURE`. iOS : un cache opaque, posé avant l'image que prend le système | Protégé (**pas testé**) |
| 9 | Quelqu'un qui regarde, ou photographie l'écran | Rien | **Pas protégé** |
| 10 | Sauvegarde Android en ligne | `allowBackup` à `false`, déjà posé | Protégé |
| 11 | Transfert direct vers un autre téléphone Android | Android 12 et suivants ignorent `allowBackup="false"` pour ce transfert (vérifié dans le code d'Android 14 ; la documentation dit « certains fabricants »). Nos règles `dataExtractionRules` excluent chaque domaine (lot T, codé). Et la clé ne suit pas | Protégé, à prouver (essai E9) |
| 12 | Sauvegarde iCloud, ou sur un ordinateur | Dossier `vault/` marqué « à exclure » : cette marque guide le système et ne garantit rien (vérifié). La clé, elle, **part** dans la sauvegarde, chiffrée pour ce seul iPhone (vérifié) | Protégé sur tout autre appareil. **Sur le même iPhone, une sauvegarde restaurée peut rendre des notes effacées** ; le point 14 l'évite, sauf si l'iPhone n'a pas de code, ou n'en avait pas à la première note |
| 13 | Restauration sur un autre appareil | La clé n'y sert pas. Le carnet s'annonce illisible (section 6) | Protégé ; les notes sont perdues |
| 14 | Clavier qui apprend ou envoie les mots, dictée | Correction, suggestions et remplissage automatique coupés. Android : `IME_FLAG_NO_PERSONALIZED_LEARNING`, une **demande** au clavier, pas une garantie (vérifié). iOS : une app peut refuser les claviers ajoutés (vérifié ; point 17). **28 décembre 2026** : correction, vérification et remplissage automatique coupés pour « Avec vos mots » et pour le cahier (`isSecret`, `input-field.tsx`). La demande de ne pas apprendre reste à faire : React Native 0.88 ne la propose pas | **Pas protégé** d'un clavier ajouté ni de la dictée ; réduit pour l'apprentissage |
| 15 | Presse-papiers | Aucun bouton « Copier » ; menu de copie caché (`contextMenuHidden`, présent sur Android, vérifié). On ne colle donc pas non plus | Réduit : un clavier physique peut encore copier |
| 16 | Notifications | Aucune, jamais. La confession n'est pas une destination de rappel | Protégé |
| 17 | Journaux et rapports d'erreur | Aucun texte, aucun nom parlant : l'entrée de la clé s'appelle `vault`. « Voir le détail » ne montre qu'un code d'erreur | Protégé |
| 18 | Fichiers temporaires, état de l'écran | Aucun fichier en clair. SQLite garde ses calculs en mémoire (`SQLITE_TEMP_STORE=2`, vérifié) et ne reçoit que du chiffré. Android met le texte d'un champ dans l'état qu'il garde de l'écran (vérifié dans `TextView` et `EditText`) : le module l'en retire | Protégé, à prouver (essai E11) |
| 19 | Mémoire de l'app | À la fermeture du carnet, l'app oublie le texte et la clé. Les octets de la clé et du texte en clair sont mis à zéro dès qu'ils ne servent plus, et la clé native est lâchée après chaque emploi. JavaScript ne permet pas d'écraser une chaîne, et rien ne dit que le système efface la clé native : une trace peut rester jusqu'à l'arrêt | Réduit |
| 20 | App qui se sert de l'accessibilité pour lire l'écran | Android 14 et suivants : les vues du carnet se réservent aux services déclarés outils d'accessibilité (`setAccessibilityDataSensitive`, vérifié). Un service peut mentir. Un vrai outil mal déclaré ne lirait plus le carnet : à essayer | Réduit ; avant Android 14 : **pas protégé** |
| 21 | Accès root, logiciel espion | Rien d'efficace : il lit l'écran ou se sert de la clé à la place de l'app. La clé du système ne s'extrait pas du téléphone (vérifié), mais elle s'y emploie | **Pas protégé** |
| 22 | Lecteur d'écran | Il lit les notes à voix haute, si on le lui demande. L'app conseille des écouteurs | Réduit |
| 23 | Personne contrainte d'ouvrir son téléphone | L'effacement total reste possible sans ouvrir le carnet (point 7) | **Pas protégé** |
| 24 | Lien d'une autre app vers le carnet | Il ouvre l'écran fermé, jamais les notes | Protégé |

### Ce que l'app dit à la personne (mots à valider)

Avant la première note, au-dessus de la page vide :

> Vos notes sont chiffrées sur ce téléphone. Vigilia ne les envoie nulle part.
> Si vous changez de téléphone ou désinstallez l'app, elles sont perdues. Personne ne pourra les retrouver.

Sous « Ce qui protège ce carnet » :

> Vigilia demande au téléphone de ne pas sauvegarder ces notes. Une copie ne s'ouvrirait pas sur un autre téléphone.
>
> Ce carnet ne protège pas de tout :
> - *(verrou éteint)* Le verrou est éteint : qui tient votre téléphone déverrouillé peut lire ce carnet.
> - Qui peut déverrouiller votre téléphone, par son code, son empreinte ou son visage, peut ouvrir ce carnet.
> - Un téléphone sans code laisse lire le carnet à qui l'ouvre.
> - Votre clavier, surtout si vous l'avez ajouté, et la dictée peuvent lire ce que vous écrivez.
> - Une personne près de vous peut lire l'écran, ou entendre le lecteur d'écran. Prenez des écouteurs.
> - *(iPhone)* Une copie d'écran reste possible ; avec iOS 16, un enregistrement de l'écran aussi.
> - *(iPhone sans code)* Restaurer une sauvegarde de cet iPhone peut rendre des notes effacées.
> - Un téléphone piraté, ou une app à qui vous avez ouvert l'accessibilité, peut tout lire.
> - Si l'on vous force à ouvrir votre téléphone, vous pouvez tout effacer sans ouvrir le carnet.

Chaque menace « pas protégé » a sa phrase. Un test du lot C1 garde qu'elle existe, et que l'app dit ces phrases mot pour mot.
Il ne juge pas si elles sont vraies : cela se relit à la main, ici. La phrase « iPhone sans code » vaut aussi quand le code est venu
après la première note, et carnet fermé (section 9). Sur iPhone, avec l'option (a) du point 17, celle du clavier
perd « , surtout si vous l'avez ajouté, ». Le téléphone piraté reste hors du premier écran : il inquiète sans aider.

### Un petit module natif à nous

`expo-screen-capture` sait poser `FLAG_SECURE`. Écarté, car sur Android :
- son manifeste ajoute `READ_EXTERNAL_STORAGE`, `READ_MEDIA_IMAGES` et `DETECT_SCREEN_CAPTURE` (vérifié). Google Play limite
  la deuxième (vérifié) ;
- il s'inscrit pour **détecter** les captures dès le lancement (vérifié : `OnCreate`, et Expo crée tous ses modules au départ).
  Sur Android 14 et suivants, le système prévient alors la personne à chaque capture, dans toute l'app. Une app de prière
  semblerait la surveiller ;
- ôter la permission `DETECT_SCREEN_CAPTURE` ferait sans doute échouer cette inscription (**supposé**).

Un module local (`apps/mobile/modules/device-guard`) fait le peu qu'il faut, sans aucune permission :

| Fonction | Android | iOS |
|---|---|---|
| Cacher l'écran | Pose et ôte `FLAG_SECURE` | Cache opaque quand l'app cesse d'être active, ou que l'écran est enregistré ou diffusé |
| Garder la clé (section 6) | Emballe, déballe, détruit, par le Keystore | — (`expo-secure-store` suffit) |
| Exclure des sauvegardes | — (règles du manifeste, lot T) | `isExcludedFromBackup` sur le dossier `vault/`, reposé à chaque écriture, comme Apple le demande |
| Champ discret | Demande de ne pas apprendre ; texte hors de l'état d'écran (`setSaveEnabled(false)`) | Refus des claviers ajoutés, selon le point 17 |
| Réserver aux outils d'accessibilité | `setAccessibilityDataSensitive`, sur la vue qui contient le carnet (ses enfants suivent, vérifié) | — |

- React Native 0.88 ne propose pas la demande de ne pas apprendre, et réécrit les options du clavier quand `returnKeyType` ou
  `disableFullscreen` change (vérifié). Le module la pose à la création du champ et à chaque prise du focus ; le carnet ne
  change aucune de ces deux propriétés. Si l'essai E11 échoue : un champ natif à nous.
- Aucun module Expo installé n'offre l'exclusion des sauvegardes d'iOS (vérifié dans `expo-file-system` et `expo-sqlite`). Le même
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
| À écrire nous-mêmes | Ouverture, contrôle, clé | L'enveloppe : format, bourrage, contrôle. Une centaine de lignes (estimation). Et la clé | Découpage des notes |
| Écueil | Voir 5.2 | Une enveloppe à soi se relit de près | Au-delà de 2 Ko environ, d'anciens iOS ont refusé l'écriture (vérifié) ; sur iOS, les données survivent à la désinstallation (vérifié) ; sur Android, une lecture peut les détruire (section 6) |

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
- **`expo-crypto` chiffre en AES-GCM, dans Expo Go** (vérifié).

### 5.3 Choix : B

Recommandé pour les raisons qui suivent ; **décidé par le propriétaire le 25 décembre 2026**.

1. Le besoin est petit : quelques kilooctets, lus et écrits d'un bloc, sans recherche. SQLCipher sert les grandes bases.
2. Le chiffrement est celui du téléphone, que le système met à jour. L'app n'embarque aucune bibliothèque à surveiller.
3. L'enveloppe, le verrou, les écrans et l'effacement s'écrivent et s'essaient dans Expo Go. Le build natif reste nécessaire
   pour la clé d'Android, l'écran et les sauvegardes.
4. Clé emballée et notes tiennent dans la même base, donc dans la même transaction (section 6). Avec A, la clé emballée ne peut
   pas être dans la base qu'elle ouvre.
5. Pour les stores, le cas est plus simple (section 11).

**Écart avec la spécification**, qui nomme SQLCipher (section 2). Le fond reste tenu : une base à part, chiffrée, illisible sans
la clé. Le prototype demandé est fait : aller et retour sur Android, clé comprise, à l'émulateur (section 12, lot C2).

**Contre B** : le format est à nous. Donc il est petit, écrit, testé avec un vrai AES-GCM, et relu sous deux angles, comme un lot
du moteur. **Pour A** : un format connu, et rien à inventer.

**Si l'on revenait à A** : le build de développement (C0) passe devant, et les lots C2 à C5 ne s'essaient plus dans Expo Go.
Il faut `useSQLCipher: true` dans `app.json`, le contrôle de `cipher_version`, une clé brute de 64 caractères hexadécimaux
(`PRAGMA key = "x'…'"`), la lecture de `sqlite_master` pour savoir si la clé est bonne, OpenSSL 3.5 imposé, l'avis de licence
dans l'app. L'essai E2 change aussi : plus de bloc à mesurer.

### 5.4 Le coffre (option B)

Base `vault.db`, seule dans le dossier `vault/`. Une table, une ligne :

| Colonne | Contenu |
|---|---|
| `id` | Toujours 1 |
| `format` | Version de l'enveloppe, 1 |
| `wrapped_key` | Android : clé et verrou, emballés par le Keystore. iOS : vide |
| `box` | Nonce (12 octets), texte chiffré, marque d'authenticité (16 octets) |

- **Clair** : JSON en UTF-8, complété jusqu'à un multiple de 4 096 octets. La taille du fichier ne dit donc ce qu'on a écrit
  qu'à 4 Ko près. `auto_vacuum = FULL`, posé avant la première table : le fichier rend la place d'un texte raccourci. Sans lui,
  il garderait la taille du plus long jamais écrit.
- **Chiffre** : AES-256-GCM. Nonce tiré au hasard à chaque écriture, par `expo-crypto`, jamais fourni par l'app.
- **Donnée liée** (`additionalData`) : nom et version du format, `vigilia-vault/1`. Un bloc d'un autre format est refusé.
- **Relu avant d'être écrit** : l'app rouvre le bloc qu'elle vient de sceller, et compare. Il va remplacer le seul qui existe.
- **Octets mis à zéro** : le clair, scellé ou rouvert, et chaque copie de la clé que le code de Vigilia tient, dès qu'ils ne servent plus.
  Les chaînes, non : JavaScript ne le permet pas. Sur Android, une copie de plus échappe à l'app : l'entrée déballée que le module rend à
  Expo, à l'ouverture et avant chaque note (lu dans le code d'Expo). Elle ne quitte pas la mémoire de l'app.
- **Écriture** : SQLite remplace la ligne en une transaction ; une coupure laisse l'ancienne. `secure_delete` allumé.
- **Limite** : 64 Ko de clair. Au-delà, l'app refuse la suite et le dit, sans rien perdre.
- **Bloc abîmé** : AES-GCM le refuse. L'app dit que le carnet ne s'ouvre pas ; elle ne montre jamais un texte partiel.
- **Format plus récent** : une version suivante de l'app l'a écrit. Il n'est pas abîmé, et l'app ne propose jamais de l'effacer
  (section 6). Règle pour tout format suivant : garder la table `vault` et sa colonne `format`, et le `format` de l'entrée de la
  clé. C'est à eux que l'ancienne version le reconnaît.
- **Abîmé, ou panne ?** Le téléphone répond la même chose dans les deux cas (vérifié dans `expo-crypto`), et seul le premier propose
  d'effacer. L'app lui fait donc sceller et rouvrir une page vide, puis essaie le bloc une seconde fois.
- Une ancienne copie du fichier remise à sa place s'ouvrirait, si la clé vit encore : le format ne le voit pas. Sans gravité ici.

## 6. Clé

256 bits, tirés par `AESEncryptionKey.generate()` à la première note, écrits en base64. Le verrou, allumé ou éteint, est dans la
même entrée : les deux se lisent ensemble, ou pas du tout. L'entrée retient aussi si une sauvegarde de l'iPhone a pu l'emporter :
le trousseau ne sait pas le redire. La clé ne sert, et ne reste en mémoire, qu'après l'accord de la
personne. Savoir si le verrou est allumé demande pourtant de lire cette entrée avant l'accord : les octets de la clé sont mis à
zéro aussitôt, mais le texte base64 qui les portait est passé en mémoire. **Aucune récupération** : ni question secrète, ni copie,
ni code maître, ni envoi.

| | Android | iOS |
|---|---|---|
| Lieu | Emballée par une clé AES du Keystore, qui n'en sort pas ; rangée dans `vault.db` | Trousseau, par `expo-secure-store` ~58.0.4 |
| Écriture | Dans la **même transaction** que les notes : la clé et les notes existent ensemble, ou pas du tout | La clé d'abord ; la relire, comparer ; ensuite la base. Un échec lève une erreur (vérifié). Avant chaque note suivante, regarder si le trousseau a encore cette clé, et la lui rendre sinon |
| Accès | Notre module : `KeyStore.getKey`, jamais `containsAlias` | Classe d'accès du point 14, à passer **à chaque écriture** |
| Essai dans Expo Go | `expo-secure-store`, pour essayer seulement : jamais dans un build | Le même code que dans le build |

**Pourquoi pas `expo-secure-store` sur Android** (vérifié dans son code et dans celui d'Android) :
- **Lire peut détruire.** Si le Keystore ne répond pas, `containsAlias` dit « absent ». La bibliothèque efface alors l'entrée et
  rend `null`. Une panne d'un instant perdrait les notes pour toujours. Fréquence : pas mesurée.
- **Écrire peut remplacer.** Dans la même panne, elle crée une nouvelle clé du Keystore sous le même nom : l'ancienne entrée ne
  s'ouvre plus.
- **Un échec d'écriture se tait** : elle ne regarde pas la réponse de `commit()`, et la relecture vient de la mémoire, pas du
  disque.
- À l'effacement, elle laisse la clé du Keystore, et un fichier `SecureStore.xml` vide qui dit que le carnet a servi.

**Avant de tirer une clé**, l'app ouvre la base pour de bon, et constate qu'elle est vide. Demander si le fichier existe ne suffit
pas : `expo-file-system` répond « non » aussi quand il n'a pas pu regarder (vérifié), et une clé neuve rendrait les notes
illisibles.

Règles du module Android :
- Lire n'efface jamais rien.
- Jamais de nouvelle clé du Keystore tant que `vault.db` a une ligne.
- Android 12 et suivants : `getKey` rend « absente », ou lève une erreur en cas de panne (vérifié sur Android 14). Android 11 et
  avant : il peut répondre « absente » dans les deux cas (vérifié sur Android 11). La phrase montrée propose donc de réessayer.

| Clé | Base | Sens | Ce que voit la personne |
|---|---|---|---|
| Lue | Présente | Normal | Ses notes |
| Absente | Absente | Jamais servi, ou effacé | Page vide |
| Lue | Absente | iOS, après une réinstallation : le trousseau survit | Page vide ; une nouvelle clé remplace l'ancienne à la première note |
| Absente | Présente | Clé perdue ; ou panne, sur Android 11 et avant | « Votre téléphone ne retrouve pas la clé de ces notes. Sans elle, personne ne peut les lire. » « Réessayer », « Effacer et recommencer », « Plus tard » |
| Lue | Ne s'ouvre pas, ou son contenu n'a pas la forme attendue | Bloc abîmé, pour de bon | « L'app n'arrive pas à lire ce carnet. Rien n'est effacé. » « Réessayer », « Effacer et recommencer », « Plus tard » |
| Lue ou absente | D'une version plus récente de l'app | L'app a été remise à une version plus ancienne | La même phrase que pour une erreur, en attendant mieux : la bonne dirait de mettre l'app à jour (lot C5, mots à valider). Jamais « Effacer et recommencer » |
| Erreur | Présente ou non | Passager | « Votre téléphone n'a pas pu ouvrir le carnet. Rien n'est effacé. Réessayez. » « Réessayer », « Plus tard » |

Seul « Effacer et recommencer » efface, après confirmation. Une erreur du téléphone n'y mène **jamais**.

| Événement | La clé | Les notes |
|---|---|---|
| Empreinte ou visage ajouté, ôté | Reste : elle n'y est pas liée | Restent |
| Code du téléphone changé | Android : reste (essayé à l'émulateur). iOS : reste (**supposé**) | Restent |
| Code posé après la première note, iOS | Récrite hors des sauvegardes à l'ouverture suivante ; une ancienne sauvegarde la garde | Restent |
| Code du téléphone ôté | Android : reste (essayé à l'émulateur). iOS : perdue avec le choix (b) du point 14 (vérifié) | Android : restent. iOS : perdues avec (b), sauf si le carnet est resté ouvert et qu'une note s'écrit encore : l'app rend alors la clé au trousseau |
| Désinstallation, Android | Perdue (vérifié) | Perdues |
| Désinstallation, iOS | Peut rester, seule (vérifié) | Perdues |
| « Effacer les données » de l'app, dans les réglages d'Android | Perdue | Perdues |
| Nouveau téléphone, restauration | N'y sert pas | Perdues ; page vide, ou carnet illisible si le fichier a suivi |
| Mise à jour de l'app ou du système | Reste ; une panne du Keystore est possible, rare (**supposé**) | Restent |

## 7. Verrou

| Option | Ce qu'elle protège | Limite |
|---|---|---|
| **a. Verrou du téléphone** (`expo-local-authentication` ~58.0.3) : empreinte, visage, ou code du téléphone | Un proche à qui l'on prête le téléphone ouvert, et qui ne peut pas le déverrouiller | Qui déverrouille le téléphone ouvre le carnet : par le code, ou par une empreinte ou un visage déjà enregistrés. C'est l'app qui ferme la porte ; la clé n'en dépend pas |
| b. Clé liée aux empreintes | Aussi le proche qui connaît le code : ajouter son empreinte détruit la clé, donc les notes, sans les lire | **Pas** le proche dont l'empreinte est déjà enregistrée. Une empreinte ajoutée par la personne elle-même détruit ses notes. Demande une biométrie forte (vérifié) |
| c. Code propre à l'app | Tous ces proches | Un code de plus, qu'on oublie, donc des notes perdues ; freiner les essais ; un secret court à étirer. Beaucoup de code sensible |

**Choix proposé : a**, allumé au départ quand le téléphone a un code, et facultatif. L'option b peut s'ajouter plus tard sans
changer le format. L'option c est écartée.

### Ouvrir

- La demande part dès qu'on touche « Confession ». Elle est la même, qu'il y ait des notes ou non. Un refus laisse le carnet
  fermé.
- Niveau : `strong` à partir d'Android 11 ; `weak` avant, car « biométrie forte ou code » n'y est pas permis (vérifié). `weak`
  accepte un visage de classe 2, plus facile à tromper : 7 à 20 % des leurres passent, contre 7 % au plus en classe 3 (vérifié).
- Les deux systèmes n'emploient pas les mêmes mots (vérifié). Table des réponses, avec son test :

| Réponse | Android | iPhone | Carnet |
|---|---|---|---|
| Accord | `success` | `success` | S'ouvre |
| Téléphone sans code | `getEnrolledLevelAsync()` rend `NONE`, **et** la demande répond `not_enrolled` | `NONE`, **et** la demande répond `passcode_not_set` | S'ouvre, avec : « Votre téléphone n'a pas de code : qui l'ouvre peut lire ce carnet. » |
| Toute autre | Refus, trop d'essais, capteur en panne… | Les mêmes, et `not_enrolled` : il y veut dire « aucune biométrie », un code peut exister | Reste fermé |

- **La demande d'empreinte rend elle-même l'app inactive** : ne pas la prendre pour un départ, sinon le carnet se referme
  aussitôt ouvert. Le cas a son test.
- **Après l'accord, rien ne se lit tant que l'app n'est pas revenue au premier plan** : ni la clé, ni la base. Si elle ne
  revient pas en cinq secondes, sommeil du téléphone compris (écran éteint au même instant), le carnet se ferme.
- **Éteindre le verrou demande de l'ouvrir d'abord.** Le réglage est avec la clé, pas dans les préférences : restaurer une
  sauvegarde ne peut donc pas l'éteindre. Réglage illisible : fermé. Avant la première note, ce choix n'est pas gardé.
- Android : `USE_BIOMETRIC` et `USE_FINGERPRINT` s'ajoutent, accordées sans question. iOS : une phrase pour Face ID, à écrire en
  français dans `app.json`.

### Fermer

Le carnet se ferme :
- par « Fermer », toujours visible ;
- dès qu'on quitte ses écrans, par « Retour » ou autrement : un téléphone prêté, ouvert sur la messe, n'a jamais un carnet ouvert
  derrière ;
- dès que l'app passe à l'arrière-plan, ou que l'écran s'éteint ;
- après dix minutes sans activité (point 15). Compte comme activité : toucher, écrire, dicter, faire défiler, agir par le lecteur
  d'écran. Le clavier ne passe pas par l'app : elle suit donc les changements du texte. Une minute avant, à l'écran et au
  lecteur d'écran : « Le carnet va se fermer. » « Garder ouvert ». Le délai court depuis l'accord : une panne laissée à l'écran
  se ferme aussi, sans prévenir, car il n'y a rien à perdre.

En lecture, l'écran reste allumé : au confessionnal, on parle et on écoute sans toucher. En écriture, non : le téléphone s'éteint
selon son propre réglage, et le carnet se ferme avec lui.

**Écrire avant de fermer** : le texte se scelle après une courte pause, et avant toute fermeture, délai compris. Si l'écriture
échoue, ou ne répond pas en cinq secondes, le carnet se ferme quand même et l'app le dit au retour. Une exception : si le téléphone
l'a arrêtée entre-temps, elle ne le sait plus (point 18).

**Mesurer un délai** : l'horloge de l'app (`performance.now()`) s'arrête quand le téléphone dort, et React Native arrête les
minuteurs d'une app en retrait sur Android (vérifié, section 15). Chaque délai se mesure donc aussi à l'heure du téléphone, la plus
longue des deux durées compte, et il se vérifie à chaque événement, retour compris.

## 8. Écrans et parcours

Entrée : onglet Prières, ligne « Confession ». **Rien ailleurs** : ni sur Aujourd'hui, ni au calendrier, ni dans la recherche, ni
à la reprise au lancement, ni dans les rappels (point 10). Aucune maquette n'existe : captures à montrer, comme en phase 6.

**Tant qu'aucune source n'est donnée**, « Confession » ouvre droit le carnet, avec une phrase au bas de la page : « La préparation,
l'examen de conscience et le déroulement ne sont pas encore dans l'app. Prenez votre livre. » Aucun bouton n'y mène. Ensuite,
« Confession » ouvre une page qui montre le carnet et les textes présents, et nomme les absents.

| Écran | Contenu | Aujourd'hui |
|---|---|---|
| Carnet, fermé | « Ouvrir », « Ce qui protège ce carnet », « Effacer ». Rien ne dit s'il y a des notes | Codable |
| Carnet, ouvert | La page de notes, en lecture, à la taille de texte de l'app ; « Écrire » ; « Fermer » ; « Ma confession est faite » ; « Effacer » ; « Options » | Codable |
| Options | Verrou allumé ou éteint ; garder le jour de ma confession (point 5) ; « Ce qui protège ce carnet » | Codable |
| Préparation | Prières avant la confession, d'une source donnée. L'acte de contrition manque aussi à la base ([devotions.md](../devotions.md)) | Absent |
| Examen | Questions d'une source relue par un prêtre, avec sa fiche | Absent |
| Déroulement | Les étapes, d'une source donnée, et les notes | Absent |

| Besoin | Chemin depuis l'app ouverte | Gestes |
|---|---|---|
| Relire ses notes au confessionnal | Prières, « Confession », l'empreinte | 2, et l'empreinte |
| Écrire une note | Le même, puis « Écrire » | 3, et l'empreinte |
| Tout effacer, carnet ouvert | Le même, puis « Effacer », « Oui, tout effacer » | 4, et l'empreinte |
| Tout effacer sans ouvrir | Prières, « Confession », refuser l'empreinte, « Effacer », « Oui, tout effacer » | 5 |

Écart avec l'objectif d'un geste : un de plus, comme pour les autres prières de l'onglet. Raccourcir voudrait dire montrer la
confession sur Aujourd'hui (point 10). Une fois les textes venus, il faudra un geste de plus. Le lot C7 l'écrit dans
[parcours-utilisateur.md](../parcours-utilisateur.md).

- **Une page, pas une liste** (point 16) : ni rang, ni ordre à ranger, ni nombre. Une liste pousserait à dresser un inventaire, ce
  qui peut nourrir un scrupule (**supposé** ; à demander au prêtre relecteur).
- **Jamais de nombre de notes**, ni à l'écran ni au lecteur d'écran. L'examen et le déroulement n'auront ni case à cocher ni
  avancement. L'app ne retient pas quelle question était à l'écran.
- Page vidée par erreur : « Remettre », tant que le carnet reste ouvert. Rien de plus n'est gardé sur le disque.
- **Aucun exemple de péché** nulle part : ni dans l'écran, ni dans les tests, ni dans les captures. La page vide dit « Écrire une
  note ». Les tests emploient une phrase neutre.
- Thème, taille du texte et 200 % : ceux de l'app. Le thème Église se choisit comme ailleurs.
- Lecteur d'écran : « Carnet ouvert », « Carnet fermé », « Carnet effacé », et il se place sur le titre de l'écran, jamais sur les
  notes. Le cache posé au départ de l'app lui cache aussi le contenu.
- « Mes données » nomme le carnet **toujours**, qu'il ait servi ou non : « … et le carnet de confession, s'il existe ».

## 9. Effacement total

Depuis le carnet, fermé ou ouvert. Confirmation (mots à valider) : « Toutes les notes de ce carnet seront effacées, s'il y en a.
Personne ne pourra les retrouver. » Sur un iPhone, la fin devient : « Restaurer une sauvegarde de cet iPhone pourrait les
rendre. » (menace 12), s'il n'a pas de code, s'il n'en avait pas à la première note, ou si le carnet est fermé : l'app ne le sait
alors pas sans lire la clé. Puis « Oui, tout effacer ». « Effacer mes données » fait la même chose, puis vide les
préférences.

| Ordre | Étape | Pourquoi à cette place |
|---|---|---|
| 0 | Poser la marque « effacement commencé » dans les préférences (`vault-erasure.v1`). Tant qu'elle existe, **toute écriture du carnet est refusée** | Une coupure se répare au lancement suivant, et ne passe pas pour une clé perdue |
| 1 | Annuler l'écriture prévue, attendre la fin de celle qui court, avec un délai (section 12, lot C2) ; fermer la base | Sinon une écriture en retard recréerait un carnet. `expo-sqlite` refuse d'effacer une base ouverte (vérifié). Le texte ouvert reste en mémoire jusqu'à l'étape 2 : si elle échoue, rien n'est perdu. Effacer ne passe donc **jamais** par la fermeture ordinaire, qui scelle d'abord |
| 2 | Android : détruire la clé du Keystore. iOS : ôter l'entrée du trousseau, puis la relire. Ensuite, oublier le texte et la clé | **Dès ici, les notes sont illisibles**, vieilles copies comprises. Sur Android, `deleteEntry` peut se taire sur une clé qui reste : née sous Android 7 ou 8, sur un téléphone passé à Android 9 (lu dans le code d'Android). Le module redemande donc la clé par `getKey`, et refuse s'il l'a encore ; `containsAlias` ne prouve rien (section 6). Limite d'iOS : menace 12 |
| 3 | Effacer `vault.db` et ses fichiers voisins (`-journal`, `-wal`, `-shm`), puis le dossier `vault/` | `deleteDatabaseAsync` ôte les quatre (vérifié). Sur Android, il se tait si un fichier voisin résiste, et refuse d'agir si la base n'est déjà plus là (vérifié) : à la reprise, ôter les voisins un à un avec `expo-file-system`, déjà installé |
| 4 | Constater que le dossier n'existe plus | Ne rien dire sans l'avoir constaté |
| 5 | Ôter la marque, puis le dire | |

| Issue | Marque | Ce que dit l'app |
|---|---|---|
| Tout effacé | Ôtée | « Votre carnet est effacé. » |
| Étape 2 en échec, la clé se lit encore | **Ôtée avant de parler** : rien ne reprendra seul, et l'on peut écrire de nouveau | « L'effacement n'a pas abouti : rien n'a changé. Réessayez. » |
| Étape 2 en échec, la clé ne se lit plus | Gardée | « L'effacement n'est pas fini. L'app le reprendra à sa prochaine ouverture. » |
| Clé détruite, fichier resté | Gardée | « Vos notes ne peuvent plus être lues. L'app finira d'ôter le fichier à sa prochaine ouverture. » |
| Coupure, sans réponse montrée | Gardée | Rien : reprise au lancement |
| « Effacer mes données » : carnet effacé, préférences restées | Ôtée | « Votre carnet est effacé. Le reste n'a pas pu l'être. Réessayez. » |

- **Reprise au lancement** : toutes les étapes, destruction de la clé comprise, avant toute ouverture du carnet.
- **« Effacer mes données »** : le carnet d'abord. Si la clé se lit encore, l'app s'arrête là : rien n'a changé, ni ici ni dans les
  préférences. Si la clé est détruite, elle vide les préférences, sauf la marque tant que le fichier reste. Aujourd'hui, la
  phrase « L'effacement n'a pas abouti : rien n'a changé » suit tout échec (vérifié dans `erase-data.tsx`) : elle deviendrait
  fausse. Le lot C3 la remplace par cette table.
- **Limites dites** : une copie faite par la personne hors de l'app (copie d'écran sur iPhone, photo) ne s'efface pas. Sur iPhone,
  voir la menace 12. La mémoire du téléphone peut garder un temps d'anciens blocs : chiffrés, et sans clé.

## 10. Plan d'essai

**Fin de phase** : E1 à E13 passés sur l'émulateur ; E2, E3, E6 à E9 et E12 refaits sur un vrai téléphone Android ; I1 à I8 sur un
vrai iPhone. E14 et E15 demandent l'accès root (point 12). Sans eux, la phase peut finir, mais le bilan écrit que les fichiers du
build diffusé n'ont pas été lus. Aucune commande ci-dessous n'a encore été lancée.

Conditions :
- Build de développement : `run-as` y donne les fichiers de l'app. **Expo Go ne convient pas** : son manifeste n'est pas
  « debuggable » et autorise la sauvegarde (vérifié sur l'APK 58.0.6). N'y écrire **aucune vraie note**.
- L'AVD `Pixel_9` a une image avec Google Play (vérifié) : pas d'accès root (**supposé**).
- Lancer depuis Git Bash, avec `MSYS_NO_PATHCONV=1`. PowerShell 5.1 abîme un fichier binaire redirigé par `>`.
- Une phrase sans aucun sens, le témoin, écrite dans une note : `TEMOIN-7Q2X-ORANGE`.
- « Copier les fichiers » : arrêter l'app (`adb shell am force-stop org.vigilia.app`), puis prendre son dossier
  (`adb exec-out run-as org.vigilia.app tar -cf - . > avant.tar`), `/data/user_de/0/org.vigilia.app` de même, et
  `/sdcard/Android/data/org.vigilia.app`. Faire `vide.tar` avant la première note.
- Une absence ne prouve rien sans un **contrôle** qui montre que l'essai sait trouver.

| N° | Essai | Geste | Attendu |
|---|---|---|---|
| E1 | **Contrôle de la recherche** | Donner à `scripts/search-marker.mjs` un fichier fabriqué où le témoin est caché en UTF-8, UTF-16, hexadécimal et base64 (ses trois écritures), et la vraie clé d'un bloc en octets, en hexadécimal et en base64 ; coupés en lignes, écrits en UTF-16, et codés deux fois | Tout est **trouvé**. Sinon, E2 ne prouve rien |
| E2 | **Fichiers illisibles hors de l'app** | Écrire le témoin, fermer, arrêter l'app, la rouvrir et **relire le témoin** ; copier les fichiers ; lancer la recherche. Elle essaie comme clé chaque suite de 32 octets, sous ces trois formes, des fichiers nouveaux ou changés depuis `vide.tar` | Le témoin se relit dans l'app, et n'est dans aucun fichier. Aucune suite n'ouvre le bloc. Bloc de 4 096 octets ou un multiple, plus 28 |
| E3 | La base seule ne sert à rien | Désinstaller, réinstaller, remettre l'ancien `vault.db`, ouvrir le carnet | « … ne retrouve pas la clé de ces notes ». Si elles s'ouvrent, la clé est dans le code ou dans le fichier |
| E4 | Journaux | `adb logcat -d > journal.txt` après avoir écrit, fermé, rouvert, perdu la clé, effacé | Ni témoin, ni « confession », ni « carnet » |
| E5 | Écran | `adb exec-out screencap -p > ecran.png`, carnet ouvert, puis une de ses feuilles ; les apps récentes ; la page de la messe | Carnet et feuille : noirs. Apps récentes : vide. Messe : visible (le contrôle) |
| E6 | Verrou et fermeture | `adb emu finger touch 1` ; refus ; « Fermer » ; « Retour » puis la messe ; quitter et revenir ; dix minutes sans rien faire, puis en écrivant et en faisant défiler ; téléphone sans code ; écran éteint dès l'empreinte acceptée, rallumé une minute après | Une seule demande par ouverture, et une nouvelle après l'écran éteint ; jamais de note derrière la demande ; prévenu avant de fermer ; rien de perdu |
| E7 | **Effacement total** | Effacer, copier les fichiers dans `apres.tar`, comparer à `vide.tar` | Aucun fichier de plus ; témoin absent |
| E8a | **Contrôle de la remise** | Sans effacer dans l'app : arrêter l'app, ôter `vault.db` à la main, le remettre avec son propriétaire et ses droits, rouvrir | Les notes **s'ouvrent**. Sinon, E8b ne compte pas |
| E8b | **L'effacement tient face à une vieille copie** | Le même, après l'effacement total dans l'app | « … ne retrouve pas la clé de ces notes ». Si elles s'ouvrent, l'étape 2 ne marche pas |
| E9 | Sauvegarde et transfert | `adb shell bmgr backupnow org.vigilia.app`. Puis le script de transfert d'Android en entier (`backup_enable_d2d_test_mode`, transport `D2dTransport`, désinstaller, réinstaller), deux fois : sur un build **sans** nos règles, puis avec. Remettre le mode à 0 | Sauvegarde refusée. Sans les règles, `vault.db` **arrive**, illisible : c'est le contrôle. Avec elles, rien n'arrive |
| E10 | Coupures et échecs | Arrêter l'app pendant une écriture, et pendant un effacement. Échec simulé à l'étape 2, note ajoutée, relance | Ancien ou nouveau texte, jamais un mélange ; effacement fini au lancement suivant ; après un échec dit, la note ajoutée est **toujours là** |
| E11 | Clavier et état du champ | `adb shell dumpsys input_method`, champ actif, après un changement de ses propriétés. Un essai du module relit l'état que le champ donne au système. « Ne pas conserver les activités » allumé : quitter, revenir | `imeOptions` contient `0x1000000`, `inputType` contient `0x80000`. Témoin absent de l'état ; carnet fermé au retour |
| E12 | Lecteur d'écran, 200 %, loupe | TalkBack : écrire, relire, fermer, effacer ; attendre la fermeture. Puis à 200 %, puis avec la loupe d'Android | Tout se fait et s'annonce ; aucun nombre de notes. Effet de `FLAG_SECURE` sur la loupe : inconnu |
| E13 | Build « release », sans root | Relire son manifeste (`allowBackup`, règles, permissions, non « debuggable ») ; `run-as` ; refaire E4, E5, E6 | Manifeste comme prévu ; `run-as` refusé ; mêmes résultats |
| E14 | Build « release », avec root | Refaire E2 et E7 en lisant `/data/data/org.vigilia.app`, et les aperçus gardés par le système | Mêmes résultats |
| E15 | Ce qui n'est **pas** protégé | Avec root, lire la mémoire de l'app, carnet ouvert | Témoin sans doute lisible : c'est ce que dit la menace 21. À noter, pas à cacher |

| N° | iPhone | Attendu |
|---|---|---|
| I1 | Simulateur : lire le dossier de l'app (`xcrun simctl get_app_container booted org.vigilia.app data`), lancer la recherche d'E2 | Témoin et clé absents |
| I2 | Marque d'exclusion sur `vault/`, après chaque écriture | Présente |
| I3 | Apps récentes, appel entrant, centre de contrôle ; enregistrement et diffusion de l'écran (iOS 17 et suivants) | Cache opaque |
| I4 | Face ID refusé, accepté, permission ôtée ; aucune biométrie enregistrée ; pas de code | Fermé, ou code du téléphone proposé ; ouvert seulement dans les cas de la section 7 |
| I5 | Sauvegarde, puis restauration sur un autre iPhone | Page vide ou carnet illisible, jamais lisible |
| I6 | **Effacer** ; lire l'état de la clé et de la base (« Voir le détail ») ; désinstaller, réinstaller, relire | Clé absente, base absente, les deux fois |
| I7 | **Sauvegarder, effacer, restaurer le même iPhone** | Les notes ne reviennent pas. Avec le choix (a) du point 14, ou sans code, elles le pourraient |
| I8 | VoiceOver, 200 %, clavier ajouté | Comme E12 ; clavier selon le point 17 |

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
| Enveloppe, base, effacement (option B) | Oui, sauf détruire la clé du Keystore | Oui |
| Clé | iPhone : comme dans le build. Android : `expo-secure-store`, pour essayer seulement | Oui |
| SQLCipher (option A) | Non | Oui |
| Verrou | Android : oui. iPhone : Touch ID et code ; **pas Face ID** (vérifié) | Oui |
| Écrans, phrases, tests | Oui | Oui |
| Module natif, règles de transfert | Non | Oui |
| Preuve de fin de phase | **Non** | Oui |

Sans le module natif, un build diffusé **refuse d'ouvrir le carnet** et le dit. Seul le mode développement s'en passe, avec un
avertissement à l'écran. Ce refus arrive avec les premiers écrans (C5).

**Ce que cela demande au propriétaire**
- Android : aucun compte. `npx expo run:android` compile sur le poste, qui a déjà le JDK 21, le NDK 27.1 et CMake 3.22.1 (vérifié).
  Il manque les build-tools 37 (vérifié). Gradle les téléchargerait avec ses dépendances (**supposé**), taille **pas mesurée** :
  à accepter. Compiler depuis `D:`, chemin court, hors de OneDrive.
- Un téléphone Android, un câble, le débogage USB allumé. L'émulateur suffit pour coder.
- iPhone : le Mac du collaborateur, Xcode, un iPhone et un compte Apple. Ce qu'un compte gratuit permet est **à vérifier**.
- Pas d'EAS : il enverrait le projet à un service. Pas de compte Expo.

| Lot | Contenu | Fichiers (`apps/mobile/`, sauf mention) | Preuves | Dépend de |
|---|---|---|---|---|
| T | Règles de transfert d'Android : chaque domaine exclu. **À part, avant tout build Android diffusé** : les préférences sont déjà concernées | Greffon de configuration, `app.json` (et `configureAndroidBackup: false` chez `expo-secure-store`, quand il viendra) ; `docs/vie-privee.md` | Manifeste relu après `expo prebuild`, sans compiler ; puis E9, sur les préférences | rien ; C0 pour E9 |
| C0 | Build de développement à blanc : l'app actuelle, son manifeste, son poids | `docs/publication.md` | App ouverte ; permissions relues | Accord sur les téléchargements |
| C1 | Logique pure : document, bornes, vieilles notes, états, réponses du téléphone, délai, phrases | `src/confession/notebook.ts`, `vault-session.ts`, `notebook-words.ts` | Vitest : chaque état ; demande d'empreinte prise pour un départ ; une phrase par menace « pas protégé » ; aucun mot de reproche (liste fermée) | rien |
| C2 | Coffre et clé. **Commence par l'essai que demande la spécification** : aller et retour sur Android | `src/confession/sealed-box.ts`, `vault-port.ts`, `device-vault.ts` ; `package.json`, `app.json` | Vitest avec le vrai AES-GCM de Node : aller et retour, un octet changé, mauvais format, taille ; les cinq cas clé et base ; Keystore qui ne répond pas : rien n'est effacé | C1 ; **point 1** |
| C3 | Effacement, partout : carnet, « Effacer mes données », reprise au lancement | `src/confession/erase-vault.ts`, `src/screens/settings/erase-data.tsx`, `my-data-words.ts`, `src/backup/clean-up-at-launch.ts` ; `docs/vie-privee.md` et `test/documents/kept-data.test.ts`, qui échoue sans la ligne de `vault-erasure.v1` | Chaque issue de la section 9 ; panne à chaque étape ; écriture en route, et départ de l'app, pendant l'effacement ; échec dit, note ajoutée, relance : la note reste | C2 |
| C4 | Verrou et fermeture | `src/device/phone-lock.ts`, `src/confession/use-vault-session.ts` ; `test-ui/support/fake-vault.ts` ; `package.json`, `app.json` (phrase de Face ID) | Table des réponses, par système ; quitter l'écran ferme ; le délai prévient et scelle | C2 ; point 2 |
| C5 | Écrans, **sans entrée dans l'app** : on y va par un lien, en développement. Refus d'ouvrir sans le module | `src/app/confession/index.tsx`, `src/screens/confession/*.tsx` | `test-ui/confession.test.tsx` ; captures dans les trois thèmes, à 100 et 200 % | C3, C4 |
| C6 | Module natif : écran, clé d'Android, champ, sauvegarde d'iOS. Outil de recherche des essais | `modules/device-guard/` (Kotlin, Swift, TypeScript) ; `scripts/search-marker.mjs` et son test | E1 à E3, E5, E8, E11 | C0, C2 |
| C7 | **En dernier** : la ligne « Confession » dans Prières, et les documents | `src/screens/prayers/prayer-list.ts` ; `docs/vie-privee.md`, `parcours-utilisateur.md`, `THIRD_PARTY_LICENSES.md` | Rien sur Aujourd'hui, la recherche, la reprise, les rappels ; le carnet n'est jamais dans une sauvegarde, et l'app le dit avant de la créer ; restaurer n'éteint pas le verrou. **28 décembre 2026** : l'examen et le cahier peuvent entrer dans une sauvegarde, si la personne le demande (point 13 ; [ADR 0016](0016-le-melange-des-deux-versions.md)) | C5, C6 |
| C8 | Preuve sur Android, bilan | `docs/` | E1 à E15 | C7, T |
| C9 | iPhone, par le collaborateur | `modules/device-guard/ios/` | I1 à I8 | C6 ; un Mac ; points 14 et 17 |
| C10 | Préparation, examen, déroulement : un lot `content/` par source | `content/sources/`, base, écrans | `verifier-droits` ; relecteur et date dans la base | Source et relecture (point 8) |

```
sans réponse        : C1, et T (sa preuve complète attend C0)
après le point 1    : C2, puis C3 et C4, puis C5 (dans Expo Go)
après l'accord C0   : C0, puis C6, C7, C8, C9
après la source     : C10
```

### État des lots (25 décembre 2026)

**T, codé, pas essayé sur un téléphone.** Le greffon `apps/mobile/plugins/with-no-data-transfer.ts` écrit deux fichiers de règles et pose
leurs deux attributs dans le manifeste.
- `data_extraction_rules.xml` (Android 12 et suivants) : sauvegarde en ligne et transfert direct. `full_backup_content.xml` : Android 11 et
  avant. Les neuf domaines d'Android y sont exclus **un par un** : exclure `root` n'exclut pas les autres (vérifié dans le code du SDK 36).
- Pas de section `cross-platform-transfer` (transfert vers un iPhone, depuis Android 16 QPR2) : ce transfert demande
  `allowBackup` à `true` et des réglages que l'app n'a pas. L'écrire serait commencer à s'y inscrire (lu dans le code d'Android ; **pas testé**).
- Vérifié sans compiler : manifeste et fichiers relus après `expo prebuild`, dans une copie ; `aapt2` accepte les règles. Pas
  vérifié : le manifeste que Gradle fusionne avec ceux des bibliothèques (C0), et le transfert entre deux téléphones (E9).
- Le greffon est le premier de la liste d'`app.json` : Expo l'applique donc en dernier, et aucun autre ne défait ses règles. Un test le garde.

**C1, codé, montré nulle part.** `src/confession/` : `notebook.ts`, `vault-session.ts`, `instant.ts` (durées, sommeil compris),
`notebook-words.ts`, et `owner-choices.ts`, qui réunit les valeurs recommandées des points 3, 5, 6, 7, 14, 15 et 17. Une réponse
du propriétaire s'y porte d'une ligne, et remplace l'option de la colonne « Recommandé » (section 13) : un test garde les deux
d'accord. Les autres essaient les deux options, et n'échouent pas pour une réponse. Ces valeurs ne tranchent rien : la colonne
« D'ici là » vaut pour tout ce qui serait diffusé.

Ce que ce lot a trouvé, à régler plus loin :

| Trou | Ce que fait C1 | À régler |
|---|---|---|
| Où garder la demande « garder le jour de ma confession », avant la première confession ? Aucune section ne le dit | Il la reçoit en argument, et ne la garde pas | C5 |
| Bloc abîmé, ou contenu qui n'a pas la forme attendue : la section 6 n'avait ni phrase ni sortie | Phrase et ligne ajoutées à la section 6. Il propose d'effacer, comme une clé perdue. Mots à valider | C5 |
| Réponse du téléphone reçue, mais l'app ne revient pas au premier plan (écran éteint au même instant) | Rien ne se lit avant le retour ; après cinq secondes, sommeil compris, il faut une nouvelle demande. Durée **supposée** | À mesurer en C4 |
| Coffre qui ne répond plus à la fermeture | Le carnet se ferme au bout de cinq secondes, durée **supposée**. Si l'écriture aboutit quand même après, l'app ne parle pas de perte | À mesurer en C4. **C2, codé** : une lecture attend la fin de l'écriture en cours, et le coffre abandonne un téléphone muet, sauf pendant qu'il garde la clé |
| Dernière écriture refusée à la fermeture : l'app le dit au retour, carnet ouvert (fermé, ce serait montrer qu'il a servi) | Elle ne le sait plus si le téléphone l'a arrêtée entre-temps | Proposé, à confirmer par le propriétaire : point 18 |
| iPhone sans code à la première note, code posé ensuite : la clé reste dans la sauvegarde, et une ancienne sauvegarde la garde | L'app ne regarde que le code du jour : la promesse « Personne ne pourra les retrouver » serait alors trop forte. La même phrase, au-dessus de la page vide, l'est aussi sur un iPhone sans code | **C2, codé** : la clé se récrit dès qu'un code existe, et retient qu'une ancienne sauvegarde a pu l'emporter ; les phrases en tiennent compte. C5 : la phrase de la page vide |

**C2, codé, montré nulle part.** `src/confession/` :

| Fichier | Rôle |
|---|---|
| `vault-port.ts` | Contrat : les réponses du coffre, et ce que le téléphone lui donne. Un code, jamais une note, une clé ni un mot du téléphone |
| `sealed-box.ts` | Enveloppe (section 5.4). Le chiffre arrive en argument |
| `key-entry.ts` | Entrée de la clé : clé, verrou, trace des sauvegardes |
| `vault.ts` | Le coffre, une chose à la fois : ouvrir, sceller, régler le verrou, fermer |
| `vault-base.ts` | `vault.db` : une ligne, une transaction, `secure_delete` |
| `secure-store-keeper.ts` | La clé dans le trousseau, avec la classe d'accès du point 14 à chaque écriture |
| `device-vault.ts` | Le lien avec `expo-crypto`, `expo-sqlite` et `expo-secure-store` |

- **Une app Android compilée ne garde rien** sans le module du lot C6 : le coffre se dit indisponible et n'écrit rien. `expo-secure-store` n'y entre même
  pas : `package.json` l'exclut de la liaison automatique, pour Android seulement. Expo Go a le sien : on y essaie, en développement.
  Vérifié avec `expo-modules-autolinking` ; pas encore dans un build (C0).
- **Permissions inchangées** : le projet Android que fait `expo prebuild` est le même, octet pour octet, avec et sans les deux paquets.
  Pas vérifié : le manifeste que Gradle fusionne ensuite (C0).
- **Ordre d'une première note** : base ouverte pour de bon et trouvée vide, clé tirée, bloc scellé et relu, clé gardée et relue,
  puis la ligne. Une coupure laisse au pire une base vide, et une clé seule, que la note suivante remplace.
- **Clé disparue du trousseau, carnet ouvert** : avant chaque note, le coffre la relit. Si elle manque, il la rend au téléphone, et ne
  dit la note gardée qu'ensuite. Ne pas pouvoir la relire n'empêche pas d'écrire.
- **Tout ce qui n'écrit rien a un délai** (**supposé**, à mesurer en C4) : dix secondes pour lire, pour tirer une clé et pour sceller ;
  deux pour les questions dont on peut se passer. Après un délai dépassé, la réponse en retard n'ouvre rien, n'écrit rien, et le
  coffre passe à la suite. **Seule exception : le téléphone qui garde la clé.** En retard, il l'écrirait encore, peut-être par-dessus
  la suivante. S'il ne répond jamais, tout attend, fermeture comprise, jusqu'à ce que l'app soit relancée.
- **Verrou qui ne change pas** : si le téléphone refuse la nouvelle entrée, l'ancienne vaut encore, et les notes se gardent toujours.
  S'il l'a écrite malgré une erreur, l'app le dit changé : ce que le téléphone garde fait foi.

**Essai que demandait la spécification : fait**, le 25 décembre 2026, dans Expo Go 58.0.6, sur l'émulateur `Pixel_9` (Android 16), par une
route d'essai jamais committée. Vu :
- rien n'existe avant la première note, ni fichier ni clé, même après avoir ouvert et fermé ;
- une phrase neutre écrite, l'app arrêtée de force puis relancée : elle se relit, au caractère près ;
- l'app arrêtée de force huit fois pendant des écritures sans fin : l'ancien ou le nouveau texte, entier. Une fois au milieu d'une
  transaction (journal de SQLite resté) ;
- clé ôtée : « clé perdue » ; fichier abîmé : « abîmé ». Rien ne s'efface, aucune clé neuve ; clé ou fichier remis, les notes reviennent ;
- un bloc scellé par Android s'ouvre avec Node, et l'inverse. Celui d'Android est gardé dans les tests, avec sa clé jetable ;
- journal du téléphone : ni la phrase, ni « vault », ni « carnet ».

| Durée, 20 fois | Une page | Seize pages (la limite) |
|---|---|---|
| Sceller et écrire, médiane et maximum | 11 et 48 ms | 22 et 42 ms |
| Ouvrir, médiane et maximum | 8 et 28 ms | 11 et 24 ms |

Première note, clé tirée et base créée : 189 ms.

**Refait après la relecture**, le même jour, sur le même émulateur, car elle a changé l'écriture. Tout ce qui précède tient encore,
avec dix arrêts forcés, dont quatre au milieu d'une transaction. Vu en plus :
- une page, puis seize, puis une : le fichier fait 16, 76 puis 16 Ko. SQLite compte deux pas par écriture au début du fichier ;
- une clé native lâchée ne sert plus, et le téléphone le dit ; 200 allers et retours de suite, chacun avec sa clé lâchée ;
- clé ôtée du trousseau, carnet ouvert : la note suivante la remet, et tout se relit après une relance ;
- format plus récent : « indisponible », rien n'est effacé ; le format remis, les notes reviennent ;
- journal du téléphone, 19 806 lignes : ni la phrase, ni « vault », ni « carnet », ni « confession ».

| Durée après la relecture, 20 fois | Une page | Seize pages |
|---|---|---|
| Sceller et écrire, médiane et maximum | 24 et 45 ms | 36 et 62 ms |
| Ouvrir, médiane et maximum | 15 et 43 ms | 11 et 33 ms |

Écrire est plus long d'une dizaine de millisecondes : la clé se relit avant chaque note, et le fichier rend sa place. Le poste était
partagé : une part de l'écart peut venir de lui. Les délais du coffre (deux et dix secondes) restent très au-dessus.

Ce sont des mesures d'émulateur, en mode développement : elles ne disent rien d'un
vrai téléphone. **Pas essayé** : un téléphone, un iPhone, un build, le module qui gardera la clé d'Android. La clé était ici dans
`expo-secure-store`, ce qu'un build ne fera pas.

Ce que ce lot a trouvé, à régler plus loin :

| Trou | Ce que fait C2 | À régler |
|---|---|---|
| Carnet fermé, sur iPhone : l'app ne sait pas si une ancienne sauvegarde a la clé. Le dire seulement quand c'est vrai montrerait que le carnet a servi | Phrase prudente, pour tout iPhone | C5 ; mots à valider |
| Régler le verrou avant la première note : il n'y a rien pour garder la réponse | Refusé, avec un code | C5 : cacher ce réglage tant que la page est vide |
| Effacer demande d'arrêter toute écriture et de détruire la clé | Rien : le coffre n'a pas de geste pour effacer | C3 |
| Téléphone muet pendant qu'il garde la clé : `close` ne finit pas | Le contrat le dit | C3 : attendre avec un délai, puis demander de relancer l'app ; la marque de l'étape 0 fait le reste au lancement |
| Le téléphone dit à tort que le fichier n'existe pas : `readLock` répond « pas encore réglé », et `open`, un instant après, pourrait montrer des notes | Rien ne se perd et aucune clé ne se crée. Le verrou allumé au départ (point 3, a) demande quand même l'accord ; éteint au départ (b), non | C4 : après la lecture, comparer au verrou de l'entrée |
| Carnet écrit par une version plus récente de l'app | « Indisponible », code `NEWER_FORMAT`, sans jamais proposer d'effacer | C5 : une phrase qui dise de mettre l'app à jour ; mots à valider |
| Un build d'iPhone sans le module du lot C6 aurait un coffre, sans cache d'écran ni exclusion des sauvegardes | Le contrat le dit ; le coffre ne le refuse pas | C5 : refuser d'ouvrir |

**C6, la clé d'Android seulement : codé, compilé et essayé à l'émulateur le 29 décembre 2026, jamais sur un vrai téléphone.** Le cache d'écran, le champ
discret et l'exclusion des sauvegardes d'iOS, du même lot, ne sont pas commencés.

| Fichier | Rôle |
|---|---|
| `modules/device-guard/android/…/DeviceGuardModule.kt` | Emballe, déballe, détruit, avec une clé AES-256 du Keystore. Manifeste vide : aucune permission |
| `modules/device-guard/contract.ts`, `index.ts` | Son contrat, et de quoi le chercher (`requireOptionalNativeModule`) : Expo Go et iOS ne l'ont pas |
| `src/confession/keystore-keeper.ts` | Le gardien : il relit ce qu'il vient d'emballer, et n'autorise une clé neuve que si `vault.db` n'a pas de ligne |
| `scripts/search-marker.mjs` | L'outil des essais E1, E2 et E7. **E1 est passé** : c'est un test (`test/scripts/search-marker.test.ts`) |

- **Bloc emballé** : nonce du Keystore (12 octets), entrée de la clé chiffrée, marque (16 octets). L'enveloppe des notes ne change pas.
- **La clé n'est liée à rien** : ni empreinte, ni visage, ni code, ni téléphone déverrouillé.
- **Clé disparue du Keystore, carnet ouvert : décidé.** Avant chaque note, le coffre redemande au Keystore de déballer la clé. S'il la dit
  absente, la note **n'est pas dite gardée** (`KEY_ABSENT`), et rien ne s'écrit : ni ligne, ni clé neuve. Elle reste à l'écran, et l'app
  réessaie. En créer une autre à ce moment aurait sauvé les notes ouvertes ; mais Android 11 et avant dit aussi « absente » pendant une
  panne, et une clé neuve prendrait alors la place de la bonne. Une panne dite comme telle n'empêche pas d'écrire, avec la clé emballée
  d'avant. Prix : si la clé est vraiment perdue, ce qui est à l'écran se perd en fermant l'app.
- **Clé remplacée** (le Keystore refuse le bloc deux fois, carnet ouvert) : l'entrée se remballe avec celle qui y est.
- **Clé emballée abîmée** : « abîmé », et non « réessayez » sans fin. Il faut deux refus de suite ; toute autre erreur est une panne.
- **Effacement refusé** : le coffre relit la clé emballée dans la base pour savoir si « rien n'a changé ». Avant, il aurait toujours
  répondu « pas fini » sur Android.
- **Clé dite absente à l'ouverture** : l'écran ne proposait que « Repartir de zéro ». Il propose aussi « Réessayer », et sa phrase le
  conseille d'abord, comme la section 6 le demande (**mots à valider**). « Repartir de zéro » rouvre le coffre une dernière fois avant
  d'effacer : si la panne est finie, tout revient ; si le téléphone ne répond plus, rien ne s'efface.
- **Build sans le module, sur un téléphone qui a déjà un coffre** : le coffre est dit fermé, jamais absent. Sinon les notes suivantes iraient
  en clair dans les préférences, et « Effacer mes données » dirait effacé un coffre toujours là. L'effacement ôte alors les fichiers, et
  répond « pas fini » : la clé attend un build qui sache la détruire.
- **Anciennes notes en clair** : `companion/diary-store.ts` les passe au coffre, sans changement. Essayé avec un faux Keystore et
  des préférences en mémoire : notes relues, plus rien en clair dans la valeur gardée ; coupure à chaque étape de la première écriture, et
  panne : l'ancienne copie reste, et passe ensuite. Dans les fichiers de la vraie base des préférences, il n'en reste rien (essai 3).
- **Ce que les tests ne voient pas** : la CI ne compile pas ce module. Ceux de Node emploient un faux Keystore, et `device-guard.test.ts` ne
  fait que lire le code Kotlin et vérifier qu'Expo le trouve.

**Essais sur une app Android compilée : faits le 29 décembre 2026, à l'émulateur seulement ; aucun vrai téléphone.** Émulateur « Android SDK
built for arm64 », sur un Mac M1 : Android 16 (API 36, `BE2A.250530.026.D1`) et Android 11 (API 30, `RSR1.210722.013.A4`), images AOSP,
sans Google. App « release » de Gradle, code raccourci par R8, textes publics seulement. L'app d'avant (`6398376`, sans le module) et
celle d'après (`c1a2d61`) ont la même signature. Phrases inventées ; fichiers lus en root.

| N° | Essai | Résultat |
|---|---|---|
| 1 | Écrire, arrêt forcé, rouvrir | **Passé**, Android 16 et 11 : la phrase est là. De même en « debug », sous Android 16, avec l'essai 2 |
| 2 | Copier tous les fichiers de l'app (E2) | **Passé**, Android 16 et 11 : ni la phrase ni la clé dans aucun fichier, préférences comprises. Bloc de 4 124 octets, soit 4 096 et 28. Contrôle : la même recherche trouve la phrase, cachée exprès en hexadécimal. Le journal du téléphone n'a pas la phrase (Android 16) |
| 3 | Installer par-dessus l'app qui gardait tout en clair | **Passé**. Android 16 : trois notes, une faute, son nombre et la date de confession sont là, et encore après un autre arrêt (faute et date posées dans la base de l'ancienne app, qui les montrait : l'examen n'est pas dans les textes publics). Android 11 : deux notes. Avant, la phrase se lisait telle quelle dans la base des préférences : c'est le contrôle. Après, plus rien n'en reste dans aucun fichier. App tuée pendant ce passage, 27 fois sous Android 16 et 6 sous Android 11, dont 15 quand le coffre était commencé et l'ancienne copie encore en clair : tout est passé à l'ouverture suivante |
| 4 | Désinstaller, réinstaller, remettre l'ancien `vault.db` (E3, E8a) | **Passé**, Android 16 et 11 : « Examen et cahier illisibles ». Android 16 : lire et « Réessayer » ne changent pas un octet du fichier ; « Repartir de zéro » l'efface, et une note neuve se garde. Contrôle, sans désinstaller : le même fichier, ôté puis remis, s'ouvre |
| 5 | « Effacer mes données », puis remettre l'ancien `vault.db` (E7, E8b) | **Passé**, Android 16 et 11 : plus de dossier `vault`, phrase nulle part. L'ancien fichier remis ne s'ouvre pas |
| 6 | Tuer l'app (`kill -9`) pendant une écriture, puis pendant un effacement (E10) | **Passé**. Android 16 : 20 écritures coupées, dont 4 en pleine transaction, 9 premières notes et 8 effacements. Android 11 : 11 écritures, dont 4 en pleine transaction ; pas d'effacement coupé. La note coupée est gardée, ou absente ; les autres sont toutes là. Effacement coupé : tout est encore là, ou l'app le finit à l'ouverture suivante. **Pas essayé** : un téléphone qui s'éteint d'un coup |
| 7 | Code posé, empreinte ajoutée, code changé, redémarrage, code ôté | **Passé**, Android 16 : les notes sont là à chaque étape, et une note écrite après le redémarrage se garde. Android 11 : de même, sans l'empreinte. **Pas essayé** : le visage |
| 8 | Essai 1 en « release », et sur un vieil Android | **Passé** : les essais 1 à 7 sont en « release » ; ce qui est fait sous Android 11 est dit à chaque ligne |
| — | Manifeste fusionné par Gradle, avant et après | **Identique**, permissions comprises. `allowBackup` à `false`, règles de transfert présentes, app non « debuggable » |

- En plus : un `vault.db` emballé par une autre clé du Keystore est refusé, et dit illisible. Le code de refus du module survit donc à R8.
- **Pas prouvé** : un vrai téléphone, dont la puce de sécurité peut répondre autrement qu'un émulateur ; une vraie panne du Keystore ; Android 7
  à 10 et 12 à 15 ; une grande mise à jour du système ; le transfert entre deux téléphones (E9).
- **Deux pièges de ces essais.** Un fichier remis en root doit reprendre l'étiquette SELinux du dossier (`chcon`), sinon l'app ne peut pas le
  lire, et l'essai dit « fermés » au lieu d'« illisibles ». `uiautomator` ne voit que l'écran : compter les notes en faisant défiler.
- La CI ne compile pas ce module : refaire ces essais quand il change, et à chaque montée du SDK.


- `package.json` et `app.json` servent à T, C2 et C4 : ces lots ne se font jamais en même temps.
- Relecture : **deux angles** pour C2, C3, C4 et C6 (cryptographie et vie privée) ; un tour ailleurs.
- Une dépendance de plus par paquet : `expo-crypto`, `expo-secure-store`, `expo-local-authentication`, toutes sous MIT, toutes
  présentes dans Expo Go (vérifié). Les deux premières sont installées ; la troisième vient avec C4.
- La CI ne compile pas l'app native. Elle ne voit donc ni le module natif, ni le manifeste : les essais de la section 10 se font à
  la main, et se refont à chaque montée du SDK.
- Les notes et surlignages de la Bible (même phase) ne vont **pas** dans ce coffre : autre base, autre protection.

## 13. Points du propriétaire

| N° | Point | (a) | (b) | Recommandé | D'ici là |
|---|---|---|---|---|---|
| 1 | Chiffrement | SQLCipher, comme décidé le 3 décembre et écrit dans la spécification | Chiffrement du téléphone (AES-GCM, `expo-crypto`), dans une base à part. **Écart avec la spécification** | (b) : rien à embarquer ni à surveiller, essai possible dans Expo Go (section 5) | **Décidé : (b)**, le 25 décembre 2026 |
| 2 | Verrou | Celui du téléphone : qui peut le déverrouiller entre, par le code, ou par une empreinte ou un visage enregistrés | Clé liée aux empreintes : une empreinte ajoutée détruit les notes ; celle d'un proche déjà enregistrée ouvre quand même | (a), puis (b) en option plus tard | (a) |
| 3 | Verrou, au départ | Allumé si le téléphone a un code | Éteint, à allumer soi-même | (a) | (a) |
| 4 | Après la confession | L'app propose d'effacer, la personne décide | Les notes s'effacent seules, après un délai choisi | (a) : ne rien perdre sans l'avoir voulu | (a) |
| 5 | Jour de la dernière confession | Gardé, chiffré, si la personne le demande | Jamais gardé | (a) : il servirait au début de la confession suivante (**supposé**, à confirmer par le prêtre) ; rien n'est compté | (b) |
| 6 | Notes de plus de trente jours | Une ligne discrète, sous les notes | Rien | (a) | (a) |
| 7 | Effacer sans ouvrir le verrou | Oui, avec confirmation : un proche pourrait effacer, pas lire | Non : il faut s'identifier d'abord | (a) : le secret passe avant la conservation | (a) |
| 8 | Préparation (acte de contrition compris), examen, déroulement | Pour chacun, une édition que vous désignez, et un prêtre nommé qui la relit | L'examen seul d'abord | (a), l'examen en premier. L'édition doit être libre ou sous licence ouverte, avec sa fiche dans `content/sources/` : un livret récent sera sans doute refusé | Dits absents |
| 9 | Carnet sans ces textes | Livré seul ; la page dit ce qui manque | Attendre l'examen | (a) | (a), sans diffusion |
| 10 | Place dans l'app | Onglet Prières seulement | Aussi sur Aujourd'hui, si la personne l'allume | (a) | (a) |
| 11 | Formalités françaises | Demander à l'ANSSI, par écrit, avant toute diffusion | S'en tenir au questionnaire d'Apple | (a) ; vous signez, nous préparons le brouillon | Aucune diffusion |
| 12 | Essais avec accès root (E14, E15) | Seconde image d'émulateur, sans Google Play, à télécharger | S'en passer : E13, sans root, juge le reste du build diffusé | (a) : seule façon de lire les fichiers du build diffusé ; taille et source dites avant | (b), écrit au bilan |
| 13 | Carnet dans une sauvegarde | Jamais, et l'app le dit avant de la créer | En option, chiffré par un mot de passe | (a) : la spécification dit « par défaut », mais ces notes ne servent qu'une fois. Le fichier de sauvegarde reste donc sans mot de passe (ADR 0012, section 7) | (a), jusqu'au 28 décembre 2026. **Depuis**, l'app a une option, sans mot de passe, sur « Non » à chaque ouverture des réglages ; la copie du cache s'ôte à « Je me suis confessé » et au retour dans l'app. Question toujours ouverte ([ADR 0016](0016-le-melange-des-deux-versions.md)) |
| 14 | iPhone, clé et sauvegarde | Clé dans la sauvegarde, utile sur ce seul iPhone : le restaurer pourrait rendre des notes effacées | Clé jamais sauvegardée ; ôter le code du téléphone fait perdre les notes. Sans code : comme (a) | (b) : effacer doit effacer, et ces notes ne servent qu'une fois | (b) |
| 15 | Fermeture sans activité | Dix minutes, avec un avertissement | Deux minutes : mieux si l'on pose son téléphone, gênant au confessionnal | (a) | (a) |
| 16 | Forme des notes | Une page de texte libre | Une liste de lignes à ranger | (a) : ni rang ni nombre. À faire relire par le prêtre | (a) |
| 17 | Claviers ajoutés, sur iPhone | Refusés dans toute l'app : seul celui d'Apple y écrit | Permis, et l'app prévient | (a) : l'app a très peu de champs. À revoir si une personne handicapée a besoin du sien, ou si le refus peut ne valoir que pour le carnet (**pas testé**) | (b) |
| 18 | Dernière modification perdue, puis app arrêtée par le téléphone | L'app ne le sait plus, et ne le dit pas | Une marque sur le téléphone, hors du coffre : l'app le dit à l'ouverture suivante | (a) : il faut une écriture refusée, puis une app arrêtée avant d'être rouverte (rare, **supposé**), et la marque dirait à qui lit les fichiers qu'une écriture a échoué. En face : la modification manque, et l'app ne l'a pas dit | (a) |

**Le plus utile** : désigner les textes avec leur relecteur (point 8), et dire si les outils de compilation d'Android peuvent être
téléchargés (lot C0, section 12).

## 14. Ce qui n'est pas prouvé, et conséquences

**Pas prouvé**
- Tout le comportement sur un vrai téléphone. Le lot T n'est prouvé que sur ses fichiers, le lot C1 que par des fonctions pures. Le
  lot C2 a passé son aller et retour à l'émulateur, dans Expo Go ; rien sur iPhone, où la clé ne tient qu'à des tests simulés.
- Le module Android de la clé, hors de l'émulateur (section 12) ; la fréquence des pannes du Keystore n'est pas connue.
- Que lâcher la clé native efface sa mémoire : le système la reprend, rien ne dit qu'il la remet à zéro.
- Le cache d'iOS posé avant l'image que prend le système.
- Le respect, par chaque clavier, de la demande de ne pas apprendre.
- Le transfert direct sur chaque marque de téléphone.
- L'effet d'une grande mise à jour d'Android sur la clé du Keystore.
- Quels vrais outils d'accessibilité se déclarent comme tels ; l'effet de `FLAG_SECURE` sur la loupe d'Android.
- Que toucher, écrire et agir au lecteur d'écran relancent bien le délai de fermeture.
- Le poids ajouté à l'app, et la durée d'ouverture du carnet sur un vrai téléphone.
- La réponse de l'ANSSI, celle d'Apple, le texte en vigueur du décret.

**Conséquences**
- L'app quitte Expo Go **pour être diffusée et prouvée**, et pour garder la clé sur Android. Le collaborateur devra compiler sur
  son Mac.
- Un module natif à nous : du Kotlin et du Swift à tenir, cent à deux cents lignes (estimation).
- Le transfert direct entre téléphones Android emportait déjà les préférences. Le lot T le corrige sans attendre la suite de la
  phase 8 ; [vie-privee.md](../vie-privee.md) dit ce qui reste à essayer.
- « Tout reste sur ce téléphone. » reste vrai pour le carnet, aux limites près de la menace 12.
- Une phrase de plus à la page de confidentialité : ce que le carnet ne protège pas.

## 15. Sources lues le 25 décembre 2026

- **Dans `node_modules`** : `expo-sqlite` 58.0.20 (`android/build.gradle`, `shouldUsePublication.groovy`, `ios/ExpoSQLite.podspec`,
  `SQLiteModule.kt`, `SQLiteHelpers.kt`, `DatabaseFileUtils.swift`, `plugin/build/withSQLite.js`, `vendor/sqlcipher/sqlite3.c`) ;
  `expo-modules-core` (`ModuleRegistry.kt`) ; `expo/bundledNativeModules.json` ; React Native 0.88.2 (`ReactTextInputManager.kt`,
  `ReactEditText.kt`, `ReactModalHostView.kt` ; pour les délais, `primitives.h` de `react/timing` et `JavaTimerManager.kt`, avec
  `SystemClock.java` des sources du SDK 36, sur le poste).
- **Paquets publiés**, lus en ligne aux versions que demande le SDK 58 : `expo-secure-store` 58.0.4, `expo-crypto` 58.0.9,
  `expo-local-authentication` 58.0.3, `expo-screen-capture` 58.0.6. Licences et versions : `npm view`. Les deux premiers, installés
  depuis, sont relus dans `node_modules` pour le lot C2, avec `expo-modules-autolinking` 58.1.1.
- **Code d'Android** (AOSP, branches `android11-release`, `android14-release` et `main`) : `AndroidKeyStoreSpi.java`,
  `KeyStore.java`, `ContextImpl.java`, `SharedPreferencesImpl.java`, `BackupEligibilityRules.java`,
  `TextView.java`, `EditText.java`, `View.java`.
- **Expo**, documentation du SDK 58 : SQLite, SecureStore, Crypto, LocalAuthentication, ScreenCapture, configuration de l'app,
  modules locaux, développement local.
- **SQLCipher** : documentation de l'API, licence. **OpenSSL** : `endoflife.date`, politique de versions ; fichier Maven de
  `io.github.ronickg:openssl`.
- **Android**, documentation : sauvegarde automatique, essai du transfert, détection des captures, `EditorInfo`, Keystore,
  `BiometricPrompt`, classes de biométrie, `View`.
- **Apple** : conformité à l'exportation du chiffrement, tableau des documents demandés, données et sauvegarde iCloud,
  `isExcludedFromBackup`, `sceneCaptureState`, `application(_:shouldAllowExtensionPointIdentifier:)`,
  `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly` ; guide de sécurité, « Keychain data protection » et « iCloud Backup ».
- **Droit** : décret n. 2007-663 du 2 mai 2007 (Journal officiel du 4 mai 2007) ; 15 CFR 742.15(b) ; aide de Google Play sur
  l'exportation.
- **Sur le poste** : image de l'AVD, outils Android installés, manifeste de l'APK d'Expo Go 58.0.6.
- **Pour le lot T** : `FullBackup.java` et `BackupAgent.java` des sources du SDK 36, sur le poste ; `BackupEligibilityRules.java` et
  `FullBackup.java` de la branche `android16-qpr2-release` ; `@expo/config-plugins` 58.0.15 ; documentation d'Android, « Back up user
  data with Auto Backup ».
