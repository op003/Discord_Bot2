import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

import * as interactionsRoute from '../api/interactions.js';
import * as simulateRoute from '../api/simulate.js';
import * as registerRoute from '../api/register.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const API_ROUTES = {
  '/api/interactions': interactionsRoute,
  '/api/simulate': simulateRoute,
  '/api/register': registerRoute,
};

async function invokeWebRoute(routeModule, req, res) {
  const method = (req.method || 'GET').toUpperCase();
  const fn = routeModule[method];

  if (typeof fn !== 'function') {
    res.writeHead(405, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const url = new URL(req.url || '/', `${proto}://${host}`);

  const init = {
    method,
    headers: req.headers,
    duplex: 'half',
  };

  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(req);
  }

  const webRequest = new Request(url, init);
  const webResponse = await fn(webRequest);

  res.statusCode = webResponse.status;
  for (const [key, value] of webResponse.headers) {
    res.setHeader(key, value);
  }

  const arrayBuffer = await webResponse.arrayBuffer();
  res.end(Buffer.from(arrayBuffer));
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname;

    if (API_ROUTES[pathname]) {
      await invokeWebRoute(API_ROUTES[pathname], req, res);
      return;
    }

    if (pathname === '/' || pathname === '/index.html') {
      const html = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-cache',
      });
      res.end(html);
      return;
    }

    res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (err) {
    console.error('Server error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`🚀 Discord Bot Local Server running at http://${HOST}:${PORT}`);
  console.log(`   • Dashboard & Simulator : http://localhost:${PORT}/`);
  console.log(`   • Interactions Endpoint : http://localhost:${PORT}/api/interactions`);
});
