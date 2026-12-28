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
  app.innerHTML = `<section class="auth-layout">
    <div class="auth-intro"><p class="eyebrow">MeetFlow</p><h1>Meet, share, and get things done together.</h1>
      <p>Simple video meetings with notes and follow-ups, all in one place.</p>
      <div class="auth-illustration" aria-hidden="true">⌁</div>
    </div>
    <div class="auth-card"><h2>Welcome</h2><p class="subtle">Sign in or create an account to continue.</p>
      <form id="auth"><input name="name" placeholder="Name (for new accounts)">
        <input name="email" type="email" placeholder="Email address" autocomplete="email" required>
        <input name="password" type="password" placeholder="Password" autocomplete="current-password" required>
        <button value="login">Sign in</button><button value="register">Create account</button></form>
    </div>
  </section>`;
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
  app.innerHTML = `<section class="dashboard-hero">
      <div><p class="eyebrow">Your workspace</p><h1>Good to see you, ${h(me?.name || 'there')}</h1>
        <p>Start a meeting or pick up where you left off.</p></div>
      <div class="task-count">${open} pending task${open === 1 ? '' : 's'}</div>
    </section>
    <div class="dashboard-grid">
      <div class="dashboard-column">
        <section class="panel create-panel"><div class="panel-heading"><h2>Start a meeting</h2></div>
          <p class="subtle">Schedule time and invite people to join.</p>
          <form id="new"><input name="title" placeholder="Meeting name" required><input name="starts_at" type="datetime-local" required>
            <select name="mode"><option value="online">Online</option><option value="offline">In person</option></select>
            <input name="invitees" placeholder="Invite emails, comma separated"><button>Schedule meeting</button></form>
        </section>
        <section class="panel"><div class="panel-heading"><h2>Your meetings</h2></div>
          <form id="search" class="search-form"><input name="q" value="${h(q)}" placeholder="Search meetings and notes"><button>Search</button></form>
          <div class="meeting-list">${d.meetings.map(m => `<div class="meeting-item">
            <a class="meeting-title" href="#m/${m.id}">${h(m.title)}</a><span class="meeting-date">${h(new Date(m.starts_at).toLocaleString())}</span>
          </div>`).join('') || '<p class="subtle">No meetings found. Schedule one to get started.</p>'}</div>
        </section>
      </div>
      <div class="dashboard-column">
        <section class="panel"><div class="panel-heading"><h2>Follow-ups</h2></div>
          <div class="task-list">${d.tasks.map(taskRow).join('') || '<p class="subtle">Approved tasks will show up here.</p>'}</div>
        </section>
        <section class="panel"><div class="panel-heading"><h2>Notifications</h2></div>
          <div class="notice-list">${d.notices.map(n => `<div class="notice-item"><span class="notice-dot" aria-hidden="true"></span><span>${n.seen ? h(n.text) : `<b>${h(n.text)}</b>`}</span></div>`).join('') || '<p class="subtle">Nothing new right now.</p>'}</div>
        </section>
      </div>
    </div>`;
  onSubmit('#new', async v => { const r = await api('/meetings', { ...v, starts_at: new Date(v.starts_at).toISOString() }); location.hash = 'm/' + r.id; });
  onSubmit('#search', v => dashboard(v.q));
  bindTasks();
}

async function detail(id) {
  const m = await api('/meetings/' + id), n = m.notes;
  const list = (title, a) => `<h3>${title}</h3><ul>${(a || []).map(x => `<li>${h(x)}</li>`).join('') || '<li>None recorded</li>'}</ul>`;
  app.innerHTML = `<div class="detail-page">
    <section class="detail-heading"><p class="eyebrow">Meeting details</p><h1>${h(m.title)}</h1>
      <p>${h(new Date(m.starts_at).toLocaleString())}<br>Participants: ${h(m.people.join(', '))}</p>
      ${m.mode === 'online' ? `<button id="join">Join meeting</button>` : m.organizer ? `<p><label>Upload a recording made with everyone's consent <input id="file" type="file" accept="audio/*"></label></p>` : ''}
    </section>
    ${m.organizer ? `<section class="detail-section"><h2>Meeting notes</h2>
      <form id="paste"><textarea name="text" placeholder="Paste a transcript to add meeting notes" required></textarea><button>Add transcript</button></form>
      <button id="ai">Generate notes and tasks</button></section>` : ''}
    ${n ? `<section class="detail-section"><h2>Summary</h2><p>${h(n.summary)}</p>${list('Key points', n.keyPoints)}${list('Decisions', n.decisions)}${list('Unresolved', n.unresolved)}</section>` : ''}
    <section class="detail-section"><h2>Tasks</h2>${m.tasks.map(t => t.status !== 'proposed' ? taskRow(t) : `<form data-approve="${t.id}"><input name="title" value="${h(t.title)}" required>
      <select name="assignee" required><option value="">Choose person</option>${m.people.map(p => `<option ${p === t.assignee ? 'selected' : ''}>${h(p)}</option>`).join('')}</select>
      <input name="due" type="date" value="${h(t.due)}" required><button>Approve task</button></form>`).join('') || '<p class="subtle">No tasks yet.</p>'}</section>
    <section class="detail-section"><h2>Transcript</h2>${m.segments.map(s => `<div class="row"><span><b>${h(s.speaker)}</b> ${h(s.text)}</span>${s.file ? `<audio controls preload="none" src="/api/meetings/${m.id}/audio/${s.file}?token=${token}"></audio>` : ''}</div>`).join('') || '<p class="subtle">No transcript yet.</p>'}</section>
    <section class="detail-section"><h2>Chat</h2>${m.chat.map(c => `<p><b>${h(c.name)}</b> ${h(c.text)}</p>`).join('') || '<p class="subtle">No messages yet.</p>'}</section>
  </div>`;
  $('#join')?.addEventListener('click', () => startCall(id, m.title));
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
