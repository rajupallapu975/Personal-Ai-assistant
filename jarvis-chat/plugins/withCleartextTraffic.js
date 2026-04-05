const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const app = manifest.application[0];
    app.$['android:usesCleartextTraffic'] = 'true';

    // Ensure RECORD_AUDIO permission exists
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const perms = manifest['uses-permission'];
    const hasRecordAudio = perms.some(
      (p) => p.$?.['android:name'] === 'android.permission.RECORD_AUDIO'
    );
    if (!hasRecordAudio) {
      perms.push({ $: { 'android:name': 'android.permission.RECORD_AUDIO' } });
    }

    return config;
  });
};
