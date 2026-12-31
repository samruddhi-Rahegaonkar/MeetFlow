import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TaskItem } from '@/pages/DashboardPage';
import { api } from '@/lib/api';
import type { FollowUp, User } from '@/types';

type Filter = 'all' | 'open' | 'in progress' | 'done' | 'overdue';
type View = 'all' | 'assigned' | 'organized';

const statusFilters: [Filter, string][] = [
  ['all', 'All'],
  ['open', 'Open'],
  ['in progress', 'In Progress'],
  ['done', 'Completed'],
  ['overdue', 'Overdue']
];

const viewOptions: [View, string][] = [
  ['all', 'All Tasks'],
  ['assigned', 'My Tasks'],
  ['organized', 'Organized Meetings']
];

function localToday() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');
}

export function TaskManagementPage({
  user
}: {
  user: User;
}) {
  const [tasks, setTasks] = useState<FollowUp[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<View>('all');
  const [meetingId, setMeetingId] = useState('');
  const [employee, setEmployee] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api<{ tasks: FollowUp[] }>('/dashboard');

      setTasks(data.tasks);
      setError('');
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Could not load tasks. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }, 15000);

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }

    document.addEventListener(
      'visibilitychange',
      onVisibilityChange
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        'visibilitychange',
        onVisibilityChange
      );
    };
  }, [load]);

  const scoped = tasks.filter(task => {
    if (view === 'assigned') {
      return task.assignee === user.email;
    }

    if (view === 'organized') {
      return task.organizerId === user.id;
    }

    return (
      task.assignee === user.email ||
      task.organizerId === user.id
    );
  });

  const meetingMap = new Map<number, string>();

  scoped.forEach(task => {
    meetingMap.set(
      task.meeting_id,
      task.meeting || `Meeting ${task.meeting_id}`
    );
  });

  const meetings = [...meetingMap.entries()];

  const employees = [
    ...new Set(
      scoped
        .filter(task => task.assignee)
        .map(task => task.assignee)
    )
  ].sort();

  const today = localToday();
  const term = query.trim().toLowerCase();

  const filtered = scoped.filter(task => {
    const matchesSearch = [
      task.title,
      task.assignee,
      task.meeting || ''
    ].some(value => value.toLowerCase().includes(term));

    const matchesStatus =
      filter === 'all' ||
      (filter === 'overdue'
        ? task.status !== 'done' &&
          Boolean(task.due) &&
          task.due < today
        : task.status === filter);

    const matchesMeeting =
      !meetingId || task.meeting_id === Number(meetingId);

    const matchesEmployee =
      !employee || task.assignee === employee;

    return (
      matchesSearch &&
      matchesStatus &&
      matchesMeeting &&
      matchesEmployee
    );
  });

  function changeView(nextView: View) {
    setView(nextView);
    setMeetingId('');
    setEmployee('');
    setQuery('');
    setFilter('all');
  }

  function clearFilters() {
    setQuery('');
    setFilter('all');
    setMeetingId('');
    setEmployee('');
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-slate-950">
            {view === 'assigned' ? 'My Tasks' : 'Task Management'}
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            View assignments and track meeting outcomes.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => void load()}
        >
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {viewOptions.map(([value, label]) => (
          <Button
            key={value}
            type="button"
            variant={view === value ? 'default' : 'outline'}
            onClick={() => changeView(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      <Input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={
          view === 'assigned'
            ? 'Search your tasks...'
            : 'Search tasks, employees or meetings...'
        }
        aria-label="Search tasks"
      />

      <div className="flex flex-wrap gap-3">
        <select
          value={meetingId}
          onChange={event => setMeetingId(event.target.value)}
          aria-label="Filter by meeting"
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="">All meetings</option>

          {meetings.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>

        {view === 'organized' && (
          <select
            value={employee}
            onChange={event => setEmployee(event.target.value)}
            aria-label="Filter by employee"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All employees</option>

            {employees.map(email => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        )}

        <Button
          type="button"
          variant="outline"
          onClick={clearFilters}
        >
          Clear filters
        </Button>
      </div>

      <div
        className="flex flex-wrap gap-2"
        aria-label="Task status filters"
      >
        {statusFilters.map(([value, label]) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={filter === value ? 'default' : 'outline'}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      <p className="text-sm text-slate-500">
        Showing {filtered.length} of {scoped.length} tasks
      </p>

      {loading && <p>Loading tasks…</p>}

      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">
          No tasks match this view. Try clearing the filters.
        </div>
      )}

      <div className="space-y-4">
        {filtered.map(task => (
          <div
            key={task.id}
            className="rounded-2xl border border-slate-200 bg-white p-4"
          >
            <TaskItem
              task={task}
              canUpdate={task.assignee === user.email}
              onChanged={() => void load()}
            />
          </div>
        ))}
      </div>
    </div>
  );
}