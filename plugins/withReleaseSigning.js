/**
 * Config plugin: sign release builds with the upload keystore when its location is
 * supplied through Gradle properties, and fall back to the debug keystore otherwise
 * (so CI and local smoke builds work without any secret).
 *
 * Supply the four properties from ~/.gradle/gradle.properties, `-P` flags, or
 * ORG_GRADLE_PROJECT_* environment variables. Never commit them:
 *
 *   MILESNAP_UPLOAD_STORE_FILE=/absolute/path/milesnap-upload.jks
 *   MILESNAP_UPLOAD_STORE_PASSWORD=...
 *   MILESNAP_UPLOAD_KEY_ALIAS=milesnap-upload
 *   MILESNAP_UPLOAD_KEY_PASSWORD=...
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// milesnap-release-signing';

const RELEASE_SIGNING_CONFIG = `
        release {
            ${MARKER}
            if (project.hasProperty('MILESNAP_UPLOAD_STORE_FILE')) {
                storeFile file(project.property('MILESNAP_UPLOAD_STORE_FILE'))
                storePassword project.property('MILESNAP_UPLOAD_STORE_PASSWORD')
                keyAlias project.property('MILESNAP_UPLOAD_KEY_ALIAS')
                keyPassword project.property('MILESNAP_UPLOAD_KEY_PASSWORD')
            }
        }`;

function applyReleaseSigning(contents) {
  if (contents.includes(MARKER)) return contents;

  const debugConfig = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!debugConfig.test(contents)) {
    throw new Error('withReleaseSigning: could not find signingConfigs.debug in android/app/build.gradle');
  }
  let next = contents.replace(debugConfig, `$1${RELEASE_SIGNING_CONFIG}`);

  const releaseType = /(buildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!releaseType.test(next)) {
    throw new Error('withReleaseSigning: could not find the release build type in android/app/build.gradle');
  }
  next = next.replace(
    releaseType,
    "$1signingConfig project.hasProperty('MILESNAP_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug"
  );
  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: expected a Groovy android/app/build.gradle');
    }
    mod.modResults.contents = applyReleaseSigning(mod.modResults.contents);
    return mod;
  });
};

module.exports.applyReleaseSigning = applyReleaseSigning;
