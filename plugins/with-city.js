/**
 * Puts the arbora-city page and its verified assets into the app
 * (UNDERSTORY-SURFACES-R008.1).
 *
 * The npm lockfile pins the package and its integrity. The package's own command
 * fetches the asset kit and checks every file. The app therefore needs no address for
 * the city and loads no code after the install.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const PACKAGE = '@knuckles-team/arbora-city';

/** Copy the page and fetch the kit into the folder of the app's bundled files. */
function writeCity(projectRoot, target, run = execFileSync) {
  const source = path.join(projectRoot, 'node_modules', PACKAGE, 'dist');
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(path.join(source, 'embed'), path.join(target, 'embed'), { recursive: true });
  run(process.execPath, [path.join(source, 'bin', 'fetch-kit.js'), '--out', path.join(target, 'kit')], { stdio: 'inherit' });
}

function withCity(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const { projectRoot, platformProjectRoot } = cfg.modRequest;
      writeCity(projectRoot, path.join(platformProjectRoot, 'app', 'src', 'main', 'assets', 'city'));
      return cfg;
    },
  ]);
}

module.exports = withCity;
module.exports.writeCity = writeCity;
