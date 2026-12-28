// Removing a person's personal data when they delete their account: their
// copies on past hauls are blanked and their photos and documents deleted.
// The haul records themselves stay (code, item, fare, dates, status).
import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

type StorageFile = { bucket: string; path: string };

/** The bucket and path of a public Storage link to this project, or null. */
export function storageFile(url: string | null | undefined, supabaseUrl: string): StorageFile | null {
  const prefix = `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/`;
  if (!url || !url.startsWith(prefix)) return null;
  const rest = decodeURIComponent(url.slice(prefix.length).split('?')[0]);
  const slash = rest.indexOf('/');
  if (slash < 1 || slash === rest.length - 1) return null;
  return { bucket: rest.slice(0, slash), path: rest.slice(slash + 1) };
}

/** Deletes Storage files, grouped by bucket. Files already gone are fine. */
export async function removeFiles(admin: SupabaseClient, files: (StorageFile | null)[]) {
  const byBucket = new Map<string, Set<string>>();
  for (const f of files) {
    if (!f) continue;
    if (!byBucket.has(f.bucket)) byBucket.set(f.bucket, new Set());
    byBucket.get(f.bucket)!.add(f.path);
  }
  for (const [bucket, set] of byBucket) {
    const paths = [...set];
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) throw new Error(`The photos could not be deleted: ${error.message}`);
    }
  }
}

/** Every file in a bucket folder (one level), e.g. a driver's documents. */
export async function folderFiles(admin: SupabaseClient, bucket: string, folder: string): Promise<StorageFile[]> {
  const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000 });
  if (error) throw new Error(`The documents could not be listed: ${error.message}`);
  return (data ?? []).filter((o) => o.id).map((o) => ({ bucket, path: `${folder}/${o.name}` }));
}

/** A customer's details on their hauls, as left after they delete their account. */
export const BLANK_CUSTOMER_ON_TRIP = {
  customer_first_name: '',
  phone: '',
  from_location: '',
  to_location: '',
  trip_from_lat: null,
  trip_from_lon: null,
  trip_to_lat: null,
  trip_to_lon: null,
  cargo_photo: '',
  extra_cargo_photos: [],
  loaded_photo: '',
  delivered_photo: '',
};

/** A driver's details on their hauls, as left after they delete their account. */
export const BLANK_DRIVER_ON_TRIP = {
  driver_first_name: '',
  truck: '',
  truck_photo: '',
  driver_location_at_acceptance_lat: null,
  driver_location_at_acceptance_lon: null,
};
