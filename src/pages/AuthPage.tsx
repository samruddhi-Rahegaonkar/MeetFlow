import { useState, type FormEvent } from 'react';
import { ArrowLeft, AudioLines, Check, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { User } from '@/types';

type AuthResponse = { token: string; user: User };

export function AuthPage({ mode, inviteCode, onBack, onAuthenticated }: {
  mode: 'login' | 'register';
  inviteCode?: string;
  onBack: () => void;
  onAuthenticated: (data: AuthResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const registering = mode === 'register';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      onAuthenticated(await api<AuthResponse>(`/${mode}`, fields));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not sign you in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page min-h-screen bg-[#f7faf9]">
      <div className="mx-auto grid min-h-screen max-w-7xl lg:grid-cols-[1.02fr_.98fr]">
        <section className="auth-story relative hidden overflow-hidden bg-[#102e30] px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
          <div className="auth-story-glow absolute -right-36 top-12 size-[28rem] rounded-full bg-teal-500/20 blur-3xl" />
          <button onClick={onBack} className="relative z-10 flex w-fit items-center gap-2 text-sm font-semibold text-white/85 transition hover:text-white">
            <ArrowLeft className="size-4" /> Back to MeetFlow
          </button>
          <div className="relative z-10 max-w-lg">
            <div className="grid size-12 place-items-center rounded-2xl bg-white/10 text-teal-100 ring-1 ring-white/15"><AudioLines className="size-6" /></div>
            <h1 className="mt-8 text-5xl font-semibold leading-[1.06] tracking-[-.05em]">Give every good idea a next step.</h1>
            <p className="mt-5 max-w-md text-lg leading-8 text-teal-50/75">A calmer home for your meetings, decisions, and the work that follows.</p>
            <div className="mt-10 space-y-4">
              {['Join the conversation in one place', 'Review a clear AI meeting report', 'Keep ownership and progress visible'].map(text => <div key={text} className="flex items-center gap-3 text-sm text-teal-50/85"><span className="grid size-6 place-items-center rounded-full bg-teal-500/20"><Check className="size-3.5" /></span>{text}</div>)}
            </div>
          </div>
          <p className="relative z-10 text-xs text-teal-100/55">A thoughtful workflow from conversation to follow-through.</p>
          <div className="auth-orbit" aria-hidden="true" />
        </section>

        <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
          <div className="flex items-center justify-between lg:justify-end">
            <button onClick={onBack} className="flex items-center gap-2 font-semibold tracking-tight text-slate-900 lg:hidden"><span className="grid size-8 place-items-center rounded-xl bg-teal-800 text-white"><AudioLines className="size-4" /></span>meetflow</button>
            <button onClick={onBack} className="hidden items-center gap-1 text-sm font-medium text-slate-500 hover:text-teal-800 lg:inline-flex"><ArrowLeft className="size-4" /> Home</button>
          </div>
          <div className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-[410px]">
              <div className="mb-8">
                <span className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-800"><AudioLines className="size-6" /></span>
                <p className="mt-7 text-xs font-bold uppercase tracking-[.16em] text-teal-800">{registering ? 'Your workspace starts here' : 'Welcome back'}</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-[-.04em] text-slate-950">{registering ? 'Create your account' : 'Sign in to MeetFlow'}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">{inviteCode ? `${registering ? 'Create an account to join' : 'Sign in to join'} meeting ${formatMeetingCode(inviteCode)}.` : registering ? 'A better flow for the work after the meeting.' : 'Pick up where your team left off.'}</p>
              </div>
              <form className="space-y-4" onSubmit={submit}>
                {registering && <label className="field-label">Your name<Input autoComplete="name" name="name" placeholder="How should we address you?" required maxLength={100} /></label>}
                <label className="field-label">Work email<Input autoComplete="email" name="email" type="email" placeholder="you@company.com" required /></label>
                <div className="grid gap-[7px]">
                  <label className="field-label" htmlFor="auth-password">Password</label>
                  <span className="relative block">
                    <Input id="auth-password" autoComplete={registering ? 'new-password' : 'current-password'} name="password" type={showPassword ? 'text' : 'password'} placeholder={registering ? 'At least 8 characters' : 'Enter your password'} minLength={registering ? 8 : undefined} required className="pr-12" />
                    <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-400 hover:text-slate-700" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                  </span>
                </div>
                {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-800">{error}</div>}
                <Button type="submit" className="mt-2 w-full" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</Button>
              </form>
              <div className="my-6 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />YOUR SPACE, YOUR PACE<span className="h-px flex-1 bg-slate-200" /></div>
              <p className="text-center text-sm text-slate-600">
                {registering ? 'Already have an account?' : 'New to MeetFlow?'}{' '}
                <button className="font-semibold text-teal-800 hover:underline" onClick={() => window.location.hash = registering ? 'signin' : 'register'}>{registering ? 'Sign in' : 'Create an account'}</button>
              </p>
              <p className="mt-8 flex items-center justify-center gap-2 text-xs leading-5 text-slate-400"><ShieldCheck className="size-4 shrink-0" />Passwords are protected. Only share meeting codes with people you trust.</p>
            </div>
          </div>
          <div className="flex justify-center gap-5 pb-2 text-[11px] text-slate-400"><span className="inline-flex items-center gap-1.5"><LockKeyhole className="size-3" />Private by design</span><span>MeetFlow · Meetings that move work forward</span></div>
        </section>
      </div>
    </main>
  );
}

function formatMeetingCode(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
}
