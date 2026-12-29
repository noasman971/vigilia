/**
 * `expo-notifications` met Firebase dans l'app Android, même pour des rappels locaux (ADR 0012, section 8). Vigilia n'a ni
 * compte ni fichier Firebase ; ce greffon lui interdit en plus de démarrer seul.
 */
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const SWITCHES = ['firebase_messaging_auto_init_enabled', 'firebase_analytics_collection_enabled'];

module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    for (const name of SWITCHES) {
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, name, 'false');
    }
    return mod;
  });
