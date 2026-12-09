import { submitLogSafely, type AppLogLevel } from '@laster/common';
import Constants from 'expo-constants';
import { supabase } from './supabase';

export function logCustomerEvent(
  level: AppLogLevel,
  functionName: string
): void {
  submitLogSafely(() =>
    supabase.rpc('write_app_log', {
      p_app_version: Constants.expoConfig?.version ?? 'unknown',
      p_app: 'Customer',
      p_level: level,
      p_function: functionName,
    })
  );
}