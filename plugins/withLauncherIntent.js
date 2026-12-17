// Registra o app como tela inicial (HOME) do Android.
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withLauncherIntent(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    const activity = app?.activity?.find((a) => a.$['android:name'] === '.MainActivity');
    if (!activity) return cfg;

    activity.$['android:launchMode'] = 'singleTask';
    activity.$['android:stateNotNeeded'] = 'true';

    const filters = (activity['intent-filter'] ??= []);
    const hasHome = filters.some((f) =>
      f.category?.some((c) => c.$['android:name'] === 'android.intent.category.HOME')
    );
    if (!hasHome) {
      filters.push({
        action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.HOME' } },
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        ],
      });
    }
    return cfg;
  });
};
