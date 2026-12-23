// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const { join } = require('path');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PASSWORD = 'ci-manifest-password-3c9e';
process.env.SECRET = crypto.randomBytes(32).toString('hex');

// Config is read from data/ relative to the working directory
const repoRoot = join(__dirname, '..');
const workDir = fs.mkdtempSync(join(os.tmpdir(), 'flame-manifest-test-'));
const initialConfig = require('../utils/init/initialConfig.json');

const writeConfig = (overrides) =>
  fs.writeFileSync(
    join(workDir, 'data/config.json'),
    JSON.stringify({ ...initialConfig, ...overrides })
  );

fs.mkdirSync(join(workDir, 'data'));
writeConfig({});
process.chdir(workDir);

test.mock.method(console, 'log', () => {});

test.after(() => {
  process.chdir(repoRoot);
  fs.rmSync(workDir, { recursive: true, force: true });
});

const api = require('../api');

const getManifest = async () => {
  const res = await request(api).get('/manifest.webmanifest').buffer(true);

  assert.strictEqual(res.status, 200);
  assert.match(res.headers['content-type'], /^application\/manifest\+json/);
  assert.strictEqual(res.headers['cache-control'], 'no-cache');

  return JSON.parse(res.text ?? res.body.toString());
};

test('manifest uses the page title and default theme background', async () => {
  writeConfig({
    customTitle: 'My "Home" Lab',
    defaultTheme: '#35342f;#37bbe4;#f1f2f0',
  });

  const manifest = await getManifest();

  assert.strictEqual(manifest.name, 'My "Home" Lab');
  assert.strictEqual(manifest.short_name, 'My "Home" Lab');
  assert.strictEqual(manifest.background_color, '#f1f2f0');
  assert.strictEqual(manifest.theme_color, '#f1f2f0');
  assert.strictEqual(manifest.display, 'standalone');
  assert.strictEqual(manifest.start_url, '/');
});

test('manifest accepts a short hex background', async () => {
  writeConfig({ defaultTheme: '#111111;#222222;#fff' });

  assert.strictEqual((await getManifest()).background_color, '#fff');
});

test('manifest falls back to defaults for a blank title or theme name', async () => {
  writeConfig({ customTitle: '  ', defaultTheme: 'tron' });

  const manifest = await getManifest();

  assert.strictEqual(manifest.name, 'Flame');
  assert.strictEqual(manifest.background_color, '#242B33');
});

test('manifest icons exist with the declared size', async () => {
  const { icons } = await getManifest();

  assert.ok(icons.some(({ purpose }) => purpose === 'maskable'));

  for (const { src, sizes } of icons) {
    const png = fs.readFileSync(join(repoRoot, 'client/public', src));

    // Width and height in the PNG header
    assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes);
  }
});
