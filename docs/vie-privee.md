# Vie privée

La pratique religieuse est une donnée sensible (RGPD, article 9). D'où les principes de Vigilia :

- **aucun compte, aucun backend, aucune télémétrie, aucun traceur** ;
- tout ce qui sert à prier marche **hors ligne** ;
- **aucune donnée personnelle ne quitte le téléphone**, sauf si l'utilisateur l'exporte lui-même.

## État en phase 3

Tout reste sur le téléphone. L'app n'appelle aucun serveur. Une exception, à régler avant tout build iOS : la
sauvegarde iCloud (tableau).

| Point | État |
|---|---|
| Réglages | Sur le téléphone (`expo-sqlite/kv-store`) : thème, taille, langue d'affichage, noms du pape et de l'évêque… |
| Position de lecture | Une seule, la dernière : date, messe, ligne, heure. Sert à reprendre pendant trois heures. Seule la messe du jour en garde une, ou celle de demain (messe de minuit) si aucune place du jour n'attend. Mettre « Reprendre là où j'étais » sur « Non » l'oublie aussitôt |
| Effacement | « Effacer mes réglages et ma place » vide la base des préférences. SQLite y écrase ce qu'il efface (`PRAGMA secure_delete`, `apps/mobile/src/preferences/store.ts`) : sans ce réglage, le texte effacé resterait lisible dans le fichier. Essayé avec le SQLite de Node, **pas vérifié sur un téléphone** |
| Recherche | Ce que la personne cherche n'est ni gardé ni noté |
| Détail d'une erreur | Texte technique à copier soi-même, sans rien de la prière |
| Journal du téléphone | Les avertissements de l'app y vont (`console.warn`). Leur texte ne nomme ni le jour ni la messe |
| Services externes | Aucun : ni `expo-updates`, ni projet EAS, ni analyse d'audience |
| Permissions Android | `INTERNET` seulement. `app.json` bloque `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` et `VIBRATE`, que le modèle natif d'Expo ajoute par défaut |
| Sauvegarde Android | Coupée : `android.allowBackup` vaut `false` dans `app.json` (Expo la met à `true` sinon). Les données de l'app ne partent pas vers Google Drive |
| Sauvegarde iOS | **Pas coupée** : la base des préférences est dans Documents, que la sauvegarde iCloud copie (lu dans `expo-sqlite`, pas testé). Réglages, noms et position de lecture partiraient donc dans iCloud. **À régler avant tout build iOS** : exclure ce dossier de la sauvegarde (aucun module Expo installé ne l'offre), ou changer la phrase « Tout reste sur ce téléphone. » sur iOS. Pas de déplacement dans le cache : iOS peut l'effacer |
| Vérification du manifeste final | **À faire** : `npx expo prebuild -p android --no-install` sur une copie, puis lire `AndroidManifest.xml` |

`INTERNET` reste nécessaire : Metro en développement, puis fond de carte, audio à la demande et mises à jour.
Les permissions bloquées et `allowBackup` ne s'appliquent qu'aux builds, pas à Expo Go.

**À rétablir en phase 6** : `VIBRATE`, pour la vibration légère du chapelet (spécification, section 6), avec
`expo-haptics`, qui n'est pas installé d'ici là.

## Outils de développement

L'outil en ligne de commande d'Expo envoie des statistiques d'usage. Pour les couper (PowerShell) :

```powershell
$env:EXPO_NO_TELEMETRY = "1"
```

Pendant la phase 0, un premier lancement de `create-expo-app` a envoyé un événement anonyme à Expo (nom du
modèle), avant que la variable soit posée. Cela concerne la machine de développement, pas l'app.

## Prévu

Rien de ce tableau n'existe encore. Chaque ligne sera vérifiée sur un vrai téléphone dans sa phase.

| Donnée | Où | Protection | Effacement | Phase |
|---|---|---|---|---|
| Neuvaines, notes, surlignages | Seconde base SQLite, jamais mêlée au contenu | Stockage privé de l'app, hors des sauvegardes Android (`allowBackup` à `false`) ; iOS à étudier | Réglages, ou désinstallation | 6 à 8 |
| Rappels | Notifications locales du système | Aucun serveur | Réglages | 6 |
| Carnet de confession | Base chiffrée séparée (SQLCipher), clé dans `expo-secure-store` | Verrou biométrique facultatif, contenu masqué dans l'aperçu des apps, exclu des sauvegardes cloud | Effacement total en un geste | 8 |
| Localisation (carte des messes) | Jamais stockée ni envoyée par l'app à un service | Demandée au moment utile, facultative | — | 10 |
| Sauvegarde | Fichier local exporté par l'utilisateur | Sans le carnet de confession par défaut | Fichier supprimé par l'utilisateur | 6 |
| Journal d'erreurs | Local | Sans donnée de prière ni de confession ; partagé seulement si l'utilisateur le décide | Réglages | 3 et suivantes |

**À vérifier** dans leur phase : exclusion réelle des sauvegardes cloud sur Android et iOS, masquage dans
l'aperçu des apps, illisibilité du carnet hors de l'app.

## Réseau

Le réseau ne sert qu'au fond de carte, aux audios à la demande, aux liens externes et aux mises à jour.
Un échec réseau ne bloque jamais une prière. Les dons passent par un lien HelloAsso ouvert dans le navigateur.

## Site web

Le site (phase 11) n'aura ni compte, ni télémétrie, ni traceur. Sa page de confidentialité reprendra ce
document, relue par une personne compétente.
