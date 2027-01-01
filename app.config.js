/**
 * Build-time deployment configuration (UNDERSTORY-ACCESS-R001).
 *
 * app.json holds the public app definition. A deployment supplies its door,
 * its identity provider and, when needed, its private certificate authority
 * through environment variables read here at build time. Nothing about a
 * deployment is committed to this repository.
 */

const DEFAULT_CLIENT_ID = 'arbora-native-mcp';
const DEFAULT_REDIRECT_URI = 'http://127.0.0.1:19876/mcp/oauth/callback';
const DEFAULT_SCOPES = 'openid profile email offline_access agent-services mcp-fleet roles';

function env(source, name, fallback = '') {
  const value = source[name];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

/** The deployment block the app reads at run time through expo-constants. */
function deploymentFromEnv(source) {
  return {
    arboraUrl: env(source, 'UNDERSTORY_ARBORA_URL'),
    oidcIssuer: env(source, 'UNDERSTORY_OIDC_ISSUER'),
    oidcClientId: env(source, 'UNDERSTORY_OIDC_CLIENT_ID', DEFAULT_CLIENT_ID),
    oidcRedirectUri: env(source, 'UNDERSTORY_OIDC_REDIRECT_URI', DEFAULT_REDIRECT_URI),
    oidcScopes: env(source, 'UNDERSTORY_OIDC_SCOPES', DEFAULT_SCOPES).split(/\s+/).filter(Boolean),
  };
}

/** The TLS trust options handed to the config plugin. */
function tlsFromEnv(source) {
  return { caFile: env(source, 'UNDERSTORY_TLS_CA_FILE'), domains: env(source, 'UNDERSTORY_TLS_DOMAINS') };
}

/** Whether this build carries the city (UNDERSTORY-SURFACES-R008.1). */
function cityFromEnv(source) {
  return env(source, 'UNDERSTORY_CITY') === 'on';
}

/** The resolved app config for one environment. */
function buildConfig(config, source) {
  return {
    ...config,
    extra: { ...(config.extra ?? {}), understory: deploymentFromEnv(source), city: cityFromEnv(source) },
    plugins: [...(config.plugins ?? []), ['./plugins/with-tls-trust', tlsFromEnv(source)], ...(cityFromEnv(source) ? ['./plugins/with-city'] : [])],
  };
}

module.exports = ({ config }) => buildConfig(config, process.env);
module.exports.buildConfig = buildConfig;
module.exports.deploymentFromEnv = deploymentFromEnv;
