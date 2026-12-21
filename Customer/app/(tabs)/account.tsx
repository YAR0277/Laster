// Account: log in or open an account; then details, the saved payment card
// (entered once, used for every haul), app info, log out and delete account.
import { formatPhoneNumber } from '@laster/common';
import { Button, Card, Choice, Divider, Field, H1, H2, Notice, Row, Screen, T, type NoticeKind } from '@laster/common/ui';
import { useStripe } from '@stripe/stripe-react-native';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Linking } from 'react-native';

import { useAuth } from '@/data/auth';
import { useCustomer, type Customer } from '@/data/customer';
import { callApi } from '@/lib/api';
import { supabase } from '@/lib/supabase';

type Msg = { kind: NoticeKind; text: string } | null;

export default function Account() {
  const { user } = useAuth();
  const { customer } = useCustomer();
  return <Screen>{user && customer ? <SignedIn customer={customer} /> : <SignedOut />}</Screen>;
}

function SignedOut() {
  const { setCustomer } = useCustomer();
  const [mode, setMode] = useState<'login' | 'open'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState<Msg>(null);

  const login = async () => {
    setMsg(null);
    if (!email.trim() || !password) return setMsg({ kind: 'danger', text: 'Enter your email and password.' });
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setMsg({ kind: 'danger', text: error.message });
    setPassword('');
  };

  const openAccount = async () => {
    setMsg(null);
    if (!firstName.trim() || !lastName.trim() || !phone.trim() || !email.trim() || !password) {
      return setMsg({ kind: 'danger', text: 'Please fill in every field.' });
    }
    if (password.length < 6) return setMsg({ kind: 'danger', text: 'Use a password of at least 6 characters.' });

    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error || !data.user) return setMsg({ kind: 'danger', text: error?.message ?? 'The account could not be opened.' });

    const row = {
      customer_id: data.user.id,
      auth_user_id: data.user.id,
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      payment: 'No card saved',
    };
    const { error: customerError } = await supabase.from('customers').insert(row);
    if (customerError) return setMsg({ kind: 'danger', text: customerError.message });

    if (!data.session) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) {
        return setMsg({ kind: 'info', text: 'Your account is open. Check your email to confirm it, then log in.' });
      }
    }
    setCustomer({
      customerID: data.user.id,
      firstName: row.first_name,
      lastName: row.last_name,
      phone: row.phone,
      email: row.email,
      payment: row.payment,
    });
    setPassword('');
  };

  return (
    <>
      <H1>Account</H1>
      <T muted>Log in or open an account to request a haul.</T>
      <Choice
        value={mode}
        onChange={(m) => {
          setMode(m);
          setMsg(null);
        }}
        options={[
          { value: 'login', label: 'Log in' },
          { value: 'open', label: 'Open account' },
        ]}
      />
      <Card>
        {mode === 'open' ? (
          <>
            <Field label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
            <Field label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
            <Field
              label="Mobile phone"
              value={phone}
              onChangeText={(t) => setPhone(formatPhoneNumber(t))}
              keyboardType="phone-pad"
              hint="Your driver sees this number during a haul."
            />
          </>
        ) : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
        {msg ? <Notice kind={msg.kind} text={msg.text} /> : null}
        {mode === 'login' ? <Button title="Log in" onPress={login} /> : <Button title="Open account" onPress={openAccount} />}
      </Card>
    </>
  );
}

function SignedIn({ customer }: { customer: Customer }) {
  const { setCustomer } = useCustomer();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [firstName, setFirstName] = useState(customer.firstName);
  const [lastName, setLastName] = useState(customer.lastName);
  const [phone, setPhone] = useState(formatPhoneNumber(customer.phone ?? ''));
  const [detailsMsg, setDetailsMsg] = useState<Msg>(null);
  const [cardMsg, setCardMsg] = useState<Msg>(null);
  const [accountMsg, setAccountMsg] = useState<Msg>(null);
  const hasCard = !!customer.paymentMethodLast4;

  const save = async () => {
    setDetailsMsg(null);
    if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
      return setDetailsMsg({ kind: 'danger', text: 'Name and phone are required.' });
    }
    const update = { first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim() };
    const { error } = await supabase.from('customers').update(update).eq('customer_id', customer.customerID);
    if (error) return setDetailsMsg({ kind: 'danger', text: error.message });
    setCustomer({ ...customer, firstName: update.first_name, lastName: update.last_name, phone: update.phone });
    setDetailsMsg({ kind: 'success', text: 'Saved' });
  };

  const saveCard = async () => {
    setCardMsg(null);
    try {
      const setup = await callApi<{ setupIntentClientSecret: string; customerId: string; ephemeralKeySecret: string }>(
        'customer_payment_setup'
      );
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'Laster',
        customerId: setup.customerId,
        customerEphemeralKeySecret: setup.ephemeralKeySecret,
        setupIntentClientSecret: setup.setupIntentClientSecret,
        returnURL: 'laster://stripe-redirect',
        allowsDelayedPaymentMethods: false,
      });
      if (initError) throw new Error(initError.message);

      const { error: presentError } = await presentPaymentSheet();
      if (presentError) {
        if (presentError.code === 'Canceled') return;
        throw new Error(presentError.message);
      }

      const setupIntentId = setup.setupIntentClientSecret.split('_secret_')[0];
      const card = await callApi<{ status: string; brand: string; last4: string; expMonth: number; expYear: number }>(
        'customer_verify_payment',
        { setupIntentId }
      );
      if (card.status !== 'saved') throw new Error('The card could not be verified.');

      const label = `${String(card.brand).toUpperCase()} ending in ${card.last4}`;
      setCustomer({
        ...customer,
        payment: label,
        paymentMethodBrand: card.brand,
        paymentMethodLast4: card.last4,
        paymentMethodExpMonth: card.expMonth,
        paymentMethodExpYear: card.expYear,
      });
      setCardMsg({ kind: 'success', text: `Your ${label} is saved for Laster hauls.` });
    } catch (e) {
      setCardMsg({ kind: 'danger', text: e instanceof Error ? e.message : 'The card could not be saved.' });
    }
  };

  const logout = async () => {
    setAccountMsg(null);
    const { error } = await supabase.auth.signOut();
    if (error) return setAccountMsg({ kind: 'danger', text: error.message });
    setCustomer(null);
  };

  const deleteAccount = async () => {
    setAccountMsg(null);
    const { data: active, error } = await supabase
      .from('trips')
      .select('trip_id')
      .eq('customer_id', customer.customerID)
      .in('status', ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'])
      .limit(1)
      .maybeSingle();
    if (error) return setAccountMsg({ kind: 'danger', text: error.message });
    if (active) return setAccountMsg({ kind: 'warn', text: 'You have a haul in progress. Finish it before deleting your account.' });

    Alert.alert('Delete account', 'This closes your account. Haul records are kept. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete account',
        style: 'destructive',
        onPress: async () => {
          try {
            const result = await callApi<{ success?: boolean }>('delete_customer');
            if (!result.success) throw new Error('The account could not be deleted.');
            setCustomer(null);
            await supabase.auth.signOut();
          } catch (e) {
            setAccountMsg({ kind: 'danger', text: e instanceof Error ? e.message : 'The account could not be deleted.' });
          }
        },
      },
    ]);
  };

  const expires =
    customer.paymentMethodExpMonth && customer.paymentMethodExpYear
      ? `${String(customer.paymentMethodExpMonth).padStart(2, '0')}/${String(customer.paymentMethodExpYear).slice(-2)}`
      : null;

  return (
    <>
      <H1>Account</H1>
      <Card>
        <T muted small>Signed in as</T>
        <T bold>{customer.email}</T>
      </Card>

      <Card>
        <H2>Your details</H2>
        <Field label="First name" value={firstName} onChangeText={setFirstName} />
        <Field label="Last name" value={lastName} onChangeText={setLastName} />
        <Field
          label="Mobile phone"
          value={phone}
          onChangeText={(t) => setPhone(formatPhoneNumber(t))}
          keyboardType="phone-pad"
          hint="Your driver sees this number during a haul."
        />
        {detailsMsg ? <Notice kind={detailsMsg.kind} text={detailsMsg.text} /> : null}
        <Button title="Save" onPress={save} />
      </Card>

      <Card>
        <H2>Payment</H2>
        {hasCard ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold>💳 {String(customer.paymentMethodBrand ?? 'Card').toUpperCase()} •••• {customer.paymentMethodLast4}</T>
            {expires ? <T small muted>Expires {expires}</T> : null}
          </Row>
        ) : (
          <T muted>No card saved yet. Add one once and use it for every haul.</T>
        )}
        <T small muted>We place a hold when you request a haul and charge the card only when you complete it.</T>
        {cardMsg ? <Notice kind={cardMsg.kind} text={cardMsg.text} /> : null}
        <Button kind={hasCard ? 'secondary' : 'primary'} title={hasCard ? 'Replace card' : 'Add a card'} onPress={saveCard} />
      </Card>

      <Card>
        <H2>About</H2>
        <Row style={{ justifyContent: 'space-between' }}>
          <T muted>App version</T>
          <T>{Constants.expoConfig?.version ?? 'Unknown'}</T>
        </Row>
        <Divider />
        <Button kind="ghost" title="lasterapp.com" onPress={() => Linking.openURL('https://lasterapp.com')} />
      </Card>

      {accountMsg ? <Notice kind={accountMsg.kind} text={accountMsg.text} /> : null}
      <Button kind="secondary" title="Log out" onPress={logout} />
      <Button kind="ghost" title="Delete account" onPress={deleteAccount} style={{ marginTop: 4 }} />
    </>
  );
}
