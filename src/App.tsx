import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AdminLogin } from './components/AdminLogin';
import { AdminPage } from './components/AdminPage';
import { InvitationCard } from './components/InvitationCard';
import {
  DEFAULT_CONFIG,
  GuestbookEntry,
  InvitationConfig,
  InvitedGuest,
  STORAGE_KEYS,
  normalizeConfig,
} from './types/invitation';
import { downloadStandaloneFriendHtml } from './utils/exportFriendHtml';
import {
  buildGuestInviteUrl,
  resolveInvitationFromUrl,
} from './utils/inviteLink';
import { musicBox } from './utils/musicBox';

interface AdminSession {
  token: string;
  username: string;
}

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  return (
    path === '/admin' ||
    window.location.hash === '#admin' ||
    params.get('admin') === '1'
  );
}

function readStoredConfig(): InvitationConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (!raw) return DEFAULT_CONFIG;
    return normalizeConfig(JSON.parse(raw) as Partial<InvitationConfig>);
  } catch {
    return DEFAULT_CONFIG;
  }
}

function readStoredGuests(): InvitedGuest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GUESTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as InvitedGuest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readStoredGuestbook(): GuestbookEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.GUESTBOOK);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Partial<GuestbookEntry>>;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, idx) => ({
      id: item.id || `${item.at || 'entry'}-${idx}`,
      name: item.name || 'Bạn giấu tên',
      attendance: item.attendance || '9h-10h30',
      wish: item.wish || '',
      at: item.at || '',
    }));
  } catch {
    return [];
  }
}

export default function App() {
  const [routeTick, setRouteTick] = useState(0);
  const [cameFromAdmin, setCameFromAdmin] = useState(false);

  // Admin auth token stays strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);

  const [storedConfig, setStoredConfig] = useState<InvitationConfig>(() =>
    readStoredConfig()
  );
  const [guests, setGuests] = useState<InvitedGuest[]>(() =>
    readStoredGuests()
  );
  const [entries, setEntries] = useState<GuestbookEntry[]>(() =>
    readStoredGuestbook()
  );
  const [isSubmitted, setIsSubmitted] = useState<boolean>(
    () => localStorage.getItem(STORAGE_KEYS.SUBMITTED) === '1'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const handlePop = () => setRouteTick((t) => t + 1);
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, []);

  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const isAdmin = useMemo(() => {
    void routeTick;
    return detectAdminRoute();
  }, [routeTick]);

  // Re-verify in-memory Bearer token with the server whenever navigating into /admin
  useEffect(() => {
    if (!isAdmin || !adminSession) return;
    let active = true;
    fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    })
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setAdminSession(null);
        }
      })
      .catch(() => {
        // Keep current session on transient network error
      });
    return () => {
      active = false;
    };
  }, [isAdmin, adminSession]);

  const resolvedView = useMemo(() => {
    void routeTick;
    return resolveInvitationFromUrl(storedConfig, window.location.search);
  }, [storedConfig, routeTick]);

  const navigate = (nextUrl: string, fromAdmin = false) => {
    setCameFromAdmin(fromAdmin);
    window.history.pushState({}, '', nextUrl);
    setRouteTick((t) => t + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateConfig = (next: InvitationConfig) => {
    const normalized = normalizeConfig(next);
    setStoredConfig(normalized);
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(normalized));
    } catch {
      setToast('Ảnh hơi lớn nên chưa lưu được vào trình duyệt.');
    }
  };

  const handleAddGuests = (newGuests: InvitedGuest[]) => {
    setGuests((prev) => {
      const next = [...newGuests, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.GUESTS, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleDeleteGuest = (id: string) => {
    setGuests((prev) => {
      const next = prev.filter((g) => g.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.GUESTS, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    setToast('Đã xóa khỏi danh sách mời.');
  };

  const handleSubmitRsvp = (data: Omit<GuestbookEntry, 'id' | 'at'>) => {
    const entry: GuestbookEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: data.name,
      attendance: data.attendance,
      wish: data.wish,
      at: new Date().toLocaleString('vi-VN'),
    };
    const nextList = [entry, ...entries];
    setEntries(nextList);
    setIsSubmitted(true);
    try {
      localStorage.setItem(STORAGE_KEYS.GUESTBOOK, JSON.stringify(nextList));
      localStorage.setItem(STORAGE_KEYS.SUBMITTED, '1');
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDeleteEntry = (id: string) => {
    const next = entries.filter((item) => item.id !== id);
    setEntries(next);
    try {
      localStorage.setItem(STORAGE_KEYS.GUESTBOOK, JSON.stringify(next));
    } catch {
      // Ignore
    }
    setToast('Đã xóa lưu bút.');
  };

  const handleUnlockRsvp = () => {
    setIsSubmitted(false);
    localStorage.removeItem(STORAGE_KEYS.SUBMITTED);
    setToast('Đã mở khóa form xác nhận để thử lại.');
  };

  const handleDownloadFriendHtml = async () => {
    setIsExporting(true);
    try {
      await downloadStandaloneFriendHtml(storedConfig);
      setToast('Đã tải file index.html bản gửi bạn!');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePreviewGuest = (guest?: InvitedGuest) => {
    if (guest) {
      const fullUrl = new URL(buildGuestInviteUrl(storedConfig, guest));
      navigate(`/${fullUrl.search}`, true);
    } else {
      navigate('/', true);
    }
  };

  const handleLogout = () => {
    setAdminSession(null);
    setCameFromAdmin(false);
    setToast('Đã đăng xuất khỏi trang Admin.');
  };

  return (
    <>
      {isAdmin ? (
        adminSession ? (
          <AdminPage
            adminUsername={adminSession.username}
            config={storedConfig}
            onUpdateConfig={handleUpdateConfig}
            guests={guests}
            onAddGuests={handleAddGuests}
            onDeleteGuest={handleDeleteGuest}
            entries={entries}
            onDeleteEntry={handleDeleteEntry}
            isRsvpLocked={isSubmitted}
            onUnlockRsvp={handleUnlockRsvp}
            onDownloadFriendHtml={handleDownloadFriendHtml}
            isExporting={isExporting}
            onPreviewGuest={handlePreviewGuest}
            onBackToMain={() => navigate('/', true)}
            onLogout={handleLogout}
            onNotify={(msg) => setToast(msg)}
          />
        ) : (
          <AdminLogin
            onAuthenticated={(token, username) => {
              setAdminSession({ token, username });
              setToast(`Chào mừng ${username} quay trở lại!`);
            }}
            onBackToMain={() => navigate('/', false)}
          />
        )
      ) : (
        <>
          <InvitationCard
            config={resolvedView.config}
            guestName={resolvedView.guestName}
            guestNote={resolvedView.guestNote}
            isSubmitted={isSubmitted}
            onSubmitRsvp={handleSubmitRsvp}
          />

          {cameFromAdmin && adminSession && (
            <div className="fixed bottom-5 right-5 z-40">
              <button
                type="button"
                onClick={() => navigate('/admin', false)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4a2434] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#613146] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại Admin</span>
              </button>
            </div>
          )}
        </>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#4a2434] px-4 py-2 text-xs font-semibold text-white shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </>
  );
}
