// Protection photos: the driver photographs the item loaded at pickup and
// delivered at drop-off. Stored like the customer's item photo (public URL
// in cargo-photos) and saved on the haul by driver_set_haul_photo().
import { File } from 'expo-file-system';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

import { kb } from '@laster/common/ui';

import { appLog } from './logging';
import { supabase } from './supabase';

export async function saveHaulPhoto(tripID: string, kind: 'loaded' | 'delivered', uri: string): Promise<string> {
  const started = Date.now();
  const secs = () => ((Date.now() - started) / 1000).toFixed(1);
  const bytes = await new File(uri).arrayBuffer();
  const fileName = `${kind}/${uuidv4()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from('cargo-photos')
    .upload(fileName, bytes, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) {
    appLog.error(`Haul photo (${kind}) not uploaded (${kb(bytes.byteLength)}, ${secs()} s):`, tripID, uploadError.message);
    throw new Error(`The photo could not be uploaded: ${uploadError.message}`);
  }
  appLog.log(`Haul photo (${kind}) uploaded (${kb(bytes.byteLength)}, ${secs()} s):`, tripID, fileName);
  const url = supabase.storage.from('cargo-photos').getPublicUrl(fileName).data.publicUrl;
  const { error } = await supabase.rpc('driver_set_haul_photo', { p_trip_id: tripID, p_kind: kind, p_url: url });
  if (error) {
    appLog.error(`Haul photo (${kind}) not saved on the haul (${secs()} s):`, tripID, error.message);
    throw new Error(error.message);
  }
  appLog.log(`Haul photo (${kind}) saved on the haul (${secs()} s total):`, tripID);
  return url;
}
