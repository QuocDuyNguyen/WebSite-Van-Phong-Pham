import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { Link } from 'react-router-dom';

type ToastKind = 'success' | 'error' | 'info';
type ToastAction = { label: string; to: string };
type ToastMessage = { id: number; kind: ToastKind; message: string; action?: ToastAction };
type ToastContextValue = { notify: (message: string, kind?: ToastKind, action?: ToastAction) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const notify = useCallback((message: string, kind: ToastKind = 'info', action?: ToastAction) => {
    setToast({ id: Date.now(), kind, message, action });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(current => current?.id === toast.id ? null : current), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const Icon = toast?.kind === 'success' ? CheckCircle2 : toast?.kind === 'error' ? TriangleAlert : Info;
  const colors = toast?.kind === 'success'
    ? 'border border-emerald-500 bg-white text-slate-900'
    : toast?.kind === 'error'
      ? 'border border-red-500 bg-white text-slate-900'
      : 'border border-indigo-400 bg-white text-slate-900';

  return <ToastContext.Provider value={{ notify }}>
    {children}
    {toast && <div className="pointer-events-none fixed inset-x-4 bottom-5 z-[100] flex justify-center sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[min(26rem,calc(100vw-3rem))] sm:justify-end">
      <div key={toast.id} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live={toast.kind === 'error' ? 'assertive' : 'polite'} className={`pointer-events-auto flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 shadow-xl shadow-slate-900/12 ring-1 ring-slate-900/5 ${colors}`}>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toast.kind === 'success' ? 'bg-emerald-100 text-emerald-800' : toast.kind === 'error' ? 'bg-red-100 text-red-800' : 'bg-indigo-100 text-indigo-800'}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {toast.action ? <Link to={toast.action.to} onClick={() => setToast(null)} className="flex min-w-0 flex-1 flex-col items-start gap-1 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <span className="text-sm font-semibold leading-5 text-slate-900">{toast.message}</span>
          <span className="inline-flex items-center gap-1 text-sm font-bold leading-5 text-primary hover:underline">{toast.action.label}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
        </Link> : <p className="min-w-0 flex-1 text-sm font-semibold leading-5 text-slate-900">{toast.message}</p>}
        <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="-mr-1 self-start rounded-full p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>}
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
