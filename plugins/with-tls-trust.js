const { withAndroidManifest } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Build-time TLS trust for a private deployment (UNDERSTORY-ACCESS-R001.3).
 *
 * The app trusts the system store only. A private deployment whose door is
 * served under a private certificate authority supplies that authority at
 * build time:
 *
 *   UNDERSTORY_TLS_CA_FILE   path to a PEM certificate, read at prebuild
 *   UNDERSTORY_TLS_DOMAINS   comma-separated domains the authority may sign
 *
 * The plugin copies the certificate into the generated Android resources and
 * writes a network security config scoped to those domains. No certificate
 * and no domain is committed to this repository.
 */

const RAW_NAME = 'understory_private_ca';
const PEM_HEADER = '-----BEGIN CERTIFICATE-----';
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

class TlsTrustError extends Error {
  constructor(code, message) {
    super(`${code}: ${message}`);
    this.name = 'TlsTrustError';
    this.code = code;
  }
}

/** Parse and validate the plugin options; returns null when nothing is supplied. */
function resolveTlsOptions(options, projectRoot, readFile = fs.readFileSync) {
  const caFile = (options && options.caFile ? String(options.caFile) : '').trim();
  const domains = String((options && options.domains) || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter((d) => d.length > 0);
  if (!caFile && domains.length === 0) return null;
  if (!caFile) throw new TlsTrustError('TLS_CA_MISSING', 'UNDERSTORY_TLS_DOMAINS is set without UNDERSTORY_TLS_CA_FILE.');
  if (domains.length === 0) throw new TlsTrustError('TLS_DOMAINS_MISSING', 'UNDERSTORY_TLS_CA_FILE is set without UNDERSTORY_TLS_DOMAINS.');
  for (const domain of domains) {
    if (!DOMAIN.test(domain)) throw new TlsTrustError('TLS_DOMAIN_INVALID', `"${domain}" is not a domain name.`);
  }
  const absolute = path.resolve(projectRoot, caFile);
  let pem;
  try {
    pem = readFile(absolute, 'utf8');
  } catch {
    throw new TlsTrustError('TLS_CA_UNREADABLE', `cannot read the certificate file ${caFile}.`);
  }
  if (!pem.includes(PEM_HEADER)) throw new TlsTrustError('TLS_CA_NOT_PEM', `${caFile} holds no PEM certificate.`);
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(pem)) {
    throw new TlsTrustError('TLS_CA_HOLDS_KEY', `${caFile} holds a private key; supply the certificate only.`);
  }
  return { pem, domains };
}

function escapeXml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** The network security config for the supplied domains. */
function networkSecurityConfigXml(domains) {
  const domainLines = domains
    .map((d) => `    <domain includeSubdomains="true">${escapeXml(d)}</domain>`)
    .join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="false">
${domainLines}
    <trust-anchors>
      <certificates src="system" />
      <certificates src="@raw/${RAW_NAME}" />
    </trust-anchors>
  </domain-config>
</network-security-config>
`;
}

/** Write the certificate and the config into the generated Android resources. */
function writeTlsResources(resDir, resolved, io = fs) {
  io.mkdirSync(path.join(resDir, 'xml'), { recursive: true });
  io.mkdirSync(path.join(resDir, 'raw'), { recursive: true });
  io.writeFileSync(path.join(resDir, 'xml', 'network_security_config.xml'), networkSecurityConfigXml(resolved.domains), 'utf8');
  io.writeFileSync(path.join(resDir, 'raw', RAW_NAME), resolved.pem, 'utf8');
}

/** Point the application element at the network security config. */
function setNetworkSecurityConfig(manifest) {
  const application = manifest && manifest.manifest && manifest.manifest.application && manifest.manifest.application[0];
  if (!application) throw new TlsTrustError('TLS_MANIFEST_INVALID', 'the Android manifest has no application element.');
  application.$['android:networkSecurityConfig'] = '@xml/network_security_config';
  return manifest;
}

function withTlsTrust(config, options) {
  const projectRoot = (config._internal && config._internal.projectRoot) || path.resolve(__dirname, '..');
  const resolved = resolveTlsOptions(options, projectRoot);
  if (!resolved) return config;
  return withAndroidManifest(config, (cfg) => {
    setNetworkSecurityConfig(cfg.modResults);
    writeTlsResources(path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res'), resolved);
    return cfg;
  });
}

module.exports = withTlsTrust;
module.exports.resolveTlsOptions = resolveTlsOptions;
module.exports.networkSecurityConfigXml = networkSecurityConfigXml;
module.exports.writeTlsResources = writeTlsResources;
module.exports.setNetworkSecurityConfig = setNetworkSecurityConfig;
module.exports.TlsTrustError = TlsTrustError;
