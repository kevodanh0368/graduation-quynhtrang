import {
  DEFAULT_CONFIG,
  InvitationConfig,
  InvitedGuest,
  LocationItem,
  formatLocationLabel,
  normalizeConfig,
} from '../types/invitation';

export interface ResolvedInvitationView {
  guestName: string | null;
  guestNote: string | null;
  isPersonalizedLink: boolean;
  config: InvitationConfig;
}

/**
 * Serializes locations into compact pipe/tilde format for URLs:
 * "Name~Address|Name2~Address2"
 */
function serializeLocations(locations: LocationItem[]): string {
  return locations
    .map((loc) =>
      [loc.name.trim(), loc.address.trim()].filter(Boolean).join(' ~ ')
    )
    .filter(Boolean)
    .join(' | ');
}

function deserializeLocations(raw: string): LocationItem[] {
  return raw
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, idx) => {
      const [name, ...rest] = part.split('~').map((s) => s.trim());
      return {
        id: `url-loc-${idx}`,
        name: name || '',
        address: rest.join(' - '),
      };
    });
}

export function buildGuestInviteUrl(
  config: InvitationConfig,
  guest: Pick<InvitedGuest, 'guestName' | 'customSlot' | 'note'>
): string {
  const url = new URL(window.location.origin + '/');
  url.searchParams.set('to', guest.guestName.trim());

  if (config.name.trim() && config.name.trim() !== DEFAULT_CONFIG.name) {
    url.searchParams.set('host', config.name.trim());
  }

  const activeSlots = guest.customSlot?.trim()
    ? [guest.customSlot.trim()]
    : config.slots;
  if (activeSlots.length > 0) {
    url.searchParams.set('t', activeSlots.join(', '));
  }

  if (config.eventDateISO) {
    url.searchParams.set('d', config.eventDateISO);
  }

  const locString = serializeLocations(config.locations);
  if (locString) {
    url.searchParams.set('p', locString);
  }

  if (guest.note?.trim()) {
    url.searchParams.set('m', guest.note.trim());
  }

  return url.toString();
}

export function resolveInvitationFromUrl(
  storedConfig: InvitationConfig,
  search: string
): ResolvedInvitationView {
  const params = new URLSearchParams(search);
  const guestName = params.get('to')?.trim() || null;
  const hostParam = params.get('host')?.trim();
  const timeParam = params.get('t')?.trim();
  const dateParam = params.get('d')?.trim();
  const placeParam = params.get('p')?.trim();
  const noteParam = params.get('m')?.trim() || null;

  const isPersonalizedLink = Boolean(
    guestName || params.get('view') === 'friend' || window.location.hash === '#friend'
  );

  const mergedLocations = placeParam
    ? deserializeLocations(placeParam)
    : storedConfig.locations;

  const mergedSlots = timeParam
    ? timeParam
        .split(/[,;/]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : storedConfig.slots;

  const resolvedConfig = normalizeConfig({
    ...storedConfig,
    name: hostParam || storedConfig.name,
    slots: mergedSlots,
    timeSlots: mergedSlots.join(', '),
    locations: mergedLocations,
    place: mergedLocations.map(formatLocationLabel).join(' · '),
    eventDateISO: dateParam || storedConfig.eventDateISO,
  });

  return {
    guestName,
    guestNote: noteParam,
    isPersonalizedLink,
    config: resolvedConfig,
  };
}
