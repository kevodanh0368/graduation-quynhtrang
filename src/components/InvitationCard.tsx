import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Music } from 'lucide-react';
import { LightboxModal, LightboxPhoto } from './LightboxModal';
import {
  DEFAULT_IMAGES,
  GuestbookEntry,
  InvitationConfig,
  buildGoogleMapsUrl,
  formatLocationLabel,
  parseTimeOptions,
} from '../types/invitation';
import { musicBox } from '../utils/musicBox';

interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
}

interface InvitationCardProps {
  config: InvitationConfig;
  guestName: string | null;
  guestNote: string | null;
  isSubmitted: boolean;
  onSubmitRsvp: (entry: Omit<GuestbookEntry, 'id' | 'at'>) => void;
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

function formatEventDate(targetISO: string): string {
  const d = new Date(targetISO);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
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

export function InvitationCard({
  config,
  guestName,
  guestNote,
  isSubmitted,
  onSubmitRsvp,
}: InvitationCardProps) {
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    computeCountdown(config.eventDateISO)
  );
  const [musicPlaying, setMusicPlaying] = useState(() => musicBox.isPlaying());
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhoto | null>(
    null
  );
  const [avatarFailed, setAvatarFailed] = useState(false);

  const timeOptions = useMemo(
    () => parseTimeOptions(config.timeSlots),
    [config.timeSlots]
  );

  const [attendance, setAttendance] = useState(timeOptions[0] || '9h-10h30');
  const [wishText, setWishText] = useState('');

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
    setAvatarFailed(false);
  }, [config.avatarDataUrl]);

  const handleToggleMusic = () => {
    const next = musicBox.toggle();
    setMusicPlaying(next);
  };

  const avatarSrc = config.avatarDataUrl || DEFAULT_IMAGES.portrait;
  const formattedDate = formatEventDate(config.eventDateISO);
  const displayGuest = guestName || 'Bạn thân mến';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitRsvp({
      name: displayGuest,
      attendance,
      wish: wishText.trim(),
    });
  };

  return (
    <div className="min-h-screen py-5 sm:py-8 pb-14">
      {/* Centered Coquette Invitation Card */}
      <main className="mx-auto max-w-[680px] px-3.5 sm:px-4">
        <section className="relative rounded-[28px] border-2 border-dashed border-[#d95b8c]/35 bg-white/94 px-5 py-7 sm:px-8 sm:py-9 text-center shadow-[0_18px_45px_rgba(184,63,111,0.14)]">
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={handleToggleMusic}
              aria-pressed={musicPlaying}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                musicPlaying
                  ? 'border-[#d95b8c] bg-[#ffe6ef] text-[#b83f6f]'
                  : 'border-[#d95b8c]/25 bg-[#fff9fb] text-[#4a2434] hover:bg-[#ffe6ef]'
              }`}
            >
              <Music className="w-3.5 h-3.5 text-[#d95b8c]" />
              <span>{musicPlaying ? 'Hộp nhạc: Bật' : 'Hộp nhạc: Tắt'}</span>
            </button>
          </div>

          <CoquetteBow />

          <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.22em] text-[#d95b8c]">
            {config.subtitle}
          </div>

          <h1 className="mt-1 mb-4 text-[clamp(30px,6vw,44px)] font-extrabold leading-tight text-[#b83f6f]">
            {config.name}
          </h1>

          {/* Dedicated Invited Guest Name Highlight */}
          <div className="mx-auto mb-6 max-w-md rounded-[20px] border border-[#f79ec0]/60 bg-[#fff5f9] px-5 py-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#d95b8c]">
              Trân trọng kính mời
            </div>
            <div className="mt-1 text-[24px] sm:text-[28px] font-extrabold leading-snug text-[#4a2434]">
              {displayGuest}
            </div>
            {guestNote && (
              <p className="mt-1.5 text-[13px] italic leading-relaxed text-[#7c4d62]">
                “{guestNote}”
              </p>
            )}
          </div>

          {/* Oval Coquette Portrait Frame */}
          <div className="mx-auto mb-6 h-[186px] w-[148px]">
            <div className="h-full w-full overflow-hidden rounded-full border-[3px] border-[#f79ec0] bg-gradient-to-b from-white to-[#ffd4e4] p-1.5 shadow-[0_10px_24px_rgba(217,91,140,0.18)]">
              {!avatarFailed ? (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxPhoto({
                      src: avatarSrc,
                      alt: `Ảnh kỷ yếu ${config.name}`,
                      title: config.name,
                      caption: `Thân mời ${displayGuest} · ${config.timeSlots}`,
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
                  <div className="mb-2 h-12 w-12 rounded-full bg-[#f79ec0]/60" />
                  <div className="h-10 w-20 rounded-t-full bg-[#f38ab3]/55" />
                  <span className="mt-1 text-[10px] font-semibold text-[#b83f6f]">
                    Coquette Yearbook
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Info Grid: Date, Time Slots & Locations */}
          <div className="my-5 grid grid-cols-1 gap-3 text-left">
            <div className="rounded-[18px] border border-[#d95b8c]/24 bg-[#fff9fb] px-4 py-3.5">
              <div className="mb-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#d95b8c]">
                Khung giờ chụp ảnh
              </div>
              <div className="text-[15px] font-semibold text-[#4a2434] tabular-nums">
                {config.timeSlots}
              </div>
              {formattedDate && (
                <div className="mt-1 text-[13px] capitalize text-[#7c4d62]">
                  {formattedDate}
                </div>
              )}
            </div>

            <div className="rounded-[18px] border border-[#d95b8c]/24 bg-[#fff9fb] px-4 py-3.5">
              <div className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#d95b8c]">
                Địa điểm
              </div>
              <div className="space-y-3">
                {config.locations.map((loc, idx) => {
                  const label = formatLocationLabel(loc);
                  return (
                    <div
                      key={loc.id}
                      className={
                        idx > 0
                          ? 'border-t border-dashed border-[#d95b8c]/20 pt-2.5'
                          : ''
                      }
                    >
                      <div className="text-[15px] font-semibold text-[#4a2434]">
                        {label}
                      </div>
                      <a
                        href={buildGoogleMapsUrl(label)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-[13px] font-bold text-[#b83f6f] hover:underline"
                      >
                        Mở Google Maps →
                      </a>
                    </div>
                  );
                })}
              </div>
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
                Cảm ơn {guestName || 'bạn'} đã gửi xác nhận! Lưu bút của bạn đã
                được ghi nhận và khóa chế độ xem danh sách.
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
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
        </section>
      </main>

      <LightboxModal
        photo={lightboxPhoto}
        onClose={() => setLightboxPhoto(null)}
      />
    </div>
  );
}
