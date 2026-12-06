const { withAndroidManifest } = require('expo/config-plugins');

// Allows local development HTTP requests (e.g. http://10.0.2.2:5000) on Android builds;
// production deployments should use HTTPS endpoints.
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const app = manifest.application[0];
    app.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });
};
