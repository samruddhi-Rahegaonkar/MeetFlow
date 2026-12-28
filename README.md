# MeetFlow
## Run
1. Install Node 22.13+
2. `cp .env.example .env` and fill in the secret and both API keys
3. `npm install && npm start`, then open http://localhost:3000

Camera and microphone need localhost or HTTPS.

## Use
Schedule a meeting, join, and use in-meeting chat or record with participants' consent. The organizer can open the meeting afterward and generate an AI report from available speech transcripts and chat, then review and approve proposed tasks.

## Before production
- TURN server (coturn) for restrictive networks; an SFU (LiveKit, mediasoup) beyond about 6 people
- Email verification, rate limiting, organization/tenant roles
- PostgreSQL, object storage for audio, a job queue for transcription

## Not included
Video recording, email/push/calendar invitations, native mobile apps (the web app is responsive), automated tests.
