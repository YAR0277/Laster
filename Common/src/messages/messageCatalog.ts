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
  'TRP-014': {
    title: 'Arrival Not Reported',
    message:
      'Could not report your arrival. Please try again.',
  },
  'TRP-015': {
    title: 'Arrival Error',
    message:
      'An unexpected error occurred while reporting arrival.',
  },
  'TRP-016': {
    title: 'Trip Error',
    message:
      'The trip could not be aborted.',
  },
  'TRP-017': {
    title: 'Trip Error',
    message:
      'An unexpected error occurred while aborting the trip. Please try again.',
  },
  'TRP-018': {
    title: 'Navigation Unavailable',
    message: 'The destination coordinates are missing.',
  },
  'TRP-019': {
    title: 'Navigation Error',
    message: 'Could not open Google Maps.',
  },
  'TRP-020': {
    title: 'Missing Information',
    message: 'Please enter your email address and password.',
  },
  'TRP-021': {
    title: 'Login Error',
    message: 'Unable to log in. Please try again.',
  },
  'TRP-022': {
    title: 'Login Error',
    message: 'An unexpected error occurred while logging in.',
  },
  'TRP-023': {
    title: 'Missing Information',
    message:
      'Please enter your first and last name, phone number, email, and password.',
  },
  'TRP-024': {
    title: 'Invalid Password',
    message: 'Your password must be at least 6 characters.',
  },
  'TRP-025': {
    title: 'Certification Required',
    message:
      'Please confirm that the information you provided is correct before opening your account.',
  },
  'TRP-026': {
    title: 'Account Error',
    message: 'The account could not be created.',
  },
  'TRP-027': {
    title: 'Account Created',
    message:
      'Your account was created, but you will need to log in before submitting your documents.',
  },
  'TRP-028': {
    title: 'Photo Upload Error',
    message: 'The truck photo could not be uploaded.',
  },
  'TRP-029': {
    title: 'Account Opened',
    message:
      'You have opened a Laster driver account and you are now logged in.',
  },
  'TRP-030': {
    title: 'Photo Upload Error',
    message: 'A photo could not be uploaded.',
  },
  'TRP-031': {
    title: 'Account Error',
    message: 'The account could not be updated.',
  },
  'TRP-032': {
    title: 'Account Updated',
    message: 'Your account has been updated.',
  },
  'TRP-033': {
    title: 'Account Error',
    message: 'An unexpected error occurred while updating your account.',
  },
  'TRP-034': {
    title: 'Account Error',
    message: "The driver's current trip could not be checked.",
  },
  'TRP-035': {
    title: 'Cannot Delete Account',
    message:
      'You cannot delete your driver account while you have an accepted trip. Please complete or abort your current trip first.',
  },
  'TRP-036': {
    title: 'Delete Account',
    message:
      'This will permanently delete your Laster driver account and associated data. This action cannot be undone.',
  },
  'TRP-037': {
    title: 'Delete Account Error',
    message: 'The driver account could not be deleted.',
  },
  'TRP-038': {
    title: 'Account Deleted',
    message: 'Your account has been permanently deleted.',
  },
  'TRP-039': {
    title: 'Delete Account Error',
    message: 'The account could not be deleted. Please try again.',
  },
  'TRP-040': {
    title: 'Account Error',
    message: 'An unexpected error occurred while checking your account.',
  },
  'TRP-041': {
    title: 'Logout Error',
    message: 'Unable to log out.',
  },
  'TRP-042': {
    title: 'Logout Error',
    message: 'An unexpected error occurred while logging out.',
  },
  'TRP-043': {
    title: 'Payout Setup Error',
    message: 'Payout setup could not be started. Please try again.',
  },      
};