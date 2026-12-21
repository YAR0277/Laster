import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

/**
 * Calls an action of the single `api` edge function and returns its JSON.
 * Throws an Error carrying the server's own message (not the generic
 * "non-2xx status code"), so screens can show what went wrong.
 */
export async function callApi<T = Record<string, unknown>>(action: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(`api?action=${action}`, { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      if (details?.error) message = String(details.error);
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}
