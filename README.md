# MeetFlow

MeetFlow brings browser meetings, chat, AI-assisted meeting reports, and reviewed follow-up tasks together.

The web app uses React, TypeScript, Vite, Tailwind CSS, shadcn-style accessible components, Motion, Lucide icons, and a lazy-loaded Three.js landing visual.

## Run locally

1. Install Node.js 22.13 or newer.
2. Copy `.env.example` to `.env`. Set a private `JWT_SECRET`, plus `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` for transcription and AI reports.
3. Run `npm ci`.
4. Run `npm run dev` and open <http://localhost:5173>. This starts Vite and the Express API together; the API listens on port 3001 by default.

Camera, microphone, and screen sharing require localhost or HTTPS. Audio recording is consent-based. OpenAI Whisper transcribes audio; Anthropic generates meeting reports from available transcripts and in-meeting chat when an organizer requests one. AI-generated notes and tasks should be reviewed before use.

## Production

Run `npm run build`, then `npm start`. Express serves the Vite build from `dist/` and listens on `PORT` (3000 by default). Keep `.env`, the SQLite database, and `data/audio/` private and backed up appropriately.

## Main workflows

- Create an account, schedule a meeting, and invite participants.
- Share the meeting's unique code or invite link; signed-in link holders can join the meeting.
- Meet with browser video, screen sharing, chat, and participant-consented audio transcription.
- Generate an AI report from transcripts and chat, then review decisions and proposed tasks.
- Approve and assign tasks; follow progress, history, and notifications in the workspace.

## Current operational limitations

- A TURN server is recommended for restrictive networks; use an SFU such as LiveKit for larger meetings.
- Email verification, organization roles, and rate limiting are not included.
- Meeting codes grant immediate access to signed-in holders; host approval and a waiting room are not included, so share codes only with intended participants.
- SQLite and local audio storage are intended for an MVP; larger deployments should move to managed database/object storage and background jobs.
- Email/push/calendar invitations, full video recording, and native mobile apps are not included.
