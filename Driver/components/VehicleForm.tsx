// Your vehicle, truck photo and documents (as in the shared design). Used to
// become a driver (creates the drivers record) and later to edit it.
import {
  Button,
  Card,
  Field,
  H2,
  Notice,
  PhotoBox,
  type PickedPhoto,
  Row,
  splitName,
  T,
  Toggle,
} from '@laster/common/ui';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { View } from 'react-native';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

import { formatPhoneNumber } from '../../Common/src/utils/phone';
import { LicenseScanner } from '@/components/LicenseScanner';
import { useAuth } from '@/data/auth';
import type { Driver } from '@/data/driver';
import { useDriver } from '@/data/driverProvider';
import { mapDriverRow } from '@/data/driverRow';
import type { LicenseData } from '@/lib/aamva';
import { supabase } from '@/lib/supabase';

async function uploadTruckPhoto(photo: PickedPhoto): Promise<string> {
  const bytes = await new File(photo.uri).arrayBuffer();
  const fileName = `${uuidv4()}.jpg`;
  const { error } = await supabase.storage.from('truck-photos').upload(fileName, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return supabase.storage.from('truck-photos').getPublicUrl(fileName).data.publicUrl;
}

const v = (s: string | null | undefined) => s ?? '';

export function VehicleForm({ existing, onSaved, submitLabel }: { existing: Driver | null; onSaved: () => void; submitLabel: string }) {
  const { user } = useAuth();
  const { setDriver } = useDriver();
  const meta = user?.user_metadata ?? {};
  // A new driver whose account has no name or phone yet (opened before
  // sign-up asked for them) fills them in here.
  const needsDetails = !existing && (!meta.first_name || !meta.phone);
  const [name, setName] = useState(`${v(meta.first_name)} ${v(meta.last_name)}`.trim());
  const [phone, setPhone] = useState(formatPhoneNumber(v(meta.phone)));
  const [make, setMake] = useState(v(existing?.make));
  const [model, setModel] = useState(v(existing?.model));
  const [year, setYear] = useState(v(existing?.year));
  const [plate, setPlate] = useState(v(existing?.licensePlateNumber));
  const [plateState, setPlateState] = useState(v(existing?.licensePlateState));
  const [vin, setVin] = useState(v(existing?.vinNumber));
  const [vinCheck, setVinCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [checkingVin, setCheckingVin] = useState(false);
  const [truck, setTruck] = useState<PickedPhoto | null>(null);
  const [licenseNumber, setLicenseNumber] = useState(v(existing?.licenseNumber));
  const [licenseState, setLicenseState] = useState(v(existing?.licenseState));
  const [dateOfBirth, setDateOfBirth] = useState(v(existing?.dateOfBirth));
  const [licenseExpires, setLicenseExpires] = useState(v(existing?.licenseExpirationDate));
  const [insuranceCompany, setInsuranceCompany] = useState(v(existing?.insuranceCompany));
  const [insurancePolicy, setInsurancePolicy] = useState(v(existing?.insurancePolicy));
  const [insuranceExpires, setInsuranceExpires] = useState(v(existing?.insuranceExpirationDate));
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [certified, setCertified] = useState(existing?.certificationAccepted ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const checkVin = async () => {
    const code = vin.trim().toUpperCase();
    // 17 characters, without I, O or Q.
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(code)) {
      setVinCheck({ ok: false, text: 'Enter all 17 characters; I, O and Q are not used in VINs.' });
      return;
    }
    setCheckingVin(true);
    try {
      const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${code}?format=json`);
      if (!res.ok) throw new Error();
      const r = (await res.json()).Results?.[0];
      setVinCheck(
        r?.Make && r?.Model
          ? { ok: true, text: `Verified: ${[r.ModelYear, r.Make, r.Model].filter(Boolean).join(' ')}` }
          : { ok: false, text: 'NHTSA could not verify this VIN.' },
      );
    } catch {
      setVinCheck({ ok: false, text: 'The VIN could not be checked. Please try again.' });
    } finally {
      setCheckingVin(false);
    }
  };

  const save = async () => {
    setError(null);
    if (!user) return;
    const y = Number(year);
    const { firstName, lastName } = splitName(name);
    if (needsDetails && (!firstName || phone.replace(/\D/g, '').length < 10)) return setError('Enter your full name and mobile phone.');
    if (!make.trim() || !model.trim() || plate.trim().length < 2 || plateState.trim().length !== 2) {
      return setError('Fill in make, model, plate and plate state.');
    }
    if (!y || y < 1980 || y > new Date().getFullYear() + 1) return setError('Check the vehicle year.');
    if (!/^[A-HJ-NPR-Z0-9]{17}$/i.test(vin.trim())) return setError('Enter the 17-character VIN.');
    if (!truck && !existing?.truckPhoto) return setError('Add a photo of your truck (customers see it).');
    if (!licenseNumber.trim() || licenseState.trim().length !== 2 || !dateOfBirth.trim() || !licenseExpires.trim()) {
      return setError("Fill in your driver's license details.");
    }
    if (!insuranceCompany.trim() || !insurancePolicy.trim() || !insuranceExpires.trim()) return setError('Fill in your insurance details.');
    if (!certified) return setError('Please confirm that your information is correct.');

    setSaving(true);
    try {
      const truckPhoto = truck ? await uploadTruckPhoto(truck) : v(existing?.truckPhoto);
      const fields = {
        make: make.trim(),
        model: model.trim(),
        year: String(y),
        license_plate_number: plate.trim().toUpperCase(),
        license_plate_state: plateState.trim().toUpperCase(),
        vin_number: vin.trim().toUpperCase(),
        truck_photo: truckPhoto,
        license_number: licenseNumber.trim().toUpperCase(),
        license_state: licenseState.trim().toUpperCase(),
        date_of_birth: dateOfBirth.trim(),
        license_expiration_date: licenseExpires.trim(),
        insurance_company: insuranceCompany.trim(),
        insurance_policy: insurancePolicy.trim(),
        insurance_expiration_date: insuranceExpires.trim(),
        certification_accepted: true,
      };
      const { data, error } = existing
        ? await supabase.from('drivers').update(fields).eq('driver_id', existing.driverID).select().single()
        : await supabase
            .from('drivers')
            .insert({
              ...fields,
              driver_id: user.id,
              first_name: firstName || v(meta.first_name),
              last_name: lastName || v(meta.last_name),
              phone: needsDetails ? phone.trim() : v(meta.phone),
              email: user.email ?? '',
              rating: null,
              number_of_ratings: 0,
              number_of_trips: 0,
              license_status: false,
              insurance_status: false,
              payout_status: false,
              account_status: false,
            })
            .select()
            .single();
      if (error) throw error;
      // Remove the old truck photo once the new one is saved.
      if (truck && existing?.truckPhoto && existing.truckPhoto !== truckPhoto) {
        const old = existing.truckPhoto.split('/').pop();
        if (old) await supabase.storage.from('truck-photos').remove([old]);
      }
      setDriver(mapDriverRow(data));
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your details could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  /** Fills the license fields from the barcode on the back of the license. */
  const fillFromLicense = (d: LicenseData) => {
    setScanning(false);
    if (d.licenseNumber) setLicenseNumber(d.licenseNumber);
    if (d.state) setLicenseState(d.state);
    if (d.dateOfBirth) setDateOfBirth(d.dateOfBirth);
    if (d.expires) setLicenseExpires(d.expires);
    if (needsDetails && !name.trim() && (d.firstName || d.lastName)) setName(`${d.firstName} ${d.lastName}`.trim());
    setScanned(true);
  };

  return (
    <View style={{ gap: 16 }}>
      <LicenseScanner visible={scanning} onClose={() => setScanning(false)} onScanned={fillFromLicense} />
      {needsDetails ? (
        <Card>
          <H2>Your details</H2>
          <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
          <Field
            label="Mobile phone"
            value={phone}
            onChangeText={(t) => setPhone(formatPhoneNumber(t))}
            keyboardType="phone-pad"
          />
        </Card>
      ) : null}

      <Card>
        <H2>Your vehicle</H2>
        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <Field label="Make" value={make} onChangeText={setMake} placeholder="Ford" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Model" value={model} onChangeText={setModel} placeholder="F-150" />
          </View>
        </Row>
        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <Field label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Plate state" value={plateState} onChangeText={setPlateState} autoCapitalize="characters" maxLength={2} placeholder="VA" />
          </View>
        </Row>
        <Field label="License plate" value={plate} onChangeText={setPlate} autoCapitalize="characters" />
        <Field label="VIN" value={vin} onChangeText={setVin} autoCapitalize="characters" maxLength={17} />
        <Button small kind="secondary" title="Check VIN" onPress={checkVin} loading={checkingVin} />
        {vinCheck ? <Notice kind={vinCheck.ok ? 'success' : 'danger'} text={vinCheck.text} /> : null}
      </Card>

      <Card>
        <H2>Truck photo</H2>
        <T small muted>Customers see this so they can spot you. Show the whole truck, plate visible if you can.</T>
        <PhotoBox label="Photo of your truck" photo={truck} existing={existing?.truckPhoto || null} onPick={setTruck} />
      </Card>

      <Card>
        <H2>Documents</H2>
        <T small muted>Only Laster staff can see these. Used to verify you before approval.</T>
        <T bold>Driver&apos;s license</T>
        <Button small kind="secondary" title="Scan the back of your license" onPress={() => setScanning(true)} />
        {scanned ? <Notice kind="success" text="Filled in from your license. Please check the details." /> : null}
        <Row gap={10}>
          <View style={{ flex: 2 }}>
            <Field label="License number" value={licenseNumber} onChangeText={setLicenseNumber} autoCapitalize="characters" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="State" value={licenseState} onChangeText={setLicenseState} autoCapitalize="characters" maxLength={2} />
          </View>
        </Row>
        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <Field label="Date of birth" value={dateOfBirth} onChangeText={setDateOfBirth} placeholder="MM/DD/YYYY" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Expires" value={licenseExpires} onChangeText={setLicenseExpires} placeholder="MM/DD/YYYY" />
          </View>
        </Row>
        <T bold>Insurance</T>
        <Field label="Insurance company" value={insuranceCompany} onChangeText={setInsuranceCompany} />
        <Row gap={10}>
          <View style={{ flex: 1 }}>
            <Field label="Policy number" value={insurancePolicy} onChangeText={setInsurancePolicy} autoCapitalize="characters" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Expires" value={insuranceExpires} onChangeText={setInsuranceExpires} placeholder="MM/DD/YYYY" />
          </View>
        </Row>
      </Card>

      <Toggle
        label="I certify that my information is correct"
        sub="False or misleading information may have legal consequences and will end your account."
        value={certified}
        onChange={setCertified}
      />
      {error ? <Notice kind="danger" text={error} /> : null}
      <Button title={submitLabel} onPress={save} loading={saving} />
    </View>
  );
}
