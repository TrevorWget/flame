// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const http = require('http');
const express = require('express');
const WebSocket = require('ws');
const Socket = require('../Socket');

test.mock.method(console, 'log', () => {});

const listen = (app) =>
  new Promise((resolve) => {
    const server = http.createServer();
    const socket = new Socket(server, app);

    server.listen(0, '127.0.0.1', () => {
      resolve({ server, socket, port: server.address().port });
    });
  });

const close = (server) =>
  new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });

// A raw upgrade so the HTTP status is visible. A completed handshake is 101.
const upgrade = (port, { path = '/socket', headers = {} } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
        ...headers,
      },
    });

    req.on('upgrade', (res, socket) => {
      socket.destroy();
      resolve(res.statusCode);
    });
    req.on('response', (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end();
  });

test('a same-origin guest receives weather updates without a session', async () => {
  const { server, socket, port } = await listen();
  const client = new WebSocket(`ws://127.0.0.1:${port}/socket`);

  try {
    await new Promise((resolve, reject) => {
      client.once('open', resolve);
      client.once('error', reject);
    });

    const received = new Promise((resolve) => {
      client.once('message', (data) => resolve(data.toString()));
    });
    const update = JSON.stringify({ tempC: 12, conditionCode: 1000 });

    socket.send(update);

    assert.strictEqual(await received, update);
  } finally {
    client.close();
    await close(server);
  }
});

test('an invalid session cookie does not block the public weather socket', async () => {
  const { server, port } = await listen();

  try {
    const status = await upgrade(port, {
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: `http://127.0.0.1:${port}`,
        Cookie: 'flame_token=not-a-session',
      },
    });

    assert.strictEqual(status, 101);
  } finally {
    await close(server);
  }
});

test('a browser on another site is rejected', async () => {
  const { server, port } = await listen();

  try {
    const status = await upgrade(port, {
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: 'https://evil.example',
      },
    });

    assert.strictEqual(status, 403);
  } finally {
    await close(server);
  }
});

test('a non-browser client with no Origin can subscribe', async () => {
  const { server, port } = await listen();

  try {
    const status = await upgrade(port, {
      headers: { Host: `127.0.0.1:${port}` },
    });

    assert.strictEqual(status, 101);
  } finally {
    await close(server);
  }
});

test('upgrades are only accepted on /socket', async () => {
  const { server, port } = await listen();

  try {
    const status = await upgrade(port, {
      path: '/api/weather',
      headers: {
        Host: `127.0.0.1:${port}`,
        Origin: `http://127.0.0.1:${port}`,
      },
    });

    assert.strictEqual(status, 404);
  } finally {
    await close(server);
  }
});

test('a trusted proxy may use X-Forwarded-Host when Host was rewritten', async () => {
  const app = express();
  app.set('trust proxy', '127.0.0.1');
  const { server, port } = await listen(app);

  try {
    const status = await upgrade(port, {
      headers: {
        Host: 'flame:5005',
        'X-Forwarded-Host': 'flame.example',
        Origin: 'https://flame.example',
      },
    });

    assert.strictEqual(status, 101);
  } finally {
    await close(server);
  }
});

test('X-Forwarded-Host from an untrusted peer does not widen the origin', async () => {
  const { server, port } = await listen();

  try {
    const status = await upgrade(port, {
      headers: {
        Host: 'flame:5005',
        'X-Forwarded-Host': 'flame.example',
        Origin: 'https://flame.example',
      },
    });

    assert.strictEqual(status, 403);
  } finally {
    await close(server);
  }
});
