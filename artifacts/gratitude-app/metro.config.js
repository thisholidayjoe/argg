const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

config.resolver = config.resolver || {};
config.resolver.blockList = [
  /node_modules\/google-auth-library\/.*_tmp_.*/,
  /node_modules\/@google-cloud\/.*/,
];

module.exports = config;
