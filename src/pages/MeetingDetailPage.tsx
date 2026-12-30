import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft, AudioLines, Check, CircleHelp, Copy,
  FileAudio, FileText, MessageSquareText, Sparkles,
  Upload, Users, Video
} from 'lucide-react';
import { useFeedback } from '@/components/feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { TaskItem } from '@/pages/DashboardPage';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { Meeting } from '@/types';

export function MeetingDetailPage({
  id,
  onBack,
  onJoin,
  userEmail
}: {
  id: number;
  onBack: () => void;
  onJoin: (meeting: Meeting) => void;
  userEmail: string;
}) {
  const { notify } = useFeedback();

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  async function load() {
    setLoading(true);

    try {
      setMeeting(await api<Meeting>(`/meetings/${id}`));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not load this meeting.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  async function addTranscript(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      await api(
        `/meetings/${id}/transcript`,
        Object.fromEntries(new FormData(form))
      );

      form.reset();
      notify('Transcript added to this meeting.', 'success');
      await load();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not add this transcript.',
        'error'
      );
    }
  }

  async function uploadAudio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const file = new FormData(form).get('file') as File | null;

    if (!file?.size) return;

    const submit = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    );

    if (submit) submit.disabled = true;

    notify('Uploading and transcribing audio…');

    try {
      await api(`/meetings/${id}/audio`, file, file.type);

      form.reset();
      notify('Recording transcribed and added.', 'success');
      await load();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not transcribe this recording.',
        'error'
      );
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  async function addParticipants(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();

  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  const submit = form.querySelector<HTMLButtonElement>(
    'button[type="submit"]'
  );

  if (submit) submit.disabled = true;

  try {
    const result = await api<{ added: number }>(
      `/meetings/${id}/participants`,
      values
    );

    form.reset();

    notify(
      result.added
        ? `${result.added} participant(s) added.`
        : 'These participants are already invited.',
      'success'
    );

    await load();
  } catch (error) {
    notify(
      error instanceof Error
        ? error.message
        : 'Could not add participants.',
      'error'
    );
  } finally {
    if (submit) submit.disabled = false;
  }
}

  async function generateReport() {
    setAnalyzing(true);

    try {
      await api(`/meetings/${id}/analyze`, {});
      notify('Meeting report is ready to review.', 'success');
      await load();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not generate the report.',
        'error'
      );
    } finally {
      setAnalyzing(false);
    }
  }

  async function copyMeetingCode() {
    if (!meeting) return;

    try {
      await navigator.clipboard.writeText(meeting.code);
      notify('Meeting code copied.', 'success');
    } catch (error) {
      notify(
        error instanceof Error
          ? `Could not copy the meeting code: ${error.message}`
          : 'Could not copy the meeting code.',
        'error'
      );
    }
  }

  async function shareInvite() {
    if (!meeting) return;

    const url = new URL('/', window.location.href);
    url.hash = `join/${meeting.code}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Join ${meeting.title}`,
          text: `Use meeting code ${formatMeetingCode(meeting.code)} to join MeetFlow.`,
          url: url.toString()
        });

        notify('Meeting invite shared.', 'success');
      } else {
        await navigator.clipboard.writeText(url.toString());
        notify('Meeting invite link copied.', 'success');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }

      notify(
        error instanceof Error
          ? `Could not share the invite: ${error.message}`
          : 'Could not share the invite.',
        'error'
      );
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));

    const submit = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]'
    );

    if (submit) submit.disabled = true;

    try {
      await api(`/meetings/${id}/tasks`, values);

      form.reset();
      notify('Task assigned successfully.', 'success');
      await load();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not assign task.',
        'error'
      );
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  async function approveTask(
    event: FormEvent<HTMLFormElement>,
    taskId: number
  ) {
    event.preventDefault();

    const form = event.currentTarget;

    try {
      await api(
        `/tasks/${taskId}/approve`,
        Object.fromEntries(new FormData(form))
      );

      notify('Follow-up approved and assigned.', 'success');
      await load();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not approve this task.',
        'error'
      );
    }
  }

  if (loading && !meeting) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
        <div className="skeleton h-44 rounded-3xl" />
        <div className="skeleton mt-5 h-72 rounded-3xl" />
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-12">
        <Card>
          <CardContent className="p-8">
            <h1 className="text-xl font-semibold">
              This meeting could not be loaded.
            </h1>

            <Button className="mt-4" variant="outline" onClick={onBack}>
              <ArrowLeft className="size-4" />
              Back to workspace
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const report = meeting.notes;

  const sources = report?.sources?.map(source =>
    source === 'chat' ? 'In-meeting chat' : 'Speech transcript'
  ) || [];

  const token = localStorage.token;

  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-7 sm:px-8 lg:px-12">
      <button
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-teal-800"
      >
        <ArrowLeft className="size-4" />
        Workspace
      </button>

      <section className="meeting-cover relative overflow-hidden rounded-[1.8rem] p-6 text-white sm:p-9">
        <div className="relative z-10 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-white/15 text-teal-50">
              {meeting.mode === 'online' ? 'Online meeting' : 'In person'}
            </Badge>

            <span className="text-xs text-teal-50/70">
              {formatDate(meeting.starts_at)}
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">
            {meeting.title}
          </h1>

          <p className="mt-3 flex items-center gap-2 text-sm text-teal-50/75">
            <Users className="size-4" />
            {meeting.people.join(', ')}
          </p>

          {meeting.organizer && (
            <form
              onSubmit={addParticipants}
              className="mt-4 space-y-3 rounded-xl border border-white/20 bg-white/10 p-4"
            >
              <h3 className="font-semibold">Add Participants</h3>

              <Input
                name="emails"
                placeholder="Employee emails, separated by commas"
                className="bg-white text-slate-900"
                required
              />

              <Button
                type="submit"
                className="bg-white text-teal-900 hover:bg-teal-50"
              >
                Invite employees
              </Button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-teal-50/65">
                Meeting code
              </span>

              <code className="mt-0.5 block font-mono text-lg font-bold tracking-[.12em] text-white">
                {formatMeetingCode(meeting.code)}
              </code>
            </div>

            <Button
              variant="outline"
              className="border-white/20 bg-white/10 text-white hover:bg-white/15 hover:text-white"
              onClick={() => void copyMeetingCode()}
            >
              <Copy className="size-4" />
              Copy code
            </Button>

            <Button
              variant="outline"
              className="border-white/20 bg-white/10 text-white hover:bg-white/15 hover:text-white"
              onClick={() => void shareInvite()}
            >
              <Copy className="size-4" />
              Share invite
            </Button>
          </div>

          <p className="mt-2 text-xs text-teal-50/65">
            Anyone with this code can join after signing in.
          </p>

          {meeting.mode === 'online' && (
            <Button
              className="mt-6 bg-white text-teal-950 shadow-none hover:bg-teal-50"
              onClick={() => onJoin(meeting)}
            >
              <Video className="size-4" />
              Join meeting
            </Button>
          )}

          {meeting.mode === 'offline' && (
            <p className="mt-5 text-xs text-teal-50/70">
              Upload a recording made with everyone's consent from the report tools below.
            </p>
          )}
        </div>

        <div className="cover-orbit cover-orbit-one" />
        <div className="cover-orbit cover-orbit-two" />
      </section>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="size-4 text-teal-700" />
                  AI meeting report
                </CardTitle>

                <p className="mt-1 text-sm text-slate-500">
                  A first draft from the conversation. Review it before sharing decisions or assigning work.
                </p>
              </div>

              {report && (
                <Badge className="shrink-0 bg-emerald-50 text-emerald-700">
                  Ready to review
                </Badge>
              )}
            </CardHeader>

            <CardContent className="space-y-5">
              {meeting.organizer && (
                <div className="rounded-2xl bg-slate-50 p-4 sm:p-5">
                  <p className="mb-3 text-xs font-bold uppercase tracking-[.12em] text-slate-500">
                    Add a source
                  </p>

                  {meeting.mode === 'offline' && (
                    <form
                      onSubmit={uploadAudio}
                      className="mb-3 flex flex-wrap items-center gap-2"
                    >
                      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:border-teal-300">
                        <Upload className="size-4 text-teal-800" />
                        Choose a recording

                        <input
                          className="sr-only"
                          type="file"
                          name="file"
                          accept="audio/*"
                          required
                        />
                      </label>

                      <Button type="submit" variant="outline">
                        <FileAudio className="size-4" />
                        Upload & transcribe
                      </Button>
                    </form>
                  )}

                  <form onSubmit={addTranscript} className="space-y-2">
                    <Textarea
                      name="text"
                      placeholder="Paste or add a transcript…"
                      required
                      rows={3}
                    />

                    <Button type="submit" variant="outline">
                      <FileText className="size-4" />
                      Add transcript
                    </Button>
                  </form>

                  <Button
                    className="mt-3 w-full sm:w-auto"
                    onClick={generateReport}
                    disabled={analyzing}
                  >
                    {analyzing ? (
                      <>
                        <span className="spinner" />
                        Working on your report…
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4" />
                        Generate AI report
                      </>
                    )}
                  </Button>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Online speech is transcribed from consenting participants during recording. In-meeting chat is included automatically.
                  </p>
                </div>
              )}

              {report ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {sources.map(source => (
                      <Badge
                        key={source}
                        className="bg-teal-50 text-teal-800"
                      >
                        {source === 'In-meeting chat' ? (
                          <MessageSquareText className="size-3" />
                        ) : (
                          <AudioLines className="size-3" />
                        )}
                        {source}
                      </Badge>
                    ))}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      Summary
                    </h3>

                    <p className="mt-2 text-sm leading-7 text-slate-600">
                      {report.summary}
                    </p>
                  </div>

                  <ReportList title="Key points" items={report.keyPoints} />
                  <ReportList title="Decisions" items={report.decisions} />

                  <ReportList
                    title="Open questions"
                    items={report.unresolved}
                    icon={<CircleHelp className="size-4 text-amber-700" />}
                  />
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-7 text-center">
                  <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-teal-50 text-teal-800">
                    <Sparkles className="size-5" />
                  </span>

                  <p className="mt-3 text-sm font-semibold text-slate-800">
                    The best takeaways are still ahead.
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Add a transcript, record consenting participants, or use meeting chat to prepare the report.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Meeting tasks remain visible here. Filters live on Task Management. */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Follow-up tasks</CardTitle>

                <p className="mt-1 text-sm text-slate-500">
                  Tasks assigned from this meeting and their current progress.
                </p>
              </div>

              <Badge>{meeting.tasks.length}</Badge>
            </CardHeader>

            <CardContent className="space-y-4">
              {meeting.organizer && (
                <form
                  onSubmit={createTask}
                  className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50/40 p-4"
                >
                  <h3 className="text-sm font-semibold text-teal-900">
                    Assign a new task
                  </h3>

                  <Input
                    name="title"
                    placeholder="Enter task name"
                    aria-label="Task name"
                    maxLength={300}
                    required
                  />

                  <select
                    name="assignee"
                    defaultValue=""
                    required
                    aria-label="Assign to participant"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="" disabled>
                      Select employee
                    </option>

                    {meeting.people.map(person => (
                      <option key={person} value={person}>
                        {person}
                      </option>
                    ))}
                  </select>

                  <label className="block text-sm font-medium text-slate-700">
                    Deadline

                    <Input
                      name="due"
                      type="date"
                      className="mt-1"
                      required
                    />
                  </label>

                  <Button type="submit">
                    <Check className="size-4" />
                    Assign task
                  </Button>
                </form>
              )}

              {meeting.tasks.map(task => {
                if (task.status === 'proposed' && meeting.organizer) {
                  return (
                    <form
                      key={task.id}
                      onSubmit={event => approveTask(event, task.id)}
                      className="grid gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
                    >
                      <Input
                        name="title"
                        defaultValue={task.title}
                        aria-label="Task title"
                        required
                        maxLength={300}
                      />

                      <select
                        name="assignee"
                        required
                        defaultValue={task.assignee || ''}
                        aria-label="Task assignee"
                        className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      >
                        <option value="" disabled>
                          Choose participant
                        </option>

                        {meeting.people.map(person => (
                          <option value={person} key={person}>
                            {person}
                          </option>
                        ))}
                      </select>

                      <Input
                        name="due"
                        type="date"
                        defaultValue={task.due}
                        aria-label="Task due date"
                        required
                      />

                      <Button type="submit" className="sm:col-span-3">
                        <Check className="size-4" />
                        Approve and assign
                      </Button>
                    </form>
                  );
                }

                if (task.status === 'proposed') {
                  return (
                    <div
                      key={task.id}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <p className="text-sm font-semibold">
                        {task.title}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Awaiting organizer review
                      </p>
                    </div>
                  );
                }

                return (
                  <TaskItem
                    key={task.id}
                    task={task}
                    canUpdate={task.assignee === userEmail}
                    onChanged={() => void load()}
                  />
                );
              })}

              {!meeting.tasks.length && (
                <p className="py-4 text-sm text-slate-400">
                  No follow-up tasks yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AudioLines className="size-4 text-teal-700" />
                Transcript
              </CardTitle>

              <p className="text-sm text-slate-500">
                Recorded speech and added transcript notes.
              </p>
            </CardHeader>

            <CardContent className="max-h-[28rem] space-y-3 overflow-y-auto pt-0">
              {meeting.segments.map(segment => (
                <div
                  key={segment.id}
                  className="rounded-xl bg-slate-50 p-3.5"
                >
                  <p className="text-xs font-semibold text-teal-800">
                    {segment.speaker}

                    <span className="ml-2 font-normal text-slate-400">
                      {formatDate(segment.ts, {
                        hour: 'numeric',
                        minute: '2-digit'
                      })}
                    </span>
                  </p>

                  <p className="mt-1.5 text-sm leading-6 text-slate-600">
                    {segment.text || 'Transcription is processing…'}
                  </p>

                  {segment.file && (
                    <audio
                      className="mt-2 w-full"
                      controls
                      preload="none"
                      src={`/api/meetings/${meeting.id}/audio/${segment.file}?token=${token}`}
                    />
                  )}
                </div>
              ))}

              {!meeting.segments.length && (
                <p className="py-4 text-sm text-slate-400">
                  No transcript yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-teal-700" />
                Meeting chat
              </CardTitle>

              <p className="text-sm text-slate-500">
                Chat messages are included when the report is generated.
              </p>
            </CardHeader>

            <CardContent className="max-h-80 space-y-3 overflow-y-auto pt-0">
              {meeting.chat.map((message, index) => (
                <div
                  key={message.id || `${message.ts}-${index}`}
                  className="flex gap-2.5"
                >
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-teal-50 text-[10px] font-bold text-teal-800">
                    {message.name.slice(0, 1).toUpperCase()}
                  </span>

                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      {message.name}

                      <span className="ml-2 font-normal text-slate-400">
                        {formatDate(message.ts, {
                          hour: 'numeric',
                          minute: '2-digit'
                        })}
                      </span>
                    </p>

                    <p className="mt-1 text-sm leading-5 text-slate-600">
                      {message.text}
                    </p>
                  </div>
                </div>
              ))}

              {!meeting.chat.length && (
                <p className="py-2 text-sm text-slate-400">
                  No in-meeting chat yet.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="flex gap-3 rounded-2xl border border-teal-100 bg-teal-50/70 p-4 text-xs leading-5 text-teal-950/75">
            <MessageSquareText className="size-4 shrink-0 text-teal-800" />

            <span>
              Chat and transcript are sent to the configured AI provider only when an organizer asks to generate a report.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportList({
  title,
  items,
  icon
}: {
  title: string;
  items: string[];
  icon?: ReactNode;
}) {
  return (
    <section>
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
        {icon || <Check className="size-4 text-teal-700" />}
        {title}
      </h3>

      {items.length ? (
        <ul className="mt-2 space-y-2">
          {items.map((item, index) => (
            <li
              key={`${title}-${index}`}
              className="flex gap-2.5 text-sm leading-6 text-slate-600"
            >
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal-600" />
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-400">
          None captured.
        </p>
      )}
    </section>
  );
}

function formatMeetingCode(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
}