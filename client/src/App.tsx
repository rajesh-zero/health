import { useCallback, useEffect, useRef, useState } from 'react';
import { Layout, type NavTab } from './components/Layout';
import { NewPlannerModal } from './components/NewPlannerModal';
import { Toast, type ToastMessage } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlannerProvider } from './context/PlannerContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthPage } from './pages/AuthPage';
import { CalendarPage } from './pages/CalendarPage';
import { HistoryPage } from './pages/HistoryPage';
import { InsightsPage } from './pages/InsightsPage';
import { PlannersPage } from './pages/PlannersPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShortcutsPage } from './pages/ShortcutsPage';
import { TodayPage } from './pages/TodayPage';

const HASH_TO_TAB: Record<string, NavTab> = {
  '#today': 'today',
  '#calendar': 'calendar',
  '#insights': 'insights',
  '#history': 'history',
  '#planners': 'planners',
  '#api': 'shortcuts',
  '#settings': 'settings'
};

const TAB_TO_HASH: Record<NavTab, string> = {
  today: '#today',
  calendar: '#calendar',
  insights: '#insights',
  history: '#history',
  planners: '#planners',
  shortcuts: '#api',
  settings: '#settings'
};

function readTabFromHash(): NavTab {
  return HASH_TO_TAB[window.location.hash.toLowerCase()] || 'today';
}

function AppShell() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTabState] = useState<NavTab>(readTabFromHash);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newPlannerOpen, setNewPlannerOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<number | null>(null);

  const setActiveTab = useCallback((tab: NavTab) => {
    setActiveTabState(tab);
    const nextHash = TAB_TO_HASH[tab];
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActiveTabState(readTabFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback(
    (kind: 'success' | 'error', text: string, action?: { label: string; onClick: () => void }) => {
      const id = Date.now();
      setToast({ id, kind, text, actionLabel: action?.label, onAction: action?.onClick });
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setToast(null), action ? 5500 : 3200);
    },
    []
  );

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[var(--border-hairline)] border-t-[var(--accent)]" />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <PlannerProvider>
      <Layout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewPlanner={() => setNewPlannerOpen(true)}
      >
        {activeTab === 'today' && (
          <TodayPage
            selectedDate={selectedDate}
            onChangeDate={(date) => setSelectedDate(date)}
            onToast={showToast}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarPage
            onEditDate={(date) => {
              setSelectedDate(date);
              setActiveTab('today');
            }}
            onToast={showToast}
          />
        )}
        {activeTab === 'insights' && <InsightsPage onToast={showToast} />}
        {activeTab === 'history' && (
          <HistoryPage
            onEditDate={(date) => {
              setSelectedDate(date);
              setActiveTab('today');
            }}
            onToast={showToast}
          />
        )}
        {activeTab === 'planners' && (
          <PlannersPage onNewPlanner={() => setNewPlannerOpen(true)} onToast={showToast} />
        )}
        {activeTab === 'shortcuts' && <ShortcutsPage onToast={showToast} />}
        {activeTab === 'settings' && <SettingsPage onToast={showToast} />}
      </Layout>

      <NewPlannerModal
        open={newPlannerOpen}
        onClose={() => setNewPlannerOpen(false)}
        onCreated={(planner) => {
          showToast('success', `Created "${planner.name}"`);
          setActiveTab('today');
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </PlannerProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
