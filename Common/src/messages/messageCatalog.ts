import type { MessageCode } from './messageCodes';

export type AppMessage = {
  title: string;
  message: string;
};

export const messageCatalog: Record<MessageCode, AppMessage> = {
  'TRP-001': {
    title: 'Account Not Approved',
    message:
      'Your account must be fully approved before you can accept trips. Please check your license, insurance, and payout verification status.',
  },
  'TRP-002': {
    title: 'Location Required',
    message: 'Please allow location access to accept a trip.',
  },
  'TRP-003': {
    title: 'Location Error',
    message:
      'Could not determine your current location. Please try again.',
  },
  'TRP-004': {
    title: 'Trip Error',
    message: 'Could not load the pickup coordinates.',
  },
  'TRP-005': {
    title: 'Trip Error',
    message: "The customer's pickup coordinates are missing.",
  },
  'TRP-006': {
    title: 'Arrival Distance Error',
    message: 'Unable to calculate arrival distance.',
  },
  'TRP-007': {
    title: 'Trip Not Accepted',
    message: 'This trip is no longer available.',
  },
  'TRP-008': {
    title: 'Trip Not Accepted',
    message: 'This trip does not have an authorized payment.',
  },
  'TRP-009': {
    title: 'Trip Not Accepted',
    message: 'You can only accept one trip at a time.',
  },
  'TRP-010': {
    title: 'Trip Not Accepted',
    message: 'A Laster driver account is required.',
  },
  'TRP-011': {
    title: 'Account Not Approved',
    message:
      'Your driver account is not active. Please check your account status.',
  },
  'TRP-012': {
    title: 'Trip Not Accepted',
    message: 'The trip could not be accepted. Refresh and try again.',
  },
  'TRP-013': {
    title: 'Trip Error',
    message:
      'An unexpected error occurred while accepting the trip. Please try again.',
  },
};