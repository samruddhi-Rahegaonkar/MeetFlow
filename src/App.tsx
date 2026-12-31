import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Bell, LogOut, Settings2 } from 'lucide-react';
import { FeedbackProvider, useFeedback } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { api, signOut } from '@/lib/api';
import { initials } from '@/lib/utils';
import type { Meeting, User } from '@/types';

type AuthResponse = { token: string; user: User };

function readJoinCode(hash: string) {
  const match = hash.match(/^#join\/([a-z0-9-]+)$/i);
  return match?.[1].replace(/[^a-z0-9]/gi, '').toUpperCase() || null;
}

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then(module => ({
    default: module.LandingPage
  }))
);

const AuthPage = lazy(() =>
  import('@/pages/AuthPage').then(module => ({
    default: module.AuthPage
  }))
);

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then(module => ({
    default: module.DashboardPage
  }))
);

const MeetingDetailPage = lazy(() =>
  import('@/pages/MeetingDetailPage').then(module => ({
    default: module.MeetingDetailPage
  }))
);

const MeetingRoom = lazy(() =>
  import('@/pages/MeetingRoom').then(module => ({
    default: module.MeetingRoom
  }))
);

// Central Task Management
const TaskManagementPage = lazy(() =>
  import('@/pages/TaskManagementPage').then(module => ({
    default: module.TaskManagementPage
  }))
);

function PageLoading() {
  return (
    <div
      className="grid min-h-screen place-items-center px-6"
      role="status"
    >
      <div className="flex items-center gap-3 text-sm text-slate-500">
        <span className="spinner text-teal-700" />
        Loading your workspace…
      </div>
    </div>
  );
}

function readUser(): User | null {
  try {
    return JSON.parse(localStorage.me || 'null') as User | null;
  } catch {
    localStorage.removeItem('me');
    return null;
  }
}

function AppContent() {
  const { notify } = useFeedback();

  const [token, setToken] = useState(
    () => localStorage.token || ''
  );

  const [user, setUser] = useState<User | null>(readUser);

  const [hash, setHash] = useState(
    () => window.location.hash
  );

  const [activeCall, setActiveCall] = useState<Meeting | null>(null);

  const pendingJoinCode = useRef(
    readJoinCode(window.location.hash)
  );

  const joinCode = readJoinCode(hash);

  useEffect(() => {
    const sync = () => {
      const nextHash = window.location.hash;
      const nextJoinCode = readJoinCode(nextHash);

      if (nextJoinCode) {
        pendingJoinCode.current = nextJoinCode;
      }

      setHash(nextHash);
    };

    const unauthorized = () => {
      setToken('');
      setUser(null);
      setActiveCall(null);
      setHash('#signin');

      notify(
        'Your session expired. Sign in again to continue.',
        'error'
      );
    };

    window.addEventListener('hashchange', sync);

    window.addEventListener(
      'meetflow:unauthorized',
      unauthorized
    );

    return () => {
      window.removeEventListener('hashchange', sync);

      window.removeEventListener(
        'meetflow:unauthorized',
        unauthorized
      );
    };
  }, [notify]);

  const onAuthenticated = useCallback(
    ({
      token: nextToken,
      user: nextUser
    }: AuthResponse) => {
      localStorage.token = nextToken;
      localStorage.me = JSON.stringify(nextUser);

      setToken(nextToken);
      setUser(nextUser);

      window.location.hash = pendingJoinCode.current
        ? `join/${pendingJoinCode.current}`
        : '';
    },
    []
  );

  const goToHome = useCallback(() => {
    pendingJoinCode.current = null;
    window.location.hash = '';
  }, []);

  const openMeeting = useCallback((id: number) => {
    window.location.hash = `m/${id}`;
  }, []);

  const joinByCode = useCallback((value: string) => {
    const code = value
      .replace(/[^a-z0-9]/gi, '')
      .toUpperCase();

    if (code.length !== 10) {
      notify(
        'Enter the 10-character meeting code.',
        'error'
      );

      return;
    }

    pendingJoinCode.current = code;
    window.location.hash = `join/${code}`;
  }, [notify]);

  const leaveCall = useCallback(() => {
    setActiveCall(null);
  }, []);

  const meetingEnded = useCallback(() => {
    setActiveCall(null);

    notify(
      'The meeting has ended for everyone.',
      'success'
    );
  }, [notify]);

  useEffect(() => {
    if (!token || !user || !joinCode) return;

    let active = true;

    void api<{ id: number }>(
      '/meetings/join',
      { code: joinCode }
    )
      .then(({ id }) => {
        if (!active) return;

        pendingJoinCode.current = null;
        window.location.hash = `m/${id}`;
      })
      .catch(error => {
        if (!active) return;

        pendingJoinCode.current = null;

        notify(
          error instanceof Error
            ? error.message
            : 'Could not join this meeting.',
          'error'
        );

        window.location.hash = '';
      });

    return () => {
      active = false;
    };
  }, [joinCode, notify, token, user]);

  if (!token || !user) {
    const page = hash.replace(/^#/, '');

    if (
      page === 'signin' ||
      page === 'register' ||
      joinCode
    ) {
      return (
        <Suspense fallback={<PageLoading />}>
          <AuthPage
            mode={page === 'register' ? 'register' : 'login'}
            inviteCode={pendingJoinCode.current || undefined}
            onBack={goToHome}
            onAuthenticated={onAuthenticated}
          />
        </Suspense>
      );
    }

    return (
      <Suspense fallback={<PageLoading />}>
        <LandingPage
          onAuth={mode => {
            window.location.hash =
              mode === 'login' ? 'signin' : 'register';
          }}
        />
      </Suspense>
    );
  }

  if (joinCode) return <PageLoading />;

  if (activeCall) {
    return (
      <Suspense fallback={<PageLoading />}>
        <MeetingRoom
          meetingId={activeCall.id}
          title={activeCall.title}
          isOrganizer={activeCall.organizer}
          onLeave={leaveCall}
          onEnded={meetingEnded}
        />
      </Suspense>
    );
  }

  const meetingMatch = hash.match(/^#m\/(\d+)$/);

  const meetingId = meetingMatch
    ? Number(meetingMatch[1])
    : null;

  return (
    <div className="min-h-screen bg-[#f7faf9] text-slate-950">

      <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">

          <div className="flex items-center gap-8">
            <button
              onClick={goToHome}
              className="flex items-center gap-2.5 font-bold tracking-tight text-slate-950"
              aria-label="MeetFlow workspace"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-teal-800 text-white">
                <AudioLines className="size-5" />
              </span>

              <span className="text-xl">
                meetflow<span className="text-teal-700">.</span>
              </span>
            </button>

            <div className="hidden h-7 w-px bg-slate-200 md:block" />

            <span className="hidden text-sm font-medium text-slate-500 md:inline-flex">
              Your workspace
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">

            {/* Central Task Management navigation */}
            <Button
              variant="outline"
              onClick={() => {
                window.location.hash = 'tasks';
              }}
            >
              Tasks
            </Button>

            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              title="Notifications"
              onClick={() =>
                document
                  .getElementById('workspace-updates')
                  ?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                  })
              }
            >
              <Bell className="size-[18px]" />
            </Button>

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 sm:flex">
              <span className="grid size-9 place-items-center rounded-full bg-teal-100 text-xs font-bold text-teal-900">
                {initials(user.name)}
              </span>

              <span className="max-w-32 truncate text-sm font-semibold text-slate-700">
                {user.name}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (!window.confirm('Sign out of MeetFlow?')) {
                  return;
                }

                signOut();

                setToken('');
                setUser(null);

                goToHome();
              }}
            >
              <LogOut className="size-4" />

              <span className="hidden sm:inline">
                Sign out
              </span>
            </Button>

          </div>
        </div>
      </header>

      <main>
        <Suspense fallback={<PageLoading />}>

          {meetingId ? (
            <MeetingDetailPage
              id={meetingId}
              onBack={goToHome}
              onJoin={setActiveCall}
              userEmail={user.email}
            />
          ) : hash === '#tasks' ? (

            /* Central Task Management page */
            <TaskManagementPage user={user} />

          ) : (
            <DashboardPage
              user={user}
              onOpenMeeting={openMeeting}
              onJoinWithCode={joinByCode}
            />
          )}

        </Suspense>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/70">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 text-xs text-slate-400 sm:px-8 lg:px-12">

          <span>
            MeetFlow · conversations into progress
          </span>

          <span className="hidden items-center gap-1 sm:inline-flex">
            <Settings2 className="size-3.5" />
            AI drafts are always yours to review
          </span>

        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <FeedbackProvider>
      <AppContent />
    </FeedbackProvider>
  );
}