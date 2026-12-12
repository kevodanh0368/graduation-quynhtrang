import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  LockOpen,
  Mail,
  Music,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { LightboxModal, LightboxPhoto } from './components/LightboxModal';
import {
  DEFAULT_CONFIG,
  DEFAULT_IMAGES,
  GuestbookEntry,
  InvitationConfig,
  STORAGE_KEYS,
  buildGoogleMapsUrl,
  parseTimeOptions,
} from './types/invitation';
import { downloadStandaloneFriendHtml } from './utils/exportFriendHtml';
import { musicBox } from './utils/musicBox';

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

function readStoredConfig(): InvitationConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<InvitationConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_CONFIG;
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

function computeCountdown(targetISO: string): CountdownParts {
  const target = new Date(targetISO).getTime();
  if (!Number.isFinite(target)) {
    return { days: '00', hours: '00', minutes: '00', seconds: '00' };
  }
  const diff = Math.max(0, target - Date.now());
  return {
    days: String(Math.floor(diff / 86400000)).padStart(2, '0'),
    hours: String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0'),
    minutes: String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0'),
    seconds: String(Math.floor((diff % 60000) / 1000)).padStart(2, '0'),
  };
}

function CoquetteBow() {
  return (
    <svg
      className="mx-auto mb-2.5 block h-auto w-[84px]"
      viewBox="0 0 120 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M52 32C32 10 10 14 12 32C14 50 36 52 52 32Z"
        fill="#f79ec0"
        stroke="#d95b8c"
        strokeWidth="2.5"
      />
      <path
        d="M68 32C88 10 110 14 108 32C106 50 84 52 68 32Z"
        fill="#f79ec0"
        stroke="#d95b8c"
        strokeWidth="2.5"
      />
      <path
        d="M54 36L38 60L48 58L60 40L72 58L82 60L66 36Z"
        fill="#f38ab3"
        stroke="#d95b8c"
        strokeWidth="2"
      />
      <rect x="52" y="23" width="16" height="18" rx="7" fill="#d95b8c" />
    </svg>
  );
}

export default function App() {
  const isFriendView = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('view') === 'friend' || window.location.hash === '#friend'
    );
  }, []);

  const [config, setConfig] = useState<InvitationConfig>(() =>
    readStoredConfig()
  );
  const [draft, setDraft] = useState<InvitationConfig>(() =>
    readStoredConfig()
  );
  const [entries, setEntries] = useState<GuestbookEntry[]>(() =>
    readStoredGuestbook()
  );
  const [isSubmitted, setIsSubmitted] = useState<boolean>(
    () => localStorage.getItem(STORAGE_KEYS.SUBMITTED) === '1'
  );

  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(readStoredConfig().eventDateISO)
  );
  const [musicPlaying, setMusicPlaying] = useState(false);

  const timeOptions = useMemo(
    () => parseTimeOptions(config.timeSlots),
    [config.timeSlots]
  );

  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<string>(
    () => parseTimeOptions(readStoredConfig().timeSlots)[0] || '9h-10h30'
  );
  const [wishText, setWishText] = useState('');
  const [formError, setFormError] = useState('');

  const [openPanel, setOpenPanel] = useState<'none' | 'edit' | 'guestbook'>(
    'none'
  );
  const [isExporting, setIsExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhoto | null>(
    null
  );
  const [avatarFailed, setAvatarFailed] = useState(false);

  const editPanelRef = useRef<HTMLElement | null>(null);
  const guestbookPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setAttendance((prev) =>
      timeOptions.includes(prev) ? prev : timeOptions[0] || '9h-10h30'
    );
  }, [timeOptions]);

  useEffect(() => {
    setCountdown(computeCountdown(config.eventDateISO));
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(config.eventDateISO));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [config.eventDateISO]);

  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [config.avatarDataUrl]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const persistConfig = (next: InvitationConfig) => {
    setConfig(next);
    setDraft(next);
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(next));
    } catch {
      showToast('Ảnh hơi lớn nên chưa lưu được vào trình duyệt.');
    }
  };

  const handleToggleMusic = () => {
    const playing = musicBox.toggle();
    setMusicPlaying(playing);
  };

  const handleTogglePanel = (panel: 'edit' | 'guestbook') => {
    setOpenPanel((prev) => {
      const next = prev === panel ? 'none' : panel;
      if (next === 'edit') {
        setDraft(config);
        window.setTimeout(() => {
          editPanelRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 60);
      } else if (next === 'guestbook') {
        window.setTimeout(() => {
          guestbookPanelRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 60);
      }
      return next;
    });
  };

  const handleAvatarFile = (
    e: ChangeEvent<HTMLInputElement>,
    saveImmediately = false
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Vui lòng chọn ảnh dung lượng dưới 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        if (saveImmediately) {
          persistConfig({ ...config, avatarDataUrl: dataUrl });
          showToast('Đã cập nhật ảnh đại diện!');
        } else {
          setDraft((prev) => ({ ...prev, avatarDataUrl: dataUrl }));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEdit = () => {
    const cleaned: InvitationConfig = {
      ...draft,
      name: draft.name.trim() || DEFAULT_CONFIG.name,
      timeSlots: draft.timeSlots.trim() || DEFAULT_CONFIG.timeSlots,
      place: draft.place.trim() || DEFAULT_CONFIG.place,
    };
    persistConfig(cleaned);
    setOpenPanel('none');
    showToast('Đã lưu thay đổi thiệp mời!');
  };

  const handleResetDefault = () => {
    persistConfig(DEFAULT_CONFIG);
    showToast('Đã khôi phục thông tin mặc định.');
  };

  const handleDownloadFriend = async () => {
    setIsExporting(true);
    try {
      await downloadStandaloneFriendHtml(config);
      showToast('Đã tải file index.html bản gửi bạn!');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyFriendLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'friend');
    url.hash = '';
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      showToast('Đã sao chép link bản bạn bè!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Không thể sao chép tự động, hãy thêm ?view=friend vào URL.');
    }
  };

  const handleRsvpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed) {
      setFormError('Vui lòng nhập tên của bạn trước khi gửi nhé.');
      return;
    }
    setFormError('');
    const entry: GuestbookEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      attendance,
      wish: wishText.trim(),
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
    showToast('Đã xóa lưu bút.');
  };

  const handleUnlockForm = () => {
    setIsSubmitted(false);
    setGuestName('');
    setWishText('');
    localStorage.removeItem(STORAGE_KEYS.SUBMITTED);
    showToast('Đã mở khóa form xác nhận để thử lại.');
  };

  const mapsUrl = buildGoogleMapsUrl(config.place);
  const avatarSrc = config.avatarDataUrl || DEFAULT_IMAGES.portrait;

  return (
    <div className="min-h-screen pb-16">
      {/* Sticky Pastel Toolbar matching the reference screenshots */}
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-center gap-2 border-b border-[#d95b8c]/25 bg-[#fff5f9]/92 px-3.5 py-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={handleToggleMusic}
          aria-pressed={musicPlaying}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            musicPlaying
              ? 'border-[#d95b8c] bg-[#ffe6ef] text-[#b83f6f]'
              : 'border-[#d95b8c]/25 bg-white text-[#4a2434] hover:-translate-y-0.5 hover:bg-[#ffe6ef]'
          }`}
        >
          <Music className="w-3.5 h-3.5 text-[#d95b8c]" />
          <span>{musicPlaying ? 'Hộp nhạc: Bật' : 'Hộp nhạc: Tắt'}</span>
        </button>

        {!isFriendView && (
          <>
            <button
              type="button"
              onClick={() => handleTogglePanel('edit')}
              aria-expanded={openPanel === 'edit'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                openPanel === 'edit'
                  ? 'border-[#d95b8c] bg-[#ffe6ef] text-[#b83f6f]'
                  : 'border-[#d95b8c]/25 bg-white text-[#4a2434] hover:-translate-y-0.5 hover:bg-[#ffe6ef]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5 text-[#d95b8c]" />
              <span>Tùy chỉnh</span>
            </button>

            <button
              type="button"
              onClick={() => handleTogglePanel('guestbook')}
              aria-expanded={openPanel === 'guestbook'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                openPanel === 'guestbook'
                  ? 'border-[#d95b8c] bg-[#ffe6ef] text-[#b83f6f]'
                  : 'border-[#d95b8c]/25 bg-white text-[#4a2434] hover:-translate-y-0.5 hover:bg-[#ffe6ef]'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-[#d95b8c]" />
              <span>
                Lưu bút đã nhận{entries.length > 0 ? ` (${entries.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownloadFriend()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d95b8c]/25 bg-white px-3.5 py-2 text-[13px] font-semibold text-[#4a2434] transition-all hover:-translate-y-0.5 hover:bg-[#ffe6ef] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#d95b8c]" />
              <span>{isExporting ? 'Đang tạo...' : 'Tải bản gửi bạn'}</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleCopyFriendLink}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:brightness-105 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedLink ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copiedLink ? 'Đã copy link' : 'Copy link bạn bè'}</span>
        </button>
      </div>

      {/* Centered Coquette Invitation Card */}
      <main className="mx-auto mt-7 max-w-[680px] px-4">
        <section className="relative rounded-[28px] border-2 border-dashed border-[#d95b8c]/35 bg-white/94 px-5 py-8 sm:px-8 sm:py-9 text-center shadow-[0_18px_45px_rgba(184,63,111,0.14)]">
          <CoquetteBow />

          <div className="mb-2 text-[12px] font-bold uppercase tracking-[0.22em] text-[#d95b8c]">
            {config.subtitle}
          </div>

          <h1 className="mt-1.5 mb-5 text-[clamp(30px,6vw,44px)] font-extrabold leading-tight text-[#b83f6f]">
            {config.name}
          </h1>

          {/* Oval Coquette Portrait Frame */}
          <div className="relative mx-auto mb-6 h-[186px] w-[148px]">
            <div className="h-full w-full overflow-hidden rounded-full border-[3px] border-[#f79ec0] bg-gradient-to-b from-white to-[#ffd4e4] p-1.5 shadow-[0_10px_24px_rgba(217,91,140,0.18)]">
              {!avatarFailed ? (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxPhoto({
                      src: avatarSrc,
                      alt: `Ảnh kỷ yếu ${config.name}`,
                      title: config.name,
                      caption: `${config.timeSlots} · ${config.place}`,
                    })
                  }
                  aria-label="Xem ảnh kỷ yếu rõ hơn"
                  className="block h-full w-full overflow-hidden rounded-full cursor-zoom-in"
                >
                  <img
                    src={avatarSrc}
                    alt={`Ảnh kỷ yếu ${config.name}`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-full w-full rounded-full object-cover"
                  />
                </button>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#ffe6ef]">
                  <div className="h-12 w-12 rounded-full bg-[#f79ec0]/60 mb-2" />
                  <div className="h-10 w-20 rounded-t-full bg-[#f38ab3]/55" />
                  <span className="mt-1 text-[10px] font-semibold text-[#b83f6f]">
                    Coquette Yearbook
                  </span>
                </div>
              )}
            </div>

            {!isFriendView && (
              <label
                title="Đổi ảnh đại diện"
                className="absolute right-0 bottom-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#d95b8c]/30 bg-white text-[#b83f6f] shadow-md transition-transform hover:scale-105 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleAvatarFile(e, true)}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {/* Info Grid: Time & Location */}
          <div className="my-5 grid grid-cols-1 gap-3 text-left">
            <div className="rounded-[18px] border border-[#d95b8c]/24 bg-[#fff9fb] px-4 py-3.5">
              <div className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#d95b8c]">
                Khung giờ chụp ảnh
              </div>
              <div className="text-[15px] font-semibold text-[#4a2434] tabular-nums">
                {config.timeSlots}
              </div>
            </div>

            <div className="rounded-[18px] border border-[#d95b8c]/24 bg-[#fff9fb] px-4 py-3.5">
              <div className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#d95b8c]">
                Địa điểm
              </div>
              <div className="text-[15px] font-semibold text-[#4a2434]">
                {config.place}
              </div>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-[13px] font-bold text-[#b83f6f] hover:underline"
              >
                Mở Google Maps →
              </a>
            </div>
          </div>

          {/* 4-Box Countdown */}
          <div
            className="my-5 grid grid-cols-4 gap-2.5"
            aria-label="Đếm ngược"
          >
            {[
              { value: countdown.days, label: 'Ngày' },
              { value: countdown.hours, label: 'Giờ' },
              { value: countdown.minutes, label: 'Phút' },
              { value: countdown.seconds, label: 'Giây' },
            ].map((unit) => (
              <div
                key={unit.label}
                className="rounded-[16px] border border-[#d95b8c]/24 bg-[#ffe6ef] px-1.5 py-3"
              >
                <div className="text-[22px] sm:text-[24px] font-extrabold text-[#b83f6f] tabular-nums">
                  {unit.value}
                </div>
                <div className="text-[11px] font-semibold text-[#7c4d62]">
                  {unit.label}
                </div>
              </div>
            ))}
          </div>

          {/* RSVP & Private Guestbook Section */}
          <section className="mt-6 border-t border-dashed border-[#d95b8c]/28 pt-6 text-left">
            <h2 className="mb-3.5 text-center text-[20px] font-bold text-[#b83f6f]">
              Xác nhận tham dự &amp; Lưu bút
            </h2>

            {isSubmitted ? (
              <div className="rounded-[18px] border border-[#f79ec0] bg-[#fff0f6] p-5 text-center font-bold text-[#b83f6f]">
                <p>
                  Cảm ơn bạn đã gửi xác nhận! Lưu bút của bạn đã được ghi nhận và
                  khóa chế độ xem danh sách.
                </p>
                {!isFriendView && (
                  <button
                    type="button"
                    onClick={handleUnlockForm}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7c4d62] underline underline-offset-4 hover:text-[#b83f6f] cursor-pointer"
                  >
                    <LockOpen className="w-3.5 h-3.5" />
                    <span>Mở khóa form (chủ thiệp thử lại)</span>
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} noValidate>
                <div className="mb-3.5">
                  <label
                    htmlFor="guestName"
                    className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Tên của bạn *
                  </label>
                  <input
                    id="guestName"
                    name="guestName"
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => {
                      setGuestName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Nhập tên để gửi xác nhận..."
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-[14px] text-[#4a2434] placeholder:text-[#a2788a] focus:border-[#d95b8c] focus:outline-none focus:ring-2 focus:ring-[#f79ec0]/35"
                  />
                  {formError && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-semibold text-[#b83f6f]"
                    >
                      {formError}
                    </p>
                  )}
                </div>

                <div className="mb-3.5">
                  <label
                    htmlFor="attendance"
                    className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Tham dự khung giờ nào?
                  </label>
                  <select
                    id="attendance"
                    name="attendance"
                    value={attendance}
                    onChange={(e) => setAttendance(e.target.value)}
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-[14px] text-[#4a2434] focus:border-[#d95b8c] focus:outline-none focus:ring-2 focus:ring-[#f79ec0]/35"
                  >
                    {timeOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-4">
                  <label
                    htmlFor="wishText"
                    className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Lời chúc lưu bút (Không bắt buộc)
                  </label>
                  <textarea
                    id="wishText"
                    name="wishText"
                    rows={3}
                    value={wishText}
                    onChange={(e) => setWishText(e.target.value)}
                    placeholder="Viết vài lời chúc cho Trang nhé..."
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-[14px] text-[#4a2434] placeholder:text-[#a2788a] focus:border-[#d95b8c] focus:outline-none focus:ring-2 focus:ring-[#f79ec0]/35"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-4 py-2.5 text-[14px] font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:brightness-105 cursor-pointer"
                >
                  Gửi xác nhận
                </button>
                <p className="mt-2 text-center text-[12px] text-[#7c4d62]">
                  Sau khi gửi, phần lưu bút sẽ tự khóa lại để giữ riêng tư.
                </p>
              </form>
            )}
          </section>

          {/* Owner Inline Panel: Quick Customize */}
          {!isFriendView && openPanel === 'edit' && (
            <section
              ref={editPanelRef}
              className="mt-6 rounded-[20px] border border-[#d95b8c]/28 bg-white p-5 text-left"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold text-[#b83f6f]">
                  Tùy chỉnh nhanh
                </h3>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Mặc định</span>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="editName"
                    className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Tên
                  </label>
                  <input
                    id="editName"
                    type="text"
                    value={draft.name}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-[14px] text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editTime"
                    className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Thời gian
                  </label>
                  <input
                    id="editTime"
                    type="text"
                    value={draft.timeSlots}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, timeSlots: e.target.value }))
                    }
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-[14px] text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editPlace"
                    className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Địa điểm
                  </label>
                  <input
                    id="editPlace"
                    type="text"
                    value={draft.place}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, place: e.target.value }))
                    }
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-[14px] text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editDate"
                    className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Ngày giờ đếm ngược
                  </label>
                  <input
                    id="editDate"
                    type="datetime-local"
                    value={draft.eventDateISO}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, eventDateISO: e.target.value }))
                    }
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-[14px] text-[#4a2434] tabular-nums focus:border-[#d95b8c] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editAvatar"
                    className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                  >
                    Tải ảnh đại diện
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      id="editAvatar"
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleAvatarFile(e, false)}
                      className="block w-full text-[13px] text-[#7c4d62] file:mr-3 file:rounded-full file:border file:border-[#d95b8c]/30 file:bg-[#fff0f6] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#b83f6f] hover:file:bg-[#ffe6ef]"
                    />
                    {draft.avatarDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({ ...p, avatarDataUrl: null }))
                        }
                        className="text-xs font-semibold text-[#7c4d62] underline hover:text-[#b83f6f] cursor-pointer"
                      >
                        Xóa ảnh đã tải
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="mt-1 rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-5 py-2 text-[13px] font-bold text-white shadow-sm hover:brightness-105 cursor-pointer"
                >
                  Lưu thay đổi
                </button>
              </div>
            </section>
          )}

          {/* Owner Inline Panel: Received Guestbook */}
          {!isFriendView && openPanel === 'guestbook' && (
            <section
              ref={guestbookPanelRef}
              className="mt-6 rounded-[20px] border border-[#d95b8c]/28 bg-white p-5 text-left"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold text-[#b83f6f]">
                  Lưu bút đã lưu trên trình duyệt này
                </h3>
                {isSubmitted && (
                  <button
                    type="button"
                    onClick={handleUnlockForm}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#b83f6f] hover:underline cursor-pointer"
                  >
                    <LockOpen className="w-3.5 h-3.5" />
                    <span>Mở khóa form</span>
                  </button>
                )}
              </div>

              {entries.length === 0 ? (
                <p className="py-3 text-center text-[13px] text-[#7c4d62]">
                  Chưa có lưu bút nào.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {entries.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 rounded-[12px] border border-[#d95b8c]/24 bg-[#fff7fa] px-3.5 py-2.5 text-[13px]"
                    >
                      <div>
                        <div>
                          <strong className="text-[#4a2434]">
                            {item.name}
                          </strong>
                          <span className="mx-1.5 text-[#d95b8c]">·</span>
                          <span className="text-[#4a2434]">
                            {item.attendance}
                          </span>
                        </div>
                        {item.wish && (
                          <p className="mt-1 italic text-[#4a2434]">
                            “{item.wish}”
                          </p>
                        )}
                        <div className="mt-1 text-[11px] text-[#7c4d62] tabular-nums">
                          {item.at}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(item.id)}
                        aria-label={`Xóa lưu bút của ${item.name}`}
                        className="p-1 text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </section>
      </main>

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#4a2434] px-4 py-2 text-xs font-semibold text-white shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Portrait Lightbox */}
      <LightboxModal
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
      />
    </div>
  );
}
