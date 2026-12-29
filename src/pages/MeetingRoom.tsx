import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { io, type Socket } from 'socket.io-client';
import { CircleDot, Mic, MicOff, MonitorUp, PhoneOff, Send, ShieldCheck, Square, Video, VideoOff, X } from 'lucide-react';
import { useFeedback } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { ChatMessage } from '@/types';

type PeerSignal = { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit };
type RemoteVideo = { id: string; name: string; stream: MediaStream };

function VideoTile({ stream, name, muted = false, self = false }: { stream: MediaStream; name: string; muted?: boolean; self?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [stream]);
  return (
    <div className="relative min-h-44 overflow-hidden rounded-2xl bg-[#172321]">
      <video ref={videoRef} autoPlay playsInline muted={muted} className="absolute inset-0 size-full object-cover" />
      {!stream.getVideoTracks().some(track => track.enabled) && <div className="absolute inset-0 grid place-items-center"><span className="grid size-16 place-items-center rounded-full bg-teal-700 text-2xl font-semibold text-white">{name.slice(0, 1).toUpperCase()}</span></div>}
      <span className="absolute bottom-3 left-3 rounded-lg bg-slate-950/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">{name}{self ? ' · You' : ''}</span>
    </div>
  );
}

export function MeetingRoom({ meetingId, title, isOrganizer, onLeave, onEnded }: {
  meetingId: number;
  title: string;
  isOrganizer: boolean;
  onLeave: () => void;
  onEnded: () => void;
}) {
  const { notify } = useFeedback();
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [remoteVideos, setRemoteVideos] = useState<RemoteVideo[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('Connecting to your meeting…');
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [roomError, setRoomError] = useState('');
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const peerConnections = useRef(new Map<string, RTCPeerConnection>());
  const peerNames = useRef(new Map<string, string>());
  const iceQueue = useRef(new Map<string, RTCIceCandidateInit[]>());
  const recordingRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const captureTimer = useRef<number | null>(null);

  const stopRecording = useCallback(() => {
    recordingRef.current = false;
    if (captureTimer.current !== null) window.clearTimeout(captureTimer.current);
    captureTimer.current = null;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    recorderRef.current = null;
    setRecording(false);
  }, []);

  const beginRecording = useCallback((audioTrack: MediaStreamTrack) => {
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => window.MediaRecorder?.isTypeSupported(type));
    if (!window.MediaRecorder || !mimeType) {
      notify('This browser cannot record audio in a supported format.', 'error');
      return;
    }
    recordingRef.current = true;
    setRecording(true);
    setStatus('Recording with your consent');
    const capture = () => {
      if (!recordingRef.current || !localStreamRef.current) return;
      const recorder = new MediaRecorder(new MediaStream([audioTrack]), { mimeType });
      recorderRef.current = recorder;
      const timestamp = new Date().toISOString();
      let heardAudio = audioTrack.enabled;
      const watch = window.setInterval(() => { heardAudio ||= audioTrack.enabled; }, 500);
      recorder.ondataavailable = event => {
        if (heardAudio && event.data.size) {
          void api(`/meetings/${meetingId}/audio?ts=${encodeURIComponent(timestamp)}`, event.data, event.data.type.split(';')[0])
            .catch(error => notify(error instanceof Error ? `Audio transcription failed: ${error.message}` : 'Audio transcription failed.', 'error'));
        }
      };
      recorder.onstop = () => {
        window.clearInterval(watch);
        if (recordingRef.current) capture();
      };
      recorder.start();
      captureTimer.current = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 30_000);
    };
    capture();
  }, [meetingId, notify]);

  const handleRecording = useCallback((on: boolean) => {
    if (!on) { stopRecording(); setStatus('Meeting is live'); return; }
    if (recordingRef.current) return;
    if (!window.confirm('This meeting is being recorded and transcribed. Allow your microphone audio to be recorded?')) {
      notify('Recording is on for the meeting. Your microphone will not be recorded.', 'info');
      setRecording(true);
      setStatus('Meeting is being recorded');
      return;
    }
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (!audioTrack) { notify('Your microphone is unavailable for recording.', 'error'); return; }
    beginRecording(audioTrack);
  }, [beginRecording, notify, stopRecording]);

  useEffect(() => {
    let disposed = false;
    let activeSocket: Socket | null = null;
    const connections = peerConnections.current;

    async function connect() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        if (disposed) { media.getTracks().forEach(track => track.stop()); return; }
        localStreamRef.current = media;
        setStream(media);
        setStatus('Connecting to your meeting…');
        const socket = io({ auth: { token: localStorage.token } });
        activeSocket = socket;
        socketRef.current = socket;

        const createPeer = (peerId: string): RTCPeerConnection => {
          const existing = connections.get(peerId);
          if (existing) return existing;
          const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
          connections.set(peerId, pc);
          media.getTracks().forEach(track => pc.addTrack(track.kind === 'video' && screenTrackRef.current ? screenTrackRef.current : track, media));
          pc.onicecandidate = event => {
            if (event.candidate) socket.emit('signal', { to: peerId, data: { ice: event.candidate.toJSON() } });
          };
          pc.ontrack = event => {
            const remoteStream = event.streams[0];
            if (!remoteStream) return;
            setRemoteVideos(current => {
              const next = current.filter(item => item.id !== peerId);
              return [...next, { id: peerId, name: peerNames.current.get(peerId) || peerId.slice(0, 8), stream: remoteStream }];
            });
          };
          pc.onconnectionstatechange = () => {
            if (pc.connectionState === 'failed') notify('A participant connection was interrupted. Check your network.', 'error');
          };
          return pc;
        };

        socket.on('connect', () => {
          socket.emit('join', meetingId, async (joined: { peers: string[]; recording: boolean }) => {
            if (disposed) return;
            setStatus('Meeting is live');
            for (const peerId of joined.peers) {
              const pc = createPeer(peerId);
              await pc.setLocalDescription(await pc.createOffer());
              socket.emit('signal', { to: peerId, data: { sdp: pc.localDescription } });
            }
            if (joined.recording) handleRecording(true);
          });
        });
        let reportedConnectionError = false;
        socket.on('connect_error', () => {
          setStatus('Unable to connect. Retrying…');
          if (!reportedConnectionError) {
            reportedConnectionError = true;
            notify('Could not connect to the meeting. Check your connection and sign-in.', 'error');
          }
        });
        socket.on('signal', async ({ from, name, data }: { from: string; name?: string; data: PeerSignal }) => {
          if (disposed) return;
          if (name) peerNames.current.set(from, name);
          const pc = createPeer(from);
          try {
            if (data.ice) {
              if (pc.remoteDescription) await pc.addIceCandidate(data.ice);
              else iceQueue.current.set(from, [...(iceQueue.current.get(from) || []), data.ice]);
              return;
            }
            if (!data.sdp) return;
            await pc.setRemoteDescription(data.sdp);
            for (const candidate of iceQueue.current.get(from) || []) await pc.addIceCandidate(candidate);
            iceQueue.current.delete(from);
            if (data.sdp.type === 'offer') {
              await pc.setLocalDescription(await pc.createAnswer());
              socket.emit('signal', { to: from, data: { sdp: pc.localDescription } });
            }
          } catch (error) {
            notify(error instanceof Error ? `Call connection failed: ${error.message}` : 'Call connection failed.', 'error');
          }
        });
        socket.on('left', (peerId: string) => {
          connections.get(peerId)?.close();
          connections.delete(peerId);
          peerNames.current.delete(peerId);
          iceQueue.current.delete(peerId);
          setRemoteVideos(current => current.filter(item => item.id !== peerId));
        });
        socket.on('chat', (chat: { name: string; text: string }) => {
          setMessages(current => [...current, { id: Date.now() + Math.random(), name: chat.name, text: chat.text, ts: new Date().toISOString() }]);
        });
        socket.on('record', handleRecording);
        socket.on('end', () => { notify('The organizer ended the meeting.', 'info'); onEnded(); });
        socket.on('disconnect', () => { if (!disposed) setStatus('Connection lost. Reconnecting…'); });
      } catch {
        if (!disposed) {
          const message = 'Allow camera and microphone access to join this meeting.';
          setRoomError(message);
          notify(message, 'error');
        }
      }
    }

    void connect();
    return () => {
      disposed = true;
      stopRecording();
      activeSocket?.emit('leave');
      activeSocket?.disconnect();
      connections.forEach(pc => pc.close());
      connections.clear();
      screenTrackRef.current?.stop();
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      socketRef.current = null;
    };
  }, [handleRecording, meetingId, notify, onEnded, stopRecording]);

  async function shareScreen() {
    if (sharing) {
      screenTrackRef.current?.stop();
      screenTrackRef.current = null;
      setSharing(false);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = display.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      setSharing(true);
      for (const pc of peerConnections.current.values()) {
        const sender = pc.getSenders().find(item => item.track?.kind === 'video');
        if (sender) await sender.replaceTrack(screenTrack);
      }
      screenTrack.onended = () => {
        screenTrackRef.current = null;
        setSharing(false);
        const camera = localStreamRef.current?.getVideoTracks()[0];
        if (camera) for (const pc of peerConnections.current.values()) {
          const sender = pc.getSenders().find(item => item.track?.kind === 'video');
          if (sender) void sender.replaceTrack(camera);
        }
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') return;
      notify('Could not start screen sharing.', 'error');
    }
  }

  function toggleTrack(kind: 'audio' | 'video') {
    const track = localStreamRef.current?.getTracks().find(item => item.kind === kind);
    if (!track) { notify(`Your ${kind === 'audio' ? 'microphone' : 'camera'} is unavailable.`, 'error'); return; }
    track.enabled = !track.enabled;
    if (kind === 'audio') setMuted(!track.enabled);
    else setCameraOff(!track.enabled);
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || !socketRef.current?.connected) {
      if (!socketRef.current?.connected) notify('You are reconnecting. Try sending your message again in a moment.', 'error');
      return;
    }
    socketRef.current.emit('chat', text);
    setMessage('');
  }

  return (
    <main className="meeting-room fixed inset-0 z-50 flex flex-col bg-[#101816] text-white">
      <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-white/10 px-4 sm:px-7">
        <div className="min-w-0"><p className="truncate text-sm font-semibold">{title}</p><p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400"><span className={`size-1.5 rounded-full ${status.includes('live') || status.includes('record') ? 'bg-emerald-400' : 'bg-amber-400'}`} />{status}</p></div>
        <div className="flex items-center gap-2">{recording && <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200"><CircleDot className="size-3 animate-pulse" /> Recording</span>}<Button variant="ghost" size="icon" className="text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Leave meeting" onClick={onLeave}><X className="size-5" /></Button></div>
      </header>
      {roomError ? <section className="grid flex-1 place-content-center px-6 text-center"><div className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-500/10 text-rose-300"><VideoOff className="size-6" /></div><h1 className="mt-4 text-xl font-semibold">Couldn’t join just yet</h1><p className="mt-2 text-sm text-slate-400">{roomError}</p><Button className="mx-auto mt-5" variant="outline" onClick={onLeave}>Back to meeting details</Button></section> : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="flex min-h-0 flex-col">
            <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {stream && <VideoTile stream={stream} name="You" self muted />}
              {remoteVideos.map(peer => <VideoTile key={peer.id} stream={peer.stream} name={peer.name} />)}
              {!remoteVideos.length && stream && <div className="grid min-h-44 place-items-center rounded-2xl border border-dashed border-white/15 bg-white/[.025] px-5 text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-2xl bg-white/5 text-teal-200"><ShieldCheck className="size-5" /></span><p className="mt-3 text-sm font-medium text-slate-200">You’re ready to meet</p><p className="mt-1 text-xs text-slate-500">Share the invite with your participants.</p></div></div>}
            </div>
            <div className="mt-4 flex min-h-16 flex-wrap items-center justify-center gap-2 sm:gap-3">
              <Button variant={muted ? 'destructive' : 'outline'} size="icon" className={muted || cameraOff ? '' : 'border-white/10 bg-white/10 text-white hover:bg-white/15'} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'} title={muted ? 'Unmute microphone' : 'Mute microphone'} onClick={() => toggleTrack('audio')}>{muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}</Button>
              <Button variant={cameraOff ? 'destructive' : 'outline'} size="icon" className={cameraOff ? '' : 'border-white/10 bg-white/10 text-white hover:bg-white/15'} aria-label={cameraOff ? 'Start camera' : 'Stop camera'} title={cameraOff ? 'Start camera' : 'Stop camera'} onClick={() => toggleTrack('video')}>{cameraOff ? <VideoOff className="size-4" /> : <Video className="size-4" />}</Button>
              <Button variant={sharing ? 'secondary' : 'outline'} className={sharing ? '' : 'border-white/10 bg-white/10 text-white hover:bg-white/15'} onClick={() => void shareScreen()}><MonitorUp className="size-4" /><span className="hidden sm:inline">{sharing ? 'Stop sharing' : 'Share screen'}</span></Button>
              {isOrganizer && <Button variant={recording ? 'destructive' : 'outline'} className={recording ? '' : 'border-white/10 bg-white/10 text-white hover:bg-white/15'} onClick={() => socketRef.current?.emit('record', !recording)}>{recording ? <Square className="size-3.5" /> : <CircleDot className="size-4" />}<span className="hidden sm:inline">{recording ? 'Stop recording' : 'Record'}</span></Button>}
              <Button variant="destructive" className="px-4" onClick={() => { if (isOrganizer && window.confirm('End this meeting for everyone?')) socketRef.current?.emit('end'); else if (!isOrganizer) onLeave(); }}><PhoneOff className="size-4" /><span className="hidden sm:inline">{isOrganizer ? 'End for all' : 'Leave'}</span></Button>
            </div>
          </section>

          <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#17201e]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4"><div><h2 className="text-sm font-semibold">In-meeting chat</h2><p className="text-[11px] text-slate-500">Shared with meeting participants</p></div><MessageCount count={messages.length} /></div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
              {messages.map(item => <div key={item.id} className="break-words"><p className="text-xs font-semibold text-teal-200">{item.name}<span className="ml-2 font-normal text-slate-500">{new Date(item.ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></p><p className="mt-1 text-sm leading-5 text-slate-300">{item.text}</p></div>)}
              {!messages.length && <div className="grid h-full min-h-24 place-items-center text-center"><p className="text-xs leading-5 text-slate-500">No messages yet.<br />Say hello or share a useful link.</p></div>}
            </div>
            <form onSubmit={sendMessage} className="flex shrink-0 gap-2 border-t border-white/10 p-3">
              <Input value={message} onChange={event => setMessage(event.target.value)} aria-label="Write a message" placeholder="Send a message…" maxLength={2000} className="h-10 min-w-0 border-white/10 bg-white/5 text-white placeholder:text-slate-500 focus:border-teal-400 focus:ring-teal-400/10" />
              <Button type="submit" size="icon" aria-label="Send message" disabled={!message.trim()}><Send className="size-4" /></Button>
            </form>
          </aside>
        </div>
      )}
      <div className="sr-only" aria-live="polite">{status}</div>
    </main>
  );
}

function MessageCount({ count }: { count: number }) {
  return <span className="rounded-full bg-white/5 px-2 py-1 text-[11px] text-slate-400">{count}</span>;
}
