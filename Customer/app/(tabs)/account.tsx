// Account (as in the shared design): who is signed in, your details, the saved
// payment card (entered once, used for every haul), help, sign out.
import { formatPhoneNumber } from '@laster/common';
import { Button, Card, colors, Field, H2, Notice, Row, Screen, splitName, T, type NoticeKind } from '@laster/common/ui';
import { useStripe } from '@stripe/stripe-react-native';
import { useState } from 'react';
import { Alert, Linking } from 'react-native';

import { useCustomer, type Customer } from '@/data/customer';
import { callApi } from '@/lib/api';
import { supabase } from '@/lib/supabase';

type Msg = { kind: NoticeKind; text: string } | null;

export default function Account() {
  const { customer } = useCustomer();
  return <Screen edges={[]}>{customer ? <SignedIn customer={customer} /> : null}</Screen>;
}

function SignedIn({ customer }: { customer: Customer }) {
  const { setCustomer } = useCustomer();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [name, setName] = useState(`${customer.firstName} ${customer.lastName}`.trim());
  const [phone, setPhone] = useState(formatPhoneNumber(customer.phone ?? ''));
  const [detailsMsg, setDetailsMsg] = useState<Msg>(null);
  const [cardMsg, setCardMsg] = useState<Msg>(null);
  const [accountMsg, setAccountMsg] = useState<Msg>(null);
  const [signOutMsg, setSignOutMsg] = useState<Msg>(null);
  const hasCard = !!customer.paymentMethodLast4;

  const save = async () => {
    setDetailsMsg(null);
    const { firstName, lastName } = splitName(name);
    if (!firstName || phone.replace(/\D/g, '').length < 10) {
      return setDetailsMsg({ kind: 'danger', text: 'Enter your name and a valid phone number.' });
    }
    const update = { first_name: firstName, last_name: lastName, phone: phone.trim() };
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

  const signOut = async () => {
    setSignOutMsg(null);
    const { error } = await supabase.auth.signOut();
    if (error) return setSignOutMsg({ kind: 'danger', text: error.message });
    setCustomer(null);
  };

  const deleteAccount = async () => {
    setAccountMsg(null);
    const { data: active, error } = await supabase
      .from('trips')
      .select('trip_id')
      .eq('customer_id', customer.customerID)
      .in('status', ['Requested', 'Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'])
      .limit(1)
      .maybeSingle();
    if (error) return setAccountMsg({ kind: 'danger', text: error.message });
    if (active) return setAccountMsg({ kind: 'warn', text: 'You have a haul waiting for a driver or under way. Finish or cancel it before deleting your account.' });

    Alert.alert('Delete account', 'This removes all your personal data from Laster. Haul records are kept. This cannot be undone.', [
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
      <Card>
        <T muted small>Signed in as</T>
        <T bold>{customer.email}</T>
      </Card>

      <Card>
        <H2>Your details</H2>
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
        <Field
          label="Mobile phone"
          value={phone}
          onChangeText={(t) => setPhone(formatPhoneNumber(t))}
          keyboardType="phone-pad"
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
        <H2>Help</H2>
        <T muted>Problem with a haul? Contact us with the haul code from “My hauls”.</T>
        <Button kind="secondary" title="lasterapp.com" onPress={() => Linking.openURL('https://lasterapp.com')} />
      </Card>

      {signOutMsg ? <Notice kind={signOutMsg.kind} text={signOutMsg.text} /> : null}
      <Button kind="secondary" title="Sign out" onPress={signOut} />

      <Card style={{ borderWidth: 1, borderColor: colors.danger }}>
        <H2 style={{ color: colors.danger }}>Danger zone</H2>
        <T muted>Deleting your account removes all your personal data from Laster. Your haul records are kept. This cannot be undone.</T>
        {accountMsg ? <Notice kind={accountMsg.kind} text={accountMsg.text} /> : null}
        <Button kind="dangerOutline" title="Delete account" onPress={deleteAccount} />
      </Card>
    </>
  );
}
