// Haul widgets and wording shared by the Customer and Driver apps.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, View } from 'react-native';

import type { TripStatus } from '../data/Trip';
import { Button, Row, T } from './components';
import { shortPlace } from '../utils/address';
import { colors } from './theme';
import { uiLog } from './uiLog';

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

export { formatAddress, shortPlace } from '../utils/address';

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

const contactBtn = { flex: 1, paddingHorizontal: 6 };

/** Chat, and call / text buttons for the other person's phone number. */
export function ContactButtons({ phone, onChat }: { phone: string | null | undefined; onChat?: () => void }) {
  const digits = (phone ?? '').replace(/[^\d+]/g, '');
  if (!digits && !onChat) return null;
  return (
    <Row gap={8}>
      {onChat ? (
        <Button small kind="secondary" title="Chat" icon={<Ionicons name="chatbubble-outline" size={17} color={colors.ink} />} onPress={() => { uiLog.log('Contact: Chat tapped'); onChat(); }} style={contactBtn} />
      ) : null}
      {digits ? (
        <Button small kind="secondary" title="Call" icon={<Ionicons name="call-outline" size={17} color={colors.ink} />} onPress={() => { uiLog.log('Contact: Call tapped'); void Linking.openURL(`tel:${digits}`); }} style={contactBtn} />
      ) : null}
      {digits ? (
        <Button small kind="secondary" title="Text" icon={<Ionicons name="mail-outline" size={17} color={colors.ink} />} onPress={() => { uiLog.log('Contact: Text tapped'); void Linking.openURL(`sms:${digits}`); }} style={contactBtn} />
      ) : null}
    </Row>
  );
}
