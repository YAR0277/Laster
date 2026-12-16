import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { appLog } from '../lib/logging';
import { supabase } from '../lib/supabase';

export const BACKGROUND_LOCATION_TASK =
  'laster-driver-background-location';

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
        appLog.error(
          'Background GPS update skipped: no authenticated driver session.'
        );
        return;
      }

      for (const position of locations) {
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

        const update = (async () => {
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
        })();

        try {
          await update;
        } catch (error) {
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
