import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View
} from 'react-native';

import { appLog } from '@/lib/logging';
import {
  getAppMessage,
  MESSAGE_CODES,
  useAccountAction,
} from '@laster/common';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import { styles as accountStylesCommon } from '../../../Common/src/components/account';
import { styles as commonStyles } from '../../../Common/src/components/common';
import { formatPhoneNumber } from '../../../Common/src/utils/phone';
import { styles as accountStyles } from '../../components/driver_account';
import { useAuth } from '../../data/auth';
import { useDriverLocation } from '../../data/driverLocationProvider';
import { useDriver } from '../../data/driverProvider';
import { useTrip } from '../../data/trip';
import { supabase } from '../../lib/supabase';

export default function DriverAccountScreen() {
  const router = useRouter();
  const { payout } = useLocalSearchParams<{ payout?: string }>();
  const { driver, setDriver } = useDriver();
  const { stopLocationTracking } = useDriverLocation();  
  const { trips, refreshTrips } = useTrip();
  const { user: supabaseAuthUser } = useAuth();
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [licensePlateNumber, setLicensePlateNumber] = useState('');
  const [licensePlateState, setLicensePlateState] = useState('');
  const [vinNumber, setVinNumber] = useState('');
  const [vinVerification, setVinVerification] = useState('');
  const [isVerifyingVin, setIsVerifyingVin] = useState(false);  
  const [truckPhoto, setTruckPhoto] = useState<string | null>(
    driver?.truckPhoto || null
  );
  const [licenseExpirationDate, setLicenseExpirationDate] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseState, setLicenseState] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [insurancePolicy, setInsurancePolicy] = useState('');
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insuranceExpirationDate, setInsuranceExpirationDate] = useState('');
  const [accountMode, setAccountMode] = useState<'login' | 'open'>('login');
  const [certificationAccepted, setCertificationAccepted] = useState(false);
  const [certificationSelection, setCertificationSelection] = useState(false);
  const hasAccount = supabaseAuthUser !== null && driver !== null;
  const {accountAction,setAccountAction,} = useAccountAction();
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [payoutStatus, setPayoutStatus] = useState<
    'checking' | 'required' | 'ready' | 'restricted' | 'error'
  >('checking');
  const [contactExpanded, setContactExpanded] = useState(false);
  const [pickupTruckExpanded, setPickupTruckExpanded] = useState(false);
  const [licenseExpanded, setLicenseExpanded] = useState(false);
  const [insuranceExpanded, setInsuranceExpanded] = useState(false);
  const [payoutSettingsExpanded, setPayoutSettingsExpanded] = useState(false);
  const [ratingExpanded, setRatingExpanded] = useState(false);
  const [tripHistoryExpanded, setTripHistoryExpanded] = useState(false);
  const [emailForVerification, setEmailForVerification] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');
  const contactComplete = Boolean(
    firstName.trim() &&
    lastName.trim() &&
    phone.trim()
  );
  const vehicleComplete = Boolean(
    make.trim() &&
    model.trim() &&
    year.trim() &&
    licensePlateNumber.trim() &&
    licensePlateState.trim() &&
    vinNumber.trim() &&
    truckPhoto
  );
  const verifyPayoutStatus = useCallback(async () => {
    if (!hasAccount) {
      return;
    }

    setPayoutStatus('checking');

    try {
      const { data, error } = await supabase.functions.invoke(
        'verify-driver-payout-method'
      );

      if (error) {
        throw error;
      }

      appLog.log('Payout verification response:', data);

      switch (data?.status) {
        case 'ready':
          setPayoutStatus('ready');
          break;
        case 'onboarding_required':
          setPayoutStatus('required');
          break;
        case 'restricted':
          setPayoutStatus('restricted');
          break;
        default:
          throw new Error(
            data?.error ?? 'Unexpected payout verification response.'
          );
      }
    } catch (error) {
      console.error('Payout verification error:', error);
      setPayoutStatus('error');
    }
  }, [hasAccount]);
    
  const formatTripDate = (dateString: string) => {
    const date = new Date(dateString);

    return date.toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const pickTruckPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      setTruckPhoto(result.assets[0].uri);
    }
  };

  const verifyVin = async () => {
    const vin = vinNumber.trim().toUpperCase();

    // Check format: 17 characters, excluding I, O, and Q.
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
      setVinVerification(
        'Invalid VIN. Enter 17 characters; I, O, and Q are not allowed.'
      );
      return;
    }

    setIsVerifyingVin(true);
    setVinVerification('Checking VIN...');

    try {
      const response = await fetch(
        `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`
      );

      if (!response.ok) {
        throw new Error('VIN lookup failed.');
      }

      const data = await response.json();
      const vehicle = data.Results?.[0];

      if (!vehicle?.Make || !vehicle?.Model) {
        setVinVerification('VIN could not be verified by NHTSA.');
        return;
      }

      setVinVerification(
        `Verified: ${vehicle.ModelYear || 'Year unknown'} ${vehicle.Make} ${vehicle.Model}`
      );
    } catch {
      setVinVerification(
        'Unable to verify VIN. Please try again.'
      );
    } finally {
      setIsVerifyingVin(false);
    }
  };

  const driverTrips = trips
    .filter(
      (trip) =>
        driver !== null &&
        trip.driverID === driver.driverID &&
        (trip.status === 'Completed' || trip.status === 'Aborted')
    )
    .sort(
      (a, b) =>
        new Date(b.requestedAt).getTime() -
        new Date(a.requestedAt).getTime()
    );

  useFocusEffect(
    useCallback(() => {
      void refreshTrips();

      if (hasAccount) {
        void verifyPayoutStatus();
      }
    }, [refreshTrips, hasAccount, verifyPayoutStatus])
  );

  useEffect(() => {
    if (driver) {
      setFirstName(driver.firstName);
      setLastName(driver.lastName);
      setPhone(formatPhoneNumber(driver.phone));
      setEmail(driver.email);
      setMake(driver.make);
      setModel(driver.model);
      setYear(driver.year);
      setLicensePlateNumber(driver.licensePlateNumber);
      setLicensePlateState(driver.licensePlateState);
      setVinNumber(driver.vinNumber);
      setTruckPhoto(driver.truckPhoto);
      setLicenseExpirationDate(driver.licenseExpirationDate);
      setLicenseNumber(driver.licenseNumber);
      setLicenseState(driver.licenseState);
      setDateOfBirth(driver.dateOfBirth);
      setInsurancePolicy(driver.insurancePolicy);
      setInsuranceCompany(driver.insuranceCompany);
      setInsuranceExpirationDate(driver.insuranceExpirationDate);
      setCertificationAccepted(driver.certificationAccepted);
      setCertificationSelection(false);
    } else {
      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setMake('');
      setModel('');
      setYear('');
      setLicensePlateNumber('');
      setLicensePlateState('');
      setVinNumber('');
      setTruckPhoto('');
      setLicenseExpirationDate('');
      setLicenseNumber('');
      setLicenseState('');
      setDateOfBirth('');
      setInsurancePolicy('');
      setInsuranceCompany('');
      setInsuranceExpirationDate('');
      setVinVerification('');
      setPassword('');
      setVerificationCode('');
      setEmailForVerification('');
      setAwaitingEmailVerification(false);
      setVerifyingEmail(false);
      setVerificationMessage('');
      setCertificationAccepted(false);
      setCertificationSelection(false);    
      setIsVerifyingVin(false);
      setContactExpanded(false);
      setPickupTruckExpanded(false);
      setLicenseExpanded(false);
      setInsuranceExpanded(false);
      setPayoutSettingsExpanded(false);
      setRatingExpanded(false);
      setTripHistoryExpanded(false);
    }
  }, [driver]);

  const login = async () => {
    if (accountAction !== null) {
      return;
    }

    if (!email || !password) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_MISSING_INFORMATION);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    setAccountAction('login');

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_ERROR);
        Alert.alert(appMessage.title, error.message);
        return;
      }

      setPassword('');
    } catch (error) {
      console.error('Login failed:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_LOGIN_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const uploadTruckPhoto = async (): Promise<string> => {
    if (!truckPhoto) {
      return '';
    }

    if (!truckPhoto.startsWith('file://')) {
      return truckPhoto;
    }

    const file = new File(truckPhoto);
    const arrayBuffer = await file.arrayBuffer();

    const fileName = `${uuidv4()}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from('truck-photos')
      .upload(fileName, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from('truck-photos')
      .getPublicUrl(fileName);

    return data.publicUrl;
  };

  const deleteTruckPhoto = async (photoUrl: string) => {
    if (!photoUrl) {
      return;
    }

    const fileName = photoUrl.split('/').pop();

    if (!fileName) {
      return;
    }

    const { error } = await supabase.storage
      .from('truck-photos')
      .remove([fileName]);

    if (error) {
      throw error;
    }
  };

  const openAccount = async () => {
    if (!email || !password) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_MISSING_INFORMATION);
      Alert.alert(appMessage.title, appMessage.message);      
      return;
    }

    if (password.length < 6) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_INVALID_PASSWORD);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    if (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_CREATION_ERROR);
      Alert.alert(appMessage.title, error.message);
      return;
    }

    setPassword('');
    setEmailForVerification(email.trim());
    setAwaitingEmailVerification(true);
  };

  const verifyEmailCode = async () => {
    if (!verificationCode.trim()) {
      Alert.alert('Verification Code Required', 'Please enter the code from your email.');
      return;
    }

    setVerifyingEmail(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.verifyOtp({
          email: emailForVerification,
          token: verificationCode.trim(),
          type: 'email',
        });

      if (authError) throw authError;

      const user = authData.user;

      if (!user) {
        throw new Error('Unable to establish your authenticated account.');
      }

      const userEmail = user.email;
      if (!userEmail) {
        throw new Error('Your account information is incomplete. Please contact Laster support.');
      }

      const { data: existingDriver, error: lookupError } = await supabase
        .from('drivers')
        .select('*')
        .eq('driver_id', user.id)
        .maybeSingle();

      if (lookupError) throw lookupError;

      let driverRow = existingDriver;

      if (!driverRow) {
        const { data: newDriver, error: insertError } = await supabase
          .from('drivers')
          .insert({
            driver_id: user.id,
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            phone: phone.trim(),
            email: userEmail,
            make: make.trim(),
            model: model.trim(),
            year: year.trim(),
            vin_number: vinNumber.trim(),
            truck_photo: '',
            license_plate_number: licensePlateNumber.trim(),
            license_plate_state: licensePlateState.trim(),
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
            certification_accepted: false,
          })
          .select()
          .single();

        if (insertError) throw insertError;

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
        certificationAccepted: driverRow.certification_accepted,
      });

      setVerificationCode('');
      setAwaitingEmailVerification(false);

      Alert.alert(
        'Email Verified',
        'Your Laster Driver account has been created.'
      );
    } catch (error) {
      console.error('Email verification failed:', error);

      Alert.alert(
        'Email Verification Failed',
        error instanceof Error ? error.message : 'Unable to verify your email. Please try again.'
      );
    } finally {
      setVerifyingEmail(false);
    }
  };

  const resendVerificationCode = async () => {
    setResendingEmail(true);
    setVerificationMessage('');

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: emailForVerification,
      });

      if (error) throw error;

      setVerificationMessage(
        'A new verification code has been requested. Please check your inbox and spam folder.'
      );
    } catch (error) {
      console.error('Resend verification code failed:', error);

      setVerificationMessage(
        error instanceof Error
          ? error.message
          : 'Unable to resend the verification code. Please try again.'
      );
    } finally {
      setResendingEmail(false);
    }
  };

  const updateAccount = async () => {
    if (!driver || accountAction !== null) {
      return;
    }

    setAccountAction('update');

    try {
      let truckPhotoUrl = '';

      try {
        truckPhotoUrl = await uploadTruckPhoto();
      } catch (error) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_PHOTO_UPLOAD_ERROR);
        Alert.alert(appMessage.title,
          error instanceof Error ? error.message : appMessage.message
        );
        return;
      }

      const { error } = await supabase
        .from('drivers')
        .update({
          first_name: firstName,
          last_name: lastName,
          phone,
          email,
          make,
          model,
          vin_number: vinNumber,
          year,
          license_plate_number: licensePlateNumber.trim().toUpperCase(),
          license_plate_state: licensePlateState.trim().toUpperCase(),
          truck_photo: truckPhotoUrl,
          license_expiration_date: licenseExpirationDate,
          license_number: licenseNumber,
          license_state: licenseState,
          date_of_birth: dateOfBirth,
          insurance_policy: insurancePolicy,
          insurance_company: insuranceCompany,
          insurance_expiration_date: insuranceExpirationDate,
        })
        .eq('driver_id', driver.driverID);

      if (error) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATE_ERROR,error.message);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      if (
        driver.truckPhoto &&
        driver.truckPhoto !== truckPhotoUrl
      ) {
        try {
          await deleteTruckPhoto(driver.truckPhoto);
        } catch (error) {
          console.error(
            'Old truck photo could not be deleted:',
            error
          );
        }
      }

      setDriver({
        ...driver,
        firstName,
        lastName,
        phone,
        email,
        make,
        model,
        vinNumber,
        year,
        licensePlateNumber: licensePlateNumber.trim().toUpperCase(),
        licensePlateState: licensePlateState.trim().toUpperCase(),
        truckPhoto: truckPhotoUrl,
        licenseExpirationDate,
        licenseNumber,
        licenseState,
        dateOfBirth,
        insurancePolicy,
        insuranceCompany,
        insuranceExpirationDate,
      });

      setCertificationAccepted(true);
      setCertificationSelection(false);

      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATED);
      Alert.alert(appMessage.title, appMessage.message);
    } catch (error) {
      console.error('Update account failed:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_UPDATE_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const deleteAccount = async () => {
    if (!driver || accountAction !== null) {
      return;
    }

    setAccountAction('checking-delete');

    try {
      const { data: acceptedTrip, error: acceptedTripError } =
        await supabase
          .from('trips')
          .select('trip_id')
          .eq('driver_id', driver.driverID)
          .eq('status', 'Accepted')
          .limit(1)
          .maybeSingle();

      if (acceptedTripError) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CHECK_ERROR,acceptedTripError.message);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      if (acceptedTrip) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_ACTIVE_TRIP);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CONFIRMATION);
      Alert.alert(
        appMessage.title,
        appMessage.message,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete Account',
            style: 'destructive',

            onPress: async () => {
              setAccountAction('delete');

              try {
                // Stop GPS tracking and wait for all location writes to finish.
                await stopLocationTracking();

                const { data, error } =
                  await supabase.functions.invoke(
                    'delete-driver-account'
                  );

                if (error) {
                  const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
                  Alert.alert(appMessage.title, error.message);
                  return;
                }

                if (!data?.success) {
                  const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
                  Alert.alert(appMessage.title,data?.error ?? appMessage.message);
                  return;
                }

                setDriver(null);

                const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETED);
                Alert.alert(appMessage.title,appMessage.message,
                  [
                    {
                      text: 'OK',
                      onPress: () => {
                        router.replace('/(tabs)/driver');
                      },
                    },
                  ]
                );
              } catch (error) {
                console.error('Delete account failed:', error);
                const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_ERROR);
                Alert.alert(
                  appMessage.title,
                  error instanceof Error ? error.message : appMessage.message
                );
              } finally {
                setAccountAction(null);
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('Delete account check failed:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_ACCOUNT_DELETE_CHECK_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const logout = async () => {
    if (accountAction !== null) {
      return;
    }

    setAccountAction('logout');

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_LOGOUT_ERROR);
        Alert.alert(appMessage.title, error.message);
        return;
      }

      setDriver(null);
    } catch (error) {
      console.error('Logout failed:', error);
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_LOGOUT_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const setUpPayouts = async () => {
    if (payoutLoading) {
      return;
    }

    setPayoutLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        'create-driver-payout-onboarding'
      );

      if (error) {
        throw error;
      }

      if (!data?.url || typeof data.url !== 'string') {
        throw new Error(
          data?.error ?? 'The payout setup link could not be created.'
        );
      }

      const supported = await Linking.canOpenURL(data.url);

      if (!supported) {
        throw new Error('The payout setup page could not be opened.');
      }

      await Linking.openURL(data.url);
    } catch (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_PAYOUT_SETUP_ERROR);
      Alert.alert(
        appMessage.title,
        error instanceof Error ? error.message : appMessage.message
      );
    } finally {
      setPayoutLoading(false);
    }
  };
  return (
    <ScrollView
      style={commonStyles.container}
      contentContainerStyle={commonStyles.contentContainer}
    >
      {/* Page Header */}
      <View style={accountStylesCommon.pageHeader}>
        <View style={accountStylesCommon.pageHeaderContent}>
          <View style={accountStylesCommon.pageHeaderText}>
            <Text style={accountStylesCommon.pageSubtitle}>
              Manage your account
            </Text>
          </View>

          <Pressable
            style={accountStylesCommon.accountButton}
            onPress={() => router.push('/driver_account')}
          >
            <MaterialCommunityIcons
              name={hasAccount ? 'account-check' : 'account-outline'}
              size={30}
              color={hasAccount ? '#F59E0B' : '#B8BCC4'}
            />
            {driver && (
              <Text style={accountStylesCommon.accountName}>
                {driver.firstName}
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      {/* Login / Open Account Toggle */}
      {!hasAccount && (
        <View style={accountStylesCommon.toggleContainer}>
          <Pressable
            style={[
              accountStylesCommon.toggleButton,
              accountMode === 'login' &&
                accountStylesCommon.toggleButtonSelected,
            ]}
            onPress={() => setAccountMode('login')}
          >
            <Text
              style={[
                accountStylesCommon.toggleText,
                accountMode === 'login' &&
                  accountStylesCommon.toggleTextSelected,
              ]}
            >
              Login
            </Text>
          </Pressable>

          <Pressable
            style={[
              accountStylesCommon.toggleButton,
              accountMode === 'open' &&
                accountStylesCommon.toggleButtonSelected,
            ]}
            onPress={() => setAccountMode('open')}
          >
            <Text
              style={[
                accountStylesCommon.toggleText,
                accountMode === 'open' &&
                  accountStylesCommon.toggleTextSelected,
              ]}
            >
              Open Account
            </Text>
          </Pressable>
        </View>
      )}

      {/* Login */}
      <View style={accountStylesCommon.section}>
        <Text style={accountStylesCommon.fieldLabel}>Email</Text>
        <TextInput
          style={accountStylesCommon.input}
          placeholder="Enter email address"
          placeholderTextColor="#888"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={accountStylesCommon.fieldLabel}>Password</Text>
        <TextInput
          style={accountStylesCommon.input}
          placeholder="Enter password"
          placeholderTextColor="#888"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />
      </View>

      {/* Contact */}
      {(hasAccount || accountMode === 'open') && (
        <View style={[accountStylesCommon.section, 
                      !contactExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setContactExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !contactExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="account-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Contact</Text>
              <MaterialCommunityIcons
                name={contactComplete ? 'check-circle' : 'circle-outline'}
                size={22}
                color={contactComplete ? '#328F7D' : '#8F96A3'}
                style={{ marginLeft: 'auto' }}
              />
            </View>
            <MaterialCommunityIcons
              name={contactExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {contactExpanded && (
            <>
            <Text style={accountStylesCommon.fieldLabel}>First Name</Text>
              <TextInput
                style={accountStylesCommon.input}
                placeholder="Enter first name"
                placeholderTextColor="#888"
                value={firstName}
                onChangeText={setFirstName}
              />

              <Text style={accountStylesCommon.fieldLabel}>Last Name</Text>
              <TextInput
                style={accountStylesCommon.input}
                placeholder="Enter last name"
                placeholderTextColor="#888"
                value={lastName}
                onChangeText={setLastName}
              />

              <Text style={accountStylesCommon.fieldLabel}>Phone</Text>
              <TextInput
                style={accountStylesCommon.input}
                placeholder="Enter phone number"
                placeholderTextColor="#888"
                value={phone}
                onChangeText={(value) => setPhone(formatPhoneNumber(value))}
                keyboardType="phone-pad"
              />
            </>
          )}
        </View>
      )}

      {/* Vehicle */}
      {(hasAccount || accountMode === 'open') && (
        <View style={[accountStylesCommon.section, 
                      !pickupTruckExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setPickupTruckExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !pickupTruckExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="car-pickup"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Vehicle</Text>
              <MaterialCommunityIcons
                name={vehicleComplete ? 'check-circle' : 'circle-outline'}
                size={22}
                color={vehicleComplete ? '#328F7D' : '#8F96A3'}
                style={{ marginLeft: 'auto' }}
              />
            </View>
            <MaterialCommunityIcons
              name={pickupTruckExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {pickupTruckExpanded && (
            <>
            <Text style={accountStylesCommon.fieldLabel}>Make</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="(e.g. Ford)"
              placeholderTextColor="#888"
              value={make}
              onChangeText={setMake}
            />

            <Text style={accountStylesCommon.fieldLabel}>Model</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="(e.g. Ranger)"
              placeholderTextColor="#888"
              value={model}
              onChangeText={setModel}
            />

            <Text style={accountStylesCommon.fieldLabel}>Year</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="(e.g. 2017)"
              placeholderTextColor="#888"
              value={year}
              onChangeText={setYear}
              keyboardType="number-pad"
            />

            <Text style={accountStylesCommon.fieldLabel}>
              License Plate Number
            </Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="(e.g. XYZ-1234)"
              placeholderTextColor="#888"
              value={licensePlateNumber}
              onChangeText={(value) =>
                setLicensePlateNumber(value.toUpperCase())
              }
              autoCapitalize="characters"
              autoCorrect={false}
            />

            <Text style={accountStylesCommon.fieldLabel}>
              License Plate State
            </Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="(e.g. VA)"
              placeholderTextColor="#888"
              value={licensePlateState}
              onChangeText={(value) =>
                setLicensePlateState(value.toUpperCase())
              }
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={2}
            />

            <Text style={accountStylesCommon.fieldLabel}>VIN Number</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="Enter VIN"
              placeholderTextColor="#8F96A3"
              value={vinNumber}
              onChangeText={(value) => {
                setVinNumber(value.toUpperCase());
                setVinVerification('');
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={17}
              onEndEditing={verifyVin}
            />

            {vinVerification !== '' && (
              <Text style={{ color: vinVerification.startsWith('Verified:') ? '#328F7D' : '#D9534F', marginTop: 2, marginBottom: 16, }}>
                {isVerifyingVin ? 'Checking VIN...' : vinVerification}
              </Text>
            )}

            <Text style={[accountStylesCommon.fieldLabel, { marginTop: 4 }]}>Vehicle Photo</Text>
            <Pressable
              style={accountStyles.photoButton}
              onPress={pickTruckPhoto}
            >
              <Text style={accountStyles.photoButtonText}>
                {truckPhoto ? 'Change Vehicle Photo' : 'Add Vehicle Photo'}
              </Text>
            </Pressable>

            {truckPhoto && (
              <Image
                source={{ uri: truckPhoto }}
                style={accountStyles.truckPhoto}
                resizeMode="cover"
              />
            )}
            </>
          )}
        </View>
      )}

      {/* Driver's License */}
      {(hasAccount || accountMode === 'open') && (
        <View style={[accountStylesCommon.section, 
                      !licenseExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setLicenseExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !licenseExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="card-account-details-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Driver&apos;s License</Text>
              {hasAccount && (
                <MaterialCommunityIcons
                  name={driver?.licenseStatus ? 'check-circle' : 'circle-outline'}
                  size={22}
                  color={driver?.licenseStatus ? '#328F7D' : '#8F96A3'}
                  style={{ marginLeft: 'auto' }}
                />
              )}
            </View>
            <MaterialCommunityIcons
              name={licenseExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {licenseExpanded && (
            <>
            <Text style={accountStylesCommon.fieldLabel}>Number</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="Enter license number"
              placeholderTextColor="#888"
              value={licenseNumber}
              onChangeText={setLicenseNumber}
            />

            <Text style={accountStylesCommon.fieldLabel}>Expiration Date</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="MM/DD/YYYY"
              placeholderTextColor="#888"
              value={licenseExpirationDate}
              onChangeText={setLicenseExpirationDate}
            />

            <Text style={accountStylesCommon.fieldLabel}>State</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="Enter license state"
              placeholderTextColor="#888"
              value={licenseState}
              onChangeText={setLicenseState}
            />

            <Text style={accountStylesCommon.fieldLabel}>Date of Birth</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="MM/DD/YYYY"
              placeholderTextColor="#888"
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
            />
            {hasAccount && !driver?.licenseStatus && (
              <Text style={accountStylesCommon.fieldLabel}>
                Driver's license data is reviewed by Laster. 
                Once approved, the green checkmark will appear. 
                Reviews typically take 1–2 days.
              </Text>
            )}
            </>
          )}
        </View>
      )}

      {/* Insurance */}
      {(hasAccount || accountMode === 'open') && (
        <View style={[accountStylesCommon.section, 
                      !insuranceExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setInsuranceExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !insuranceExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Insurance</Text>
              {hasAccount && (
                <MaterialCommunityIcons
                  name={driver?.insuranceStatus ? 'check-circle' : 'circle-outline'}
                  size={22}
                  color={driver?.insuranceStatus ? '#328F7D' : '#8F96A3'}
                  style={{ marginLeft: 'auto' }}
                />
              )}
            </View>
            <MaterialCommunityIcons
              name={insuranceExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {insuranceExpanded && (
            <>
            <Text style={accountStylesCommon.fieldLabel}>Insurance Provider</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="Enter insurance provider"
              placeholderTextColor="#888"
              value={insuranceCompany}
              onChangeText={setInsuranceCompany}
            />            
            <Text style={accountStylesCommon.fieldLabel}>Policy Number</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="Enter policy number"
              placeholderTextColor="#888"
              value={insurancePolicy}
              onChangeText={setInsurancePolicy}
            />

            <Text style={accountStylesCommon.fieldLabel}>Expiration Date</Text>
            <TextInput
              style={accountStylesCommon.input}
              placeholder="MM/DD/YYYY"
              placeholderTextColor="#8F96A3"
              value={insuranceExpirationDate}
              onChangeText={setInsuranceExpirationDate}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
            {hasAccount && !driver?.insuranceStatus && (
              <Text style={accountStylesCommon.fieldLabel}>
                Insurance data is reviewed by Laster. 
                Once approved, the green checkmark will appear. 
                Reviews typically take 1–2 days.
              </Text>
            )}            
            </>
          )}
        </View>
      )}

      {/* Update Account */}
      {hasAccount && (
        <View style={accountStylesCommon.actions}>
          <Pressable
            style={[
              accountStyles.primaryButton,
              accountAction !== null && { opacity: 0.6 },
            ]}
            disabled={accountAction !== null}
            onPress={updateAccount}
          >
            <Text style={accountStylesCommon.buttonText}>
              {accountAction === 'update'
                ? 'Updating Account...'
                : 'Update Account'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Payout Settings */}
      {hasAccount || accountMode === 'open' && (
        <View style={[accountStylesCommon.section, 
                      !payoutSettingsExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setPayoutSettingsExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !payoutSettingsExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="wallet-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Payout Settings</Text>
              {hasAccount && (
                <MaterialCommunityIcons
                  name={driver?.payoutStatus ? 'check-circle' : 'circle-outline'}
                  size={22}
                  color={driver?.payoutStatus ? '#328F7D' : '#8F96A3'}
                  style={{ marginLeft: 'auto' }}
                />
              )}
            </View>
            <MaterialCommunityIcons
              name={payoutSettingsExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {payoutSettingsExpanded && (
            <>
            <Text style={accountStyles.payoutDescription}>
              Set up your payout account with our payment provider
              to receive payments from Laster. Your driver application
              is not complete until you finish this setup.
            </Text>

            <Pressable
              style={accountStyles.actionRow}
              onPress={setUpPayouts}
              disabled={payoutLoading}
            >
              <Text style={accountStyles.actionRowText}>
                {payoutLoading ? 'Opening Payout Settings...' : 'Go To Setup'}
              </Text>
              <MaterialCommunityIcons
                name="chevron-right"
                size={24}
                color="#8F96A3"
              />
            </Pressable>
            </>
          )}
        </View>
      )}

      {/* New Account Certification */}
      {!hasAccount && accountMode === 'open' && (
        <Pressable
          onPress={() =>
            setCertificationAccepted((accepted) => !accepted)
          }
          accessibilityRole="checkbox"
          accessibilityState={{ checked: certificationSelection }}
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            marginTop: 12,
            marginBottom: 12,
            gap: 10,
          }}
        >
          <MaterialCommunityIcons
            name={
              certificationSelection
                ? 'checkbox-marked'
                : 'checkbox-blank-outline'
            }
            size={24}
            color={certificationSelection ? '#F59E0B' : '#B8BCC4'}
          />

          <Text
            style={{
              color: '#D8DCE3',
              fontSize: 14,
              lineHeight: 21,
              flex: 1,
            }}
          >
            I certify that the information I have provided is
            correct. I understand that providing false or 
            misleading information may have legal consequences and result 
            in the termination of my account.
          </Text>
        </Pressable>
      )}

      {/* Rating */}
      {hasAccount && driver?.rating != null && (
        <View style={[accountStylesCommon.section, 
                      !ratingExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setRatingExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !ratingExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="star"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Rating</Text>
            </View>
            <MaterialCommunityIcons
              name={ratingExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {ratingExpanded && (
            <>
            <Text style={accountStylesCommon.fieldLabel}>
              {driver.rating.toFixed(1)} / 5
            </Text>
            </>
          )}          
        </View>
      )}

      {/* Trip History */}
      {hasAccount && (
        <View style={[accountStylesCommon.section, 
                      !tripHistoryExpanded && accountStylesCommon.sectionCollapsed,]}>
          <Pressable
            onPress={() => setTripHistoryExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View style={[accountStylesCommon.sectionHeading,
                          !tripHistoryExpanded && accountStylesCommon.sectionHeadingCollapsed,]}>
              <MaterialCommunityIcons
                name="history"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Trip History</Text>
            </View>
            <MaterialCommunityIcons
              name={tripHistoryExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {tripHistoryExpanded && (
            <>
            {driverTrips.length === 0 ? (
              <Text style={accountStylesCommon.emptyText}>
                No trip history.
              </Text>
            ) : (
              driverTrips.map((trip) => (
                <View
                  key={trip.tripID}
                  style={accountStylesCommon.tripRow}
                >
                  <View>
                    <Text style={accountStylesCommon.tripDate}>
                      {formatTripDate(trip.requestedAt)}
                    </Text>

                    <Text style={accountStylesCommon.tripRoute}>
                      Status: {trip.status}
                    </Text>

                    {trip.customerFirstName && (
                      <Text style={accountStylesCommon.tripRoute}>
                        Customer: {trip.customerFirstName}
                      </Text>
                    )}

                    <Text style={accountStylesCommon.tripRoute}>
                      Cargo: {trip.cargo || '...'}
                    </Text>

                    <Text style={accountStylesCommon.tripRoute}>
                      Distance:{' '}
                      {trip.distance !== null
                        ? `${trip.distance.toFixed(2)} mi`
                        : '...'}
                    </Text>

                    <Text style={accountStylesCommon.tripRoute}>
                      Rating:{' '}
                      {trip.driverRating != null
                        ? `${trip.driverRating}/5`
                        : 'Not rated'}
                    </Text>
                  </View>

                  <Text style={accountStylesCommon.tripFare}>
                    {trip.payout !== null
                      ? `$${trip.payout.toFixed(2)}`
                      : '...'}
                  </Text>
                </View>
              ))
            )}
            </>
          )}
        </View>
      )}

      {/* Actions */}
      <View style={accountStylesCommon.actions}>
        {!hasAccount ? (
          awaitingEmailVerification ? (
            <>
              <Text style={accountStylesCommon.fieldLabel}>
                Enter the verification code sent to {emailForVerification}
              </Text>

              <TextInput
                style={accountStylesCommon.input}
                placeholder="Verification code"
                placeholderTextColor="#888"
                value={verificationCode}
                onChangeText={setVerificationCode}
                keyboardType="number-pad"
                autoCapitalize="none"
                maxLength={6}
              />

              <Pressable
                style={[
                  accountStyles.primaryButton,
                  verifyingEmail && { opacity: 0.6 },
                ]}
                disabled={verifyingEmail}
                onPress={verifyEmailCode}
              >
                <Text style={accountStylesCommon.buttonText}>
                  {verifyingEmail ? 'Verifying Email...' : 'Verify Email'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  accountStyles.primaryButton,
                  resendingEmail && { opacity: 0.6 },
                ]}
                disabled={resendingEmail || verifyingEmail}
                onPress={resendVerificationCode}
              >
                <Text style={accountStylesCommon.buttonText}>
                  {resendingEmail ? 'Sending...' : 'Resend Verification Code'}
                </Text>
              </Pressable>

              {verificationMessage !== '' && (
                <Text
                  style={{
                    color: '#D8DCE3',
                    fontSize: 14,
                    textAlign: 'center',
                    marginTop: 10,
                  }}
                >
                  {verificationMessage}
                </Text>
              )}

              <Pressable
                onPress={() => {
                  setVerificationCode('');
                  setVerificationMessage('');
                  setAwaitingEmailVerification(false);
                }}
                style={{ padding: 12 }}
              >
                <Text style={{ color: '#D8DCE3', textAlign: 'center' }}>
                  Back to signup
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              style={[
                accountStyles.primaryButton,
                accountAction !== null && { opacity: 0.6 },
              ]}
              disabled={accountAction !== null}
              onPress={accountMode === 'login' ? login : openAccount}
            >
              <Text style={accountStylesCommon.buttonText}>
                {accountAction === 'login'
                  ? 'Logging In...'
                  : accountMode === 'login'
                    ? 'Login'
                    : 'Open'}
              </Text>
            </Pressable>
          )
        ) : (
          <>
            <Pressable
              style={[
                accountStyles.primaryButton,
                accountAction !== null && { opacity: 0.6 },
              ]}
              disabled={accountAction !== null}
              onPress={logout}
            >
              <Text style={accountStylesCommon.buttonText}>
                {accountAction === 'logout' ? 'Logging Out...' : 'Logout'}
              </Text>
            </Pressable>

            <Pressable
              style={[
                accountStylesCommon.deleteButton,
                accountAction !== null && { opacity: 0.6 },
              ]}
              disabled={accountAction !== null}
              onPress={deleteAccount}
            >
              <Text style={accountStylesCommon.buttonText}>
                {accountAction === 'checking-delete'
                  ? 'Checking Account...'
                  : accountAction === 'delete'
                    ? 'Deleting Account...'
                    : 'Delete Account'}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}
