import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let app;
let baseUrl;
let databasePath;
let child;
let tempDirectory;

async function unusedPort() {
  const probe = createServer();
  await new Promise((resolveListen, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = probe.address();
  await new Promise(resolveClose => probe.close(resolveClose));
  return port;
}

async function request(path, { body, token } = {}) {
  const response = await fetch(`${baseUrl}/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { response, data: await response.json() };
}

beforeAll(async () => {
  tempDirectory = mkdtempSync(join(tmpdir(), 'meetflow-meeting-code-'));
  databasePath = join(tempDirectory, 'app.sqlite');
  const legacyDb = new DatabaseSync(databasePath);
  legacyDb.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, hash TEXT);
    INSERT INTO users VALUES(1, 'Existing Organizer', 'existing@example.test', 'unused');
    CREATE TABLE meetings(id INTEGER PRIMARY KEY, title TEXT, starts_at TEXT, mode TEXT, organizer_id INT, recording INT DEFAULT 0, notes TEXT);
    INSERT INTO meetings VALUES(41, 'Existing meeting', '2027-01-01T10:00:00.000Z', 'online', 1, 0, NULL);
    CREATE TABLE members(meeting_id INT, email TEXT, UNIQUE(meeting_id,email));
    INSERT INTO members VALUES(41, 'existing@example.test');
  `);
  legacyDb.close();

  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, [resolve(process.cwd(), 'server/index.js')], {
    cwd: tempDirectory,
    env: {
      ...process.env,
      PORT: String(port),
      JWT_SECRET: 'meeting-code-tests-only',
      MEETFLOW_DB_PATH: databasePath
    },
    stdio: 'ignore'
  });

  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`MeetFlow test server exited with ${child.exitCode}`);
    try {
      const { response } = await request('/dashboard');
      if (response.status === 401) return;
    } catch { /* Wait for the local test server to bind. */ }
    await new Promise(resolveWait => setTimeout(resolveWait, 100));
  }
  throw new Error('MeetFlow test server did not become ready');
});

afterAll(async () => {
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }
  if (tempDirectory) rmSync(tempDirectory, { recursive: true, force: true });
});

describe('shareable meeting codes', () => {
  it('backfills legacy meetings and lets signed-in users join with a code', async () => {
    const migratedDb = new DatabaseSync(databasePath);
    const legacyCode = migratedDb.prepare('SELECT join_code FROM meetings WHERE id=41').get().join_code;
    migratedDb.close();
    expect(legacyCode).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);

    const suffix = `${process.pid}-${Date.now()}`;
    const owner = await request('/register', { body: { name: 'Meeting Owner', email: `owner-${suffix}@example.test`, password: 'passphrase-123' } });
    const first = await request('/meetings', {
      token: owner.data.token,
      body: { title: 'Planning', starts_at: new Date(Date.now() + 86_400_000).toISOString(), mode: 'online' }
    });
    const second = await request('/meetings', {
      token: owner.data.token,
      body: { title: 'Review', starts_at: new Date(Date.now() + 172_800_000).toISOString(), mode: 'online' }
    });
    expect(first.data.code).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
    expect(new Set([legacyCode, first.data.code, second.data.code]).size).toBe(3);

    const guest = await request('/register', { body: { name: 'Meeting Guest', email: `guest-${suffix}@example.test`, password: 'passphrase-123' } });
    const joined = await request('/meetings/join', {
      token: guest.data.token,
      body: { code: `${first.data.code.slice(0, 4)}-${first.data.code.slice(4, 8)}-${first.data.code.slice(8).toLowerCase()}` }
    });
    expect(joined.response.status).toBe(200);
    expect(joined.data.id).toBe(first.data.id);

    const details = await request(`/meetings/${first.data.id}`, { token: guest.data.token });
    expect(details.response.status).toBe(200);
    expect(details.data.code).toBe(first.data.code);
    expect(details.data.people).toContain(guest.data.user.email);

    const unknown = await request('/meetings/join', { token: guest.data.token, body: { code: '0000000000' } });
    expect(unknown.response.status).toBe(404);
  });
});
