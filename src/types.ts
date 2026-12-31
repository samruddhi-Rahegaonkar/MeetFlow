export type User = {
  id: number;
  name: string;
  email: string;
};

export type MeetingSummary = {
  id: number;
  title: string;
  starts_at: string;
  mode: 'online' | 'offline';
  code: string;
};

export type FollowUp = {
  id: number;
  meeting_id: number;
  title: string;
  assignee: string;
  due: string;
  status: 'proposed' | 'open' | 'in progress' | 'done';
  progress: number;
  meeting?: string;
  organizerId?: number;
};

export type Notice = {
  id: number;
  ts: string;
  text: string;
  seen: number;
};

export type Segment = {
  id: number;
  speaker: string;
  ts: string;
  text: string;
  file?: string;
};

export type ChatMessage = {
  id: number;
  name: string;
  ts: string;
  text: string;
};

export type MeetingNotes = {
  summary: string;
  keyPoints: string[];
  decisions: string[];
  unresolved: string[];
  sources?: string[];
};

export type Meeting = MeetingSummary & {
  organizer: boolean;
  people: string[];
  notes: MeetingNotes | null;
  segments: Segment[];
  chat: ChatMessage[];
  tasks: FollowUp[];
};