const { URL } = require('url');
const WebSocket = require('ws');
const Logger = require('./utils/Logger');

const logger = new Logger();

const SOCKET_PATH = '/socket';
// Weather JSON is a few hundred bytes. Client frames are ignored, so a small
// cap stops an anonymous peer from making the process buffer a huge message.
const MAX_PAYLOAD = 64 * 1024;

// The only socket is the weather widget. It pushes the same public records as
// GET /api/weather, and the logged-out home page subscribes to them, so a
// session is not required (same rule as that route: no requireAuth).
// Browsers on another site are rejected. That is the WebSocket form of the
// API's CSRF check, and it does not affect the same-origin guest dashboard.
// Upgrades are accepted only on /socket.

const headerValue = (value) => {
  if (!value || typeof value !== 'string') return '';

  return value.split(',')[0].trim().toLowerCase();
};

const originHost = (origin) => {
  if (!origin || origin === 'null') return null;

  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return null;
  }
};

// Browsers send Origin on every handshake. Accept it when it names the host
// the browser connected to, or, from a trusted proxy, the public host in
// X-Forwarded-Host. A missing Origin is a non-browser client; the payload is
// public, same as curling GET /api/weather.
const allowsOrigin = (req, app) => {
  const origin = req.headers.origin;

  if (origin === undefined) return true;

  const host = originHost(origin);

  if (!host) return false;
  if (host === headerValue(req.headers.host)) return true;

  const trust = app && app.get('trust proxy fn');
  const address = req.socket && req.socket.remoteAddress;

  return Boolean(
    trust &&
      address &&
      trust(address, 0) &&
      host === headerValue(req.headers['x-forwarded-host'])
  );
};

const requestPath = (req) => {
  try {
    return new URL(req.url, 'http://127.0.0.1').pathname;
  } catch {
    return '';
  }
};

const rejectUpgrade = (socket, status, reason) => {
  socket.end(
    `HTTP/1.1 ${status} ${reason}\r\n` +
      'Connection: close\r\n' +
      'Content-Type: text/plain\r\n' +
      `Content-Length: ${Buffer.byteLength(reason)}\r\n` +
      '\r\n' +
      reason
  );
};

class Socket {
  constructor(server, app) {
    this.app = app;
    this.webSocketServer = new WebSocket.Server({
      noServer: true,
      maxPayload: MAX_PAYLOAD,
      perMessageDeflate: false,
    });

    this.webSocketServer.on('connection', (webSocketClient) => {
      webSocketClient.on('error', (err) => {
        logger.log(`Socket: ${err.message}`, 'ERROR');
      });
    });

    server.on('upgrade', (req, socket, head) => {
      socket.on('error', () => {});

      if (requestPath(req) !== SOCKET_PATH) {
        rejectUpgrade(socket, 404, 'Not Found');
        return;
      }

      if (!allowsOrigin(req, this.app)) {
        rejectUpgrade(socket, 403, 'Forbidden');
        return;
      }

      this.webSocketServer.handleUpgrade(
        req,
        socket,
        head,
        (webSocketClient) => {
          this.webSocketServer.emit('connection', webSocketClient, req);
        }
      );
    });

    logger.log('Socket: listen');
  }

  send(msg) {
    for (const client of this.webSocketServer.clients) {
      if (client.readyState !== WebSocket.OPEN) continue;

      client.send(msg, (err) => {
        if (err) logger.log(`Socket: ${err.message}`, 'ERROR');
      });
    }
  }
}

module.exports = Socket;
