import { useCallback, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';
import { Icon, Spinner, ToastProvider } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Today from './pages/Today.jsx';
import Habits from './pages/Habits.jsx';
import Reminders from './pages/Reminders.jsx';
import Notes from './pages/Notes.jsx';

const TABS = [
  { id: 'hoje', label: 'Hoje', icon: 'sun', Page: Today },
  { id: 'habitos', label: 'Hábitos', icon: 'flame', Page: Habits },
  { id: 'lembretes', label: 'Lembretes', icon: 'bell', Page: Reminders },
  { id: 'notas', label: 'Notas', icon: 'note', Page: Notes },
];

function currentTab() {
  const id = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return TABS.some((t) => t.id === id) ? id : 'hoje';
}

export default function App() {
  const [auth, setAuth] = useState('loading');
  const [tab, setTab] = useState(currentTab);
  // Incrementa quando o app volta ao primeiro plano: recarrega os dados
  // (importante quando o dia vira com o app aberto no celular).
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuth('out'));
    api.get('/api/auth/session').then(() => setAuth('in')).catch(() => setAuth('out'));
  }, []);

  useEffect(() => {
    const onHash = () => setTab(currentTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 30_000) setRefreshKey((k) => k + 1);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const go = useCallback((id) => {
    window.location.hash = `/${id}`;
    window.scrollTo({ top: 0 });
  }, []);

  async function logout() {
    await api.post('/api/auth/logout').catch(() => {});
    setAuth('out');
  }

  if (auth === 'loading') return <div className="min-h-screen pt-24"><Spinner /></div>;

  return (
    <ToastProvider>
      {auth === 'out' ? (
        <Login onSuccess={() => setAuth('in')} />
      ) : (
        <Shell tab={tab} go={go} onLogout={logout} refreshKey={refreshKey} />
      )}
    </ToastProvider>
  );
}

function Shell({ tab, go, onLogout, refreshKey }) {
  const active = TABS.find((t) => t.id === tab);
  const { Page } = active;
  return (
    <div className="min-h-screen md:flex">
      {/* Barra lateral (desktop) */}
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:border-r md:border-neutral-900 md:px-3 md:py-6 md:sticky md:top-0 md:h-screen">
        <div className="mb-8 flex items-center gap-2 px-3">
          <img src="/icons/icon.svg" alt="" className="h-7 w-7" />
          <span className="font-semibold tracking-tight">Rotina</span>
        </div>
        <nav className="flex flex-col gap-1">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t.id)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${tab === t.id ? 'bg-neutral-900 text-neutral-100' : 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900/60'}`}>
              <Icon name={t.icon} className={`w-5 h-5 ${tab === t.id ? 'text-emerald-400' : ''}`} />
              {t.label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={onLogout}
          className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-neutral-600 hover:text-neutral-300">
          <Icon name="logout" className="w-5 h-5" /> Sair
        </button>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-2xl px-4 pt-safe pb-28 md:pb-12">
          <Page key={`${tab}-${refreshKey}`} go={go} onLogout={onLogout} />
        </div>
      </main>

      {/* Barra inferior (celular) */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-neutral-900 bg-neutral-950/90 backdrop-blur pb-safe">
        <div className="grid grid-cols-4">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => go(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition active:scale-95 ${tab === t.id ? 'text-emerald-400' : 'text-neutral-500'}`}>
              <Icon name={t.icon} className="w-6 h-6" strokeWidth={tab === t.id ? 2.2 : 1.8} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
