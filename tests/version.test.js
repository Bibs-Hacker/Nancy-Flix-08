/* Keep release identifiers synchronized across source and production metadata. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const build = fs.readFileSync(path.join(root, 'scripts/build.js'), 'utf8');
const versions = [pkg.version, version.version,
  (html.match(/const APP_VERSION = '([^']+)'/) || [])[1],
  (sw.match(/const APP_VERSION = '([^']+)'/) || [])[1],
  (build.match(/const APP_VERSION='([^']+)'/) || [])[1]];
assert.ok(versions.every(Boolean), 'Every release file must declare an app version');
assert.equal(new Set(versions).size, 1, `Release version mismatch: ${versions.join(', ')}`);
assert.match(sw, /moviebox-foundation-2/, 'Service worker cache namespace must be bumped for this release');
console.log(`Version consistency test passed: NancyFlix ${versions[0]}`);
