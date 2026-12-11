// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    // Build-time code runs in Node: the config, the config plugins, the token
    // generator and their tests.
    files: ['app.config.js', 'plugins/**/*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.jest } },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.jest },
  },
  {
    ignores: ['dist/*', 'android/*', 'ios/*', 'coverage/*'],
  },
]);
