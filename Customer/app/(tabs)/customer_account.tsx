import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  formatDisplayTripID,
  getAppMessage,
  MESSAGE_CODES,
  useAccountAction,
} from '@laster/common';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStripe } from '@stripe/stripe-react-native';
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { styles as accountStylesCommon } from '../../../Common/src/components/account';
import { styles as commonStyles } from '../../../Common/src/components/common';
import { formatPhoneNumber } from '../../../Common/src/utils/phone';
import { styles as accountStyles } from '../../components/customer_account';
import CustomerAccountButton from '../../components/CustomerAccountButton';
import { useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { useTrip } from '../../data/trip';
import { supabase } from '../../lib/supabase';

export default function CustomerAccountScreen() {
  const { customer, setCustomer } = useCustomer();
  const { trips, refreshTrips } = useTrip();
  const { user: supabaseAuthUser } = useAuth();
  const { accountAction,setAccountAction,} = useAccountAction();
  const router = useRouter();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [paymentLoading, setPaymentLoading] = useState(false);
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [payment, setPayment] = useState('');
  const [password, setPassword] = useState('');
  const [accountMode, setAccountMode] = useState<'login' | 'open'>('login');
  const hasAccount = supabaseAuthUser !== null && customer !== null;
  const [contactExpanded, setContactExpanded] = useState(false);
  const [paymentExpanded, setPaymentExpanded] = useState(false);
  const [tripHistoryExpanded, setTripHistoryExpanded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refreshTrips();
    }, [refreshTrips])
  );

  useEffect(() => {
    if (mode === 'open') {
      setAccountMode('open');
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'open') {
      return;
    }

    const loadPendingTrip = async () => {
      const pendingTrip = await AsyncStorage.getItem(
        'laster_pending_trip'
      );

      if (!pendingTrip) {
        return;
      }

      const trip = JSON.parse(pendingTrip);

      setFirstName(trip.firstName);
      setPhone(formatPhoneNumber(trip.phone));
      setPayment(trip.payment);
    };

    loadPendingTrip();
  }, [mode]);

  const formatTripDate = (dateString: string) => {
    const date = new Date(dateString);

    return date.toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  // Load the saved customer information when the account exists
  useEffect(() => {
    if (customer) {
      setFirstName(customer.firstName);
      setLastName(customer.lastName);
      setPhone(formatPhoneNumber(customer.phone));
      setEmail(customer.email);
      setPayment(customer.payment);
      
    } else {
      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setPayment('');
    }
  }, [customer]);

  const customerTrips = trips
    .filter(
      (trip) =>
        customer !== null &&
        trip.customerID === customer.customerID &&
        (trip.status === 'Completed' || trip.status === 'Aborted')
    )
    .sort(
      (a, b) =>
        new Date(b.requestedAt).getTime() -
        new Date(a.requestedAt).getTime()
    );

  const openAccount = async () => {
    if (!firstName || !lastName || !phone || !email || !password) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_MISSING_INFORMATION);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    if (password.length < 6) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_INVALID_PASSWORD);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_CREATION_ERROR);
      Alert.alert(appMessage.title, error.message);
      return;
    }

    if (!data.user) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_CREATION_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    const { error: customerError } = await supabase
      .from('customers')
      .insert({
        customer_id: data.user.id,
        auth_user_id: data.user.id,
        first_name: firstName,
        last_name: lastName,
        phone,
        email,
        payment: 'No card saved',
      });

    if (customerError) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_CREATION_ERROR);
      Alert.alert(appMessage.title, customerError.message);
      return;
    }

    if (!data.session) {
      const { error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (signInError) {
        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_CREATED_LOGIN_REQUIRED);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }
    }

    setCustomer({
      customerID: data.user.id,
      firstName,
      lastName,
      phone,
      email,
      payment: 'No card saved',
    });

    setPassword('');

    const pendingTrip = await AsyncStorage.getItem(
      'laster_pending_trip'
    );

    if (pendingTrip) {
      router.replace('/customer');
      return;
    }

    const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_OPENED);
    Alert.alert(appMessage.title, appMessage.message);
  };

  const login = async () => {
    if (!email || !password) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_LOGIN_MISSING_INFORMATION);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_LOGIN_ERROR);
      Alert.alert(appMessage.title, error.message);
      return;
    }

    if (!data.user) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_LOGIN_FAILED);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    setPassword('');
  };

  const setupCustomerCard = async () => {
    if (!customer || !supabaseAuthUser) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CARD_LOGIN_REQUIRED);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    setPaymentLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        'api?action=customer_payment_setup',
        { body: {} },
      );

      if (error || !data?.setupIntentClientSecret || !data?.customerId || !data?.ephemeralKeySecret) {
        throw new Error(data?.error || error?.message || 'Could not start secure card setup.');
      }

      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'Laster',
        customerId: data.customerId,
        customerEphemeralKeySecret: data.ephemeralKeySecret,
        setupIntentClientSecret: data.setupIntentClientSecret,
        returnURL: 'laster://stripe-redirect',
        allowsDelayedPaymentMethods: false,
      });

      if (initError) {
        throw new Error(initError.message);
      }

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code === 'Canceled') return;
        throw new Error(presentError.message);
      }

      const setupIntentId = data.setupIntentClientSecret.split('_secret_')[0];
      const { data: verified, error: verifyError } = await supabase.functions.invoke(
        'api?action=customer_verify_payment',
        { body: { setupIntentId } },
      );

      if (verifyError || verified?.status !== 'saved') {
        throw new Error(verified?.error || verifyError?.message || 'Card setup could not be verified.');
      }

      const cardLabel = `${String(verified.brand).toUpperCase()} ending in ${verified.last4}`;
      setPayment(cardLabel);
      setCustomer({
        ...customer,
        payment: cardLabel,
        paymentMethodBrand: verified.brand,
        paymentMethodLast4: verified.last4,
        paymentMethodExpMonth: verified.expMonth,
        paymentMethodExpYear: verified.expYear,
      });
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CARD_SAVED);
      Alert.alert(appMessage.title,
        `Your ${cardLabel} card is saved for Laster payments.`);
    } catch (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_CARD_SETUP_ERROR);
      Alert.alert(appMessage.title,
        error instanceof Error ? error.message : appMessage.message);
    } finally {
      setPaymentLoading(false);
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
        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_LOGOUT_ERROR);
        Alert.alert(appMessage.title, error.message);
        return;
      }

      setCustomer(null);
    } catch (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_LOGOUT_UNEXPECTED_ERROR);
      Alert.alert(appMessage.title,
        error instanceof Error 
        ? error.message 
        : appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const updateAccount = async () => {
    if (!customer || accountAction !== null) {
      return;
    }

    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_UPDATE_MISSING_INFORMATION);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    setAccountAction('update');

    try {
      const updatedFirstName = firstName.trim();
      const updatedLastName = lastName.trim();
      const updatedPhone = phone.trim();

      const { error } = await supabase
        .from('customers')
        .update({
          first_name: updatedFirstName,
          last_name: updatedLastName,
          phone: updatedPhone,
        })
        .eq('customer_id', customer.customerID);

      if (error) {
        throw error;
      }

      setCustomer({
        ...customer,
        firstName: updatedFirstName,
        lastName: updatedLastName,
        phone: updatedPhone,
      });

      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_UPDATED);
      Alert.alert(appMessage.title, appMessage.message);
    } catch (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_UPDATE_ERROR);
      Alert.alert(appMessage.title, error instanceof Error
          ? error.message
          : appMessage.message);
    } finally {
      setAccountAction(null);
    }
  };

  const deleteAccount = async () => {
    if (!customer || accountAction !== null) {
      return;
    }

    setAccountAction('checking-delete');

    try {
      // Check for an accepted trip before asking for confirmation.
      const { data: acceptedTrip, error: tripError } = await supabase
        .from('trips')
        .select('trip_id')
        .eq('customer_id', customer.customerID)
        .eq('status', 'Accepted')
        .limit(1)
        .maybeSingle();

      if (tripError) {
        throw tripError;
      }

      if (acceptedTrip) {
        const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_ACTIVE_TRIP);
        Alert.alert(appMessage.title, appMessage.message);
        return;
      }

      Alert.alert(
        'Delete Account',
        'This will close your account. Trip information will be retained. This action cannot be undone.',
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
                const { data, error } = await supabase.functions.invoke(
                  'api?action=delete_customer'
                );

                if (error) {
                  throw error;
                }

                if (!data?.success) {
                  throw new Error(
                    data?.error ?? 'The customer account could not be deleted.'
                  );
                }

                setCustomer(null);

                const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_DELETED);
                Alert.alert(appMessage.title, appMessage.message);
              } catch (error) {
                const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_DELETE_ERROR);
                Alert.alert(appMessage.title,
                  error instanceof Error
                    ? error.message
                    : appMessage.message);
              } finally {
                setAccountAction(null);
              }
            },
          },
        ]
      );
    } catch (error) {
      const appMessage = getAppMessage(MESSAGE_CODES.CUSTOMER_ACCOUNT_DELETE_CHECK_ERROR);
      Alert.alert(appMessage.title,
        error instanceof Error
          ? error.message
          : appMessage.message);
    } finally {
      setAccountAction(null);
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
          <CustomerAccountButton />
        </View>
      </View>

      {/* Account Mode */}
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
        <View
          style={[
            accountStylesCommon.section,
            !contactExpanded && accountStylesCommon.sectionCollapsed,
          ]}
        >
          <Pressable
            onPress={() => setContactExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View
              style={[
                accountStylesCommon.sectionHeading,
                !contactExpanded && accountStylesCommon.sectionHeadingCollapsed,
              ]}
            >
              <MaterialCommunityIcons
                name="account-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Contact</Text>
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

      {/* Update Account */}
      {hasAccount && (
        <View style={accountStylesCommon.actions}>
          <Pressable
            style={[
              accountStyles.primaryButton,
              accountAction !== null && { opacity: 0.6 },
            ]}
            onPress={updateAccount}
            disabled={accountAction !== null}
          >
            <Text style={accountStylesCommon.buttonText}>
              {accountAction === 'update'
                ? 'Updating Account...'
                : 'Update Account'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Payment */}
      {(hasAccount || accountMode === 'open') && (
        <View
          style={[
            accountStylesCommon.section,
            !paymentExpanded && accountStylesCommon.sectionCollapsed,
          ]}
        >
          <Pressable
            onPress={() => setPaymentExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View
              style={[
                accountStylesCommon.sectionHeading,
                !paymentExpanded && accountStylesCommon.sectionHeadingCollapsed,
              ]}
            >
              <MaterialCommunityIcons
                name="credit-card-outline"
                size={23}
                color="#D8DCE3"
              />
              <Text style={accountStylesCommon.sectionTitle}>Payment</Text>

              {customer?.paymentMethodBrand && customer.paymentMethodLast4 && (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={22}
                  color="#328F7D"
                  style={{ marginLeft: 'auto' }}
                />
              )}
            </View>

            <MaterialCommunityIcons
              name={paymentExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#B8BCC4"
            />
          </Pressable>

          {paymentExpanded && (
            <>
              {hasAccount && customer?.paymentMethodBrand && customer.paymentMethodLast4 ? (
                <>
                  <Text style={accountStylesCommon.fieldLabel}>Saved card</Text>
                  <Text style={accountStyles.infoValue}>
                    {String(customer.paymentMethodBrand).toUpperCase()} ending in {customer.paymentMethodLast4}
                  </Text>
                  {customer.paymentMethodExpMonth != null && customer.paymentMethodExpYear != null && (
                    <Text style={accountStyles.infoLabel}>
                      Expires {String(customer.paymentMethodExpMonth).padStart(2, '0')}/{customer.paymentMethodExpYear}
                    </Text>
                  )}
                </>
              ) : (
                <Text style={accountStylesCommon.emptyText}>
                  {hasAccount ? 'No payment card saved yet.' : 'You can add a card after opening your account.'}
                </Text>
              )}

              {hasAccount && (
                <Pressable
                  style={[accountStyles.primaryButton, accountStyles.paymentButton]}
                  onPress={setupCustomerCard}
                  disabled={paymentLoading}
                >
                  <Text style={accountStylesCommon.buttonText}>
                    {paymentLoading ? 'Processing…' : customer?.paymentMethodLast4 ? 'Change Card' : 'Add Payment Card'}
                  </Text>
                </Pressable>
              )}
            </>
          )}
        </View>
      )}

      {/* Trip History */}
      {hasAccount && (
        <View
          style={[
            accountStylesCommon.section,
            !tripHistoryExpanded && accountStylesCommon.sectionCollapsed,
          ]}
        >
          <Pressable
            onPress={() => setTripHistoryExpanded((expanded) => !expanded)}
            style={accountStylesCommon.sectionHeader}
          >
            <View
              style={[
                accountStylesCommon.sectionHeading,
                !tripHistoryExpanded && accountStylesCommon.sectionHeadingCollapsed,
              ]}
            >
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
              {customerTrips.length === 0 ? (
                <Text style={accountStylesCommon.emptyText}>
                  No trip history.
                </Text>
              ) : (
                customerTrips.map((trip) => (
                  <View
                    key={trip.tripID}
                    style={accountStylesCommon.tripRow}
                  >
                    <View>
                      <Text style={accountStylesCommon.tripDate}>
                        {formatTripDate(trip.requestedAt)}
                      </Text>

                      <Text style={accountStylesCommon.tripRoute}>
                        Trip: {formatDisplayTripID(trip.displayTripID)}
                      </Text>

                      <Text style={accountStylesCommon.tripRoute}>
                        Status: {trip.status}
                      </Text>

                      <Text style={accountStylesCommon.tripRoute}>
                        Cargo: {trip.cargo || '...'}
                      </Text>

                      <Text style={accountStylesCommon.tripRoute}>
                        Distance:{' '}
                        {trip.distance !== null
                          ? `${trip.distance.toFixed(2)} mi`
                          : '...'}
                      </Text>

                      {trip.driverFirstName && (
                        <Text style={accountStylesCommon.tripRoute}>
                          Driver: {trip.driverFirstName}
                        </Text>
                      )}

                      <Text style={accountStylesCommon.tripRoute}>
                        Rating:{' '}
                        {trip.driverRating != null
                          ? `${trip.driverRating}/5`
                          : 'Not rated'}
                      </Text>
                    </View>

                    <Text style={accountStylesCommon.tripFare}>
                      {trip.fare !== null
                        ? `$${trip.fare.toFixed(2)}`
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
          <>
            {accountMode === 'login' ? (
              <Pressable
                style={accountStyles.primaryButton}
                onPress={login}
              >
                <Text style={accountStylesCommon.buttonText}>
                  Login
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={accountStyles.primaryButton}
                onPress={openAccount}
              >
                <Text style={accountStylesCommon.buttonText}>
                  Open
                </Text>
              </Pressable>
            )}
          </>
        ) : (
        <>
            <Pressable
              style={[
                accountStyles.primaryButton,
                accountAction !== null && { opacity: 0.6 },
              ]}
              onPress={logout}
              disabled={accountAction !== null}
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
              onPress={deleteAccount}
              disabled={accountAction !== null}
            >
              <Text style={accountStylesCommon.buttonText}>
                {accountAction === 'checking-delete'
                  ? 'Checking...'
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