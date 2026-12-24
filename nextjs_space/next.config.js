/** @type {import('next').NextConfig} */
const path = require('path');

const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: process.env.NEXT_OUTPUT_MODE,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  outputFileTracingRoot: process.env.NEXT_OUTPUT_MODE ? path.join(__dirname, '../') : '/',
  typescript: {
    ignoreBuildErrors: true,
  },
  images: { unoptimized: true },
  // Dev chunk URLs are not content-hashed, so a cached copy outlives an edit.
  async headers() {
    if (process.env.NODE_ENV !== 'development') return [];
    return [{ source: '/_next/static/:path*', headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }] }];
  },
  // Next 16 BLOCKS unlisted origins on /_next/* and /__nextjs* in dev — including the /_next/hmr
  // WEBSOCKET upgrade, and Turbopack gates client module wiring on that socket, so a blocked origin
  // means the page renders but never hydrates, with no console error (the block writes a raw
  // non-HTTP reply onto the upgrade socket). Every conversation sharing this project directory —
  // the root and each of its forks — previews from its OWN subdomain against this one config, so
  // each of their hosts is named here; listing only the current one leaves the others hydrating
  // never. Plus 127.0.0.1 because Next's built-in default covers `localhost` but not the IP, and
  // the platform's browser checks on the pod browse via 127.0.0.1. Enumerated hosts, never a
  // wildcard: every conversation previews under the same parent domain and serves content its own
  // author controls, so `**.<domain>` would let any UNRELATED app's preview reach this dev server.
  allowedDevOrigins: ['127.0.0.1', 'dc31498a6.na119.preview.abacusai.app', '5479291da.na119.preview.abacusai.app', '856eab5b5.na119.preview.abacusai.app', '16cb1a3e85.na119.preview.abacusai.app', '13bcf62156.na119.preview.abacusai.app', 'dacdd31.na119.preview.abacusai.app', '1489e98cff.na119.preview.abacusai.app', '1680bfd778.na119.preview.abacusai.app', '16f92b2802.na119.preview.abacusai.app', '106968114b.na119.preview.abacusai.app', '2d1769353.na119.preview.abacusai.app', '7a9b94857.na119.preview.abacusai.app', '2372d3464.na119.preview.abacusai.app', '44230d331.na119.preview.abacusai.app', '6ef1a80e8.na119.preview.abacusai.app', '1075cfbee5.na119.preview.abacusai.app', '130c957ec0.na119.preview.abacusai.app', '1506b0043c.na119.preview.abacusai.app', '157e403bf2.na119.preview.abacusai.app', 'faed5f411.na119.preview.abacusai.app', '677b5ab47.na119.preview.abacusai.app', '11ba4f9bb2.na119.preview.abacusai.app', '19953106a.na119.preview.abacusai.app', '10b7e322ae.na119.preview.abacusai.app', '38a0b5853.na119.preview.abacusai.app', '72798b7e5.na119.preview.abacusai.app', '24c402213.na119.preview.abacusai.app', 'b0ac2f98c.na119.preview.abacusai.app', '75467dbaa.na119.preview.abacusai.app', '159731cf33.na119.preview.abacusai.app', '138b5a5e51.na119.preview.abacusai.app', '139dd19b3.na119.preview.abacusai.app', '4a67eb364.na119.preview.abacusai.app', '7b06da87f.na119.preview.abacusai.app', '8cd7d97cd.na119.preview.abacusai.app', '107b7c8f4d.na119.preview.abacusai.app', '34df10895.na119.preview.abacusai.app', 'a64ba9eab.na119.preview.abacusai.app', '1244e28cc0.na119.preview.abacusai.app', '1048c591f9.na119.preview.abacusai.app', '165240f59b.na119.preview.abacusai.app', 'a53d99a8b.na119.preview.abacusai.app', '110e2e73.na119.preview.abacusai.app', '13aa61def1.na119.preview.abacusai.app', '11c23550cb.na119.preview.abacusai.app', '25481bd24.na119.preview.abacusai.app', 'f826ac6b8.na119.preview.abacusai.app', 'ace040060.na119.preview.abacusai.app', '8927401d7.na119.preview.abacusai.app', '61275c46f.na119.preview.abacusai.app', '7e87eba4b.na119.preview.abacusai.app', '4197fe9af.na119.preview.abacusai.app', '158bf76993.na119.preview.abacusai.app', '320df0cdd.na119.preview.abacusai.app', '11cd65ff99.na119.preview.abacusai.app', '15e433503c.na119.preview.abacusai.app', '1518a428bd.na119.preview.abacusai.app', 'f1eff415b.na119.preview.abacusai.app', '9b6764dd7.na119.preview.abacusai.app', '26a1dd629.na119.preview.abacusai.app', '68d35b96a.na119.preview.abacusai.app', 'eed8574bb.na119.preview.abacusai.app', 'adf647904.na119.preview.abacusai.app', '1590bef71.na119.preview.abacusai.app', '978fe323c.na119.preview.abacusai.app', 'f7f28b0a6.na119.preview.abacusai.app', '106cee05f0.na119.preview.abacusai.app', '10e67e0136.na119.preview.abacusai.app', 'eff47c397.na119.preview.abacusai.app', '7209558e5.na119.preview.abacusai.app', '1264899500.na119.preview.abacusai.app', '1405b067e3.na119.preview.abacusai.app', '4f3ac64f4.na119.preview.abacusai.app', '1461a6d8c8.na119.preview.abacusai.app', '47027d6bd.na119.preview.abacusai.app', 'db1cb4144.na119.preview.abacusai.app', '3771ae991.na119.preview.abacusai.app', 'cfe259539.na119.preview.abacusai.app', '530c2f0bc.na119.preview.abacusai.app'],
};

const fs = require('fs');
const userConfigPath = path.join(__dirname, 'next.config.user.json');
const userConfigAllowedKeys = { skipTrailingSlashRedirect: 'boolean', trailingSlash: 'boolean', serverExternalPackages: 'string[]', transpilePackages: 'string[]', outputFileTracingIncludes: 'string[] map' };
const userConfigKeyPaths = {};
const isStringList = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');
const isStringListMap = (value) => !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(isStringList);
const unionList = (base, extra) => [...new Set([...(base || []), ...extra])];
const userConfigMerge = {
  'boolean': (base, value) => value,
  'string[]': unionList,
  'string[] map': (base, value) => Object.fromEntries([...Object.keys(base || {}), ...Object.keys(value)].map((route) => [route, unionList((base || {})[route], value[route] || [])])),
};
const userConfigCheck = { 'boolean': (value) => typeof value === 'boolean', 'string[]': isStringList, 'string[] map': isStringListMap };
if (fs.existsSync(userConfigPath)) {
  const userConfig = JSON.parse(fs.readFileSync(userConfigPath, 'utf8'));
  for (const key of Object.keys(userConfig)) {
    const expected = userConfigAllowedKeys[key];
    if (!expected || !userConfigCheck[expected](userConfig[key])) {
      throw new Error(`next.config.user.json: unsupported override "${key}". Supported keys: skipTrailingSlashRedirect (boolean), trailingSlash (boolean), serverExternalPackages (string[]), transpilePackages (string[]), outputFileTracingIncludes (string[] map).`);
    }
    const keyPath = userConfigKeyPaths[key] || [key];
    let target = nextConfig;
    for (const part of keyPath.slice(0, -1)) target = target[part] = target[part] || {};
    const leaf = keyPath[keyPath.length - 1];
    target[leaf] = userConfigMerge[expected](target[leaf], userConfig[key]);
  }
}

module.exports = nextConfig;

