import { lazy, Suspense, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowRight, AudioLines, Check, FileText, LockKeyhole, MessageSquareText, Sparkles, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const LandingScene = lazy(() => import('@/components/landing-scene'));

export function LandingPage({ onAuth }: { onAuth: (mode: 'login' | 'register') => void }) {
  const [sceneEnabled, setSceneEnabled] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSceneEnabled(window.innerWidth > 900 && !motionPreference.matches);
    update();
    window.addEventListener('resize', update);
    motionPreference.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      motionPreference.removeEventListener('change', update);
    };
  }, []);

  return (
    <div className="min-h-screen overflow-hidden bg-[#f7faf9] text-slate-950">
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <a href="#" className="flex items-center gap-2.5 font-bold tracking-tight" aria-label="MeetFlow home">
          <span className="grid size-9 place-items-center rounded-xl bg-teal-800 text-white shadow-lg shadow-teal-900/15">
            <AudioLines className="size-5" />
          </span>
          <span className="text-xl">meetflow<span className="text-teal-700">.</span></span>
        </a>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex" aria-label="Main navigation">
          <a className="transition hover:text-teal-800" href="#how-it-works">How it works</a>
          <a className="transition hover:text-teal-800" href="#features">What you get</a>
          <a className="transition hover:text-teal-800" href="#privacy">Privacy</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden sm:inline-flex" onClick={() => onAuth('login')}>Sign in</Button>
          <Button size="sm" className="sm:h-11 sm:px-5" onClick={() => onAuth('register')}>
            Get started <ArrowRight className="size-4" />
          </Button>
        </div>
      </header>

      <main>
        <section className="hero-wrap relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-20 pt-10 sm:px-8 md:pb-28 md:pt-14 lg:grid-cols-[1.02fr_.98fr] lg:gap-5 lg:px-12">
          <div className="hero-glow pointer-events-none absolute -left-64 top-0 size-[34rem] rounded-full bg-teal-100/60 blur-3xl" />
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative z-10 max-w-2xl"
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-900/10 bg-white/80 px-3.5 py-2 text-xs font-semibold tracking-wide text-teal-900 shadow-sm">
              <span className="size-1.5 rounded-full bg-teal-600" />
              THE WORK AFTER THE MEETING, MADE CLEAR
            </div>
            <h1 className="max-w-3xl text-[clamp(3.2rem,7vw,6.1rem)] font-semibold leading-[.99] tracking-[-.065em] text-slate-950">
              Good meetings move <span className="text-teal-800">work forward.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
              Meet face to face, capture what matters, and turn the conversation into next steps your team can actually follow.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => onAuth('register')}>
                Start your workspace <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#how-it-works">See how it works <ArrowDown className="size-4" /></a>
              </Button>
            </div>
            <div className="mt-8 flex items-center gap-3 text-sm text-slate-500">
              <div className="flex -space-x-2" aria-hidden="true">
                {['S', 'A', 'M'].map((initial, i) => <span key={initial} className={`grid size-8 place-items-center rounded-full border-2 border-[#f7faf9] text-[11px] font-bold text-white ${['bg-teal-700', 'bg-slate-600', 'bg-amber-600'][i]}`}>{initial}</span>)}
              </div>
              <span>For the people who make the follow-through happen.</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative mx-auto w-full max-w-[610px] lg:ml-auto"
          >
            <div className="absolute inset-8 rounded-[3rem] bg-gradient-to-br from-teal-200/50 via-cyan-100/30 to-amber-100/50 blur-3xl" />
            {sceneEnabled && <Suspense fallback={null}><LandingScene /></Suspense>}
            <Card className="product-preview relative z-10 overflow-hidden rounded-[1.7rem] border-white/80 bg-white/90 shadow-[0_35px_90px_-40px_rgba(15,62,60,.35)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-teal-50 text-teal-800"><Video className="size-4" /></span>
                  <div><p className="text-sm font-semibold">Product weekly</p><p className="text-xs text-slate-500">Today · 32 minutes</p></div>
                </div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Report ready</span>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-[1fr_170px] sm:p-7">
                <div>
                  <div className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.13em] text-teal-800"><Sparkles className="size-3.5" /> Meeting report</div>
                  <h2 className="text-xl font-semibold tracking-tight text-slate-950">A clear recap, without the cleanup.</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-500">Review the decisions and open questions pulled from the team’s conversation.</p>
                  <div className="mt-5 space-y-3">
                    <div className="flex gap-2.5 rounded-xl bg-[#f5f8f7] p-3.5">
                      <Check className="mt-0.5 size-4 shrink-0 text-teal-700" />
                      <div><p className="text-xs font-semibold text-slate-800">Decision</p><p className="mt-1 text-xs leading-5 text-slate-600">Ship the beta after the final QA review.</p></div>
                    </div>
                    <div className="flex gap-2.5 rounded-xl bg-[#f5f8f7] p-3.5">
                      <FileText className="mt-0.5 size-4 shrink-0 text-amber-700" />
                      <div><p className="text-xs font-semibold text-slate-800">Follow-up to review</p><p className="mt-1 text-xs leading-5 text-slate-600">Prepare release notes · awaiting approval</p></div>
                    </div>
                  </div>
                </div>
                <div className="hidden flex-col gap-3 sm:flex">
                  <div className="preview-video"><span className="avatar avatar-a">A</span><span className="preview-name">Alex</span></div>
                  <div className="preview-video preview-video-b"><span className="avatar avatar-b">J</span><span className="preview-name">Jordan</span></div>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 text-[11px] text-slate-500"><MessageSquareText className="size-3.5 text-teal-700" /> Decisions stay connected</div>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500 sm:px-7">
                <span>Sample preview · AI drafts need human review</span><LockKeyhole className="size-3.5" aria-label="Privacy-minded design" />
              </div>
            </Card>
            <div className="absolute -bottom-5 -left-2 z-20 hidden items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-xl shadow-slate-900/10 sm:flex">
              <span className="grid size-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><AudioLines className="size-4" /></span>
              <span><b className="block text-xs text-slate-800">Conversation → clarity</b><span className="text-[11px] text-slate-500">One thoughtful flow</span></span>
            </div>
          </motion.div>
        </section>

        <section id="features" className="border-y border-slate-200/70 bg-white/80">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-3 md:gap-8 md:py-20 lg:px-12">
            {[
              { icon: Video, title: 'Make room for the conversation', body: 'Meet with video, screen sharing, and chat in one focused space.' },
              { icon: Sparkles, title: 'Keep the important parts', body: 'Turn speech and chat into a concise report with decisions and open questions.' },
              { icon: Check, title: 'Make next steps visible', body: 'Review proposed tasks, assign ownership, and track progress after the call.' }
            ].map(({ icon: Icon, title, body }, i) => (
              <motion.article key={title} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.35 }} transition={{ duration: 0.45, delay: i * 0.08 }} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-800"><Icon className="size-5" /></span>
                <div><h2 className="font-semibold tracking-tight">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{body}</p></div>
              </motion.article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[.8fr_1.2fr] md:items-center md:py-28 lg:px-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-teal-800">Less chasing. More making.</p>
            <h2 className="mt-4 max-w-lg text-4xl font-semibold leading-tight tracking-[-.04em] sm:text-5xl">One meeting. A shared understanding of what comes next.</h2>
            <p className="mt-5 max-w-lg leading-7 text-slate-600">MeetFlow keeps the conversation and the follow-through connected, so decisions don’t disappear into someone’s notes.</p>
          </div>
          <div className="grid gap-3">
            {[
              ['01', 'Meet together', 'Join a video room, share your screen, and keep the conversation flowing.'],
              ['02', 'Get a thoughtful first draft', 'Review an AI-generated report built from the meeting transcript and chat.'],
              ['03', 'Agree on the follow-through', 'An organizer reviews tasks before anyone is assigned work.']
            ].map(([n, title, body]) => (
              <div key={n} className="flex gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:gap-6 sm:p-6">
                <span className="font-mono text-sm font-semibold text-teal-800">{n}</span>
                <div><h3 className="font-semibold">{title}</h3><p className="mt-1.5 text-sm leading-6 text-slate-600">{body}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section id="privacy" className="mx-5 mb-20 rounded-[2rem] bg-[#102e30] px-6 py-10 text-white sm:mx-8 sm:px-10 md:mb-28 md:py-14 lg:mx-auto lg:max-w-7xl lg:px-14">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-100"><LockKeyhole className="size-3.5" /> Clear about AI and recording</span>
              <h2 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Trust starts with knowing what happens.</h2>
              <p className="mt-3 leading-7 text-teal-50/75">Recording is consent-based. Speech is transcribed with OpenAI Whisper; meeting reports use Anthropic and the available transcript and chat. Review AI output before relying on it.</p>
            </div>
            <Button size="lg" className="bg-white text-teal-950 shadow-none hover:bg-teal-50" onClick={() => onAuth('register')}>Create your workspace <ArrowRight className="size-4" /></Button>
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200/70 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-7 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span className="font-semibold text-slate-800">meetflow<span className="text-teal-700">.</span></span>
          <span>Meetings that end with next steps.</span>
          <button className="text-left transition hover:text-teal-800 sm:text-right" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top ↑</button>
        </div>
      </footer>
    </div>
  );
}
