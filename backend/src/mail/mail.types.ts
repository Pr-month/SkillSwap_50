export interface MailNotificationPayload {
  subject: string;
  text: string;
}

export interface EmailJobData extends MailNotificationPayload {
  to: string;
}

export interface EnqueueEmailOptions {
  /**
   * Необязательный идемпотентный ключ. BullMQ не даст добавить вторую задачу
   * с тем же jobId, пока первая ещё хранится в Redis.
   */
  jobId?: string;
}

export interface MailDeliveryOptions {
  enabled: boolean;
  from: string;
}

export interface RegistrationEmailUser {
  id: number;
  name: string;
  email: string;
}

export interface NewRequestEmail {
  requestId: number;
  receiver: RegistrationEmailUser;
  senderName: string;
  offeredSkillTitle: string;
  requestedSkillTitle: string;
}

export interface RequestStatusEmail {
  requestId: number;
  sender: RegistrationEmailUser;
  receiverName: string;
  status: 'accepted' | 'rejected';
  offeredSkillTitle: string;
  requestedSkillTitle: string;
}
