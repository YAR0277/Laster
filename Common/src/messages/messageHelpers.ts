import { messageCatalog } from './messageCatalog';
import type { MessageCode } from './messageCodes';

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