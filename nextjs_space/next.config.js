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
  // `next dev` would otherwise write an AGENTS.md into the project, with a rule that agents follow Next's own upgrade
  // reminders. The platform sets the Next version. Turned off, it also removes the blocks it wrote before.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
  allowedDevOrigins: ['127.0.0.1', '12869e12cb.na119.preview.abacusai.app', '2bec0e296.na119.preview.abacusai.app', '56717e55d.na119.preview.abacusai.app', '11bff4522c.na119.preview.abacusai.app', 'b90210ce.na119.preview.abacusai.app', '7c130780f.na119.preview.abacusai.app', '59144c5d2.na119.preview.abacusai.app', '13a1a19454.na119.preview.abacusai.app', '361591395.na119.preview.abacusai.app', 'a69877ad6.na119.preview.abacusai.app', '141a0ce4de.na119.preview.abacusai.app', '3d9c4641f.na119.preview.abacusai.app', 'a93b45b4b.na119.preview.abacusai.app', '119be2c28c.na119.preview.abacusai.app', 'f6bf7104f.na119.preview.abacusai.app', '6ac48475b.na119.preview.abacusai.app', '724b397e5.na119.preview.abacusai.app', '1535106667.na119.preview.abacusai.app', '4f4c7e5a8.na119.preview.abacusai.app', '10d53901ed.na119.preview.abacusai.app', '94f0812e.na119.preview.abacusai.app', '33d4783f5.na119.preview.abacusai.app', 'a4575eb36.na119.preview.abacusai.app', 'cedccedfd.na119.preview.abacusai.app', '1086fa91d8.na119.preview.abacusai.app', '10ff65e262.na119.preview.abacusai.app', '7c74bc8e4.na119.preview.abacusai.app', '13a7bce529.na119.preview.abacusai.app', '14202835b3.na119.preview.abacusai.app', '16c87f387a.na119.preview.abacusai.app', '4584b057e.na119.preview.abacusai.app', '700a20845.na119.preview.abacusai.app', 'e08d06f86.na119.preview.abacusai.app', '4d0b65608.na119.preview.abacusai.app', 'bd8e4bd49.na119.preview.abacusai.app', '70def18e.na119.preview.abacusai.app', '40a0c9569.na119.preview.abacusai.app', 'b123afcaa.na119.preview.abacusai.app', '14c2c066b2.na119.preview.abacusai.app', '48277e5f3.na119.preview.abacusai.app', '2528c33b6.na119.preview.abacusai.app', '95aba9af7.na119.preview.abacusai.app', '1062e90238.na119.preview.abacusai.app', '22a08179.na119.preview.abacusai.app', '153b2bb73c.na119.preview.abacusai.app', '4fae3367d.na119.preview.abacusai.app', '9d325eb81.na119.preview.abacusai.app', 'eab68a085.na119.preview.abacusai.app', '15b39707c6.na119.preview.abacusai.app', '5734e8707.na119.preview.abacusai.app', 'c7b7cee48.na119.preview.abacusai.app', '1383ab5589.na119.preview.abacusai.app', '34362d4ca.na119.preview.abacusai.app', '1153bfa34c.na119.preview.abacusai.app', '11377228d.na119.preview.abacusai.app', 'cf3e83ed2.na119.preview.abacusai.app', 'ac3fc8c95.na119.preview.abacusai.app', 'f9c3f4199.na119.preview.abacusai.app', '2044dc3a1.na119.preview.abacusai.app', '6dc9078a5.na119.preview.abacusai.app', '27cb9142b.na119.preview.abacusai.app', '108d15e2ad.na119.preview.abacusai.app', '754fbc92f.na119.preview.abacusai.app', 'e5d2a3070.na119.preview.abacusai.app', '2f52464b5.na119.preview.abacusai.app', '1105813337.na119.preview.abacusai.app', 'ed59580fa.na119.preview.abacusai.app', '960d5ebcc.na119.preview.abacusai.app', '28bbd24e.na119.preview.abacusai.app', 'c092cee93.na119.preview.abacusai.app', '10e16fa397.na119.preview.abacusai.app', '15b9b2589b.na119.preview.abacusai.app', 'a51ac8ce0.na119.preview.abacusai.app', '119927362.na119.preview.abacusai.app', 'cfa038fa7.na119.preview.abacusai.app', '140231f6e8.na119.preview.abacusai.app', '3c1e97629.na119.preview.abacusai.app', 'aca17dd6a.na119.preview.abacusai.app', '124ab19535.na119.preview.abacusai.app', '15e6c0475c.na119.preview.abacusai.app'],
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

