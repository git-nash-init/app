/**
 * Config plugin: let "-keep class X" keep X's default constructor again.
 *
 * Android Gradle Plugin 9 stopped doing that. Google Mobile Ads pulls in WorkManager 2.7 and
 * Room 2.2, whose own rules were written for the old meaning, so R8 removed the constructor of
 * WorkDatabase_Impl and every release build crashed on launch. Debug builds are not shrunk and
 * did not show it. The emulator run in CI covers this.
 */
const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'android.r8.strictFullModeForKeepRules';

module.exports = function withReleaseShrinking(config) {
  return withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter((item) => !(item.type === 'property' && item.key === KEY));
    mod.modResults.push({ type: 'property', key: KEY, value: 'false' });
    return mod;
  });
};
