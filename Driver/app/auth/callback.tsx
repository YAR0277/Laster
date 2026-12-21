import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { useDriver } from '../../data/driverProvider';
import { supabase } from '../../lib/supabase';

export default function AuthCallbackScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const { setDriver } = useDriver();

  const processed = useRef(false);
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    const completeRegistration = async () => {
      try {
        if (!code) {
          throw new Error('The verification link is missing its authorization code.');
        }

        const { data: authData, error: authError } =
          await supabase.auth.exchangeCodeForSession(code);

        if (authError) {
          throw authError;
        }

        const user = authData.user;

        if (!user) {
          throw new Error('Unable to establish your authenticated account.');
        }

        const firstName = user.user_metadata?.first_name;
        const lastName = user.user_metadata?.last_name;
        const phone = user.user_metadata?.phone;
        const email = user.email;

        if (!firstName || !lastName || !phone || !email) {
          throw new Error('Your account information is incomplete. Please contact Laster support.');
        }

        const { data: existingDriver, error: lookupError } =
          await supabase
            .from('drivers')
            .select('*')
            .eq('driver_id', user.id)
            .maybeSingle();

        if (lookupError) {
          throw lookupError;
        }

        let driverRow = existingDriver;

        if (!driverRow) {
          const { data: newDriver, error: insertError } =
            await supabase
              .from('drivers')
              .insert({
                driver_id: user.id,
                first_name: firstName,
                last_name: lastName,
                phone,
                email,

                make: '',
                model: '',
                year: '',
                vin_number: '',
                truck_photo: '',

                license_plate_number: '',
                license_plate_state: '',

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
              })
              .select()
              .single();

          if (insertError) {
            throw insertError;
          }

          driverRow = newDriver;
        }

        setDriver({
          driverID: driverRow.driver_id,
          firstName: driverRow.first_name,
          lastName: driverRow.last_name,
          phone: driverRow.phone,
          email: driverRow.email,
          make: driverRow.make,
          model: driverRow.model,
          year: driverRow.year,
          licensePlateNumber: driverRow.license_plate_number,
          licensePlateState: driverRow.license_plate_state,
          vinNumber: driverRow.vin_number,
          truckPhoto: driverRow.truck_photo,
          licenseExpirationDate: driverRow.license_expiration_date,
          licenseNumber: driverRow.license_number,
          licenseState: driverRow.license_state,
          dateOfBirth: driverRow.date_of_birth,
          insurancePolicy: driverRow.insurance_policy,
          insuranceCompany: driverRow.insurance_company,
          insuranceExpirationDate: driverRow.insurance_expiration_date,
          insuranceCardPath: driverRow.insurance_card_path,
          rating: driverRow.rating,
          numberOfRatings: driverRow.number_of_ratings,
          numberOfTrips: driverRow.number_of_trips,
          licenseStatus: driverRow.license_status,
          insuranceStatus: driverRow.insurance_status,
          payoutStatus: driverRow.payout_status,
          accountStatus: driverRow.account_status,
          certificationAccepted: driverRow.certification_accepted ?? false,
        });

        setMessage('Email verified. Your Laster Driver account has been created.');

        router.replace('/(tabs)/driver_account');
      } catch (error) {
        console.error('Email verification callback failed:', error);

        setMessage(
          error instanceof Error
            ? error.message
            : 'Unable to complete account creation. Please try again.'
        );
      }
    };

    void completeRegistration();
  }, [code, router, setDriver]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#263746',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
      }}
    >
      <ActivityIndicator size="large" color="#FFFFFF" />

      <Text
        style={{
          color: '#FFFFFF',
          fontSize: 16,
          textAlign: 'center',
          marginTop: 20,
        }}
      >
        {message}
      </Text>
    </View>
  );
}
