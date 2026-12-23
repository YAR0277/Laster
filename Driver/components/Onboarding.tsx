// A signed-in account with no driver record yet: become a driver.
import { AppHeader, Button, Screen, T } from '@laster/common/ui';

import { AccountIcon } from '@/components/AccountIcon';
import { VehicleForm } from '@/components/VehicleForm';
import { supabase } from '@/lib/supabase';

export default function Onboarding() {
  return (
    <>
      <AppHeader app="driver" title="Become a Laster driver" account={<AccountIcon />} />
      <Screen edges={[]}>
        <T muted>
          Tell us about your truck. Our team reviews new drivers within 1–2 business days. Once approved, you&apos;ll set up
          payouts and can start accepting hauls.
        </T>
        <VehicleForm existing={null} onSaved={() => undefined} submitLabel="Submit for review" />
        <Button kind="ghost" title="Sign out" onPress={() => supabase.auth.signOut()} />
      </Screen>
    </>
  );
}
