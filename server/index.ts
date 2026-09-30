import { createHash, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import * as dataApi from '../api/data.js';

// Self-hosted entry point used by the Docker image. Replaces what Vercel
// provides: HTTP Basic Auth in front of everything (middleware.ts), static
// hosting of the built app, and the /api/data function, which runs unchanged
// behind a small Web Request/Response adapter. Vercel itself never loads this
// file.

const PORT = Number(process.env.PORT ?? 3000);
const STATIC_DIR = path.resolve(process.env.STATIC_DIR ?? 'dist');
const MAX_REQUEST_BYTES = 5_000_000;
const AUTH_USER = process.env.BASIC_AUTH_USER ?? '';
const AUTH_PASS = process.env.BASIC_AUTH_PASS ?? '';

// Fail closed: without credentials the data API would be open to anyone.
if (!AUTH_USER || !AUTH_PASS) {
  console.error('BASIC_AUTH_USER and BASIC_AUTH_PASS must be set');
  process.exit(1);
}

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

class PayloadTooLarge extends Error {}

function sameSecret(given: string, expected: string) {
  // Hash first so the comparison is constant-time regardless of length.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function authorized(req: IncomingMessage) {
  const header = req.headers.authorization ?? '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) {
    return false;
  }
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator < 0) {
    return false;
  }
  const userOk = sameSecret(decoded.slice(0, separator), AUTH_USER);
  const passOk = sameSecret(decoded.slice(separator + 1), AUTH_PASS);
  return userOk && passOk;
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_REQUEST_BYTES) {
      throw new PayloadTooLarge();
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendText(res: ServerResponse, status: number, body: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(body);
}

async function handleData(req: IncomingMessage, res: ServerResponse, url: URL) {
  let response: Response;
  if (req.method === 'GET') {
    response = await dataApi.GET();
  } else if (req.method === 'PUT') {
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') {
        headers.set(name, value);
      }
    }
    const body = await readBody(req);
    response = await dataApi.PUT(new Request(url, { method: 'PUT', headers, body }));
  } else {
    res.setHeader('Allow', 'GET, PUT');
    return sendText(res, 405, 'Method not allowed');
  }

  res.statusCode = response.status;
  response.headers.forEach((value, name) => res.setHeader(name, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return sendText(res, 405, 'Method not allowed');
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendText(res, 400, 'Bad request');
  }
  if (pathname.endsWith('/')) {
    pathname += 'index.html';
  }
  let file = path.resolve(STATIC_DIR, '.' + pathname);
  if (!file.startsWith(STATIC_DIR + path.sep)) {
    return sendText(res, 404, 'Not found');
  }

  let info = await stat(file).catch(() => null);
  // Single-page app: unknown routes without a file extension get index.html.
  if (!info?.isFile() && !path.extname(pathname)) {
    file = path.join(STATIC_DIR, 'index.html');
    info = await stat(file).catch(() => null);
  }
  if (!info?.isFile()) {
    return sendText(res, 404, 'Not found');
  }

  res.setHeader('Content-Type', MIME_TYPES[path.extname(file)] ?? 'application/octet-stream');
  res.setHeader('Content-Length', info.size);
  // Vite fingerprints everything under /assets/; the HTML must never be cached.
  if (pathname.startsWith('/assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (file.endsWith('.html')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  if (req.method === 'HEAD') {
    return res.end();
  }
  createReadStream(file).pipe(res);
}

const server = createServer(async (req, res) => {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value);
  }
  const url = new URL(req.url ?? '/', 'http://localhost');
  try {
    if (url.pathname === '/healthz') {
      return sendText(res, 200, 'ok');
    }
    // Same scope as middleware.ts: everything except the favicon.
    if (url.pathname !== '/favicon.ico' && !authorized(req)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="ppr"');
      return sendText(res, 401, 'Authentication required');
    }
    if (url.pathname === '/api/data') {
      return await handleData(req, res, url);
    }
    if (url.pathname.startsWith('/api/')) {
      return sendText(res, 404, 'Not found');
    }
    return await serveStatic(req, res, url);
  } catch (error) {
    if (error instanceof PayloadTooLarge) {
      return sendText(res, 413, 'Payload too large');
    }
    console.error(error);
    if (!res.headersSent) {
      sendText(res, 500, 'Internal server error');
    } else {
      res.destroy();
    }
  }
});

server.listen(PORT, () => {
  console.log(`ppr listening on :${PORT}, static files from ${STATIC_DIR}`);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
