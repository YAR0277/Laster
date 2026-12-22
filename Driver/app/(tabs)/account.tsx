// Account (as in the shared design): who you are, your driver status, offer
// radius, vehicle, phone, support, sign out.
import { getAppMessage, MESSAGE_CODES } from '@laster/common';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Choice,
  colors,
  Field,
  H1,
  H2,
  Notice,
  RemoteImage,
  Row,
  Screen,
  T,
} from '@laster/common/ui';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { formatPhoneNumber } from '../../../Common/src/utils/phone';
import { AccountIcon } from '@/components/AccountIcon';
import { useAuth } from '@/data/auth';
import type { Driver } from '@/data/driver';
import { useDriverLocation } from '@/data/driverLocationProvider';
import { useDriver } from '@/data/driverProvider';
import { DEFAULT_TRIP_SEARCH_RADIUS_MILES, getTripSearchRadiusMiles, saveTripSearchRadiusMiles } from '@/data/settings';
import { ACTIVE_DRIVER_STATUSES } from '@/lib/haul';
import { supabase } from '@/lib/supabase';

const RADII = ['5', '10', '15', '25', '35', '50'];

export default function Account() {
  const { driver } = useDriver();
  return driver ? <DriverAccount driver={driver} /> : null;
}

function DriverAccount({ driver }: { driver: Driver }) {
  const { user } = useAuth();
  const { setDriver } = useDriver();
  const { stopLocationTracking } = useDriverLocation();
  const [radius, setRadius] = useState(String(DEFAULT_TRIP_SEARCH_RADIUS_MILES));
  const [phone, setPhone] = useState(formatPhoneNumber(driver.phone ?? ''));
  const [msg, setMsg] = useState<{ kind: 'success' | 'danger'; text: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void getTripSearchRadiusMiles(driver.driverID).then((r) => {
        if (live) setRadius(String(r));
      });
      return () => {
        live = false;
      };
    }, [driver.driverID]),
  );

  const changeRadius = async (r: string) => {
    setRadius(r);
    try {
      await saveTripSearchRadiusMiles(driver.driverID, Number(r));
    } catch {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_SETTINGS_SAVE_ERROR);
      Alert.alert(m.title, m.message);
    }
  };

  const savePhone = async () => {
    setMsg(null);
    if (phone.replace(/\D/g, '').length < 10) return setMsg({ kind: 'danger', text: 'Enter a valid phone number.' });
    const { error } = await supabase.from('drivers').update({ phone: phone.trim() }).eq('driver_id', driver.driverID);
    if (error) return setMsg({ kind: 'danger', text: error.message });
    setDriver({ ...driver, phone: phone.trim() });
    setMsg({ kind: 'success', text: 'Saved' });
  };

  const signOut = async () => {
    await stopLocationTracking();
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert(getAppMessage(MESSAGE_CODES.DRIVER_LOGOUT_ERROR).title, error.message);
    else setDriver(null);
  };

  const deleteAccount = async () => {
    const { data: active, error } = await supabase
      .from('trips')
      .select('trip_id')
      .eq('driver_id', driver.driverID)
      .in('status', ACTIVE_DRIVER_STATUSES)
      .limit(1)
      .maybeSingle();
    if (error) {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CHECK_ERROR, error.message);
      return Alert.alert(m.title, m.message);
    }
    if (active) {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_ACTIVE_TRIP);
      return Alert.alert(m.title, m.message);
    }
    const confirm = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CONFIRMATION);
    Alert.alert(confirm.title, confirm.message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: async () => {
          try {
            // Stop GPS tracking and let pending location writes finish first.
            await stopLocationTracking();
            const { data, error } = await supabase.functions.invoke('api?action=delete_driver');
            if (error || !data?.success) {
              const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
              return Alert.alert(m.title, error?.message ?? data?.error ?? m.message);
            }
            setDriver(null);
            await supabase.auth.signOut();
          } catch (e) {
            const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
            Alert.alert(m.title, e instanceof Error ? e.message : m.message);
          }
        },
      },
    ]);
  };

  const name = `${driver.firstName} ${driver.lastName}`.trim();
  const approved = driver.accountStatus;

  return (
    <Screen>
      <Row gap={14} style={{ marginTop: 8 }}>
        <Avatar name={name} size={64} />
        <View style={{ flex: 1 }}>
          <H1 style={{ fontSize: 24 }}>{name || 'Driver'}</H1>
          <T muted small>{user?.email ?? driver.email}</T>
        </View>
        <AccountIcon />
      </Row>

      <Card style={{ borderWidth: 2, borderColor: approved ? colors.success : colors.warn }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T bold style={{ fontSize: 22, color: approved ? colors.success : colors.warn }}>{approved ? 'Approved driver' : 'In review'}</T>
          <Badge
            text={approved ? 'Approved' : 'Not approved yet'}
            color={approved ? colors.success : colors.warn}
            bg={approved ? colors.successSoft : colors.warnSoft}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Metric label="Rating" value={driver.rating != null ? `★ ${Number(driver.rating).toFixed(2)}` : '—'} />
          <Metric label="Completed" value={String(driver.numberOfTrips ?? 0)} />
          <Metric label="Ratings" value={String(driver.numberOfRatings ?? 0)} />
        </Row>
        {!approved ? (
          <View style={{ gap: 2 }}>
            <Check ok={driver.licenseStatus} label="Driver's license approved" />
            <Check ok={driver.insuranceStatus} label="Insurance approved" />
            <Check ok={driver.payoutStatus} label="Payouts set up (Earnings tab)" />
          </View>
        ) : null}
      </Card>

      <Card>
        <H2>Offer radius</H2>
        <T small muted>Show hauls with pickups within this distance of you.</T>
        <Choice value={radius} onChange={changeRadius} columns={3} options={RADII.map((r) => ({ value: r, label: `${r} mi` }))} />
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H2>Vehicle</H2>
          <Button small kind="ghost" title="Edit" onPress={() => router.push('/vehicle')} />
        </Row>
        <Row gap={12}>
          <RemoteImage uri={driver.truckPhoto} style={{ width: 110, height: 80, borderRadius: 10 }} />
          <View style={{ flex: 1 }}>
            <T bold>
              {driver.year} {driver.make} {driver.model}
            </T>
            <T small muted>
              {driver.licensePlateNumber}
              {driver.licensePlateState ? ` · ${driver.licensePlateState}` : ''}
            </T>
          </View>
        </Row>
      </Card>

      <Card>
        <H2>Phone</H2>
        <Field
          label="Mobile phone"
          value={phone}
          onChangeText={(t) => setPhone(formatPhoneNumber(t))}
          keyboardType="phone-pad"
          hint="Customers see this during a haul."
        />
        {msg ? <Notice kind={msg.kind} text={msg.text} /> : null}
        <Button small kind="secondary" title="Save phone" onPress={savePhone} />
      </Card>

      <Button kind="secondary" title="Contact support" onPress={() => Linking.openURL('https://lasterapp.com')} />
      <Button kind="ghost" title="Sign out" onPress={signOut} />
      <Button kind="ghost" small title="Delete account" onPress={deleteAccount} />
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T small muted>{label}</T>
      <T bold style={{ fontSize: 18 }}>{value}</T>
    </View>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <T small style={{ color: ok ? colors.success : colors.muted }}>
      {ok ? '✓' : '○'} {label}
    </T>
  );
}
