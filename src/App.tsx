import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { api, setAuthToken } from './api';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthPage } from './components/AuthPage';
import { BrowsePage } from './components/BrowsePage';
import { HomePage } from './components/HomePage';
import { ItemDetailModal } from './components/ItemDetailModal';
import { Navbar } from './components/Navbar';
import { ReportItemPage } from './components/ReportItemPage';
import { SmartMatchesPage } from './components/SmartMatchesPage';
import { UserDashboard } from './components/UserDashboard';
import type { ItemReport, ItemType, PageRoute, PlatformStats, User } from './types';

export default function App() {
  const [page, setPage] = useState<PageRoute>('home');
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recentItems, setRecentItems] = useState<ItemReport[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [reportType, setReportType] = useState<ItemType>('Lost');
  const [editingItem, setEditingItem] = useState<ItemReport | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshPublicData = useCallback(async () => {
    try {
      const [statsRes, itemsRes] = await Promise.all([
        api.getStats(),
        api.listItems({ sort: 'newest' }),
      ]);
      setStats(statsRes);
      setRecentItems(itemsRes.items);
    } catch {
      // ignore transient startup fetch issues
    }
  }, []);

  const refreshUserMeta = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const me = await api.me();
      setUser(me.user);
      setUnreadCount(me.unreadNotifications);
    } catch {
      setAuthToken(null);
      setUser(null);
      setUnreadCount(0);
    }
  }, [user]);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  const handleDataChanged = useCallback(() => {
    refreshPublicData();
    if (user) {
      api
        .me()
        .then((me) => setUnreadCount(me.unreadNotifications))
        .catch(() => {});
    }
  }, [refreshPublicData, user]);

  const handleAuthSuccess = (token: string, authedUser: User, message: string) => {
    setAuthToken(token);
    setUser(authedUser);
    showToast('success', message);
    setPage(authedUser.role === 'admin' ? 'admin' : 'dashboard');
    api
      .me()
      .then((me) => setUnreadCount(me.unreadNotifications))
      .catch(() => {});
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setUnreadCount(0);
    setEditingItem(null);
    setPage('home');
    showToast('success', 'You have been signed out securely.');
  };

  const handleStartReport = (type: ItemType) => {
    setEditingItem(null);
    setReportType(type);
    setPage('report');
  };

  const handleEditItem = (item: ItemReport) => {
    setEditingItem(item);
    setReportType(item.item_type);
    setPage('report');
  };

  const handleNavigate = (target: PageRoute) => {
    if (target !== 'report') {
      setEditingItem(null);
    }
    setPage(target);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        currentPage={page}
        onNavigate={handleNavigate}
        user={user}
        unreadCount={unreadCount}
        onLogout={handleLogout}
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-enter">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-white border-emerald-200 text-emerald-900'
                : 'bg-white border-rose-200 text-rose-900'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {page === 'home' && (
          <HomePage
            stats={stats}
            recentItems={recentItems}
            onNavigate={handleNavigate}
            onStartReport={handleStartReport}
            onSelectItem={setSelectedItemId}
          />
        )}

        {page === 'browse' && <BrowsePage onSelectItem={setSelectedItemId} />}

        {page === 'matches' && (
          <SmartMatchesPage user={user} onSelectItem={setSelectedItemId} />
        )}

        {page === 'report' && (
          <ReportItemPage
            user={user}
            initialType={reportType}
            editingItem={editingItem}
            onRequireAuth={() => setPage('auth')}
            onSaved={(_saved, isEdit) => {
              handleDataChanged();
              if (isEdit) {
                setEditingItem(null);
                setPage('dashboard');
                showToast('success', 'Report updated successfully.');
              } else {
                showToast('success', 'Report published and scanned for smart matches.');
              }
            }}
            onSelectItem={setSelectedItemId}
          />
        )}

        {page === 'dashboard' && (
          <UserDashboard
            user={user}
            onRequireAuth={() => setPage('auth')}
            onStartReport={handleStartReport}
            onEditItem={handleEditItem}
            onSelectItem={setSelectedItemId}
            onDataChanged={handleDataChanged}
            onNotify={showToast}
          />
        )}

        {page === 'admin' && (
          <AdminDashboard
            user={user}
            onSelectItem={setSelectedItemId}
            onDataChanged={handleDataChanged}
            onNotify={showToast}
          />
        )}

        {page === 'auth' && <AuthPage onAuthSuccess={handleAuthSuccess} />}
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-800">LOSTLINK</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Smart Lost &amp; Found Management System</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleNavigate('browse')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Browse Items
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('matches')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Smart Matches
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('auth')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Account Access
            </button>
          </div>
        </div>
      </footer>

      {selectedItemId && (
        <ItemDetailModal
          itemId={selectedItemId}
          user={user}
          onClose={() => setSelectedItemId(null)}
          onSelectItem={(nextId) => setSelectedItemId(nextId)}
          onRequireAuth={() => {
            setSelectedItemId(null);
            setPage('auth');
          }}
          onDataChanged={() => {
            handleDataChanged();
            refreshUserMeta();
          }}
          onNotify={showToast}
        />
      )}
    </div>
  );
}
