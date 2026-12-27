/**
 * app.json is the app's configuration. This file only changes it for the TEST APK (EAS profile
 * "mactest", owner 26 Dec 2026), which opens the website running on the owner's Mac before it is pushed:
 *  - plain http to the Mac is allowed (Android blocks it by default, inside the WebView too);
 *  - it installs beside the real app, as "Qumanity Test" with its own package name.
 * Every other build (development, preview, production) uses app.json exactly as written: https only.
 */
module.exports = ({ config }) => {
  if ((process.env.EXPO_PUBLIC_QM_TEST_BUILD || '').trim() !== '1') return config;
  return {
    ...config,
    name: 'Qumanity Test',
    android: { ...config.android, package: 'org.qumanity.app.mactest' },
    plugins: [...(config.plugins || []), ['expo-build-properties', { android: { usesCleartextTraffic: true } }]],
  };
};
