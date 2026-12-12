export interface InvitationConfig {
  name: string;
  subtitle: string;
  letter: string;
  timeSlots: string;
  place: string;
  eventDateISO: string;
  avatarDataUrl: string | null;
}

export interface GuestbookEntry {
  id: string;
  name: string;
  attendance: string;
  wish: string;
  at: string;
}

export const STORAGE_KEYS = {
  GUESTBOOK: 'qtrang_yearbook_guestbook_v1',
  SUBMITTED: 'qtrang_yearbook_submitted_v1',
  SUBMITTED_RECEIPT: 'qtrang_yearbook_submitted_receipt_v1',
  CONFIG: 'qtrang_yearbook_config_v1',
} as const;

export const DEFAULT_IMAGES = {
  portrait: '/src/assets/images/coquette_graduation_keepsake_1797051259866.jpg',
  courtyard: '/src/assets/images/hanoi_school_courtyard_1797051278692.jpg',
  stationery: '/src/assets/images/coquette_stationery_flatlay_1797051260540.jpg',
} as const;

export function getDefaultEventDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(9, 0, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T09:00`;
}

export const DEFAULT_CONFIG: InvitationConfig = {
  name: 'Thiều Quỳnh Trang',
  subtitle: 'Coquette Graduation Invitation',
  letter:
    'Ba năm cấp ba trôi qua nhanh như một cái chớp mắt, để lại biết bao kỷ niệm trong veo dưới sân trường quen thuộc. Trang rất mong được đón bạn tới chung vui, chụp cùng nhau vài tấm ảnh thật xinh để gói ghém trọn vẹn thanh xuân này.',
  timeSlots: '9h-10h30, 11h30-13h30',
  place: 'THPT Quang Trung - Đống Đa (178 đường Láng, Đống Đa, HN)',
  eventDateISO: getDefaultEventDateISO(),
  avatarDataUrl: null,
};

export function parseTimeOptions(timeSlots: string): string[] {
  const parts = timeSlots
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const base = parts.length > 0 ? parts : ['9h-10h30', '11h30-13h30'];
  const unique = Array.from(new Set(base));
  const extras =
    unique.length > 1
      ? ['Cả hai khung giờ', 'Tiếc quá mình bận']
      : ['Tiếc quá mình bận'];
  return [...unique, ...extras];
}

export function buildGoogleMapsUrl(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}
