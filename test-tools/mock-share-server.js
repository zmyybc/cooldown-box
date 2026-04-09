/**
 * mock-share-server.js
 * Minimal HTTP service that exposes parser behavior over JSON.
 */
'use strict';

const http = require('http');
const { parseShareText } = require('./share-parser');

const port = Number.parseInt(process.env.PORT || '3456', 10);
const host = process.env.HOST || '127.0.0.1';

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload, null, 2));
}

function collectBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    sendJson(res, 200, { ok: true, service: 'mock-share-server' });
    return;
  }

  if (req.method === 'POST' && req.url === '/parse') {
    try {
      const rawBody = await collectBody(req);
      const body = rawBody ? JSON.parse(rawBody) : {};
      const text = typeof body.text === 'string' ? body.text : '';
      sendJson(res, 200, { ok: true, parsed: parseShareText(text) });
      return;
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error.message });
      return;
    }
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.on('error', (error) => {
  console.error(`Failed to start mock-share-server on ${host}:${port}: ${error.message}`);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Mock share server listening on http://${host}:${port}`);
});
