let call;
async function startCall(id, title) {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }); }
  catch { return toast('Allow camera and microphone access to join.'); }
  const c = call = { id, stream, peers: new Map(), screen: null, rec: null, recording: false };
  document.body.classList.add('in-call');
  app.innerHTML = `<section class="call-shell">
    <header class="call-header"><span>${h(title)}</span><span id="state" class="call-status">Meeting is ready</span></header>
    <div class="call-content"><div id="videos"></div>
      <aside class="call-chat"><div class="chat-heading">In-call messages</div><div id="log"></div>
        <form id="say"><input name="text" placeholder="Send a message" aria-label="Message" required><button>Send</button></form>
      </aside>
    </div>
    <footer class="call-footer"><div class="call-title">${h(title)}</div>
      <div class="call-controls">
        <button type="button" class="call-button" id="mic" aria-label="Mute microphone" title="Mute microphone"><span>🎙</span></button>
        <button type="button" class="call-button" id="cam" aria-label="Stop video" title="Stop video"><span>▣</span></button>
        <button type="button" class="call-button danger" id="leave" aria-label="Leave meeting" title="Leave meeting"><span>☎</span></button>
      </div>
      <div class="call-actions">
        <button type="button" class="text-action" id="share">Present now</button>
        <button type="button" class="text-action" id="rec" hidden>Start recording</button>
        <button type="button" class="text-action" id="end" hidden>End for all</button>
      </div>
    </footer>
  </section>`;
  addVideo('self', stream, true);
  const toggle = (btn, kind, off, on) => $(btn).onclick = e => {
    const t = stream.getTracks().find(t => t.kind === kind);
    t.enabled = !t.enabled;
    e.currentTarget.setAttribute('aria-label', t.enabled ? off : on);
    e.currentTarget.title = t.enabled ? off : on;
    e.currentTarget.classList.toggle('muted-control', !t.enabled);
  };
  toggle('#mic', 'audio', 'Mute', 'Unmute'); toggle('#cam', 'video', 'Stop video', 'Start video');
  $('#share').onclick = async () => {
    c.screen = (await navigator.mediaDevices.getDisplayMedia({ video: true })).getVideoTracks()[0];
    const send = track => c.peers.forEach(p => p.getSenders().find(s => s.track?.kind === 'video')?.replaceTrack(track));
    send(c.screen);
    c.screen.onended = () => { c.screen = null; send(stream.getVideoTracks()[0]); };
  };
  $('#leave').onclick = () => { stopCall(); render(); };
  $('#end').onclick = () => socket.emit('end');
  $('#rec').onclick = () => socket.emit('record', !c.recording);
  onSubmit('#say', v => { socket.emit('chat', v.text); $('#say').reset(); });
  socket.emit('join', id, async ({ peers, recording, host }) => {
    $('#rec').hidden = $('#end').hidden = !host;
    for (const pid of peers) {
      const pc = peer(pid);
      await pc.setLocalDescription(await pc.createOffer());
      socket.emit('signal', { to: pid, data: { sdp: pc.localDescription } });
    }
    if (recording) setRecording(true);
  });
}
function addVideo(id, stream, muted) {
  let v = document.getElementById('v-' + id);
  if (!v) {
    const tile = document.createElement('div');
    tile.className = 'video-tile';
    v = Object.assign(document.createElement('video'), { id: 'v-' + id, autoplay: true, playsInline: true, muted });
    const label = Object.assign(document.createElement('span'), { className: 'video-name', textContent: id === 'self' ? 'You' : 'Participant' });
    tile.append(v, label);
    $('#videos').append(tile);
  }
  v.srcObject = stream;
}
function peer(pid) {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  call.peers.set(pid, pc);
  call.stream.getTracks().forEach(t => pc.addTrack(t.kind === 'video' && call.screen ? call.screen : t, call.stream));
  pc.onicecandidate = e => e.candidate && socket.emit('signal', { to: pid, data: { ice: e.candidate } });
  pc.ontrack = e => addVideo(pid, e.streams[0]);
  return pc;
}
// Each consenting participant records only their own microphone, so every line has a named speaker.
function setRecording(on) {
  const c = call; c.recording = on;
  $('#rec').textContent = on ? 'Stop recording' : 'Start recording';
  if (!on) { c.rec?.state === 'recording' && c.rec.stop(); $('#state').textContent = ''; return; }
  if (!confirm('This meeting is being recorded and transcribed. Allow your audio to be recorded?')) return;
  $('#state').textContent = 'Your audio is being recorded.';
  const track = c.stream.getAudioTracks()[0];
  const next = () => {
    const rec = c.rec = new MediaRecorder(new MediaStream([track])), ts = new Date().toISOString();
    let heard = track.enabled;
    const watch = setInterval(() => heard ||= track.enabled, 500);
    rec.ondataavailable = e => heard && e.data.size && api(`/meetings/${c.id}/audio?ts=${ts}`, e.data, e.data.type.split(';')[0]);
    rec.onstop = () => { clearInterval(watch); if (c.recording && call === c) next(); };
    rec.start(); setTimeout(() => rec.state === 'recording' && rec.stop(), 30000);
  };
  next();
}
function stopCall() {
  if (!call) return;
  const c = call; c.recording = false;
  if (c.rec?.state === 'recording') c.rec.stop();
  c.peers.forEach(p => p.close()); c.screen?.stop(); c.stream.getTracks().forEach(t => t.stop());
  socket.emit('leave'); call = null; document.body.classList.remove('in-call');
}
if (token) {
  $('#out').hidden = false;
  socket = io({ auth: { token } });
  socket.on('notice', toast);
  socket.on('signal', async ({ from, data }) => {
    if (!call) return;
    const pc = call.peers.get(from) || peer(from);
    if (data.ice) return pc.addIceCandidate(data.ice);
    await pc.setRemoteDescription(data.sdp);
    if (data.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); socket.emit('signal', { to: from, data: { sdp: pc.localDescription } }); }
  });
  socket.on('left', id => { call?.peers.get(id)?.close(); call?.peers.delete(id); document.getElementById('v-' + id)?.remove(); });
  socket.on('chat', m => $('#log')?.insertAdjacentHTML('beforeend', `<div><b>${h(m.name)}</b> ${h(m.text)}</div>`));
  socket.on('record', on => call && setRecording(on));
  socket.on('end', () => { stopCall(); toast('The organizer ended the meeting.'); render(); });
}
window.onhashchange = () => { stopCall(); render(); };
render();
