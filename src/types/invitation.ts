import portraitImage from '../assets/images/coquette_graduation_keepsake_1797051259866.jpg';

export interface LocationItem {
  id: string;
  name: string;
  address: string;
  note?: string;
}

export interface InvitationConfig {
  name: string;
  subtitle: string;
  letter: string;
  timeSlots: string;
  slots: string[];
  place: string;
  locations: LocationItem[];
  eventDateISO: string;
  avatarDataUrl: string | null;
}

export interface InvitedGuest {
  id: string;
  guestName: string;
  customSlot?: string;
  note?: string;
  createdAt: string;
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
  CONFIG: 'qtrang_yearbook_config_v2',
  GUESTS: 'qtrang_yearbook_invited_guests_v1',
} as const;

export const DEFAULT_IMAGES = {
  portrait: portraitImage,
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

export const DEFAULT_LOCATIONS: LocationItem[] = [
  {
    id: 'loc-default-1',
    name: 'THPT Quang Trung - Đống Đa',
    address: '178 đường Láng, Đống Đa, HN',
  },
];

export const DEFAULT_SLOTS: string[] = ['9h-10h30', '11h30-13h30'];

export const DEFAULT_CONFIG: InvitationConfig = {
  name: 'Thiều Quỳnh Trang',
  subtitle: 'Coquette Graduation Invitation',
  letter:
    'Rất mong được đón bạn tới chung vui và chụp cùng Trang những tấm ảnh kỷ yếu thật xinh nhé.',
  timeSlots: DEFAULT_SLOTS.join(', '),
  slots: [...DEFAULT_SLOTS],
  place: 'THPT Quang Trung - Đống Đa (178 đường Láng, Đống Đa, HN)',
  locations: [...DEFAULT_LOCATIONS],
  eventDateISO: getDefaultEventDateISO(),
  avatarDataUrl: null,
};

export function formatLocationLabel(loc: LocationItem): string {
  const name = loc.name.trim();
  const addr = loc.address.trim();
  if (name && addr) return `${name} (${addr})`;
  return name || addr;
}

export function normalizeConfig(
  raw?: Partial<InvitationConfig> | null
): InvitationConfig {
  if (!raw) return DEFAULT_CONFIG;

  const slots =
    Array.isArray(raw.slots) && raw.slots.length > 0
      ? raw.slots.map((s) => s.trim()).filter(Boolean)
      : raw.timeSlots
        ? raw.timeSlots
            .split(/[,;/]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [...DEFAULT_SLOTS];

  const locations =
    Array.isArray(raw.locations) && raw.locations.length > 0
      ? raw.locations
          .map((loc, i) => ({
            id: loc.id || `loc-${i}`,
            name: (loc.name || '').trim(),
            address: (loc.address || '').trim(),
            note: (loc.note || '').trim() || undefined,
          }))
          .filter((l) => l.name || l.address)
      : raw.place
        ? [
            {
              id: 'loc-legacy',
              name: raw.place.trim(),
              address: '',
            },
          ]
        : [...DEFAULT_LOCATIONS];

  const safeSlots = slots.length > 0 ? slots : [...DEFAULT_SLOTS];
  const safeLocations =
    locations.length > 0 ? locations : [...DEFAULT_LOCATIONS];

  return {
    name: (raw.name || DEFAULT_CONFIG.name).trim(),
    subtitle: (raw.subtitle || DEFAULT_CONFIG.subtitle).trim(),
    letter: (raw.letter || DEFAULT_CONFIG.letter).trim(),
    slots: safeSlots,
    timeSlots: safeSlots.join(', '),
    locations: safeLocations,
    place: safeLocations.map(formatLocationLabel).join(' · '),
    eventDateISO: raw.eventDateISO || DEFAULT_CONFIG.eventDateISO,
    avatarDataUrl: raw.avatarDataUrl ?? null,
  };
}

export function parseTimeOptions(timeSlots: string): string[] {
  const parts = timeSlots
    .split(/[,;/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const base = parts.length > 0 ? parts : [...DEFAULT_SLOTS];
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
