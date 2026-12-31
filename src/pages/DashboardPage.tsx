import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight, Bell, CalendarDays, Check, ChevronRight,
  Clock3, FileText, History, Plus, Search, Sparkles, Video, X
} from 'lucide-react';
import { useFeedback } from '@/components/feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { FollowUp, MeetingSummary, Notice, User } from '@/types';

type DashboardData = {
  meetings: MeetingSummary[];
  tasks: FollowUp[];
  notices: Notice[];
};

export function TaskItem({
  task,
  onChanged,
  canUpdate = false
}: {
  task: FollowUp;
  onChanged: () => void;
  canUpdate?: boolean;
}) {
  const { notify } = useFeedback();
  const [history, setHistory] = useState<{
    author: string;
    note: string;
    ts: string;
  }[] | null>(null);
  const [saving, setSaving] = useState(false);

  const now = new Date();

  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');

  const isLate =
    task.status !== 'done' &&
    Boolean(task.due) &&
    task.due < today;

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);

    try {
      await api(
        `/tasks/${task.id}/update`,
        Object.fromEntries(new FormData(form))
      );

      notify('Progress saved and shared with your team.', 'success');
      onChanged();
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not save your update.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleHistory() {
    if (history) {
      setHistory(null);
      return;
    }

    try {
      setHistory(await api(`/tasks/${task.id}/history`));
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not load task history.',
        'error'
      );
    }
  }

  return (
    <div className={`task-item ${isLate ? 'task-item-late' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-800">
            {task.title}
          </p>

          {task.meeting && (
            <p className="mt-1 text-xs text-slate-500">
              Meeting: {task.meeting}
            </p>
          )}

          <p className="mt-1 text-xs text-slate-500">
            {task.assignee || 'Unassigned'} · due{' '}
            {task.due || 'date not set'}
          </p>
        </div>

        <Badge
          className={
            task.status === 'done'
              ? 'bg-emerald-50 text-emerald-700'
              : isLate
                ? 'bg-rose-50 text-rose-700'
                : 'bg-slate-100 text-slate-600'
          }
        >
          {isLate
            ? 'Overdue'
            : task.status === 'done'
              ? 'Completed'
              : task.status === 'in progress'
                ? 'In Progress'
                : task.status}
        </Badge>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-teal-600 transition-all"
          style={{
            width: `${Math.min(100, Math.max(0, task.progress))}%`
          }}
        />
      </div>

      {canUpdate && (
        <form className="mt-3 space-y-3" onSubmit={update}>
          <label className="block text-sm">
            Status
            <select
              key={`${task.id}-${task.progress}`}
              name="progress"
              defaultValue={task.progress}
              className="mt-1 h-10 w-full rounded-xl border bg-white px-3"
            >
              <option value={0}>Open</option>

              <option
                value={
                  task.progress > 0 && task.progress < 100
                    ? task.progress
                    : 50
                }
              >
                In Progress
              </option>

              <option value={100}>Completed</option>
            </select>
          </label>

          <Input
            name="note"
            placeholder="Add a progress update…"
            aria-label="Progress update"
          />

          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save update'}
          </Button>
        </form>
      )}

      <button
        type="button"
        onClick={toggleHistory}
        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-800"
      >
        <History className="size-3.5" />
        {history ? 'Hide history' : 'View history'}
      </button>

      {history && (
        <ul className="mt-3 space-y-2 border-l border-slate-200 pl-3 text-xs text-slate-500">
          {history.length ? (
            history.map((entry, i) => (
              <li key={`${entry.ts}-${i}`}>
                <b className="text-slate-700">{entry.author}</b>{' '}
                {entry.note}
                <span className="mt-0.5 block">
                  {formatDate(entry.ts)}
                </span>
              </li>
            ))
          ) : (
            <li>No updates yet.</li>
          )}
        </ul>
      )}
    </div>
  );
}

function MeetingList({
  title,
  meetings,
  empty,
  onOpen
}: {
  title: string;
  meetings: MeetingSummary[];
  empty: string;
  onOpen: (id: number) => void;
}) {
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-[.13em] text-slate-400">
          {title}
        </h3>
        <span className="text-xs text-slate-400">
          {meetings.length}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {meetings.map(meeting => {
          const date = new Date(meeting.starts_at);

          return (
            <button
              key={meeting.id}
              onClick={() => onOpen(meeting.id)}
              className="group flex w-full items-center gap-4 rounded-xl px-2 py-4 text-left transition hover:bg-teal-50/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-50 text-teal-800 group-hover:bg-white">
                <CalendarDays className="size-5" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-800">
                  {meeting.title}
                </span>

                <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Clock3 className="size-3" />
                  {formatDate(meeting.starts_at)} · {meeting.mode}
                </span>
              </span>

              <span
                className={`hidden text-right text-xs sm:block ${
                  title === 'Upcoming'
                    ? 'text-teal-800'
                    : 'text-slate-400'
                }`}
              >
                {date.toLocaleDateString(undefined, {
                  weekday: 'short'
                })}

                <b className="mt-0.5 block text-lg font-semibold">
                  {date.getDate()}
                </b>
              </span>

              <ChevronRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-800" />
            </button>
          );
        })}

        {!meetings.length && (
          <p className="px-2 py-5 text-sm text-slate-400">
            {empty}
          </p>
        )}
      </div>
    </div>
  );
}

export function DashboardPage({
  user,
  onOpenMeeting,
  onJoinWithCode
}: {
  user: User;
  onOpenMeeting: (id: number) => void;
  onJoinWithCode: (code: string) => void;
}) {

async function markAllAsRead() {
  try {
    await api('/notices/read-all', {});

    await load();

    notify('All updates marked as read.', 'success');
  } catch (error) {
    notify(
      error instanceof Error
        ? error.message
        : 'Could not mark updates as read.',
      'error'
    );
  }
}

  const { notify } = useFeedback();
  const [data, setData] = useState<DashboardData | null>(null);
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);

    try {
      const result = await api<DashboardData>('/dashboard');
      setData(result);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not load your workspace.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    let active = true;

    async function refreshDashboard() {
      try {
        const result = await api<DashboardData>('/dashboard');

        if (active) {
          setData(result);
        }
      } catch (error) {
        console.error('Dashboard refresh failed:', error);
      }
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshDashboard();
      }
    }, 15000);

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void refreshDashboard();
      }
    }

    document.addEventListener(
      'visibilitychange',
      onVisibilityChange
    );

    return () => {
      active = false;
      window.clearInterval(interval);

      document.removeEventListener(
        'visibilitychange',
        onVisibilityChange
      );
    };
  }, []);

  const meetings = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();

    return (data?.meetings || []).filter(meeting =>
      meeting.title.toLowerCase().includes(searchTerm)
    );
  }, [data?.meetings, query]);

  const now = Date.now();

  const upcoming = useMemo(
    () => meetings.filter(
      meeting => new Date(meeting.starts_at).getTime() >= now
    ),
    [meetings, now]
  );

  const past = useMemo(
    () => meetings.filter(
      meeting => new Date(meeting.starts_at).getTime() < now
    ),
    [meetings, now]
  );

  const openTasks = (data?.tasks || []).filter(
    task => task.status !== 'done'
  );

  async function clearUpdates() {
  if (!window.confirm('Permanently clear all your notifications?')) {
    return;
  }

  try {
    await api('/notices/clear', {});
    await load();
    notify('Updates cleared.', 'success');
  } catch (error) {
    notify(
      error instanceof Error
        ? error.message
        : 'Could not clear updates.',
      'error'
    );
  }
}

  async function createMeeting(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));

    try {
      const result = await api<{ id: number }>('/meetings', {
        ...values,
        starts_at: new Date(String(values.starts_at)).toISOString()
      });

      notify(
        'Meeting scheduled. Share its code with your participants.',
        'success'
      );

      onOpenMeeting(result.id);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Could not schedule the meeting.',
        'error'
      );
    }
  }

  function submitJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const code = String(
      new FormData(event.currentTarget).get('code') || ''
    );

    onJoinWithCode(code);
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-9 sm:px-8 lg:px-12">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-teal-800">
            Your workspace
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-[-.045em] text-slate-950 sm:text-4xl">
            Good to see you, {user.name.split(' ')[0]}.
          </h1>

          <p className="mt-2 text-slate-500">
            A little clarity for everything happening next.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          <div className="flex items-center justify-end gap-2">
            <Button onClick={() => setShowCreate(value => !value)}>
              <Plus className="size-4" />
              New meeting
            </Button>

            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                To follow up
              </span>

              <span className="mt-0.5 block text-lg font-semibold text-slate-900">
                {openTasks.length}{' '}
                <span className="text-xs font-medium text-slate-500">
                  {openTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </span>
            </div>
          </div>

          <form
            className="flex w-full gap-2 sm:w-auto"
            onSubmit={submitJoin}
          >
            <Input
              name="code"
              placeholder="Meeting code"
              aria-label="Meeting code"
              autoComplete="off"
              className="h-10 min-w-0 flex-1 font-mono uppercase sm:w-40 sm:flex-none"
            />

            <Button
              type="submit"
              variant="outline"
              className="shrink-0"
            >
              <Video className="size-4" />
              Join
            </Button>
          </form>
        </div>
      </motion.section>

      {showCreate && (
        <Card className="mb-6 border-teal-200/70 bg-teal-50/40">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Plan a meeting</CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                Invite people who need to be part of the conversation.
              </p>
            </div>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Close meeting form"
              onClick={() => setShowCreate(false)}
            >
              <X className="size-4" />
            </Button>
          </CardHeader>

          <CardContent>
            <form
              onSubmit={createMeeting}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_.7fr_1.2fr_auto]"
            >
              <Input
                name="title"
                placeholder="Meeting name"
                required
                maxLength={160}
                aria-label="Meeting name"
              />

              <Input
                name="starts_at"
                type="datetime-local"
                required
                aria-label="Meeting date and time"
              />

              <select
                name="mode"
                className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700"
              >
                <option value="online">Online</option>
                <option value="offline">In person</option>
              </select>

              <Input
                name="invitees"
                placeholder="Invite emails, comma separated"
                aria-label="Invite emails"
              />

              <Button type="submit">
                <CalendarDays className="size-4" />
                Schedule
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <CardHeader className="pb-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Your meetings</CardTitle>
                <p className="mt-1 text-sm text-slate-500">
                  The conversations that keep the work moving.
                </p>
              </div>

              <div className="relative mt-3 sm:mt-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />

                <Input
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Search by meeting name"
                  aria-label="Search by meeting name"
                  className="h-10 w-full pl-9 pr-9 sm:w-64"
                />

                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-1">
              {loading && !data ? (
                <div className="space-y-3 py-5">
                  {[1, 2, 3].map(n => (
                    <div
                      key={n}
                      className="skeleton h-16 rounded-xl"
                    />
                  ))}
                </div>
              ) : (
                <>
                  {!meetings.length && query.trim() ? (
                    <div className="my-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                      No meetings found for “{query.trim()}”.
                      Try another meeting name.
                    </div>
                  ) : (
                    <>
                      <MeetingList
                        title="Upcoming"
                        meetings={upcoming}
                        empty="Your next conversation will show up here."
                        onOpen={onOpenMeeting}
                      />

                      <MeetingList
                        title="Past"
                        meetings={past}
                        empty={
                          query.trim()
                            ? 'No past meetings found.'
                            : 'Your meeting history will build here.'
                        }
                        onOpen={onOpenMeeting}
                      />
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between pb-3">
              <div>
                <CardTitle>Task Management</CardTitle>

                <p className="mt-1 text-sm text-slate-500">
                  View assignments and track progress in one place.
                </p>
              </div>

              <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <Check className="size-5" />
              </span>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="rounded-xl bg-slate-50 px-4 py-5">
                <p className="text-sm font-medium text-slate-700">
                  {openTasks.length} unfinished{' '}
                  {openTasks.length === 1 ? 'task' : 'tasks'}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Search tasks and filter by status, meeting or employee.
                </p>

                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    window.location.hash = 'tasks';
                  }}
                >
                  View all tasks
                  <ArrowUpRight className="size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="workspace-accent overflow-hidden border-0 text-white">
            <CardContent className="relative p-6 sm:p-7">
              <span className="absolute -right-4 -top-10 size-40 rounded-full border border-white/10" />
              <span className="absolute -right-1 -top-7 size-32 rounded-full border border-white/10" />

              <div className="relative flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-teal-100">
                <Sparkles className="size-3.5" />
                Your meeting rhythm
              </div>

              <p className="relative mt-4 max-w-xs text-2xl font-semibold leading-tight tracking-tight">
                Make space for the conversation. Keep the next step clear.
              </p>

              <p className="relative mt-2 text-sm leading-6 text-teal-50/75">
                A good recap is a beginning. Keep everyone informed
                about the next step.
              </p>

              <div className="relative mt-6 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-teal-50/75">
                <span>MeetFlow workspace</span>

                <span className="inline-flex items-center gap-1">
                  Steady progress
                  <ArrowUpRight className="size-3.5" />
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              id="workspace-updates"
              className="flex-row items-center justify-between pb-3"
            >
              <div>
                <CardTitle>Updates</CardTitle>
                <p className="mt-1 text-sm text-slate-500">
                  What’s new with your team.
                </p>
              </div>

              <span className="grid size-9 place-items-center rounded-xl bg-slate-50 text-slate-500">
                <Bell className="size-5" />
              </span>
            </CardHeader>

            <CardContent className="pt-0">
              <div className="mb-3 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!data?.notices.some(notice => !notice.seen)}
                onClick={() => void markAllAsRead()}
              >
                Mark all as read
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!data?.notices.length}
                onClick={() => void clearUpdates()}
              >
                Clear Updates
              </Button>
            </div>
              <div className="divide-y divide-slate-100">
                {(data?.notices || []).map(notice => (
                  <div
                    key={notice.id}
                    className="flex gap-3 py-3.5"
                  >
                    <span
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${
                        notice.seen
                          ? 'bg-slate-200'
                          : 'bg-teal-600'
                      }`}
                    />

                    <div>
                      <p
                        className={`text-sm leading-5 ${
                          notice.seen
                            ? 'text-slate-600'
                            : 'font-medium text-slate-800'
                        }`}
                      >
                        {notice.text}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {formatDate(notice.ts)}
                      </p>
                    </div>
                  </div>
                ))}

                {!data?.notices.length && (
                  <p className="py-4 text-sm text-slate-400">
                    No new updates yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/70 p-4 text-xs leading-5 text-slate-500">
            <FileText className="size-4 shrink-0 text-teal-700" />
            <span>
              AI reports are a starting point. Review every proposed
              action before assigning it.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}