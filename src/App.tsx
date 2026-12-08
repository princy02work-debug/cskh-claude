import { CheckCircle2, Info, XCircle } from 'lucide-react';
import TopBar from './components/TopBar';
import ChatPage from './pages/ChatPage';
import BrainPage from './pages/BrainPage';
import HistoryPage from './pages/HistoryPage';
import TemplatesPage from './pages/TemplatesPage';
import SettingsPage from './pages/SettingsPage';
import { useApp } from './store';

const PAGES = { chat: ChatPage, brain: BrainPage, history: HistoryPage, templates: TemplatesPage, settings: SettingsPage };

export default function App() {
  const { page, toasts } = useApp();
  const Page = PAGES[page];
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-[1600px] p-3 sm:p-4">
        <Page />
      </main>
      <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-center gap-2 sm:left-auto sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="flex max-w-sm items-start gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
            {t.type === 'success' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-500" /> : t.type === 'error' ? <XCircle size={16} className="mt-0.5 shrink-0 text-rose-500" /> : <Info size={16} className="mt-0.5 shrink-0 text-sky-500" />}
            {t.message}
          </div>
        ))}
      </div>
    </>
  );
}
