// The account icon shown top-right on every page; opens Account.
import { AccountButton } from '@laster/common/ui';
import { router } from 'expo-router';

import { useDriver } from '@/data/driverProvider';

export function AccountIcon() {
  const { driver } = useDriver();
  return <AccountButton signedIn={!!driver} name={driver?.firstName} onPress={() => router.navigate('/account')} />;
}
