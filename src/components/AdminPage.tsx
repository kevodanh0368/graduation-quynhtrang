import { ChangeEvent, FormEvent, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  Download,
  ExternalLink,
  LockOpen,
  LogOut,
  Mail,
  MapPin,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_CONFIG,
  DEFAULT_IMAGES,
  GuestbookEntry,
  InvitationConfig,
  InvitedGuest,
  LocationItem,
  buildGoogleMapsUrl,
  formatLocationLabel,
  normalizeConfig,
} from '../types/invitation';
import { buildGuestInviteUrl } from '../utils/inviteLink';

type AdminTab = 'invite' | 'schedule' | 'guestbook';

interface AdminPageProps {
  adminUsername: string;
  config: InvitationConfig;
  onUpdateConfig: (next: InvitationConfig) => void;
  guests: InvitedGuest[];
  onAddGuests: (newGuests: InvitedGuest[]) => void;
  onDeleteGuest: (id: string) => void;
  entries: GuestbookEntry[];
  onDeleteEntry: (id: string) => void;
  isRsvpLocked: boolean;
  onUnlockRsvp: () => void;
  onDownloadFriendHtml: () => Promise<void>;
  isExporting: boolean;
  onPreviewGuest: (guest?: InvitedGuest) => void;
  onBackToMain: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

const PRESET_SLOTS = [
  '7h30-9h',
  '9h-10h30',
  '10h30-11h30',
  '11h30-13h30',
  '14h-15h30',
  '15h30-17h',
];

function splitDateTime(iso: string): { date: string; time: string } {
  const [d, t] = (iso || '').split('T');
  return {
    date: d || new Date().toISOString().slice(0, 10),
    time: (t || '09:00').slice(0, 5),
  };
}

function getDateAfterDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getNextSundayDate(): string {
  const d = new Date();
  const diff = (7 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + diff);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function AdminPage({
  adminUsername,
  config,
  onUpdateConfig,
  guests,
  onAddGuests,
  onDeleteGuest,
  entries,
  onDeleteEntry,
  isRsvpLocked,
  onUnlockRsvp,
  onDownloadFriendHtml,
  isExporting,
  onPreviewGuest,
  onBackToMain,
  onLogout,
  onNotify,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('invite');

  // Invite tab state
  const [inviteMode, setInviteMode] = useState<'single' | 'bulk'>('single');
  const [singleName, setSingleName] = useState('');
  const [singleSlot, setSingleSlot] = useState('');
  const [singleNote, setSingleNote] = useState('');
  const [bulkNames, setBulkNames] = useState('');
  const [bulkSlot, setBulkSlot] = useState('');
  const [copiedGuestId, setCopiedGuestId] = useState<string | null>(null);
  const [guestSearch, setGuestSearch] = useState('');

  // Schedule & location tab state
  const [slotStart, setSlotStart] = useState('14h');
  const [slotEnd, setSlotEnd] = useState('15h30');
  const [newLocName, setNewLocName] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');

  const { date: currentDate, time: currentTime } = splitDateTime(
    config.eventDateISO
  );

  const commitConfig = (partial: Partial<InvitationConfig>) => {
    const next = normalizeConfig({ ...config, ...partial });
    onUpdateConfig(next);
  };

  const handleCreateSingleInvite = async (e: FormEvent) => {
    e.preventDefault();
    const name = singleName.trim();
    if (!name) {
      onNotify('Vui lòng nhập tên người bạn muốn mời.');
      return;
    }
    const newGuest: InvitedGuest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      guestName: name,
      customSlot: singleSlot.trim() || undefined,
      note: singleNote.trim() || undefined,
      createdAt: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onAddGuests([newGuest]);
    setSingleName('');
    setSingleNote('');

    const link = buildGuestInviteUrl(config, newGuest);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedGuestId(newGuest.id);
      onNotify(`Đã tạo và sao chép link mời riêng cho ${name}!`);
      window.setTimeout(() => setCopiedGuestId(null), 2200);
    } catch {
      onNotify(`Đã tạo lời mời cho ${name}!`);
    }
  };

  const handleCreateBulkInvites = (e: FormEvent) => {
    e.preventDefault();
    const lines = bulkNames
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      onNotify('Hãy nhập ít nhất 1 tên bạn bè (mỗi dòng 1 người).');
      return;
    }
    const nowTime = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const created: InvitedGuest[] = lines.map((name, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      guestName: name,
      customSlot: bulkSlot.trim() || undefined,
      createdAt: nowTime,
    }));
    onAddGuests(created);
    setBulkNames('');
    onNotify(`Đã tạo ${created.length} link mời riêng cho bạn bè!`);
  };

  const handleCopyGuestLink = async (guest: InvitedGuest) => {
    const link = buildGuestInviteUrl(config, guest);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedGuestId(guest.id);
      onNotify(`Đã copy link mời của ${guest.guestName}!`);
      window.setTimeout(() => setCopiedGuestId(null), 2000);
    } catch {
      onNotify('Không thể copy tự động trên trình duyệt này.');
    }
  };

  const handleCopyAllLinks = async () => {
    if (guests.length === 0) return;
    const text = guests
      .map((g) => `${g.guestName}: ${buildGuestInviteUrl(config, g)}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Đã sao chép tất cả ${guests.length} link mời!`);
    } catch {
      onNotify('Không thể sao chép danh sách link.');
    }
  };

  const handleAddSlot = () => {
    const start = slotStart.trim();
    const end = slotEnd.trim();
    const combined = start && end ? `${start}-${end}` : start || end;
    if (!combined) return;
    if (config.slots.includes(combined)) {
      onNotify('Khung giờ này đã có sẵn.');
      return;
    }
    commitConfig({ slots: [...config.slots, combined] });
    onNotify(`Đã thêm khung giờ ${combined}.`);
  };

  const handleTogglePresetSlot = (preset: string) => {
    if (config.slots.includes(preset)) {
      if (config.slots.length === 1) {
        onNotify('Cần giữ lại ít nhất 1 khung giờ.');
        return;
      }
      commitConfig({ slots: config.slots.filter((s) => s !== preset) });
    } else {
      commitConfig({ slots: [...config.slots, preset] });
    }
  };

  const handleRemoveSlot = (slot: string) => {
    if (config.slots.length <= 1) {
      onNotify('Cần giữ lại ít nhất 1 khung giờ chụp.');
      return;
    }
    commitConfig({ slots: config.slots.filter((s) => s !== slot) });
  };

  const handleAddLocation = (e: FormEvent) => {
    e.preventDefault();
    const name = newLocName.trim();
    const address = newLocAddress.trim();
    if (!name && !address) {
      onNotify('Vui lòng nhập tên hoặc địa chỉ địa điểm.');
      return;
    }
    const newLoc: LocationItem = {
      id: `loc-${Date.now()}`,
      name,
      address,
    };
    commitConfig({ locations: [...config.locations, newLoc] });
    setNewLocName('');
    setNewLocAddress('');
    onNotify('Đã thêm địa điểm mới!');
  };

  const handleUpdateLocation = (
    id: string,
    field: 'name' | 'address',
    value: string
  ) => {
    const nextLocs = config.locations.map((loc) =>
      loc.id === id ? { ...loc, [field]: value } : loc
    );
    commitConfig({ locations: nextLocs });
  };

  const handleRemoveLocation = (id: string) => {
    if (config.locations.length <= 1) {
      onNotify('Cần giữ lại ít nhất 1 địa điểm.');
      return;
    }
    commitConfig({
      locations: config.locations.filter((loc) => loc.id !== id),
    });
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onNotify('Ảnh quá lớn, vui lòng chọn ảnh dưới 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        commitConfig({ avatarDataUrl: reader.result });
        onNotify('Đã cập nhật ảnh kỷ yếu.');
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredGuests = guestSearch.trim()
    ? guests.filter((g) =>
        g.guestName.toLowerCase().includes(guestSearch.trim().toLowerCase())
      )
    : guests;

  return (
    <div className="min-h-screen pb-16">
      {/* Admin Top Bar */}
      <header className="border-b border-[#d95b8c]/22 bg-[#fff5f9]/94 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg sm:text-xl font-extrabold text-[#b83f6f]">
              Admin · {config.name}
            </h1>
            <p className="text-xs text-[#7c4d62]">
              Đang đăng nhập: <span className="font-semibold">{adminUsername}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToMain}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#d95b8c]/28 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#4a2434] hover:bg-[#ffe6ef] transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#d95b8c]" />
              <span>Xem thiệp</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#d95b8c]/28 bg-[#fff0f6] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#b83f6f] hover:bg-[#ffe6ef] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-6">
        {/* Clean Navigation Tabs */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-[#d95b8c]/22 bg-white/95 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab('invite')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'invite'
                  ? 'bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] text-white'
                  : 'text-[#6f4658] hover:text-[#4a2434]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Mời bạn bè ({guests.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'schedule'
                  ? 'bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] text-white'
                  : 'text-[#6f4658] hover:text-[#4a2434]'
              }`}
            >
              <CalendarClock className="w-4 h-4" />
              <span>Thời gian &amp; Địa điểm</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guestbook')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                activeTab === 'guestbook'
                  ? 'bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] text-white'
                  : 'text-[#6f4658] hover:text-[#4a2434]'
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>Lưu bút ({entries.length})</span>
            </button>
          </div>

          <p className="text-xs text-[#7c4d62]">
            Link mời tự đính kèm tên bạn bè, ngày giờ và địa điểm hiện tại.
          </p>
        </div>

        {/* TAB 1: INVITE FRIENDS */}
        {activeTab === 'invite' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Create Personalized Invites */}
            <section className="lg:col-span-5 rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-lg font-bold text-[#b83f6f]">
                  Tạo thiệp mời riêng
                </h2>
                <div className="inline-flex rounded-lg bg-[#fff1f6] p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setInviteMode('single')}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      inviteMode === 'single'
                        ? 'bg-white text-[#b83f6f] shadow-xs'
                        : 'text-[#7c4d62]'
                    }`}
                  >
                    Từng người
                  </button>
                  <button
                    type="button"
                    onClick={() => setInviteMode('bulk')}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      inviteMode === 'bulk'
                        ? 'bg-white text-[#b83f6f] shadow-xs'
                        : 'text-[#7c4d62]'
                    }`}
                  >
                    Nhiều người
                  </button>
                </div>
              </div>

              {inviteMode === 'single' ? (
                <form onSubmit={handleCreateSingleInvite} className="space-y-4">
                  <div>
                    <label
                      htmlFor="invite-name"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Tên người được mời *
                    </label>
                    <input
                      id="invite-name"
                      type="text"
                      value={singleName}
                      onChange={(e) => setSingleName(e.target.value)}
                      placeholder="VD: Minh Anh, Gia Huy..."
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="invite-slot"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Khung giờ mời bạn này
                    </label>
                    <select
                      id="invite-slot"
                      value={singleSlot}
                      onChange={(e) => setSingleSlot(e.target.value)}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    >
                      <option value="">
                        Tất cả khung giờ ({config.timeSlots})
                      </option>
                      {config.slots.map((slot) => (
                        <option key={slot} value={slot}>
                          Chỉ mời khung: {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="invite-note"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Lời nhắn riêng (Không bắt buộc)
                    </label>
                    <input
                      id="invite-note"
                      type="text"
                      value={singleNote}
                      onChange={(e) => setSingleNote(e.target.value)}
                      placeholder="VD: Tới chụp ảnh với tớ nhé!"
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:brightness-105 transition-all cursor-pointer"
                  >
                    Tạo &amp; Copy link mời
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCreateBulkInvites} className="space-y-4">
                  <div>
                    <label
                      htmlFor="bulk-names"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Danh sách tên bạn bè (mỗi dòng 1 tên)
                    </label>
                    <textarea
                      id="bulk-names"
                      rows={5}
                      value={bulkNames}
                      onChange={(e) => setBulkNames(e.target.value)}
                      placeholder={'Minh Anh\nKhánh Linh\nĐức Anh'}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bulk-slot"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Khung giờ áp dụng
                    </label>
                    <select
                      id="bulk-slot"
                      value={bulkSlot}
                      onChange={(e) => setBulkSlot(e.target.value)}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    >
                      <option value="">
                        Tất cả khung giờ ({config.timeSlots})
                      </option>
                      {config.slots.map((slot) => (
                        <option key={slot} value={slot}>
                          Chỉ mời khung: {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:brightness-105 transition-all cursor-pointer"
                  >
                    Tạo danh sách link mời
                  </button>
                </form>
              )}

              {/* Quick Summary of Current Active Event Settings */}
              <div className="mt-6 border-t border-dashed border-[#d95b8c]/25 pt-4 text-xs text-[#7c4d62] space-y-1">
                <p>
                  <strong className="text-[#4a2434]">Ngày chụp:</strong>{' '}
                  <span className="tabular-nums">
                    {currentDate} · {currentTime}
                  </span>
                </p>
                <p>
                  <strong className="text-[#4a2434]">Khung giờ:</strong>{' '}
                  {config.timeSlots}
                </p>
                <p>
                  <strong className="text-[#4a2434]">Địa điểm:</strong>{' '}
                  {config.place}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="mt-1 inline-block font-semibold text-[#b83f6f] hover:underline cursor-pointer"
                >
                  Đổi thời gian / địa điểm →
                </button>
              </div>
            </section>

            {/* Right: Invited Guests List */}
            <section className="lg:col-span-7 rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#d95b8c]" />
                  <h2 className="text-lg font-bold text-[#b83f6f]">
                    Danh sách đã tạo lời mời ({guests.length})
                  </h2>
                </div>

                {guests.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyAllLinks}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#d95b8c]/25 bg-[#fff7fa] px-3.5 py-1.5 text-xs font-semibold text-[#b83f6f] hover:bg-[#ffe6ef] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy tất cả link</span>
                  </button>
                )}
              </div>

              {guests.length > 3 && (
                <div className="mb-4">
                  <input
                    type="search"
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    placeholder="Tìm tên bạn bè..."
                    className="w-full rounded-[12px] border border-[#d95b8c]/22 bg-[#fff9fb] px-3.5 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                </div>
              )}

              {filteredGuests.length === 0 ? (
                <div className="rounded-[18px] border border-dashed border-[#d95b8c]/28 bg-[#fff9fb] py-10 px-4 text-center">
                  <p className="text-sm font-semibold text-[#4a2434]">
                    Chưa có ai trong danh sách mời
                  </p>
                  <p className="mt-1 text-xs text-[#7c4d62]">
                    Nhập tên bạn bè ở khung bên trái để tạo link thiệp mời chỉ hiển thị tên người đó.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#d95b8c]/14">
                  {filteredGuests.map((guest) => (
                    <li
                      key={guest.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-bold text-[#4a2434]">
                          {guest.guestName}
                        </p>
                        <p className="mt-0.5 text-xs text-[#7c4d62] tabular-nums">
                          <span>{guest.customSlot || config.timeSlots}</span>
                          {guest.note && (
                            <>
                              <span className="mx-1.5">·</span>
                              <span className="italic">“{guest.note}”</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyGuestLink(guest)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#ffe6ef] px-3.5 py-1.5 text-xs font-bold text-[#b83f6f] hover:bg-[#ffd6e6] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {copiedGuestId === guest.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiedGuestId === guest.id
                              ? 'Đã copy'
                              : 'Copy link'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onPreviewGuest(guest)}
                          title={`Mở xem thiệp của ${guest.guestName}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#d95b8c]/22 bg-white px-3 py-1.5 text-xs font-semibold text-[#4a2434] hover:bg-[#fff7fa] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#d95b8c]" />
                          <span>Xem</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteGuest(guest.id)}
                          aria-label={`Xóa ${guest.guestName}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#7c4d62] hover:bg-[#fff1f6] hover:text-[#b83f6f] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: EASY TIME & LOCATION SETUP */}
        {activeTab === 'schedule' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Date + Time Slots */}
            <section className="lg:col-span-6 space-y-6">
              <div className="rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
                <h2 className="text-lg font-bold text-[#b83f6f] mb-4">
                  Ngày &amp; giờ đếm ngược
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="admin-date"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Ngày chụp kỷ yếu
                    </label>
                    <input
                      id="admin-date"
                      type="date"
                      value={currentDate}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        commitConfig({
                          eventDateISO: `${e.target.value}T${currentTime}`,
                        });
                      }}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] tabular-nums focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-time"
                      className="mb-1.5 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Giờ bắt đầu
                    </label>
                    <input
                      id="admin-time"
                      type="time"
                      value={currentTime}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        commitConfig({
                          eventDateISO: `${currentDate}T${e.target.value}`,
                        });
                      }}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2.5 text-sm text-[#4a2434] tabular-nums focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      commitConfig({
                        eventDateISO: `${getDateAfterDays(3)}T${currentTime}`,
                      });
                      onNotify('Đã đặt ngày chụp sau 3 ngày nữa.');
                    }}
                    className="rounded-lg border border-[#d95b8c]/22 bg-[#fff7fa] px-3 py-1.5 text-xs font-semibold text-[#4a2434] hover:bg-[#ffe6ef] cursor-pointer"
                  >
                    +3 ngày nữa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitConfig({
                        eventDateISO: `${getDateAfterDays(7)}T${currentTime}`,
                      });
                      onNotify('Đã đặt ngày chụp sau 7 ngày nữa.');
                    }}
                    className="rounded-lg border border-[#d95b8c]/22 bg-[#fff7fa] px-3 py-1.5 text-xs font-semibold text-[#4a2434] hover:bg-[#ffe6ef] cursor-pointer"
                  >
                    +7 ngày nữa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitConfig({
                        eventDateISO: `${getNextSundayDate()}T09:00`,
                      });
                      onNotify('Đã đặt vào Chủ nhật tới lúc 09:00.');
                    }}
                    className="rounded-lg border border-[#d95b8c]/22 bg-[#fff7fa] px-3 py-1.5 text-xs font-semibold text-[#4a2434] hover:bg-[#ffe6ef] cursor-pointer"
                  >
                    Chủ nhật tới · 09:00
                  </button>
                </div>
              </div>

              {/* Easy Time Slots Manager */}
              <div className="rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
                <h2 className="text-lg font-bold text-[#b83f6f] mb-1">
                  Khung giờ chụp ảnh
                </h2>
                <p className="text-xs text-[#7c4d62] mb-4">
                  Bấm chọn nhanh hoặc thêm khung giờ mới để bạn bè chọn khi xác nhận.
                </p>

                {/* Active Slots */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {config.slots.map((slot) => (
                    <span
                      key={slot}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#ffe6ef] border border-[#d95b8c]/30 px-3.5 py-1.5 text-xs font-bold text-[#b83f6f] tabular-nums"
                    >
                      <span>{slot}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slot)}
                        aria-label={`Xóa khung giờ ${slot}`}
                        className="rounded-full p-0.5 hover:bg-[#d95b8c]/15 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>

                {/* Add Custom Slot */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <input
                    type="text"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    placeholder="Từ (VD: 14h)"
                    className="w-28 flex-1 rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                  <span className="text-sm font-bold text-[#d95b8c]">—</span>
                  <input
                    type="text"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    placeholder="Đến (VD: 15h30)"
                    className="w-28 flex-1 rounded-[12px] border border-[#d95b8c]/28 bg-white px-3 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSlot}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#b83f6f] px-4 py-2 text-xs font-bold text-white hover:bg-[#9c325c] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm giờ</span>
                  </button>
                </div>

                {/* Preset Quick Picks */}
                <div className="border-t border-dashed border-[#d95b8c]/22 pt-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#7c4d62]">
                    Chọn nhanh khung giờ phổ biến
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_SLOTS.map((preset) => {
                      const active = config.slots.includes(preset);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleTogglePresetSlot(preset)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                            active
                              ? 'border-[#d95b8c] bg-[#ffe6ef] text-[#b83f6f]'
                              : 'border-[#d95b8c]/20 bg-[#fff9fb] text-[#7c4d62] hover:bg-[#ffe6ef]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Right: Locations + Host Info */}
            <section className="lg:col-span-6 space-y-6">
              {/* Multi-Location Manager */}
              <div className="rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-[#d95b8c]" />
                  <h2 className="text-lg font-bold text-[#b83f6f]">
                    Địa điểm chụp ảnh
                  </h2>
                </div>
                <p className="text-xs text-[#7c4d62] mb-4">
                  Chỉnh sửa hoặc thêm nhiều địa điểm chụp, link Google Maps sẽ tự động tạo theo địa chỉ.
                </p>

                <div className="space-y-3 mb-5">
                  {config.locations.map((loc, index) => {
                    const mapLabel = formatLocationLabel(loc);
                    return (
                      <div
                        key={loc.id}
                        className="rounded-[16px] border border-[#d95b8c]/22 bg-[#fff9fb] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-[#d95b8c]">
                            Địa điểm {index + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <a
                              href={buildGoogleMapsUrl(mapLabel)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-[#b83f6f] hover:underline"
                            >
                              Thử Google Maps →
                            </a>
                            {config.locations.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveLocation(loc.id)}
                                aria-label="Xóa địa điểm"
                                className="text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <input
                            type="text"
                            value={loc.name}
                            onChange={(e) =>
                              handleUpdateLocation(
                                loc.id,
                                'name',
                                e.target.value
                              )
                            }
                            placeholder="Tên địa điểm (VD: THPT Quang Trung - Đống Đa)"
                            className="w-full rounded-[10px] border border-[#d95b8c]/22 bg-white px-3 py-2 text-sm font-semibold text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={loc.address}
                            onChange={(e) =>
                              handleUpdateLocation(
                                loc.id,
                                'address',
                                e.target.value
                              )
                            }
                            placeholder="Địa chỉ (VD: 178 đường Láng, Đống Đa, HN)"
                            className="w-full rounded-[10px] border border-[#d95b8c]/22 bg-white px-3 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add New Location Form */}
                <form
                  onSubmit={handleAddLocation}
                  className="border-t border-dashed border-[#d95b8c]/24 pt-4 space-y-2.5"
                >
                  <p className="text-xs font-bold text-[#4a2434]">
                    Thêm địa điểm chụp khác (tùy chọn)
                  </p>
                  <input
                    type="text"
                    value={newLocName}
                    onChange={(e) => setNewLocName(e.target.value)}
                    placeholder="Tên địa điểm mới (VD: Hoàng Thành Thăng Long)"
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newLocAddress}
                    onChange={(e) => setNewLocAddress(e.target.value)}
                    placeholder="Địa chỉ chi tiết (VD: 19C Hoàng Diệu, Ba Đình, HN)"
                    className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#b83f6f] px-4 py-2 text-xs font-bold text-white hover:bg-[#9c325c] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm địa điểm</span>
                  </button>
                </form>
              </div>

              {/* Host Info & Avatar */}
              <div className="rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-lg font-bold text-[#b83f6f]">
                    Thông tin chủ thiệp &amp; Ảnh
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateConfig(DEFAULT_CONFIG);
                      onNotify('Đã khôi phục toàn bộ thông tin mặc định.');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Mặc định</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="host-name"
                      className="mb-1 block text-[13px] font-bold text-[#4a2434]"
                    >
                      Tên chủ thiệp
                    </label>
                    <input
                      id="host-name"
                      type="text"
                      value={config.name}
                      onChange={(e) => commitConfig({ name: e.target.value })}
                      className="w-full rounded-[12px] border border-[#d95b8c]/28 bg-white px-3.5 py-2 text-sm text-[#4a2434] focus:border-[#d95b8c] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-4 pt-1">
                    <img
                      src={config.avatarDataUrl || DEFAULT_IMAGES.portrait}
                      alt="Ảnh đại diện hiện tại"
                      className="h-16 w-14 rounded-full border-2 border-[#f79ec0] object-cover"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-full border border-[#d95b8c]/28 bg-[#fff7fa] px-4 py-2 text-xs font-bold text-[#b83f6f] hover:bg-[#ffe6ef] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải ảnh kỷ yếu</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          className="sr-only"
                        />
                      </label>
                      {config.avatarDataUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            commitConfig({ avatarDataUrl: null });
                            onNotify('Đã dùng lại ảnh mặc định.');
                          }}
                          className="text-xs font-semibold text-[#7c4d62] underline hover:text-[#b83f6f] cursor-pointer"
                        >
                          Dùng ảnh mặc định
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: GUESTBOOK & EXPORT */}
        {activeTab === 'guestbook' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-bold text-[#b83f6f]">
                  Lưu bút đã nhận trên trình duyệt này ({entries.length})
                </h2>
                {isRsvpLocked && (
                  <button
                    type="button"
                    onClick={onUnlockRsvp}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#d95b8c]/25 bg-[#fff7fa] px-3.5 py-1.5 text-xs font-semibold text-[#b83f6f] hover:bg-[#ffe6ef] cursor-pointer"
                  >
                    <LockOpen className="w-3.5 h-3.5" />
                    <span>Mở khóa form RSVP để thử</span>
                  </button>
                )}
              </div>

              {entries.length === 0 ? (
                <div className="rounded-[18px] border border-dashed border-[#d95b8c]/25 bg-[#fff9fb] py-10 text-center text-sm text-[#7c4d62]">
                  Chưa có lưu bút nào được gửi trên trình duyệt này.
                </div>
              ) : (
                <div className="space-y-3">
                  {entries.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 rounded-[16px] border border-[#d95b8c]/22 bg-[#fff9fb] p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#4a2434]">
                          {item.name}
                          <span className="mx-2 text-[#d95b8c]">·</span>
                          <span className="font-semibold text-[#b83f6f]">
                            {item.attendance}
                          </span>
                        </p>
                        {item.wish && (
                          <p className="mt-1.5 text-sm italic text-[#4a2434]">
                            “{item.wish}”
                          </p>
                        )}
                        <p className="mt-1 text-xs text-[#7c4d62] tabular-nums">
                          {item.at}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(item.id)}
                        aria-label={`Xóa lưu bút của ${item.name}`}
                        className="p-1.5 text-[#7c4d62] hover:text-[#b83f6f] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-4 rounded-[24px] border border-[#d95b8c]/24 bg-white/95 p-6 shadow-[0_12px_32px_rgba(184,63,111,0.08)]">
              <h2 className="text-lg font-bold text-[#b83f6f] mb-2">
                Xuất file tĩnh
              </h2>
              <p className="text-xs leading-relaxed text-[#7c4d62] mb-4">
                Nếu muốn tải một file <code className="text-[#b83f6f]">index.html</code>{' '}
                độc lập không chứa trang Admin để đăng GitHub Pages, bấm nút bên dưới.
              </p>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void onDownloadFriendHtml()}
                className="w-full inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#f38ab3] to-[#d95b8c] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {isExporting ? 'Đang tạo file...' : 'Tải index.html bản gửi bạn'}
                </span>
              </button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
