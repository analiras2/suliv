#!/usr/bin/env node
// Prints PERSONA_ACCESS_TOKEN / PERSONA_REFRESH_TOKEN lines for the Maestro flows,
// minted by the local auth stub (scripts/e2e/local-auth-server.mjs). No remote project.
//
//   node scripts/e2e/local-auth-server.mjs &
//   node scripts/e2e/mint-tokens.mjs > .maestro/.env.e2e
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const personaFile = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'api', 'prisma', 'e2e-personas.json'), 'utf8'),
);
const stubUrl = process.env.E2E_AUTH_STUB_URL ?? personaFile.supabaseUrl;

for (const persona of personaFile.personas.filter((entry) => !entry.noToken)) {
  const response = await fetch(`${stubUrl}/__e2e/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: persona.key }),
  });
  if (!response.ok) throw new Error(`${persona.key}: ${response.status} ${await response.text()} (is the auth stub running?)`);
  const session = await response.json();
  console.error(`minted ${persona.key}`);
  console.log(`${persona.key}_ACCESS_TOKEN=${session.access_token}`);
  console.log(`${persona.key}_REFRESH_TOKEN=${session.refresh_token}`);
}
