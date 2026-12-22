#!/usr/bin/env node
// Minimal local stand-in for Supabase Auth, so the whole E2E suite runs on this
// machine with no remote project. It serves only what the app and API call:
//   GET    /auth/v1/.well-known/jwks.json   API verifies JWTs against it
//   GET    /auth/v1/user                    supabase-js setSession() validates the token
//   POST   /auth/v1/token?grant_type=refresh_token
//   POST   /auth/v1/otp, /auth/v1/logout    magic-link button and sign-out
//   DELETE /auth/v1/admin/users/:id         account deletion (API -> Supabase)
//   POST   /__e2e/session {key}             mint a session for a persona (test-only)
// Personas and fixed ids come from api/prisma/e2e-personas.json.
import { createServer } from 'node:http';
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const personaFile = JSON.parse(readFileSync(join(root, '..', 'api', 'prisma', 'e2e-personas.json'), 'utf8'));
const keyFile = join(root, '.maestro', '.local-auth-key.json');
const PORT = Number(new URL(personaFile.supabaseUrl).port);
const ISSUER = `${personaFile.supabaseUrl}/auth/v1`;
const KEY_ID = 'suliv-e2e-local';
const SESSION_TTL_SECONDS = 12 * 60 * 60;

function loadPrivateKey() {
  if (existsSync(keyFile)) return createPrivateKey({ key: JSON.parse(readFileSync(keyFile, 'utf8')), format: 'jwk' });
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  writeFileSync(keyFile, JSON.stringify(privateKey.export({ format: 'jwk' })), { mode: 0o600 });
  return privateKey;
}

const privateKey = loadPrivateKey();
const publicJwk = { ...createPublicKey(privateKey).export({ format: 'jwk' }), kid: KEY_ID, alg: 'ES256', use: 'sig' };
const personas = new Map(personaFile.personas.map((persona) => [persona.key, persona]));
const deletedUserIds = new Set();

const base64Url = (value) => Buffer.from(value).toString('base64url');

function emailFor(persona) {
  return persona.email ?? `${persona.username}@e2e.local`;
}

function signJwt(persona, expiresAt) {
  const header = base64Url(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: KEY_ID }));
  const payload = base64Url(
    JSON.stringify({
      iss: ISSUER,
      sub: persona.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: emailFor(persona),
      iat: expiresAt - SESSION_TTL_SECONDS,
      exp: expiresAt,
    }),
  );
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${header}.${payload}.${signature.toString('base64url')}`;
}

function userObject(persona) {
  return { id: persona.id, aud: 'authenticated', role: 'authenticated', email: emailFor(persona), app_metadata: {}, user_metadata: {} };
}

function buildSession(persona) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  return {
    access_token: signJwt(persona, expiresAt),
    token_type: 'bearer',
    expires_in: SESSION_TTL_SECONDS,
    expires_at: expiresAt,
    refresh_token: `rt.${persona.key}.${randomBytes(6).toString('hex')}`,
    user: userObject(persona),
  };
}

function personaFromBearer(request) {
  const token = (request.headers.authorization ?? '').replace(/^Bearer /, '');
  const claims = token.split('.')[1];
  if (!claims) return null;
  try {
    const subject = JSON.parse(Buffer.from(claims, 'base64url').toString()).sub;
    return [...personas.values()].find((persona) => persona.id === subject) ?? null;
  } catch {
    return null;
  }
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString();
  return raw ? JSON.parse(raw) : {};
}

const STUB_UPLOADED_IMAGE_URL = 'https://images.unsplash.com/photo-1490645935967-10de6ba17061';

function reply(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

async function handle(request, response) {
  const url = new URL(request.url, personaFile.supabaseUrl);
  const route = `${request.method} ${url.pathname}`;
  console.error(route);

  if (route === 'GET /auth/v1/.well-known/jwks.json') return reply(response, 200, { keys: [publicJwk] });
  if (route === 'GET /auth/v1/user') {
    const persona = personaFromBearer(request);
    return persona && !deletedUserIds.has(persona.id) ? reply(response, 200, userObject(persona)) : reply(response, 401, { msg: 'invalid JWT' });
  }
  if (route === 'POST /auth/v1/token') {
    const { refresh_token: refreshToken = '' } = await readJson(request);
    const persona = personas.get(refreshToken.split('.')[1]);
    return persona && !deletedUserIds.has(persona.id) ? reply(response, 200, buildSession(persona)) : reply(response, 400, { error: 'invalid_grant' });
  }
  if (route === 'POST /auth/v1/otp') return reply(response, 200, {});
  if (route === 'POST /auth/v1/logout') return reply(response, 204);
  if (route === 'POST /__e2e/session') {
    const { key } = await readJson(request);
    const persona = personas.get(key);
    if (!persona) return reply(response, 404, { error: `unknown persona ${key}` });
    deletedUserIds.delete(persona.id);
    return reply(response, 200, buildSession(persona));
  }
  // Stands in for Cloudinary's upload endpoint (EXPO_PUBLIC_CLOUDINARY_URL points the app here).
  if (request.method === 'POST' && /^\/v1_1\/[^/]+\/image\/upload$/.test(url.pathname)) {
    request.resume();
    await new Promise((resolve) => request.on('end', resolve));
    return reply(response, 200, { secure_url: STUB_UPLOADED_IMAGE_URL });
  }
  const deleteMatch = url.pathname.match(/^\/auth\/v1\/admin\/users\/([^/]+)$/);
  if (request.method === 'DELETE' && deleteMatch) {
    deletedUserIds.add(decodeURIComponent(deleteMatch[1]));
    return reply(response, 200, {});
  }
  return reply(response, 404, { error: 'not handled by the local auth stub' });
}

// Loopback only, on both families: `localhost` resolves to ::1 first on this machine.
for (const host of ['127.0.0.1', '::1']) {
  createServer((request, response) => {
    handle(request, response).catch((error) => reply(response, 500, { error: String(error) }));
  }).listen(PORT, host, () => console.error(`local Supabase Auth stub on ${host}:${PORT} (issuer ${ISSUER})`));
}
