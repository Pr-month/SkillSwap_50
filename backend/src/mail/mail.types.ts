export interface MailNotificationPayload {
  subject: string;
  message: string;
}

export interface MailDeliveryOptions {
  /** Отправка включена (MAIL_ENABLED=true). */
  enabled: boolean;
  /** Адрес отправителя из конфига. */
  from: string;
}
