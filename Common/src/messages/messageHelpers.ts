import { messageCatalog } from './messageCatalog';
import type { MessageCode } from './messageCodes';
import { MESSAGE_CODES } from './messageCodes';

export function getAppMessage(
  code: MessageCode,
  detail?: string
) {
  const message = messageCatalog[code];

  return {
    title: message.title,
    message: detail
      ? `${message.message}\n\n${detail}`
      : message.message,
  };
}

export function getMessageCode(message: string): MessageCode {
  if (message === 'This trip is no longer available.') {
    return MESSAGE_CODES.TRIP_NOT_AVAILABLE;
  }

  if (message === 'This trip does not have an authorized payment.') {
    return MESSAGE_CODES.TRIP_PAYMENT_NOT_AUTHORIZED;
  }

  if (message === 'You can only accept one trip at a time.') {
    return MESSAGE_CODES.DRIVER_ALREADY_HAS_ACTIVE_TRIP;
  }

  if (message === 'A Laster driver account is required.') {
    return MESSAGE_CODES.DRIVER_ACCOUNT_REQUIRED;
  }

  if (message.startsWith('Your driver account is not active.')) {
    return MESSAGE_CODES.DRIVER_NOT_ACTIVE;
  }

  return MESSAGE_CODES.TRIP_ACCEPTANCE_FAILED;
}