// Chat with the driver of a haul (ported from the shared design).
import { ChatView, Loading } from '@laster/common/ui';
import { Stack, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/data/auth';
import { useTrip } from '@/data/trip';
import { supabase } from '@/lib/supabase';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { trips } = useTrip();
  const haul = trips.find((t) => t.tripID === id);
  if (!haul) return <Loading label="Loading the chat…" />;
  const name = haul.driverFirstName?.trim() || 'your driver';
  const open = !!haul.driverID && ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'].includes(haul.status);
  return (
    <>
      <Stack.Screen options={{ title: haul.driverFirstName?.trim() ? `Chat with ${haul.driverFirstName.trim()}` : 'Chat with driver' }} />
      <ChatView supabase={supabase} tripID={haul.tripID} me={user?.id} otherName={name} canSend={open} />
    </>
  );
}
