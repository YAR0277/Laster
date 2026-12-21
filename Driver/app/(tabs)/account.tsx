// Account: log in or open an account (email code), then the driver's details,
// truck, license, insurance, offer radius, about, log out and delete account.
import { getAppMessage, MESSAGE_CODES, useAccountAction } from '@laster/common';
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
  PhotoBox,
  type PickedPhoto,
  Row,
  Screen,
  T,
  Toggle,
} from '@laster/common/ui';
import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

import { formatPhoneNumber } from '../../../Common/src/utils/phone';
import { useAuth } from '@/data/auth';
import type { Driver } from '@/data/driver';
import { useDriverLocation } from '@/data/driverLocationProvider';
import { useDriver } from '@/data/driverProvider';
import { DEFAULT_TRIP_SEARCH_RADIUS_MILES, getTripSearchRadiusMiles, saveTripSearchRadiusMiles } from '@/data/settings';
import { ACTIVE_DRIVER_STATUSES } from '@/lib/haul';
import { supabase } from '@/lib/supabase';

const RADII = ['5', '10', '15', '25', '35', '50'];

type Form = {
  firstName: string;
  lastName: string;
  phone: string;
  make: string;
  model: string;
  year: string;
  licensePlateNumber: string;
  licensePlateState: string;
  vinNumber: string;
  licenseNumber: string;
  licenseState: string;
  dateOfBirth: string;
  licenseExpirationDate: string;
  insuranceCompany: string;
  insurancePolicy: string;
  insuranceExpirationDate: string;
};

const EMPTY_FORM: Form = {
  firstName: '',
  lastName: '',
  phone: '',
  make: '',
  model: '',
  year: '',
  licensePlateNumber: '',
  licensePlateState: '',
  vinNumber: '',
  licenseNumber: '',
  licenseState: '',
  dateOfBirth: '',
  licenseExpirationDate: '',
  insuranceCompany: '',
  insurancePolicy: '',
  insuranceExpirationDate: '',
};

const formFrom = (d: Driver): Form => ({
  firstName: d.firstName,
  lastName: d.lastName,
  phone: formatPhoneNumber(d.phone),
  make: d.make,
  model: d.model,
  year: d.year,
  licensePlateNumber: d.licensePlateNumber,
  licensePlateState: d.licensePlateState,
  vinNumber: d.vinNumber,
  licenseNumber: d.licenseNumber,
  licenseState: d.licenseState,
  dateOfBirth: d.dateOfBirth,
  licenseExpirationDate: d.licenseExpirationDate,
  insuranceCompany: d.insuranceCompany,
  insurancePolicy: d.insurancePolicy,
  insuranceExpirationDate: d.insuranceExpirationDate,
});

/** Maps a drivers row to the app's Driver. */
function mapDriverRow(r: Record<string, any>): Driver {
  return {
    driverID: r.driver_id,
    firstName: r.first_name,
    lastName: r.last_name,
    phone: r.phone,
    email: r.email,
    make: r.make,
    model: r.model,
    year: r.year,
    licensePlateNumber: r.license_plate_number,
    licensePlateState: r.license_plate_state,
    vinNumber: r.vin_number,
    truckPhoto: r.truck_photo,
    licenseExpirationDate: r.license_expiration_date,
    licenseNumber: r.license_number,
    licenseState: r.license_state,
    dateOfBirth: r.date_of_birth,
    insurancePolicy: r.insurance_policy,
    insuranceCompany: r.insurance_company,
    insuranceExpirationDate: r.insurance_expiration_date,
    insuranceCardPath: r.insurance_card_path,
    rating: r.rating,
    numberOfRatings: r.number_of_ratings,
    numberOfTrips: r.number_of_trips,
    licenseStatus: r.license_status,
    insuranceStatus: r.insurance_status,
    payoutStatus: r.payout_status,
    accountStatus: r.account_status,
    certificationAccepted: r.certification_accepted ?? false,
  };
}

async function uploadTruckPhoto(photo: PickedPhoto): Promise<string> {
  const bytes = await new File(photo.uri).arrayBuffer();
  const fileName = `${uuidv4()}.jpg`;
  const { error } = await supabase.storage.from('truck-photos').upload(fileName, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return supabase.storage.from('truck-photos').getPublicUrl(fileName).data.publicUrl;
}

export default function Account() {
  const { user } = useAuth();
  const { driver } = useDriver();
  const signedIn = user !== null && driver !== null;
  return signedIn ? <SignedIn driver={driver} email={user.email ?? driver.email} /> : <SignedOut />;
}

// ---------- Signed out: log in or open an account ----------
function SignedOut() {
  const { setDriver } = useDriver();
  const { accountAction, setAccountAction } = useAccountAction();
  const [mode, setMode] = useState<'login' | 'open'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [truckPhoto, setTruckPhoto] = useState<PickedPhoto | null>(null);
  const [certified, setCertified] = useState(false);
  const [awaitingCode, setAwaitingCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const login = async () => {
    if (!email || !password) {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_MISSING_INFORMATION);
      Alert.alert(m.title, m.message);
      return;
    }
    setAccountAction('login');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        Alert.alert(getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_ERROR).title, error.message);
        return;
      }
      setPassword('');
    } catch {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_UNEXPECTED_ERROR);
      Alert.alert(m.title, m.message);
    } finally {
      setAccountAction(null);
    }
  };

  const openAccount = async () => {
    if (!email || !password) {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_MISSING_INFORMATION);
      Alert.alert(m.title, m.message);
      return;
    }
    if (password.length < 6) {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_INVALID_PASSWORD);
      Alert.alert(m.title, m.message);
      return;
    }
    if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) {
      Alert.alert('Your details', 'Enter your first name, last name and phone number.');
      return;
    }
    if (!certified) {
      Alert.alert('Certification', 'Please confirm that your information is correct.');
      return;
    }
    setAccountAction('open');
    try {
      const { error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) {
        Alert.alert(getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_CREATION_ERROR).title, error.message);
        return;
      }
      setPassword('');
      setAwaitingCode(email.trim());
    } finally {
      setAccountAction(null);
    }
  };

  const verifyCode = async () => {
    if (!awaitingCode) return;
    if (!code.trim()) {
      Alert.alert('Verification code', 'Enter the code from your email.');
      return;
    }
    setAccountAction('verify');
    try {
      const { data, error } = await supabase.auth.verifyOtp({ email: awaitingCode, token: code.trim(), type: 'email' });
      if (error) throw error;
      const authUser = data.user;
      if (!authUser?.email) throw new Error('Your account could not be set up. Please contact Laster support.');

      const { data: existing, error: lookupError } = await supabase.from('drivers').select('*').eq('driver_id', authUser.id).maybeSingle();
      if (lookupError) throw lookupError;
      let row = existing;
      if (!row) {
        const { data: created, error: insertError } = await supabase
          .from('drivers')
          .insert({
            driver_id: authUser.id,
            first_name: form.firstName.trim(),
            last_name: form.lastName.trim(),
            phone: form.phone.trim(),
            email: authUser.email,
            make: form.make.trim(),
            model: form.model.trim(),
            year: form.year.trim(),
            vin_number: form.vinNumber.trim().toUpperCase(),
            truck_photo: '',
            license_plate_number: form.licensePlateNumber.trim().toUpperCase(),
            license_plate_state: form.licensePlateState.trim().toUpperCase(),
            license_number: '',
            license_state: '',
            license_expiration_date: '',
            date_of_birth: '',
            insurance_policy: '',
            insurance_company: '',
            insurance_expiration_date: '',
            rating: null,
            number_of_ratings: 0,
            number_of_trips: 0,
            license_status: false,
            insurance_status: false,
            payout_status: false,
            account_status: false,
            certification_accepted: certified,
          })
          .select()
          .single();
        if (insertError) throw insertError;
        row = created;
        if (truckPhoto) {
          try {
            const url = await uploadTruckPhoto(truckPhoto);
            const { data: updated } = await supabase.from('drivers').update({ truck_photo: url }).eq('driver_id', authUser.id).select().single();
            if (updated) row = updated;
          } catch {
            // The driver can add the truck photo on the Account tab.
          }
        }
      }
      setDriver(mapDriverRow(row));
      setCode('');
      setAwaitingCode(null);
      Alert.alert('Email verified', 'Your Laster Driver account is open. Add your license and insurance, then set up payouts.');
    } catch (e) {
      Alert.alert('Email verification failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setAccountAction(null);
    }
  };

  const resend = async () => {
    if (!awaitingCode) return;
    setInfo(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: awaitingCode });
    setInfo(error ? error.message : 'A new code is on its way. Check your inbox and spam folder.');
  };

  if (awaitingCode) {
    return (
      <Screen>
        <H1 style={{ marginTop: 8 }}>Check your email</H1>
        <Card>
          <T>Enter the code we sent to {awaitingCode}.</T>
          <Field label="Verification code" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoCapitalize="none" />
          <Button title="Verify email" onPress={verifyCode} loading={accountAction === 'verify'} />
          <Button kind="secondary" title="Send a new code" onPress={resend} />
          {info ? <Notice kind="info" text={info} /> : null}
          <Button kind="ghost" title="Back" onPress={() => setAwaitingCode(null)} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <H1 style={{ marginTop: 8 }}>Account</H1>
      <Choice
        value={mode}
        onChange={setMode}
        options={[
          { value: 'login', label: 'Log in' },
          { value: 'open', label: 'Open account' },
        ]}
      />
      <Card>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
        {mode === 'login' ? <Button title="Log in" onPress={login} loading={accountAction === 'login'} /> : null}
      </Card>

      {mode === 'open' ? (
        <>
          <Card>
            <H2>Your details</H2>
            <Field label="First name" value={form.firstName} onChangeText={set('firstName')} />
            <Field label="Last name" value={form.lastName} onChangeText={set('lastName')} />
            <Field label="Mobile phone" value={form.phone} onChangeText={(v) => set('phone')(formatPhoneNumber(v))} keyboardType="phone-pad" />
          </Card>
          <VehicleCard form={form} set={set} photo={truckPhoto} existing={null} onPhoto={setTruckPhoto} />
          <Card>
            <Toggle
              label="I certify that my information is correct"
              sub="Providing false or misleading information may have legal consequences and will end your account."
              value={certified}
              onChange={setCertified}
            />
            <Button title="Open account" onPress={openAccount} loading={accountAction === 'open'} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

// ---------- Signed in ----------
function SignedIn({ driver, email }: { driver: Driver; email: string }) {
  const { setDriver } = useDriver();
  const { stopLocationTracking } = useDriverLocation();
  const { accountAction, setAccountAction } = useAccountAction();
  const [form, setForm] = useState<Form>(() => formFrom(driver));
  const [truckPhoto, setTruckPhoto] = useState<PickedPhoto | null>(null);
  const [radius, setRadius] = useState(String(DEFAULT_TRIP_SEARCH_RADIUS_MILES));
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  // Reload the form when the saved driver changes (adjusting state during render).
  const [formDriver, setFormDriver] = useState(driver);
  if (formDriver !== driver) {
    setFormDriver(driver);
    setForm(formFrom(driver));
  }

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

  const save = async () => {
    setAccountAction('update');
    try {
      let truckPhotoUrl = driver.truckPhoto;
      if (truckPhoto) {
        try {
          truckPhotoUrl = await uploadTruckPhoto(truckPhoto);
        } catch (e) {
          const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_PHOTO_UPLOAD_ERROR);
          Alert.alert(m.title, e instanceof Error ? e.message : m.message);
          return;
        }
      }
      const changes = {
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        phone: form.phone.trim(),
        make: form.make.trim(),
        model: form.model.trim(),
        year: form.year.trim(),
        vin_number: form.vinNumber.trim().toUpperCase(),
        license_plate_number: form.licensePlateNumber.trim().toUpperCase(),
        license_plate_state: form.licensePlateState.trim().toUpperCase(),
        truck_photo: truckPhotoUrl,
        license_number: form.licenseNumber.trim(),
        license_state: form.licenseState.trim().toUpperCase(),
        date_of_birth: form.dateOfBirth.trim(),
        license_expiration_date: form.licenseExpirationDate.trim(),
        insurance_company: form.insuranceCompany.trim(),
        insurance_policy: form.insurancePolicy.trim(),
        insurance_expiration_date: form.insuranceExpirationDate.trim(),
      };
      const { data, error } = await supabase.from('drivers').update(changes).eq('driver_id', driver.driverID).select().single();
      if (error) {
        const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATE_ERROR, error.message);
        Alert.alert(m.title, m.message);
        return;
      }
      // Remove the old truck photo once the new one is saved.
      if (driver.truckPhoto && driver.truckPhoto !== truckPhotoUrl) {
        const old = driver.truckPhoto.split('/').pop();
        if (old) await supabase.storage.from('truck-photos').remove([old]).catch(() => undefined);
      }
      setTruckPhoto(null);
      setDriver(mapDriverRow(data));
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATED);
      Alert.alert(m.title, m.message);
    } catch {
      const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATE_UNEXPECTED_ERROR);
      Alert.alert(m.title, m.message);
    } finally {
      setAccountAction(null);
    }
  };

  const logout = async () => {
    setAccountAction('logout');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        Alert.alert(getAppMessage(MESSAGE_CODES.DRIVER_LOGOUT_ERROR).title, error.message);
        return;
      }
      setDriver(null);
    } finally {
      setAccountAction(null);
    }
  };

  const deleteAccount = async () => {
    setAccountAction('checking-delete');
    try {
      const { data: active, error } = await supabase
        .from('trips')
        .select('trip_id')
        .eq('driver_id', driver.driverID)
        .in('status', ACTIVE_DRIVER_STATUSES)
        .limit(1)
        .maybeSingle();
      if (error) {
        const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CHECK_ERROR, error.message);
        Alert.alert(m.title, m.message);
        return;
      }
      if (active) {
        const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_ACTIVE_TRIP);
        Alert.alert(m.title, m.message);
        return;
      }
    } finally {
      setAccountAction(null);
    }
    const confirm = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CONFIRMATION);
    Alert.alert(confirm.title, confirm.message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: async () => {
          setAccountAction('delete');
          try {
            // Stop GPS tracking and let pending location writes finish first.
            await stopLocationTracking();
            const { data, error } = await supabase.functions.invoke('api?action=delete_driver');
            if (error || !data?.success) {
              const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
              Alert.alert(m.title, error?.message ?? data?.error ?? m.message);
              return;
            }
            setDriver(null);
            const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETED);
            Alert.alert(m.title, m.message, [{ text: 'OK', onPress: () => router.replace('/') }]);
          } catch (e) {
            const m = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
            Alert.alert(m.title, e instanceof Error ? e.message : m.message);
          } finally {
            setAccountAction(null);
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
        <Avatar name={name} uri={driver.truckPhoto || null} size={64} />
        <View style={{ flex: 1 }}>
          <H1 style={{ fontSize: 24 }}>{name || 'Driver'}</H1>
          <T muted small>{email}</T>
        </View>
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <H2>Driver status</H2>
          <Badge
            text={approved ? 'Approved' : 'Not approved yet'}
            color={approved ? colors.success : colors.warn}
            bg={approved ? colors.successSoft : colors.warnSoft}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Metric label="Rating" value={driver.rating != null ? `★ ${Number(driver.rating).toFixed(1)}` : '—'} />
          <Metric label="Hauls" value={String(driver.numberOfTrips ?? 0)} />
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
        <H2>Your details</H2>
        <Field label="First name" value={form.firstName} onChangeText={set('firstName')} />
        <Field label="Last name" value={form.lastName} onChangeText={set('lastName')} />
        <Field
          label="Mobile phone"
          value={form.phone}
          onChangeText={(v) => set('phone')(formatPhoneNumber(v))}
          keyboardType="phone-pad"
          hint="Customers see this during a haul."
        />
      </Card>

      <VehicleCard form={form} set={set} photo={truckPhoto} existing={driver.truckPhoto || null} onPhoto={setTruckPhoto} />

      <Card>
        <H2>Driver&apos;s license</H2>
        <Field label="License number" value={form.licenseNumber} onChangeText={set('licenseNumber')} autoCapitalize="characters" />
        <Field label="State" value={form.licenseState} onChangeText={set('licenseState')} autoCapitalize="characters" maxLength={2} />
        <Field label="Date of birth" value={form.dateOfBirth} onChangeText={set('dateOfBirth')} placeholder="MM/DD/YYYY" />
        <Field label="Expires" value={form.licenseExpirationDate} onChangeText={set('licenseExpirationDate')} placeholder="MM/DD/YYYY" />
      </Card>

      <Card>
        <H2>Insurance</H2>
        <Field label="Insurance company" value={form.insuranceCompany} onChangeText={set('insuranceCompany')} />
        <Field label="Policy number" value={form.insurancePolicy} onChangeText={set('insurancePolicy')} autoCapitalize="characters" />
        <Field label="Expires" value={form.insuranceExpirationDate} onChangeText={set('insuranceExpirationDate')} placeholder="MM/DD/YYYY" />
      </Card>

      <Button title="Save changes" onPress={save} loading={accountAction === 'update'} disabled={accountAction !== null && accountAction !== 'update'} />

      <Card>
        <H2>About</H2>
        <Row style={{ justifyContent: 'space-between' }}>
          <T muted>App version</T>
          <T>{Constants.expoConfig?.version ?? 'Unknown'}</T>
        </Row>
        <Button kind="ghost" title="lasterapp.com" onPress={() => Linking.openURL('https://lasterapp.com')} />
      </Card>

      <Button kind="secondary" title="Log out" onPress={logout} loading={accountAction === 'logout'} />
      <Button
        kind="danger"
        title="Delete account"
        onPress={deleteAccount}
        loading={accountAction === 'checking-delete' || accountAction === 'delete'}
      />
    </Screen>
  );
}

// ---------- Pieces ----------
function VehicleCard({ form, set, photo, existing, onPhoto }: {
  form: Form;
  set: (k: keyof Form) => (v: string) => void;
  photo: PickedPhoto | null;
  existing: string | null;
  onPhoto: (p: PickedPhoto) => void;
}) {
  const [vinCheck, setVinCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const checkVin = async () => {
    const vin = form.vinNumber.trim().toUpperCase();
    // 17 characters, without I, O or Q.
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
      setVinCheck({ ok: false, text: 'Enter all 17 characters; I, O and Q are not used in VINs.' });
      return;
    }
    setChecking(true);
    try {
      const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`);
      if (!res.ok) throw new Error();
      const v = (await res.json()).Results?.[0];
      setVinCheck(
        v?.Make && v?.Model
          ? { ok: true, text: `Verified: ${v.ModelYear || ''} ${v.Make} ${v.Model}`.replace('  ', ' ') }
          : { ok: false, text: 'NHTSA could not verify this VIN.' },
      );
    } catch {
      setVinCheck({ ok: false, text: 'The VIN could not be checked. Please try again.' });
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card>
      <H2>Pickup truck</H2>
      <PhotoBox label="Truck photo" photo={photo} existing={existing} onPick={onPhoto} />
      <Row>
        <View style={{ flex: 1 }}><Field label="Make" value={form.make} onChangeText={set('make')} placeholder="Ford" /></View>
        <View style={{ flex: 1 }}><Field label="Model" value={form.model} onChangeText={set('model')} placeholder="Ranger" /></View>
      </Row>
      <Row>
        <View style={{ flex: 1 }}><Field label="Year" value={form.year} onChangeText={set('year')} keyboardType="number-pad" maxLength={4} /></View>
        <View style={{ flex: 1 }}><Field label="Plate state" value={form.licensePlateState} onChangeText={set('licensePlateState')} autoCapitalize="characters" maxLength={2} /></View>
      </Row>
      <Field label="License plate" value={form.licensePlateNumber} onChangeText={set('licensePlateNumber')} autoCapitalize="characters" />
      <Field label="VIN" value={form.vinNumber} onChangeText={set('vinNumber')} autoCapitalize="characters" maxLength={17} />
      <Button small kind="secondary" title="Check VIN" onPress={checkVin} loading={checking} />
      {vinCheck ? <Notice kind={vinCheck.ok ? 'success' : 'danger'} text={vinCheck.text} /> : null}
    </Card>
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
