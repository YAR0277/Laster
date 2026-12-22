// The account icon shown top-right on every page; opens Account.
import { AccountButton } from '@laster/common/ui';
import { router } from 'expo-router';

import { useCustomer } from '@/data/customer';

export function AccountIcon() {
  const { customer } = useCustomer();
  return (
    <AccountButton
      signedIn={!!customer}
      name={customer?.firstName}
      onPress={() => router.navigate('/account')}
    />
  );
}
