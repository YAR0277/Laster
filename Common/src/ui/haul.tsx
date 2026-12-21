// Haul widgets and wording shared by the Customer and Driver apps.
import React from 'react';
import { Linking, View } from 'react-native';

import type { TripStatus } from '../data/Trip';
import { Button, Row, T } from './components';
import { colors } from './theme';

// ---------- Wording ----------
/** The haul life cycle, in order. */
export const HAUL_STEPS: { status: TripStatus; customer: string; driver: string }[] = [
  { status: 'Requested', customer: 'Finding a driver', driver: 'Open offer' },
  { status: 'Accepted', customer: 'Driver on the way', driver: 'Heading to pickup' },
  { status: 'ArrivedAtPickup', customer: 'Driver has arrived', driver: 'At pickup' },
  { status: 'ArrivedAtDestination', customer: 'Arrived at drop-off', driver: 'Arrived at drop-off' },
  { status: 'Completed', customer: 'Delivered', driver: 'Completed' },
];

export const ACTIVE_HAUL_STATUSES: TripStatus[] = ['Requested', 'Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'];

export function haulStepIndex(status: TripStatus) {
  return HAUL_STEPS.findIndex((s) => s.status === status);
}

export function customerStatusLabel(status: TripStatus) {
  if (status === 'Aborted') return 'Cancelled';
  if (status === 'Not submitted') return 'Not requested';
  return HAUL_STEPS.find((s) => s.status === status)?.customer ?? status;
}

export function driverStatusLabel(status: TripStatus) {
  if (status === 'Aborted') return 'Cancelled';
  return HAUL_STEPS.find((s) => s.status === status)?.driver ?? status;
}

/** Badge colors for a haul status: [text, background]. */
export function statusColors(status: TripStatus): [string, string] {
  if (status === 'Completed') return [colors.success, colors.successSoft];
  if (status === 'Aborted' || status === 'Not submitted') return [colors.muted, colors.line];
  if (status === 'Requested') return [colors.warn, colors.warnSoft];
  return [colors.info, colors.infoSoft];
}

/** What fits in a Laster haul (no size or stairs pricing). */
export const WHAT_FITS =
  'Fits in a pickup bed, and you and the driver can lift it together (about 150 lb). The driver can decline at pickup if it doesn\u2019t fit.';

// ---------- Formatting ----------
/** Fares are stored in dollars. */
export function money(dollars: number | string | null | undefined) {
  const n = Number(dollars ?? 0);
  return `$${(Number.isFinite(n) ? n : 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function when(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function timeAgo(iso: string | null | undefined) {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

const US_STATES = new Set([
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'district of columbia',
  'florida', 'georgia', 'hawaii', 'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland',
  'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire',
  'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon', 'pennsylvania',
  'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington',
  'west virginia', 'wisconsin', 'wyoming',
]);

// Shortens a full address to "street or place, town" (same rule as Admin), e.g.
// "609, Beauregard Drive Southeast, Beaureguard Estates, Leesburg, Loudoun County, Virginia, 20175, United States"
// becomes "609 Beauregard Drive Southeast, Leesburg".
export function shortPlace(address: string | null | undefined) {
  if (!address) return '—';
  let parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  parts = parts.filter((p) => {
    const lower = p.toLowerCase().replace(/\s+\d{5}(-\d{4})?$/, '');
    return !(
      /^\d{5}(-\d{4})?$/.test(p) ||
      /^(united states( of america)?|usa|us)$/i.test(p) ||
      /\bcounty$/i.test(p) ||
      US_STATES.has(lower) ||
      /^[A-Z]{2}( \d{5}(-\d{4})?)?$/.test(p)
    );
  });
  if (parts.length > 1 && /^\d+[A-Za-z]?$/.test(parts[0]!)) {
    parts = [`${parts[0]} ${parts[1]}`, ...parts.slice(2)];
  }
  if (parts.length === 0) return address;
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]}, ${parts[parts.length - 1]}`;
}

export function routeLabel(from: string | null | undefined, to: string | null | undefined) {
  return `${shortPlace(from)} → ${shortPlace(to)}`;
}

// ---------- Widgets ----------
/** Vertical progress steps for a haul. */
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <View>
      {steps.map((label, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <Row key={label} gap={12} style={{ alignItems: 'flex-start' }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  marginTop: 2,
                  backgroundColor: done || on ? colors.brand : colors.card,
                  borderWidth: 2,
                  borderColor: done || on ? colors.brand : colors.line,
                }}
              />
              {i < steps.length - 1 ? (
                <View style={{ width: 2, height: 22, backgroundColor: done ? colors.brand : colors.line }} />
              ) : null}
            </View>
            <T bold={on} muted={!on && !done}>{label}</T>
          </Row>
        );
      })}
    </View>
  );
}

/** Call / text buttons for the other person's phone number. */
export function ContactButtons({ phone }: { phone: string | null | undefined }) {
  const digits = (phone ?? '').replace(/[^\d+]/g, '');
  if (!digits) return null;
  return (
    <Row gap={8}>
      <Button small kind="secondary" title="📞 Call" onPress={() => Linking.openURL(`tel:${digits}`)} style={{ flex: 1 }} />
      <Button small kind="secondary" title="✉️ Text" onPress={() => Linking.openURL(`sms:${digits}`)} style={{ flex: 1 }} />
    </Row>
  );
}
