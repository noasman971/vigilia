# Étude : les rappels de prière

Étude pour la phase 6, écrite le 23 décembre 2026. Aucun code. Trois questions pour le propriétaire à la fin.

Chaque fait porte une marque :

- **lu** : écrit dans une documentation officielle ou dans le code d'Expo, lu le 23 décembre 2026 ;
- **mesuré** : essayé dans un simulateur iOS 27.3, avec une petite app jetable qui n'est pas dans le dépôt ;
- **supposé** : probable, sans preuve ;
- **pas testé** : demande un vrai téléphone.

## En bref

1. Un iPhone garde **64 rappels en attente** par app. Au-delà, il en jette sans prévenir, et **pas les plus
   lointains** : il garde les derniers ajoutés (**mesuré**).
2. Un rappel qui se répète chaque jour ne prend qu'**une** place et ne s'épuise pas. Une fenêtre de rappels
   uniques se vide en quelques jours si l'app n'est pas rouverte.
3. Sur Android, sans autorisation spéciale, un rappel peut arriver **jusqu'à une heure en retard**, ou plus
   si le téléphone économise sa batterie (**lu**).
4. Sur Android, une app qu'on n'ouvre plus peut être limitée à **une alarme par jour** (**lu**).
5. La bibliothèque prévue, `expo-notifications`, ajoute **Firebase** (Google) à l'app Android, même pour des
   rappels locaux (**lu**).

Choix proposés, **à confirmer par le propriétaire** :

| Question | Choix proposé |
|---|---|
| 1. Stratégie | A : rappels quotidiens répétés, et une petite réserve de rappels datés |
| 2. Firebase | A : garder `expo-notifications`, sans compte Firebase, et mesurer le réseau en phase 6 |
| 3. Texte de l'Angélus | A : un texte neutre, valable toute l'année ; le texte reste **à fournir** |

## Ce que demande la spécification

« Fenêtre glissante, rechargée à chaque ouverture et quand le système le permet ; les plus proches d'abord ;
changement d'heure et voyage gérés ; heures silencieuses. » L'app doit aussi dire à l'utilisateur de la
rouvrir de temps en temps si la file est pleine (`PROMPT_CLAUDE_CODE.md`, section 6).

Exemple de travail, **supposé**, pour compter : 3 Angélus, 8 heures de l'office et 1 chapelet, soit
12 rappels par jour.

## iPhone

### La limite de 64

La seule page d'Apple trouvée qui donne ce nombre décrit une ancienne classe, `UILocalNotification` [A1]. Elle
dit que le système garde les 64 rappels les plus proches, et qu'un rappel répété compte pour un. Les pages
de la classe actuelle ne donnent aucune limite.

Nous l'avons donc **mesurée** sur la classe actuelle, `UNUserNotificationCenter` :

| Essai | Rappels gardés |
|---|---|
| 100 uniques, ajoutés du plus proche au plus lointain | 64 : du 37e au 100e. **Les 36 plus proches sont perdus** |
| 100 uniques, ajoutés du plus lointain au plus proche | 64 : du 1er au 64e |
| 12 quotidiens, puis 100 uniques | 64 uniques. **Les 12 quotidiens sont perdus** |
| 100 uniques, puis 12 quotidiens | 12 quotidiens et 52 uniques |
| 80 quotidiens | 64 |

Aucun de ces ajouts n'a rendu d'erreur. L'ancienne documentation ne décrit donc pas ce que fait iOS 27.3.

Conséquence : l'app compte elle-même ses rappels et ne dépasse jamais un plafond, par exemple 60. Elle ne
compte pas sur le système pour choisir.

### Heure d'été et voyage

- Un rappel de type « calendrier » (`DAILY`, `CALENDAR`) garde l'heure de la montre. Un rappel réglé à 7 h à
  Paris est recalculé à 7 h à New York, et reste à 7 h le 28 mars 2027, jour du passage à l'heure d'été
  (**mesuré** : prochaine date calculée, avec un fuseau simulé ; le déclenchement réel est **pas testé**).
- Un rappel `DATE` d'Expo devient une durée à attendre (**lu**, [E3]). Il ne devrait donc pas suivre un
  changement de fuseau (**supposé**). Pour une neuvaine ou une fête, prendre `CALENDAR` sur iPhone.

### Redémarrage, app fermée

- Les rappels en attente sont toujours là après un redémarrage (**mesuré** ; Apple ne l'écrit pas dans les pages lues).
- L'app n'a pas besoin de tourner pour qu'un rappel s'affiche (**lu**, [A2]).
- Recharger la file en arrière-plan n'est pas garanti : le système choisit le moment (**lu**, [A3]), et la
  tâche s'arrête si l'utilisateur ferme l'app de force (**lu**, [E2]).

### Modes de concentration

- Un rappel ordinaire peut être retenu par un mode de concentration ou par le résumé programmé. Un rappel
  « urgent » (*time sensitive*) peut passer outre, et l'utilisateur peut le refuser (**lu**, [A4]). Proposition :
  rester aux rappels ordinaires.
- AlarmKit (iOS 26 et suivants) sonne même en mode silencieux (**lu**, [A5]). C'est un réveil : trop
  insistant pour une prière. Non retenu.

## Android

### L'heure exacte

| Moyen | Précision | Condition |
|---|---|---|
| Alarme ordinaire | Jusqu'à 1 h de retard, plus en économie de batterie (**lu**, [G1]) | Aucune |
| `SCHEDULE_EXACT_ALARM` | À l'heure | L'utilisateur l'accorde dans les réglages du téléphone. Refusée par défaut sur une installation neuve depuis Android 14 (**lu**, [G2]) |
| `USE_EXACT_ALARM` | À l'heure | Accordée d'office, mais Google Play la réserve aux réveils, minuteurs et agendas qui affichent des événements (**lu**, [G3]) |

Expo choisit seul : alarme exacte si l'autorisation existe, sinon alarme ordinaire (**lu**, [E4]).

Proposition : `SCHEDULE_EXACT_ALARM`, demandée seulement à qui veut l'heure exacte. Les autres lisent « ce
rappel peut arriver en retard ». Pas de `USE_EXACT_ALARM` : Vigilia n'entre pas clairement dans la liste, et
Google peut refuser l'app.

Si l'utilisateur retire l'autorisation, ses alarmes exactes sont annulées (**lu**, [G1]). Expo n'écoute pas ce
changement (**lu**, [E5]) : l'app doit vérifier et reposer ses rappels à chaque ouverture.

### Heure d'été et voyage

- Un rappel quotidien d'Expo est recalculé après chaque sonnerie, avec l'heure locale (**lu**, [E6]). Il
  devrait donc suivre l'heure d'été (**pas testé**).
- Expo n'écoute pas le changement de fuseau (**lu**, [E5]). Après un vol de Paris à New York, le rappel de 7 h
  sonnerait donc une fois à 1 h du matin, puis à 7 h (**supposé** d'après le code).
- Remède simple : comparer le fuseau à chaque ouverture et tout reposer. Remède complet : un petit
  récepteur natif, qu'Android autorise pour ce cas (**lu**, [G4]). À décider en phase 6.

### Redémarrage

Android efface les alarmes à l'extinction (**lu**, [G1]). Expo les repose au démarrage et après une mise à jour
de l'app (**lu**, [E4], [E5]). Un rappel unique dont l'heure est passée pendant l'extinction est supprimé sans
s'afficher (**lu**, [E4]).

### App jamais rouverte

- Après 8 jours sans interaction (Android 13 et suivants), l'app peut passer dans le groupe « restreint » :
  **une seule alarme par jour** (**lu**, [G5]). Les 12 rappels de l'exemple tomberaient à un. Une app qui a `USE_EXACT_ALARM` y échappe ; la page ne dit rien de tel pour
  `SCHEDULE_EXACT_ALARM`.
- Après quelques mois, Android met l'app en hibernation : ni tâche ni alerte, autorisations retirées. À la
  réouverture, c'est à l'app de tout reposer (**lu**, [G6]).
- Pour l'hibernation, toucher une notification compte comme un usage ; l'écarter ne compte pas (**lu**, [G6]).
  Pour le groupe « restreint », la page ne le précise pas.
- Après un arrêt forcé, plus rien ne sonne avant la réouverture (**supposé** d'après [G7]).
- Chaque fabricant peut avoir ses propres critères (**lu**, [G5]). D'où l'essai d'une semaine sur un vrai
  téléphone, déjà demandé en phase 6.

## Autorisation et vie privée

- iPhone, et Android depuis la version 13 : l'utilisateur doit accepter les notifications (**lu**, [A6], [G8]).
  Proposition : demander quand il crée son premier rappel, jamais au lancement.
- Un rappel se lit sur l'écran verrouillé. Un rappel de confession doit avoir un texte neutre.
- Heures silencieuses : l'app ne pose pas de rappel dans cette plage. Rien à demander au système.
- Le texte d'un rappel répété est **fixe**. « Angélus » serait faux au temps pascal, où l'on dit le *Regina
  cæli*, si l'app n'est pas rouverte. Voir la question 3.

## Question 1 : quelle stratégie ?

| | A. Répétés, plus une réserve datée (recommandée) | B. Fenêtre glissante partout |
|---|---|---|
| Principe | Prières de chaque jour : rappels répétés. Neuvaines et fêtes : rappels uniques, les plus proches seulement | Chaque rappel est unique, posé à l'avance |
| Exemple à 12 par jour | 12 places ; il en reste 48 pour les dates, sous un plafond de 60 | 60 places, soit 5 jours |
| iPhone, app non rouverte | Les prières de chaque jour continuent | Silence après 5 jours |
| Android, app non rouverte | Mêmes limites du système dans les deux cas | Mêmes limites, et la fenêtre se vide aussi |
| Texte | Fixe : « Vêpres » | Peut nommer la fête du jour |
| Travail | Plus simple | Recharge en arrière-plan à ajouter (`expo-background-task`), sans garantie |

**Recommandation : A.** Un rappel de prière doit surtout ne pas s'arrêter en silence. La fenêtre glissante de la
spécification reste, mais seulement pour les rappels datés. C'est un écart avec la spécification : il
demande l'accord du propriétaire.

Règles communes aux deux options :

1. À chaque ouverture : lire l'heure, le fuseau et les autorisations, puis reposer les rappels si besoin.
2. Plafond de 60. Au-delà, refuser le nouveau rappel et dire pourquoi.
3. Dire dans les réglages jusqu'à quelle date les rappels datés sont posés, et de rouvrir l'app avant.
4. Dire sur Android qu'une app jamais ouverte peut perdre ses rappels.

## Question 2 : Firebase dans l'app Android ?

`expo-notifications` 58.1.12 (licence MIT) ajoute `firebase-messaging` 25.0.1 et des modules des services Google Play
(**lu**, [E7]). Cela sert aux notifications envoyées par un serveur, que Vigilia n'utilise pas. Le contrôle
`verifier-droits` lit les paquets npm : il ne voit pas ces modules Android. Sur iPhone, l'option
`enableRemoteNotifications: false` retire le droit aux notifications distantes (**lu**, [E1]).

- **A (recommandée) : garder `expo-notifications`**, sans aucun compte ni fichier Firebase, avec
  l'initialisation automatique coupée comme Google le documente ([G9]). Condition : mesurer en phase 6 qu'aucun
  appel réseau ne part, et contrôler les licences de ces modules. Si un appel part, passer à B.
- **B : écrire un petit module natif** pour les seuls rappels locaux. Rien de Google dans l'app, mais du code
  Kotlin et Swift à maintenir, et à tester sur chaque version des systèmes.

Tant que ce n'est pas mesuré, le silence de Firebase est **supposé**.

## Question 3 : quel texte pour le rappel de l'Angélus ?

- **A (recommandée) : un texte neutre**, valable toute l'année, donc jamais faux. Texte **à fournir** par le propriétaire.
- **B : un texte changé à l'ouverture de l'app**, selon le temps liturgique. Il peut être faux si l'app n'est pas
  rouverte au début ou à la fin du temps pascal.

## À tester en phase 6, sur de vrais téléphones

- Une semaine avec 12 rappels par jour, sur un iPhone et un Android modeste, sans rouvrir l'app.
- Android, avec et sans l'alarme exacte : noter chaque retard.
- Changement d'heure et changement de fuseau, app fermée. Un rappel entre 2 h et 3 h la nuit du changement.
- Redémarrage, mise à jour de l'app, arrêt forcé, économie de batterie.
- iPhone : refaire la mesure des 64, y compris sur la plus ancienne version d'iOS prise en charge.
- Android : la vibration des rappels, car `VIBRATE` est bloquée dans `app.json`.
- Trafic réseau de l'app Android pendant une journée.

## Sources

Lues le 23 décembre 2026. Entre parenthèses, la date de mise à jour affichée par la page. Les pages d'Apple
n'en affichent pas.

**Apple**

- [A1] [UILocalNotification](https://developer.apple.com/documentation/uikit/uilocalnotification), classe dépréciée
- [A2] [Scheduling and Handling Local Notifications](https://developer.apple.com/library/archive/documentation/NetworkingInternet/Conceptual/RemoteNotificationsPG/SchedulingandHandlingLocalNotifications.html), guide archivé (4 juin 2018)
- [A3] [Choosing background strategies for your app](https://developer.apple.com/documentation/backgroundtasks/choosing-background-strategies-for-your-app)
- [A4] [Niveau `timeSensitive`](https://developer.apple.com/documentation/usernotifications/unnotificationinterruptionlevel/timesensitive)
- [A5] [Scheduling an alarm with AlarmKit](https://developer.apple.com/documentation/alarmkit/scheduling-an-alarm-with-alarmkit)
- [A6] [requestAuthorization](https://developer.apple.com/documentation/usernotifications/unusernotificationcenter/requestauthorization(options:completionhandler:))

**Android et Google**

- [G1] [Schedule alarms](https://developer.android.com/develop/background-work/services/alarms) (23 décembre 2026)
- [G2] [Schedule exact alarms are denied by default](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms) (22 décembre 2026)
- [G3] [Règles de Google Play, « Exact Alarm Permission »](https://support.google.com/googleplay/android-developer/answer/16558241) (sans date)
- [G4] [Implicit broadcast exceptions](https://developer.android.com/guide/components/broadcast-exceptions) (26 février 2026)
- [G5] [App Standby Buckets](https://developer.android.com/topic/performance/appstandby) (22 décembre 2026)
- [G6] [App hibernation](https://developer.android.com/topic/performance/app-hibernation) (22 décembre 2026)
- [G7] [Android 15, changements pour toutes les apps](https://developer.android.com/about/versions/15/behavior-changes-all) (22 décembre 2026)
- [G8] [Notification runtime permission](https://developer.android.com/develop/ui/views/notifications/notification-permission) (22 décembre 2026)
- [G9] [Firebase Cloud Messaging, « Prevent auto initialization »](https://firebase.google.com/docs/cloud-messaging/android/get-started) (18 décembre 2026)

**Expo, SDK 58**

- [E1] [Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) (2 novembre 2026)
- [E2] [BackgroundTask](https://docs.expo.dev/versions/v58.0.0/sdk/background-task/) (15 septembre 2026)
- Code de la branche `sdk-58`, dossier [`packages/expo-notifications`](https://github.com/expo/expo/tree/sdk-58/packages/expo-notifications) :
  [E3] `ios/ExpoNotifications/Notifications/TriggerRecords.swift` ;
  [E4] `ExpoSchedulingDelegate.kt` ; [E5] `android/src/main/AndroidManifest.xml` ;
  [E6] `NotificationTriggers.kt` ; [E7] `android/build.gradle`, et la [fiche Maven de `firebase-messaging`](https://dl.google.com/dl/android/maven2/com/google/firebase/firebase-messaging/25.0.1/firebase-messaging-25.0.1.pom)
