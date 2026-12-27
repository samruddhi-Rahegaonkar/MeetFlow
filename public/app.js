const $ = s => document.querySelector(s), app = $('#app');
const h = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let token = localStorage.token, me = JSON.parse(localStorage.me || 'null'), socket;
const toast = t => { $('#toast').textContent = t; setTimeout(() => $('#toast').textContent = '', 6000); };
async function api(path, body, type) {
  const r = await fetch('/api' + path, { method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, ...(body !== undefined && { 'Content-Type': type || 'application/json' }) },
    body: body === undefined || type ? body : JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) { toast(data.error); if (r.status === 401 && token) signOut(); throw new Error(data.error); }
  return data;
}
const onSubmit = (sel, fn) => $(sel)?.addEventListener('submit', e => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.target, e.submitter)), e.submitter); });
function signOut() { localStorage.clear(); location.hash = ''; location.reload(); }
$('#out').onclick = signOut;

function login() {
  app.innerHTML = `<h1>Sign in to your meetings</h1><form id="auth"><input name="name" placeholder="Name (new accounts)">
  <input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password" required>
  <button value="login">Sign in</button><button value="register">Create account</button></form>`;
  onSubmit('#auth', async (d, b) => {
    const r = await api('/' + b.value, d);
    localStorage.token = r.token; localStorage.me = JSON.stringify(r.user); location.reload();
  });
}

const taskRow = t => `<div class="row ${t.status !== 'done' && t.due < new Date().toISOString().slice(0,10) ? 'late' : ''}">
  <span><b>${h(t.title)}</b><br>${h(t.assignee)}, due ${h(t.due)}, ${h(t.status)} (${t.progress}%)</span>
  <form data-task="${t.id}"><input name="progress" type="number" min="0" max="100" value="${t.progress}" aria-label="Progress percent">
  <input name="note" placeholder="Update or question"><button>Save update</button><button type="button" data-history="${t.id}">History</button></form></div>`;
function bindTasks() {
  document.querySelectorAll('[data-task]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); await api(`/tasks/${f.dataset.task}/update`, Object.fromEntries(new FormData(f))); render();
  });
  document.querySelectorAll('[data-history]').forEach(b => b.onclick = async () => {
    const log = await api(`/tasks/${b.dataset.history}/history`);
    alert(log.map(x => `${new Date(x.ts).toLocaleString()} ${x.author}: ${x.note}`).join('\n'));
  });
}

async function dashboard(q = '') {
  const d = await api('/dashboard?q=' + encodeURIComponent(q));
  const open = d.tasks.filter(t => t.status !== 'done').length;
  app.innerHTML = `<h1>${open} pending task${open === 1 ? '' : 's'}</h1>${d.tasks.map(taskRow).join('') || '<p>Approved tasks appear here.</p>'}
  <h2>New meeting</h2><form id="new"><input name="title" placeholder="Title" required><input name="starts_at" type="datetime-local" required>
  <select name="mode"><option value="online">Online</option><option value="offline">In person</option></select>
  <input name="invitees" placeholder="Invite emails, comma separated"><button>Schedule meeting</button></form>
  <h2>Meetings</h2><form id="search"><input name="q" value="${h(q)}" placeholder="Search titles, transcripts, decisions, tasks"><button>Search</button></form>
  ${d.meetings.map(m => `<div class="row"><span><a href="#m/${m.id}">${h(m.title)}</a></span>${h(new Date(m.starts_at).toLocaleString())}</div>`).join('') || '<p>No meetings found.</p>'}
  <h2>Notifications</h2>${d.notices.map(n => `<div class="row">${n.seen ? h(n.text) : `<b>${h(n.text)}</b>`}</div>`).join('') || '<p>Nothing yet.</p>'}`;
  onSubmit('#new', async v => { const r = await api('/meetings', { ...v, starts_at: new Date(v.starts_at).toISOString() }); location.hash = 'm/' + r.id; });
  onSubmit('#search', v => dashboard(v.q));
  bindTasks();
}

async function detail(id) {
  const m = await api('/meetings/' + id), n = m.notes;
  const list = (title, a) => `<h3>${title}</h3><ul>${(a || []).map(x => `<li>${h(x)}</li>`).join('') || '<li>None recorded</li>'}</ul>`;
  app.innerHTML = `<h1>${h(m.title)}</h1><p>${h(new Date(m.starts_at).toLocaleString())}. Participants: ${h(m.people.join(', '))}</p>
  ${m.mode === 'online' ? `<button id="join">Join call</button>` : m.organizer ? `<p><label>Upload a recording made with everyone's consent <input id="file" type="file" accept="audio/*"></label></p>` : ''}
  ${m.organizer ? `<form id="paste"><textarea name="text" placeholder="Or paste a transcript" required></textarea><button>Add transcript</button></form><button id="ai">Generate notes and tasks</button>` : ''}
  ${n ? `<h2>Summary</h2><p>${h(n.summary)}</p>${list('Key points', n.keyPoints)}${list('Decisions', n.decisions)}${list('Unresolved', n.unresolved)}` : ''}
  <h2>Tasks</h2>${m.tasks.map(t => t.status !== 'proposed' ? taskRow(t) : `<form data-approve="${t.id}"><input name="title" value="${h(t.title)}" required>
    <select name="assignee" required><option value="">Choose person</option>${m.people.map(p => `<option ${p === t.assignee ? 'selected' : ''}>${h(p)}</option>`).join('')}</select>
    <input name="due" type="date" value="${h(t.due)}" required><button>Approve task</button></form>`).join('') || '<p>No tasks yet.</p>'}
  <h2>Transcript</h2>${m.segments.map(s => `<div class="row"><span><b>${h(s.speaker)}</b> ${h(s.text)}</span>${s.file ? `<audio controls preload="none" src="/api/meetings/${m.id}/audio/${s.file}?token=${token}"></audio>` : ''}</div>`).join('') || '<p>No transcript yet.</p>'}
  <h2>Chat</h2>${m.chat.map(c => `<p><b>${h(c.name)}</b> ${h(c.text)}</p>`).join('')}`;
  $('#join')?.addEventListener('click', () => startCall(id));
  $('#file')?.addEventListener('change', async e => { const f = e.target.files[0]; toast('Transcribing…'); await api(`/meetings/${id}/audio`, f, f.type); render(); });
  onSubmit('#paste', async v => { await api(`/meetings/${id}/transcript`, v); render(); });
  $('#ai')?.addEventListener('click', async e => { e.target.disabled = true; toast('Writing notes…'); try { await api(`/meetings/${id}/analyze`, {}); render(); } finally { e.target.disabled = false; } });
  document.querySelectorAll('[data-approve]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); await api(`/tasks/${f.dataset.approve}/approve`, Object.fromEntries(new FormData(f))); render();
  });
  bindTasks();
}

function render() {
  if (!token) return login();
  const id = location.hash.split('/')[1];
  return id ? detail(id) : dashboard();
}
