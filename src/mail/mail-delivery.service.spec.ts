import type { Transporter } from 'nodemailer';
import { MailDeliveryService } from './mail-delivery.service';

describe('MailDeliveryService', () => {
  const sendMail = jest.fn();
  const transporter = { sendMail } as unknown as Transporter;
  const from = '"No Reply" <noreply@example.com>';

  beforeEach(() => {
    jest.clearAllMocks();
    sendMail.mockResolvedValue({ messageId: '1' });
  });

  it('отправляет письмо через SMTP с темой и текстом', async () => {
    const service = new MailDeliveryService(
      { enabled: true, from },
      transporter,
    );

    await service.send('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });

    expect(sendMail).toHaveBeenCalledWith({
      from,
      to: 'user@example.com',
      subject: 'Тема',
      text: 'Текст',
    });
  });

  it('не ходит в SMTP, если отправка выключена', async () => {
    const service = new MailDeliveryService(
      { enabled: false, from },
      transporter,
    );

    await service.send('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('пробрасывает ошибку SMTP, чтобы BullMQ повторил задачу', async () => {
    const service = new MailDeliveryService(
      { enabled: true, from },
      transporter,
    );
    sendMail.mockRejectedValueOnce(new Error('SMTP is down'));

    await expect(
      service.send('user@example.com', {
        subject: 'Тема',
        text: 'Текст',
      }),
    ).rejects.toThrow('SMTP is down');
  });
});
