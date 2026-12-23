// Earnings: what is ready to pay out, payout setup (Stripe recipient account),
// Instant Payout with its fee shown first, the 2-week schedule, then payouts
// and hauls as two separate lists.
import { getAppMessage, MESSAGE_CODES } from '@laster/common';
import {
  Badge,
  Button,
  Card,
  colors,
  Empty,
  H2,
  money,
  Notice,
  Row,
  Screen,
  T,
  when,
} from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, Text, View } from 'react-native';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

import { useDriver } from '@/data/driverProvider';
import { useTrip } from '@/data/trip';
import { callApi } from '@/lib/api';
import { logDriverEvent } from '@/lib/logging';
import { supabase } from '@/lib/supabase';

/** Instant payouts cost 1% (charged by the payout provider); standard payouts are free. */
const INSTANT_FEE_PERCENT = 1;
/** Where the payout setup page sends the driver back to (see driver-payout-onboarding-callback). */
const PAYOUT_RETURN_URL = 'lasterdriver://earnings';

type Transfer = { transfer_id: string; trip_id: string; code: string; transfer_amount: number; transferred_at: string | null };
type Period = { payout_period_id: string; period_start: string; period_end: string; scheduled_payout_date: string };
type Payout = {
  payout_id: string;
  payout_amount: number;
  fees: number;
  net_payout: number;
  payout_type: 'standard' | 'instant';
  payout_status: string;
  created_at: string;
  paid_at: string | null;
};
type PayoutSetup = 'checking' | 'required' | 'ready' | 'restricted' | 'error';

const instantFee = (amount: number) => Math.round(amount * INSTANT_FEE_PERCENT) / 100;
const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export default function Earnings() {
  const { driver } = useDriver();
  const { trips } = useTrip();
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [periods, setPeriods] = useState<Period[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [setup, setSetup] = useState<PayoutSetup>('checking');
  const [setupBusy, setSetupBusy] = useState(false);
  const [payingID, setPayingID] = useState<string | null>(null);
  const [pendingKeys, setPendingKeys] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!driver) return;
    try {
      const [t, p, o] = await Promise.all([
        supabase
          .from('transfers')
          .select('transfer_id, trip_id, transfer_amount, transferred_at')
          .eq('driver_id', driver.driverID)
          .eq('transfer_status', 'transferred')
          .is('payout_id', null)
          .order('transferred_at', { ascending: false }),
        supabase.from('payout_periods').select('payout_period_id, period_start, period_end, scheduled_payout_date').order('period_start'),
        supabase
          .from('payouts')
          .select('payout_id, payout_amount, fees, net_payout, payout_type, payout_status, created_at, paid_at')
          .eq('driver_id', driver.driverID)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      if (t.error) throw t.error;
      if (p.error) throw p.error;
      if (o.error) throw o.error;
      const ids = [...new Set((t.data ?? []).map((r) => r.trip_id))];
      let codes: Record<string, string> = {};
      if (ids.length) {
        const { data } = await supabase.from('trips').select('trip_id, code').in('trip_id', ids);
        codes = Object.fromEntries((data ?? []).map((r) => [r.trip_id, r.code ?? '']));
      }
      setTransfers((t.data ?? []).map((r) => ({ ...r, code: codes[r.trip_id] ?? '', transfer_amount: Number(r.transfer_amount) })));
      setPeriods(p.data ?? []);
      setPayouts(
        (o.data ?? []).map((r) => ({ ...r, payout_amount: Number(r.payout_amount), fees: Number(r.fees), net_payout: Number(r.net_payout) })),
      );
      setError(null);
    } catch {
      setError(getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_LOAD_ERROR).message);
    }
  }, [driver]);

  const checkSetup = useCallback(async () => {
    if (!driver) return;
    try {
      const data = await callApi<{ status?: string; error?: string }>('driver_verify_payout');
      const map: Record<string, PayoutSetup> = { ready: 'ready', onboarding_required: 'required', restricted: 'restricted' };
      setSetup(map[data?.status ?? ''] ?? 'error');
    } catch {
      setSetup('error');
    }
  }, [driver]);

  useFocusEffect(
    useCallback(() => {
      void load();
      void checkSetup();
    }, [load, checkSetup]),
  );

  const setUpPayouts = async () => {
    setSetupBusy(true);
    setError(null);
    try {
      const { url } = await callApi<{ url: string }>('driver_payout_onboarding');
      if (!url) throw new Error('The payout setup link could not be created.');
      // Stripe returns to our callback, which redirects to PAYOUT_RETURN_URL; the
      // auth session sees that and closes the browser, bringing the driver back here.
      await WebBrowser.openAuthSessionAsync(url, PAYOUT_RETURN_URL);
      await checkSetup();
    } catch (e) {
      setError(e instanceof Error ? e.message : getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_SETUP_ERROR).message);
    } finally {
      setSetupBusy(false);
    }
  };

  const instantPayout = (t: Transfer) => {
    const fee = instantFee(t.transfer_amount);
    const confirm = getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_CONFIRM_INSTANT);
    Alert.alert(
      'Instant payout',
      `Haul ${t.code || ''}\n\nEarned: ${money(t.transfer_amount)}\nInstant payout fee (${INSTANT_FEE_PERCENT}%): ${money(fee)}\nYou receive: ${money(
        t.transfer_amount - fee,
      )}\n\n${confirm.message}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Accept fee and pay ${money(t.transfer_amount - fee)}`,
          onPress: async () => {
            const idempotencyKey = pendingKeys[t.transfer_id] ?? uuidv4();
            setPendingKeys((k) => ({ ...k, [t.transfer_id]: idempotencyKey }));
            setPayingID(t.transfer_id);
            try {
              await callApi('driver_payout', { payoutType: 'instant', idempotencyKey, transferIds: [t.transfer_id] });
              logDriverEvent('info', 'instant_payout');
              setPendingKeys((k) => {
                const next = { ...k };
                delete next[t.transfer_id];
                return next;
              });
              const m = getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_REQUESTED);
              Alert.alert(m.title, m.message);
              await load();
            } catch (e) {
              logDriverEvent('error', 'instant_payout');
              const m = getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_REQUEST_ERROR);
              Alert.alert(m.title, e instanceof Error ? e.message : m.message);
            } finally {
              setPayingID(null);
            }
          },
        },
      ],
    );
  };

  if (!driver) return null;

  const ready = transfers.reduce((sum, t) => sum + t.transfer_amount, 0);
  const paidOut = payouts.filter((p) => p.payout_status === 'paid').reduce((sum, p) => sum + p.net_payout, 0);
  const today = new Date().toISOString().slice(0, 10);
  const nextPeriod = periods.find((p) => p.scheduled_payout_date >= today);
  const history = trips
    .filter((t) => t.driverID === driver.driverID && (t.status === 'Completed' || t.status === 'Aborted'))
    .sort((a, b) => new Date(b.completedAt ?? b.requestedAt).getTime() - new Date(a.completedAt ?? a.requestedAt).getTime());

  return (
    <Screen
      edges={[]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([load(), checkSetup()]);
            setRefreshing(false);
          }}
        />
      }
    >

      <Card style={{ backgroundColor: colors.charcoal }}>
        <Text style={{ color: '#9CA3AF', fontWeight: '700' }}>READY TO PAY OUT</Text>
        <Text style={{ color: '#fff', fontSize: 40, fontWeight: '900' }}>{money(ready)}</Text>
        <Row style={{ justifyContent: 'space-between' }}>
          <Stat label="Hauls" value={String(history.filter((h) => h.status === 'Completed').length)} />
          <Stat label="Paid out" value={money(paidOut)} />
          <Stat label="Next payout" value={nextPeriod ? day(nextPeriod.scheduled_payout_date) : '—'} />
        </Row>
      </Card>

      <Card>
        <H2>Payouts</H2>
        {setup === 'checking' ? <T muted>Checking your payout account…</T> : null}
        {setup === 'ready' ? (
          <>
            <Badge text="Payouts are set up" color={colors.success} bg={colors.successSoft} />
            <T muted>
              Laster pays your earnings to your bank every 2 weeks at no cost
              {nextPeriod ? `; the next payout is ${day(nextPeriod.scheduled_payout_date)}` : ''}. Need it sooner? Use Instant payout
              below.
            </T>
            <Button small kind="ghost" title="Update bank details" onPress={setUpPayouts} loading={setupBusy} />
          </>
        ) : null}
        {setup === 'required' || setup === 'restricted' || setup === 'error' ? (
          <>
            <T muted>
              {setup === 'restricted'
                ? 'Stripe needs a few more details before it can pay you.'
                : 'Connect your bank account through Stripe so Laster can pay you. It takes about 5 minutes; you only need your personal details and bank account, no business or website.'}
            </T>
            <Button title={setup === 'restricted' ? 'Finish payout setup' : 'Set up payouts'} onPress={setUpPayouts} loading={setupBusy} />
          </>
        ) : null}
        {error ? <Notice kind="danger" text={error} /> : null}
      </Card>

      <View style={{ gap: 8 }}>
        <H2>Ready to pay out</H2>
        <T small muted>
          Paid automatically on the next payout date. Instant payout sends it now for a {INSTANT_FEE_PERCENT}% fee.
        </T>
        {transfers.length === 0 ? <Empty title="Nothing waiting" sub="Earnings from completed hauls show up here." /> : null}
        {transfers.map((t) => (
          <Card key={t.transfer_id} style={{ paddingVertical: 12, gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold numberOfLines={1} style={{ flex: 1 }}>Haul {t.code || '—'}</T>
              <T bold>{money(t.transfer_amount)}</T>
            </Row>
            {t.transferred_at ? <T small muted>{when(t.transferred_at)}</T> : null}
            <Button
              small
              kind="secondary"
              title={`Instant payout ${money(t.transfer_amount - instantFee(t.transfer_amount))}`}
              onPress={() => instantPayout(t)}
              loading={payingID === t.transfer_id}
              disabled={payingID !== null || setup !== 'ready'}
            />
          </Card>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <H2>Payouts</H2>
        <T small muted>Money sent to your bank.</T>
        {payouts.length === 0 ? <Empty title="No payouts yet" sub="Each payout to your bank shows up here." /> : null}
        {payouts.map((p) => (
          <Card key={p.payout_id} style={{ paddingVertical: 12, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T bold numberOfLines={1} style={{ flex: 1 }}>{p.payout_type === 'instant' ? 'Instant payout' : 'Payout'}</T>
              <T bold>{money(p.net_payout)}</T>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <T small muted numberOfLines={1} style={{ flex: 1 }}>
                {when(p.paid_at ?? p.created_at)}
                {p.fees ? ` · fee ${money(p.fees)}` : ''}
              </T>
              <Badge
                text={p.payout_status === 'paid' ? 'Paid' : p.payout_status === 'failed' ? 'Failed' : 'On the way'}
                color={p.payout_status === 'paid' ? colors.success : p.payout_status === 'failed' ? colors.danger : colors.warn}
                bg={p.payout_status === 'paid' ? colors.successSoft : p.payout_status === 'failed' ? colors.dangerSoft : colors.warnSoft}
              />
            </Row>
          </Card>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <H2>Hauls</H2>
        <T small muted>What each haul earned.</T>
        {history.length === 0 ? <Empty title="No hauls yet" sub="Completed hauls show up here." /> : null}
        {history.map((h) => (
          <Pressable key={h.tripID} onPress={() => router.push(`/haul/${h.tripID}`)}>
            <Card style={{ paddingVertical: 12, gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T bold numberOfLines={1} style={{ flex: 1 }}>
                  {h.cargo || 'Haul'}
                </T>
                <T bold>{h.status === 'Completed' ? money(h.payout) : '—'}</T>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T small muted numberOfLines={1} style={{ flex: 1 }}>
                  {h.code ? `#${h.code} · ` : ''}
                  {when(h.completedAt ?? h.requestedAt)}
                </T>
                <Badge
                  text={h.status === 'Completed' ? 'Completed' : 'Cancelled'}
                  color={h.status === 'Completed' ? colors.success : colors.muted}
                  bg={h.status === 'Completed' ? colors.successSoft : colors.line}
                />
              </Row>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={{ color: '#9CA3AF', fontSize: 12 }}>{label}</Text>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{value}</Text>
    </View>
  );
}
