import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import routes from './routes.js';
import { verify } from './auth.js';
import { all, run, now, member } from './db.js';

const app = express(), server = createServer(app), io = new Server(server);
const notify = (email, text) => {
  run('INSERT INTO notices(email,ts,text) VALUES(?,?,?)', email, now(), text);
  io.to(`user:${email}`).emit('notice', text);
};
app.use(express.json({ limit: '2mb' }));
app.use('/api', routes(notify));
const staticDir = existsSync('dist/index.html') ? 'dist' : null;
if (staticDir) app.use(express.static(staticDir));
app.get('*', (req, res, next) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) return next();
  if (!staticDir) return res.status(503).send('Frontend build is missing. Run npm run build before starting MeetFlow.');
  res.sendFile(resolve(staticDir, 'index.html'), err => err && next(err));
});

io.use((s, next) => { try { s.user = verify(s.handshake.auth.token); next(); } catch { next(new Error('unauthorized')); } });
io.on('connection', s => {
  s.join(`user:${s.user.email}`);
  let room, m;
  const leave = () => { if (room) { s.to(room).emit('left', s.id); s.leave(room); room = null; } };
  s.on('join', (id, reply) => {
    leave(); m = member(id, s.user.email);
    if (!m || typeof reply !== 'function') return;
    room = `meeting:${m.id}`;
    reply({ peers: [...(io.sockets.adapter.rooms.get(room) || [])], recording: !!member(id, s.user.email).recording, host: m.organizer_id === s.user.id });
    s.join(room);
  });
  s.on('signal', ({ to, data } = {}) => { if (room && io.sockets.adapter.rooms.get(room)?.has(to)) io.to(to).emit('signal', { from: s.id, name: s.user.name, data }); });
  s.on('chat', text => {
    if (!room || typeof text !== 'string') return;
    run('INSERT INTO chat(meeting_id,name,ts,text) VALUES(?,?,?,?)', m.id, s.user.name, now(), text.slice(0, 2000));
    io.to(room).emit('chat', { name: s.user.name, text: text.slice(0, 2000) });
  });
  const host = () => room && m.organizer_id === s.user.id;
  s.on('record', on => { if (host()) { run('UPDATE meetings SET recording=? WHERE id=?', on ? 1 : 0, m.id); io.to(room).emit('record', !!on); } });
  s.on('end', () => { if (host()) { run('UPDATE meetings SET recording=0 WHERE id=?', m.id); io.to(room).emit('end'); } });
  s.on('leave', leave);
  s.on('disconnecting', leave);
});

function remind() {
  const today = now().slice(0, 10), tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  for (const t of all("SELECT * FROM tasks WHERE status IN ('open','in progress') AND due<=? AND IFNULL(reminded,'')!=?", tomorrow, today)) {
    notify(t.assignee, `Reminder: "${t.title}" ${t.due < today ? 'is overdue since' : 'is due'} ${t.due}`);
    run('UPDATE tasks SET reminded=? WHERE id=?', today, t.id);
  }
}
setInterval(remind, 36e5); remind();
server.listen(process.env.PORT || 3000, () => console.log('MeetFlow is running'));
