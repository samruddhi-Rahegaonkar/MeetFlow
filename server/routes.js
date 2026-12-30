import express from 'express';
import { sendMeetingInvite } from './email.js';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { all, get, run, now, member, createMeetingCode } from './db.js';
import { hash, check, sign, requireUser } from './auth.js';
import { transcribe, analyze } from './ai.js';
import { normalizeMeetingCode, meetingCodeLength } from './meeting-code.js';

export default function routes(notify) {
  const api = express.Router();
  const wrap = fn => (req, res) => Promise.resolve().then(() => fn(req, res)).catch(e => {
    console.error(e); res.status(e.status || 500).json({ error: e.message }); });
  const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
  const meeting = req => member(req.params.id, req.user.email) || fail(404, 'Meeting not found');
  const owned = req => { const m = meeting(req); if (m.organizer_id !== req.user.id) fail(403, 'Organizer only'); return m; };
  const emails = id => all('SELECT email FROM members WHERE meeting_id=?', id).map(r => r.email);

  api.post('/register', wrap((req, res) => {
    const { name, password } = req.body, email = req.body.email?.trim().toLowerCase();
    if (!name || !email || !(password?.length >= 8)) fail(400, 'Name, email and an 8+ character password are required');
    if (get('SELECT 1 FROM users WHERE email=?', email)) fail(409, 'Email already registered');
    const id = Number(run('INSERT INTO users(name,email,hash) VALUES(?,?,?)', name, email, hash(password)).lastInsertRowid);
    res.json({ token: sign({ id, name, email }), user: { id, name, email } });
  }));
  api.post('/login', wrap((req, res) => {
    const u = get('SELECT * FROM users WHERE email=?', req.body.email?.trim().toLowerCase() || '');
    if (!u || !check(req.body.password || '', u.hash)) fail(401, 'Wrong email or password');
    res.json({ token: sign(u), user: { id: u.id, name: u.name, email: u.email } });
  }));
  api.use(requireUser);

  api.post('/notices/read-all', wrap((req, res) => {
    run(
      'UPDATE notices SET seen=1 WHERE email=? AND seen=0',
      req.user.email
    );

    res.json({ ok: true });
  }));

  // Add this new route
  api.post('/notices/clear', wrap((req, res) => {
    run(
      'DELETE FROM notices WHERE email=?',
      req.user.email
    );

    res.json({ ok: true });
  }));
  // Email ownership is not verified here. Add verification before production use.

  api.get('/dashboard', wrap((req, res) => {
    const e = req.user.email, q = `%${req.query.q || ''}%`;
    res.json({
      meetings: all(`SELECT m.id,m.title,m.starts_at,m.mode,m.join_code code FROM meetings m JOIN members x ON x.meeting_id=m.id AND x.email=?
        WHERE m.title LIKE ? OR m.notes LIKE ? OR EXISTS(SELECT 1 FROM segments s WHERE s.meeting_id=m.id AND s.text LIKE ?)
        OR EXISTS(SELECT 1 FROM tasks t WHERE t.meeting_id=m.id AND t.status!='proposed' AND t.title LIKE ?) ORDER BY starts_at DESC`, e, q, q, q, q),
      tasks: all(`
        SELECT t.*, m.title meeting,
              m.organizer_id AS organizerId
        FROM tasks t
        JOIN meetings m ON m.id=t.meeting_id
        WHERE t.status!='proposed'
          AND (t.assignee=? OR m.organizer_id=?)
        ORDER BY t.status='done', t.due
      `, e, req.user.id),
      notices: all('SELECT * FROM notices WHERE email=? ORDER BY id DESC LIMIT 20', e) });
  }));

  api.post('/meetings/join', wrap((req, res) => {
    const code = normalizeMeetingCode(req.body.code);
    if (code.length !== meetingCodeLength) fail(400, 'Enter a valid 10-character meeting code');
    const target = get('SELECT id FROM meetings WHERE join_code=?', code);
    if (!target) fail(404, 'Meeting code not found');
    run('INSERT OR IGNORE INTO members(meeting_id,email) VALUES(?,?)', target.id, req.user.email);
    res.json({ id: target.id });
  }));

  api.post('/meetings/:id/participants', wrap((req, res) => {
  const m = owned(req);

  const emails = [...new Set(
    String(req.body.emails || '')
      .toLowerCase()
      .split(/[,;\s]+/)
      .map(email => email.trim())
      .filter(Boolean)
  )];

  if (!emails.length || emails.some(
    email => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )) {
    fail(400, 'Enter valid email addresses');
  }

  let added = 0;

  for (const email of emails) {
    const result = run(
      'INSERT OR IGNORE INTO members(meeting_id,email) VALUES(?,?)',
      m.id,
      email
    );

    if (!result.changes) continue;

    added++;

    notify(email, `${req.user.name} invited you to "${m.title}"`);

    void sendMeetingInvite({
      to: email,
      title: m.title,
      startsAt: m.starts_at,
      code: m.join_code
    }).catch(error => {
      console.error('Invitation email failed:', error.message);
    });
  }

  res.json({ added });
}));

  api.post('/meetings', wrap((req, res) => {
    const { title, starts_at, mode, invitees = '' } = req.body;
    if (!title || !starts_at) fail(400, 'Title and time are required');
    const code = createMeetingCode();
    const id = Number(run('INSERT INTO meetings(title,starts_at,mode,organizer_id,join_code) VALUES(?,?,?,?,?)', title, starts_at, mode === 'offline' ? 'offline' : 'online', req.user.id, code).lastInsertRowid);
    for (const e of new Set([req.user.email, ...invitees.toLowerCase().split(/[,;\s]+/).filter(Boolean)])) {
      run('INSERT INTO members VALUES(?,?)', id, e);
      if (e !== req.user.email) {
        notify(e, `${req.user.name} invited you to "${title}"`);
        void sendMeetingInvite({
        to: e,
        title,
        startsAt: starts_at,
        code
        }).catch(error => {
          console.error('Meeting invitation email failed:', error.message);
        });
      }
    }
    res.json({ id, code });
  }));

  api.get('/meetings/:id', wrap((req, res) => {
    const m = meeting(req), organizer = m.organizer_id === req.user.id;
    const { join_code: code, ...details } = m;
    res.json({ ...details, code, organizer, notes: m.notes && JSON.parse(m.notes), people: emails(m.id),
      segments: all('SELECT * FROM segments WHERE meeting_id=? ORDER BY ts', m.id),
      chat: all('SELECT * FROM chat WHERE meeting_id=?', m.id),
      tasks: all(`SELECT * FROM tasks WHERE meeting_id=?${organizer ? '' : " AND status!='proposed'"}`, m.id) });
  }));

  const audio = express.raw({ type: ['audio/*', 'video/mp4', 'video/webm'], limit: '25mb' });
  api.post('/meetings/:id/audio', audio, wrap(async (req, res) => {
    const m = meeting(req);
    if (m.mode === 'offline' ? m.organizer_id !== req.user.id : !req.query.ts) fail(403, 'Not allowed');
    if (!Buffer.isBuffer(req.body) || !req.body.length) fail(400, 'No audio received');
    const file = randomUUID(), type = req.headers['content-type'];
    writeFileSync(`data/audio/${file}`, req.body);
    const id = run('INSERT INTO segments(meeting_id,speaker,ts,text,file) VALUES(?,?,?,?,?)', m.id,
      m.mode === 'offline' ? 'Room recording' : req.user.name, req.query.ts || now(), '', file).lastInsertRowid;
    run('UPDATE segments SET text=? WHERE id=?', await transcribe(req.body, type), id);
    res.json({ ok: true });
  }));
  api.get('/meetings/:id/audio/:file', wrap((req, res) => {
    const m = meeting(req);
    const s = get('SELECT file FROM segments WHERE meeting_id=? AND file=?', m.id, req.params.file) || fail(404, 'Not found');
    res.type('audio/webm').sendFile(resolve('data/audio', s.file));
  }));
  api.post('/meetings/:id/transcript', wrap((req, res) => {
    const m = owned(req);
    run('INSERT INTO segments(meeting_id,speaker,ts,text) VALUES(?,?,?,?)', m.id, 'Transcript', now(), req.body.text || '');
    res.json({ ok: true });
  }));

  api.post('/meetings/:id/analyze', wrap(async (req, res) => {
    const m = owned(req);
    const speech = all("SELECT speaker,ts,text FROM segments WHERE meeting_id=? AND text!='' ORDER BY ts", m.id)
      .filter(s => s.text.trim())
      .map(s => ({ source: 'transcript', speaker: s.speaker, timestamp: s.ts, text: s.text }));
    const chat = all('SELECT name,ts,text FROM chat WHERE meeting_id=? ORDER BY ts,id', m.id)
      .filter(c => c.text.trim())
      .map(c => ({ source: 'chat', speaker: c.name, timestamp: c.ts, text: c.text }));
    const communications = [...speech, ...chat].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    if (!communications.length) fail(400, 'Add a recording, transcript, or in-meeting chat first');
    const people = emails(m.id).map(email => ({ email, name: get('SELECT name FROM users WHERE email=?', email)?.name }));
    const { tasks = [], ...notes } = await analyze({ title: m.title, date: m.starts_at, people, communications });
    notes.sources = [...new Set(communications.map(c => c.source))];
    run('UPDATE meetings SET notes=? WHERE id=?', JSON.stringify(notes), m.id);
    run("DELETE FROM tasks WHERE meeting_id=? AND status='proposed'", m.id);
    const known = all('SELECT title FROM tasks WHERE meeting_id=?', m.id).map(t => t.title);
    for (const t of tasks.filter(t => !known.includes(t.title)))
      run('INSERT INTO tasks(meeting_id,title,assignee,due) VALUES(?,?,?,?)', m.id, t.title, emails(m.id).includes(t.assignee) ? t.assignee : '', t.due || '');
    res.json({ ok: true });
  }));
api.post('/meetings/:id/tasks', wrap((req, res) => {
  const m = owned(req);
  const { title, assignee, due } = req.body;

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 300 ||
    typeof assignee !== 'string' ||
    !member(m.id, assignee) ||
    typeof due !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(due) ||
    Number.isNaN(Date.parse(due)) ||
    new Date(due).toISOString().slice(0, 10) !== due
  ) {
    fail(400, 'Enter a task title, meeting participant and valid deadline');
  }

  const taskId = Number(run(
    `INSERT INTO tasks(meeting_id,title,assignee,due,status,progress)
     VALUES(?,?,?,?,'open',0)`,
    m.id,
    title.trim(),
    assignee,
    due
  ).lastInsertRowid);

  run(
    'INSERT INTO history(task_id,author,ts,note) VALUES(?,?,?,?)',
    taskId,
    req.user.name,
    now(),
    `Assigned to ${assignee}, due ${due}`
  );

  notify(assignee, `New task: "${title.trim()}", due ${due}`);

  res.status(201).json({ id: taskId });
}));

  const task = req => {
    const t = get('SELECT t.*,m.organizer_id,u.email owner FROM tasks t JOIN meetings m ON m.id=t.meeting_id JOIN users u ON u.id=m.organizer_id WHERE t.id=?', req.params.tid);
    if (!t || (t.organizer_id !== req.user.id && (t.assignee !== req.user.email || t.status === 'proposed'))) fail(404, 'Task not found');
    return t;
  };
  const log = (t, req, note) => run('INSERT INTO history(task_id,author,ts,note) VALUES(?,?,?,?)', t.id, req.user.name, now(), note);
  api.post('/tasks/:tid/approve', wrap((req, res) => {
    const t = task(req), { title, assignee, due } = req.body;
    if (t.organizer_id !== req.user.id || t.status !== 'proposed') fail(403, 'Cannot approve this task');
    if (!title || !due || !member(t.meeting_id, assignee)) fail(400, 'Choose a title, participant and deadline');
    run("UPDATE tasks SET title=?,assignee=?,due=?,status='open' WHERE id=?", title, assignee, due, t.id);
    log(t, req, `Approved and assigned to ${assignee}, due ${due}`);
    notify(assignee, `New task: "${title}", due ${due}`);
    res.json({ ok: true });
  }));
  api.get('/tasks/:tid/history', wrap((req, res) => res.json(all('SELECT * FROM history WHERE task_id=? ORDER BY id', task(req).id))));
  api.post('/tasks/:tid/update', wrap((req, res) => {
    const t = task(req), note = req.body.note || '';
    if (t.assignee !== req.user.email) {
    fail(403, 'Only the assigned employee can update this task');
  }
    if (t.status === 'proposed') fail(400, 'Approve the task first');
    const progress = Math.min(100, Math.max(0, Number(req.body.progress) || 0));
    const status = progress === 100 ? 'done' : progress ? 'in progress' : 'open';
    run('UPDATE tasks SET progress=?,status=? WHERE id=?', progress, status, t.id);
    log(t, req, `${progress}%. ${note}`);
    const other = req.user.email === t.owner ? t.assignee : t.owner;
    notify(other, `${req.user.name}: "${t.title}" is ${status === 'done' ? 'completed' : progress + '%'}. ${note}`);
    res.json({ ok: true });
  }));
  return api;
}
