# Vie privée

La pratique religieuse est une donnée sensible (RGPD, article 9). D'où les principes de Vigilia :

- **aucun compte, aucun backend, aucune télémétrie, aucun traceur** ;
- tout ce qui sert à prier marche **hors ligne** ;
- **aucune donnée personnelle ne quitte le téléphone**, sauf si l'utilisateur l'exporte lui-même.

## État en phase 0

L'app n'a qu'un écran vide. Elle ne stocke rien et n'envoie rien.

| Point | État |
|---|---|
| Données stockées | Aucune |
| Services externes | Aucun : ni `expo-updates`, ni projet EAS, ni analyse d'audience |
| Permissions Android | `INTERNET` seulement. `app.json` bloque `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` et `VIBRATE`, que le modèle natif d'Expo ajoute par défaut |
| Sauvegarde Android | Coupée : `android.allowBackup` vaut `false` dans `app.json` (Expo la met à `true` sinon). Les données de l'app ne partent pas vers Google Drive |
| Vérification du manifeste final | **À faire** : `npx expo prebuild -p android --no-install` sur une copie, puis lire `AndroidManifest.xml` |

`INTERNET` reste nécessaire : Metro en développement, puis fond de carte, audio à la demande et mises à jour.
Les permissions bloquées et `allowBackup` ne s'appliquent qu'aux builds, pas à Expo Go.

**À rétablir en phase 6** : `VIBRATE`, pour la vibration légère du chapelet (spécification, section 6).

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
| Préférences (thème, taille du texte) | MMKV | Rien de sensible dedans | Réglages, ou désinstallation | 3 |
| Position de lecture, neuvaines, notes, surlignages | Seconde base SQLite, jamais mêlée au contenu | Stockage privé de l'app, hors des sauvegardes Android (`allowBackup` à `false`) ; iOS à étudier | Réglages, ou désinstallation | 3 à 8 |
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
