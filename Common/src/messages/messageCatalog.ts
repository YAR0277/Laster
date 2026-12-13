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
  'TRP-044': {
    title: 'Location Required',
    message:
      'Please allow Laster to access your location to request a pickup.',
  },
  'TRP-045': {
    title: 'Internet Connection Timeout',
    message:
      'Secure a stable internet connection then restart the App and try again.',
  },
  'TRP-046': {
    title: 'Destination Required',
    message: 'Please enter a destination.',
  },
  'TRP-047': {
    title: 'Destination Not Found',
    message: 'Please check the address and try again.',
  },
  'TRP-048': {
    title: 'Location Error',
    message: 'Could not look up the destination. Please try again.',
  },
  'TRP-049': {
    title: 'Camera Permission',
    message: 'Laster needs camera access to photograph your cargo.',
  },
  'TRP-050': {
    title: 'Camera Error',
    message: 'Unable to access the camera.',
  },
  'TRP-051': {
    title: 'Camera Error',
    message: 'Unable to take the cargo photo.',
  },
  'TRP-052': {
    title: 'Customer Account Required',
    message:
      'Please log in or open a Laster customer account before requesting a trip.',
  },
  'TRP-053': {
    title: 'Missing Information',
    message:
      'Please enter a destination, Cargo, First Name, Phone, and Payment information.',
  },
  'TRP-054': {
    title: 'Location Required',
    message: 'Laster needs your current location to request a pickup.',
  },
  'TRP-055': {
    title: 'Destination Not Located',
    message: 'Please search for and select a valid destination first.',
  },
  'TRP-056': {
    title: 'Route Not Ready',
    message:
      'Please select both locations and wait for the distance and fare to be calculated.',
  },
  'TRP-057': {
    title: 'Photo Upload Error',
    message: 'The cargo photo could not be uploaded.',
  },
  'TRP-058': {
    title: 'Trip Error',
    message: 'The trip could not be requested.',
  },
  'TRP-059': {
    title: 'Trip Requested',
    message: 'Your trip has been requested.',
  },
  'TRP-060': {
    title: 'Trip Error',
    message:
      'An unexpected error occurred while requesting your trip. Please try again.',
  },
  'TRP-061': {
    title: 'Trip Error',
    message: 'The trip could not be completed.',
  },
  'TRP-062': {
    title: 'Trip Error',
    message: 'An unexpected error occurred. Please try again.',
  },
  'TRP-063': {
    title: 'Trip Error',
    message: 'The trip could not be aborted.',
  },
  'TRP-064': {
    title: 'Trip Error',
    message:
      'An unexpected error occurred while aborting your trip. Please try again.',
  },
  'TRP-065': {
    title: 'Missing Information',
    message:
      'Please enter your first name, last name, phone, email, and password.',
  },
  'TRP-066': {
    title: 'Invalid Password',
    message: 'Your password must be at least 6 characters.',
  },
  'TRP-067': {
    title: 'Account Error',
    message: 'The account could not be created.',
  },
  'TRP-068': {
    title: 'Account Opened',
    message:
      'You have opened an account, but you will need to log in.',
  },
  'TRP-069': {
    title: 'Account Opened',
    message:
      'You have opened an account, and you are now logged in.',
  },
  'TRP-070': {
    title: 'Missing Information',
    message: 'Please enter your email and password.',
  },
  'TRP-071': {
    title: 'Login Error',
    message: 'Unable to log in. Please try again.',
  },
  'TRP-072': {
    title: 'Login Error',
    message: 'The account could not be logged in.',
  },
  'TRP-073': {
    title: 'Login Required',
    message: 'Please log in to add a payment card.',
  },
  'TRP-074': {
    title: 'Card Saved',
    message: 'Your payment card is saved for Laster payments.',
  },
  'TRP-075': {
    title: 'Payment Setup Error',
    message: 'Unable to save your card.',
  },
  'TRP-076': {
    title: 'Logout Error',
    message: 'Unable to log out.',
  },
  'TRP-077': {
    title: 'Logout Error',
    message: 'An unexpected error occurred while logging out.',
  },
  'TRP-078': {
    title: 'Missing Information',
    message:
      'Please enter your first name, last name, and phone number.',
  },
  'TRP-079': {
    title: 'Account Updated',
    message: 'Your account has been updated.',
  },
  'TRP-080': {
    title: 'Update Error',
    message: 'Your account information could not be updated.',
  },
  'TRP-081': {
    title: 'Cannot Delete Account',
    message:
      'You cannot delete your account while you have an accepted trip. Please complete or abort your current trip first.',
  },
  'TRP-082': {
    title: 'Delete Account',
    message:
      'This will close your account. Trip information will be retained. This action cannot be undone.',
  },
  'TRP-083': {
    title: 'Account Deleted',
    message: 'Your account has been deleted.',
  },
  'TRP-084': {
    title: 'Delete Error',
    message: 'Your account could not be deleted.',
  },
  'TRP-085': {
    title: 'Delete Error',
    message: 'Your account could not be checked for deletion.',
  },
  'TRP-086': {
    title: 'Choose a Location',
    message: 'Search for an address or tap the map first.',
  },
  'TRP-087': {
    title: 'Choose a Location',
    message: 'Search for an address or tap the map first.',
  },
  'TRP-088': {
    title: 'Invalid Radius',
    message: 'Enter a radius greater than zero miles.',
  },
  'TRP-089': {
    title: 'Settings Saved',
    message: '',
  },
  'TRP-090': {
    title: 'Save Error',
    message: 'Could not save your trip search radius. Please try again.',
  },
  'TRP-091': {
    title: 'Payouts',
    message: 'Unable to load payout information. Please try again.',
  },
  'TRP-092': {
    title: 'Confirm instant payout',
    message: 'Request this instant payout?',
  },
  'TRP-093': {
    title: 'Payout requested',
    message: 'Your instant payout request was submitted.',
  },
  'TRP-094': {
    title: 'Instant payout',
    message: 'Unable to submit your payout request. Please try again.',
  },
  'TRP-095': {
    title: 'Trip Completed',
    message: 'Please go to Payouts to review your payout options.',
  },
  'TRP-096': {
    title: 'Pickup Location Changed',
    message: 'Your pickup location has changed. Please request the trip again.',
  },
  'TRP-097': {
    title: 'Trip Aborted by Driver',
    message: 'Your driver has aborted the trip.',
  },  
};