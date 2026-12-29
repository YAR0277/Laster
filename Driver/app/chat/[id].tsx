// Chat with the customer of a haul (ported from the shared design).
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
  const name = haul.customerFirstName?.trim() || 'the customer';
  const open = ['Accepted', 'ArrivedAtPickup', 'ArrivedAtDestination'].includes(haul.status);
  return (
    <>
      <Stack.Screen options={{ title: haul.customerFirstName?.trim() ? `Chat with ${haul.customerFirstName.trim()}` : 'Chat with customer' }} />
      <ChatView supabase={supabase} tripID={haul.tripID} me={user?.id} otherName={name} canSend={open} />
    </>
  );
}
