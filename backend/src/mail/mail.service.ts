import { Injectable, Logger } from '@nestjs/common';
import { EmailQueueService } from './email-queue.service';
import { MailDeliveryService } from './mail-delivery.service';
import type {
  EnqueueEmailOptions,
  MailNotificationPayload,
  NewRequestEmail,
  RegistrationEmailUser,
  RequestStatusEmail,
} from './mail.types';

/**
 * Фасад почтовых уведомлений. Сначала пытается поставить письмо в BullMQ,
 * а если очередь выключена или Redis недоступен — отправляет письмо напрямую.
 * Благодаря этому регистрация и заявки не падают из-за почтовой инфраструктуры.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly queue: EmailQueueService,
    private readonly delivery: MailDeliveryService,
  ) {}

  async sendUserNotification(
    to: string,
    payload: MailNotificationPayload,
    options: EnqueueEmailOptions = {},
  ): Promise<'queued' | 'sent-direct'> {
    if (this.queue.enabled) {
      try {
        await this.queue.enqueue({ to, ...payload }, options);
        return 'queued';
      } catch (error) {
        this.logger.error(
          `Не удалось поставить письмо в очередь, отправляю напрямую: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    await this.delivery.send(to, payload);
    return 'sent-direct';
  }

  /** Письмо-подтверждение успешной регистрации. */
  sendRegistrationConfirmation(user: RegistrationEmailUser) {
    return this.sendUserNotification(
      user.email,
      {
        subject: 'Добро пожаловать в SkillSwap',
        text: [
          `Здравствуйте, ${user.name}!`,
          'Ваша регистрация на платформе SkillSwap успешно подтверждена.',
          'Теперь вы можете добавить навыки, которым готовы научить, и навыки, которым хотите научиться.',
          'Найти пару для обмена навыками можно в разделе заявок.',
        ].join('\n\n'),
      },
      { jobId: `registration-confirmation-${user.id}` },
    );
  }

  /** Письмо получателю о новой входящей заявке. */
  sendNewRequestNotification(data: NewRequestEmail) {
    return this.sendUserNotification(
      data.receiver.email,
      {
        subject: 'Новая заявка на обмен навыками',
        text: [
          `Здравствуйте, ${data.receiver.name}!`,
          `Пользователь ${data.senderName} отправил вам заявку на обмен навыками.`,
          `Предлагаемый навык: «${data.offeredSkillTitle}».`,
          `Желаемый навык: «${data.requestedSkillTitle}».`,
          `Номер заявки: #${data.requestId}.`,
          'Ответить на заявку можно в личном кабинете SkillSwap.',
        ].join('\n\n'),
      },
      { jobId: `request-${data.requestId}-new` },
    );
  }

  /** Письмо отправителю о том, что заявку приняли или отклонили. */
  sendRequestStatusNotification(data: RequestStatusEmail) {
    const accepted = data.status === 'accepted';
    return this.sendUserNotification(
      data.sender.email,
      {
        subject: accepted
          ? 'Заявка на обмен принята'
          : 'Заявка на обмен отклонена',
        text: [
          `Здравствуйте, ${data.sender.name}!`,
          accepted
            ? `Пользователь ${data.receiverName} принял вашу заявку на обмен навыками.`
            : `Пользователь ${data.receiverName} отклонил вашу заявку на обмен навыками.`,
          `Вы предлагали: «${data.offeredSkillTitle}».`,
          `Вы хотели получить: «${data.requestedSkillTitle}».`,
          `Номер заявки: #${data.requestId}.`,
          accepted
            ? 'Свяжитесь с пользователем, чтобы договориться о занятии.'
            : 'Вы можете отправить заявку другому пользователю.',
        ].join('\n\n'),
      },
      { jobId: `request-${data.requestId}-${data.status}` },
    );
  }
}
