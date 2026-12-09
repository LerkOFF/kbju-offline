// Подпись релизной сборки своим ключом. Пути и пароли берутся из gradle.properties
// (обычно ~/.gradle/gradle.properties на машине сборки):
//   KBJU_UPLOAD_STORE_FILE, KBJU_UPLOAD_STORE_PASSWORD, KBJU_UPLOAD_KEY_ALIAS, KBJU_UPLOAD_KEY_PASSWORD
// Если их нет, релиз собирается с отладочным ключом, как в шаблоне.
const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents;
    if (g.includes('KBJU_UPLOAD_STORE_FILE')) return c;
    g = g.replace(
      /signingConfigs \{\n/,
      `signingConfigs {
        release {
            if (findProperty('KBJU_UPLOAD_STORE_FILE')) {
                storeFile file(findProperty('KBJU_UPLOAD_STORE_FILE'))
                storePassword findProperty('KBJU_UPLOAD_STORE_PASSWORD')
                keyAlias findProperty('KBJU_UPLOAD_KEY_ALIAS')
                keyPassword findProperty('KBJU_UPLOAD_KEY_PASSWORD')
            }
        }
`
    );
    g = g.replace(
      /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      "$1signingConfig findProperty('KBJU_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug"
    );
    c.modResults.contents = g;
    return c;
  });
};
