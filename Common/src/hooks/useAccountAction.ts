import { useState } from 'react';

export type AccountAction =
  | 'login'
  | 'update'
  | 'logout'
  | 'checking-delete'
  | 'delete'
  | null;

export function useAccountAction() {
  const [accountAction, setAccountAction] =
    useState<AccountAction>(null);

  return {
    accountAction,
    setAccountAction,
    isAccountBusy: accountAction !== null,
  };
}