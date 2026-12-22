// A signed-in account with no driver record yet: become a driver.
import { Button, H1, Screen, T, TitleRow } from '@laster/common/ui';
import { View } from 'react-native';

import { AccountIcon } from '@/components/AccountIcon';
import { VehicleForm } from '@/components/VehicleForm';
import { supabase } from '@/lib/supabase';

export default function Onboarding() {
  return (
    <Screen>
      <TitleRow account={<AccountIcon />}>
        <View style={{ gap: 6 }}>
          <H1>Become a Laster driver</H1>
          <T muted>
            Tell us about your truck. Our team reviews new drivers within 1–2 business days. Once approved, you&apos;ll set up
            payouts and can start accepting hauls.
          </T>
        </View>
      </TitleRow>
      <VehicleForm existing={null} onSaved={() => undefined} submitLabel="Submit for review" />
      <Button kind="ghost" title="Sign out" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
