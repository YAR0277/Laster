import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { appLog } from '../lib/logging';
import { supabase } from '../lib/supabase';

export const BACKGROUND_LOCATION_TASK =
  'laster-driver-background-location';

// The phone reports a new position whenever it thinks the driver moved 25 m.
// Indoors, Wi-Fi and cell positioning jumps around by more than that, so a
// parked phone still reports. Save only real movement (beyond the reported
// accuracy, and at least 25 m), plus a check-in every minute while parked.
const MIN_MOVE_METERS = 25;
const HEARTBEAT_MS = 60_000;
let lastSaved: { latitude: number; longitude: number; at: number } | null = null;

// With a weak signal, saves wait and used to finish in any order, so an older
// position could be stored last. Saves now run one after another, and a
// position older than one already sent is skipped.
let saveQueue: Promise<unknown> = Promise.resolve();
let newestFixSent = 0;

function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function shouldSave(position: Location.LocationObject) {
  if (position.timestamp <= newestFixSent) return false;
  if (!lastSaved) return true;
  if (Date.now() - lastSaved.at >= HEARTBEAT_MS) return true;
  const moved = metersBetween(lastSaved.latitude, lastSaved.longitude, position.coords.latitude, position.coords.longitude);
  return moved >= Math.max(MIN_MOVE_METERS, position.coords.accuracy ?? 0);
}

TaskManager.defineTask(
  BACKGROUND_LOCATION_TASK,
  async ({ data, error }) => {
    if (error) {
      appLog.error(
        'Background GPS task error:',
        error.message
      );
      return;
    }

    if (!data) return;

    const { locations } = data as {
      locations: Location.LocationObject[];
    };

    if (!locations?.length) return;

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        throw new Error(sessionError.message);
      }

      const driverID = session?.user.id;

      if (!driverID) {
        appLog.error('Background GPS update skipped: no authenticated driver session.');
        return;
      }

      // Only the newest position in a batch matters.
      const newest = locations[locations.length - 1];
      for (const position of shouldSave(newest) ? [newest] : []) {
        const location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timestamp: position.timestamp,
        };

        appLog.log(
          'Background GPS position received:',
          driverID,
          location.latitude,
          location.longitude,
          new Date(location.timestamp).toISOString()
        );

        // Count it as saved now: Android can deliver the next batch before
        // this save finishes, and that batch must not save again.
        const previous = lastSaved;
        const previousFix = newestFixSent;
        lastSaved = { latitude: location.latitude, longitude: location.longitude, at: Date.now() };
        newestFixSent = location.timestamp;

        const update = saveQueue.then(async () => {
          const { error: updateError } = await supabase
            .from('driver_locations')
            .upsert(
              {
                driver_id: driverID,
                latitude: location.latitude,
                longitude: location.longitude,
              },
              {
                onConflict: 'driver_id',
              }
            );

          if (updateError) {
            throw new Error(updateError.message);
          }

          appLog.log(
            'Background driver location successfully saved:',
            driverID,
            location.latitude,
            location.longitude,
            new Date(location.timestamp).toISOString()
          );
        });
        saveQueue = update.catch(() => undefined);

        try {
          await update;
        } catch (error) {
          // Not saved: the next position tries again.
          lastSaved = previous;
          if (newestFixSent === location.timestamp) newestFixSent = previousFix;
          const updateError =
            error instanceof Error
              ? error
              : new Error('Unknown location update error.');

          appLog.error(
            'Background driver location update failed:',
            driverID,
            updateError.message
          );
        } finally {
        }
      }
    } catch (error) {
      appLog.error(
        'Background GPS processing failed:',
        error instanceof Error
          ? error.message
          : 'Unknown background GPS error.'
      );
    }
  }
);
