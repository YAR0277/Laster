// Vehicle & documents: edit the truck, its photo, license and insurance.
import { Screen } from '@laster/common/ui';
import { router } from 'expo-router';

import { VehicleForm } from '@/components/VehicleForm';
import { useDriver } from '@/data/driverProvider';

export default function Vehicle() {
  const { driver } = useDriver();
  return (
    <Screen edges={[]}>
      <VehicleForm existing={driver} submitLabel="Save changes" onSaved={() => router.back()} />
    </Screen>
  );
}
