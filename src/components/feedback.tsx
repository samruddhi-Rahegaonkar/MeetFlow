import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

type ToastKind = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; kind: ToastKind };
type FeedbackContextValue = { notify: (message: string, kind?: ToastKind) => void };

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useFeedback must be used inside FeedbackProvider');
  return context;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const notify = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setItems(current => [...current, { id, message, kind }]);
    window.setTimeout(() => setItems(current => current.filter(item => item.id !== id)), 5000);
  }, []);

  return (
    <FeedbackContext.Provider value={{ notify }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite" aria-relevant="additions">
        <AnimatePresence>
          {items.map(item => {
            const Icon = item.kind === 'success' ? CheckCircle2 : item.kind === 'error' ? AlertCircle : Info;
            const color = item.kind === 'success' ? 'text-emerald-700' : item.kind === 'error' ? 'text-rose-700' : 'text-sky-700';
            return (
              <motion.div
                key={item.id}
                role={item.kind === 'error' ? 'alert' : 'status'}
                initial={{ opacity: 0, y: -12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10"
              >
                <Icon className={`mt-0.5 size-5 shrink-0 ${color}`} aria-hidden="true" />
                <p className="flex-1 text-sm leading-5 text-slate-700">{item.message}</p>
                <Button aria-label="Dismiss notification" variant="ghost" size="icon" className="-mr-2 -mt-2 size-8" onClick={() => setItems(current => current.filter(toast => toast.id !== item.id))}>
                  <X className="size-4" />
                </Button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </FeedbackContext.Provider>
  );
}
