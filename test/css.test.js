// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const { join } = require('path');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PASSWORD = 'ci-css-password-7a4b';
process.env.SECRET = crypto.randomBytes(32).toString('hex');
process.env.VERSION = '0.0.0';

// The API reads config and the database from data/ in the working directory.
// Custom CSS is the exception: the controller writes the repo's public/ and
// data/ copies, so those two files are snapshotted and put back afterwards.
const repoRoot = join(__dirname, '..');
const workDir = fs.mkdtempSync(join(os.tmpdir(), 'flame-css-test-'));
const publicCss = join(repoRoot, 'public/flame.css');
const dataCss = join(repoRoot, 'data/flame.css');

const readIfExists = (path) =>
  fs.existsSync(path) ? fs.readFileSync(path) : null;

const publicBefore = readIfExists(publicCss);
const dataBefore = readIfExists(dataCss);

const restoreCss = () => {
  for (const [path, before] of [
    [publicCss, publicBefore],
    [dataCss, dataBefore],
  ]) {
    if (before === null) fs.rmSync(path, { force: true });
    else fs.writeFileSync(path, before);
  }
};

fs.mkdirSync(join(workDir, 'data'));
fs.writeFileSync(
  join(workDir, 'data/config.json'),
  JSON.stringify(require('../utils/init/initialConfig.json'))
);
fs.mkdirSync(join(repoRoot, 'public'), { recursive: true });
fs.mkdirSync(join(repoRoot, 'data'), { recursive: true });
process.chdir(workDir);

test.mock.method(console, 'log', () => {});

const api = require('../api');
const { connectDB, sequelize } = require('../db');
const associateModels = require('../models/associateModels');
const { getPasswordFingerprint } = require('../utils/password');
const { getTokenVersion } = require('../utils/tokenVersion');

const token = jwt.sign(
  { app: 'flame', pwd: getPasswordFingerprint(), ver: getTokenVersion() },
  process.env.SECRET,
  { expiresIn: '1h', algorithm: 'HS256' }
);

const authed = (method, path) =>
  request(api)[method](path).set('Authorization-Flame', `Bearer ${token}`);

test.before(async () => {
  await connectDB();
  associateModels();
});

test.after(async () => {
  restoreCss();
  await require('node-schedule').gracefulShutdown();
  await sequelize.close();
  process.chdir(repoRoot);
  fs.rmSync(workDir, { recursive: true, force: true });
});

test.describe('custom CSS', () => {
  const styles = '.apps { outline: 1px solid transparent; }\n';

  test('a missing stylesheet is an empty string', async () => {
    fs.rmSync(publicCss, { force: true });

    const res = await request(api).get('/api/config/0/css');

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data, '');
  });

  test('anonymous updates are rejected and do not write either copy', async () => {
    const before = [readIfExists(publicCss), readIfExists(dataCss)];

    const res = await request(api)
      .put('/api/config/0/css')
      .send({ styles });

    assert.strictEqual(res.status, 401);
    assert.deepStrictEqual(
      [readIfExists(publicCss), readIfExists(dataCss)],
      before
    );
  });

  test('an authenticated update is stored in public and data, then readable', async () => {
    const res = await authed('put', '/api/config/0/css').send({ styles });

    assert.strictEqual(res.status, 200, JSON.stringify(res.body));
    assert.strictEqual(fs.readFileSync(publicCss, 'utf-8'), styles);
    assert.strictEqual(fs.readFileSync(dataCss, 'utf-8'), styles);

    const read = await request(api).get('/api/config/0/css');
    assert.strictEqual(read.status, 200);
    assert.strictEqual(read.body.data, styles);
  });

  test('styles over the size limit are rejected without changing the files', async () => {
    const before = fs.readFileSync(publicCss, 'utf-8');

    const res = await authed('put', '/api/config/0/css').send({
      styles: 'a'.repeat(100001),
    });

    assert.strictEqual(res.status, 400, JSON.stringify(res.body));
    assert.match(res.body.error, /styles/);
    assert.strictEqual(fs.readFileSync(publicCss, 'utf-8'), before);
    assert.strictEqual(fs.readFileSync(dataCss, 'utf-8'), before);
  });
});

test.describe('weather routes', () => {
  test('the public forecast is an empty list before any weather is stored', async () => {
    const res = await request(api).get('/api/weather');

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { success: true, data: [] });
  });

  test('refreshing the forecast requires authentication', async () => {
    const res = await request(api).get('/api/weather/update');

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error, 'Unauthorized');
  });
});
