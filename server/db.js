import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
mkdirSync('data/audio', { recursive: true });
const db = new DatabaseSync('data/app.db');
db.exec(`
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, hash TEXT);
CREATE TABLE IF NOT EXISTS meetings(id INTEGER PRIMARY KEY, title TEXT, starts_at TEXT, mode TEXT, organizer_id INT, recording INT DEFAULT 0, notes TEXT);
CREATE TABLE IF NOT EXISTS members(meeting_id INT, email TEXT, UNIQUE(meeting_id,email));
CREATE TABLE IF NOT EXISTS segments(id INTEGER PRIMARY KEY, meeting_id INT, speaker TEXT, ts TEXT, text TEXT, file TEXT);
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, meeting_id INT, name TEXT, ts TEXT, text TEXT);
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, meeting_id INT, title TEXT, assignee TEXT, due TEXT, status TEXT DEFAULT 'proposed', progress INT DEFAULT 0, reminded TEXT);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY, task_id INT, author TEXT, ts TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY, email TEXT, ts TEXT, text TEXT, seen INT DEFAULT 0);
`);
export const all = (q, ...p) => db.prepare(q).all(...p);
export const get = (q, ...p) => db.prepare(q).get(...p);
export const run = (q, ...p) => db.prepare(q).run(...p);
export const now = () => new Date().toISOString();
export const member = (mid, email) => get('SELECT m.* FROM meetings m JOIN members x ON x.meeting_id=m.id WHERE m.id=? AND x.email=?', mid, email);
