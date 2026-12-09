const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// база продуктов едет в приложение как файл .db
config.resolver.assetExts.push('db');

module.exports = config;
