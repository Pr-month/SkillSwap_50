import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import { MailService } from './mail.service';

describe('MailService', () => {
  let service: MailService;
  let errorSpy: jest.SpyInstance;

  const from = '"No Reply" <noreply@example.com>';
  const sendMail = jest.fn();

  const createService = async (enabled: boolean): Promise<MailService> => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        { provide: MAIL_TRANSPORTER, useValue: { sendMail } },
        {
          provide: MAIL_OPTIONS,
          useValue: { enabled, from },
        },
      ],
    }).compile();

    return moduleRef.get(MailService);
  };

  beforeEach(() => {
    sendMail.mockReset();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('отправляет письмо с темой и текстом', async () => {
    service = await createService(true);
    sendMail.mockResolvedValue({ messageId: '1' });

    await service.sendUserNotification('user@example.com', {
      subject: 'Новая заявка',
      message: 'Текст письма',
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith({
      from,
      to: 'user@example.com',
      subject: 'Новая заявка',
      text: 'Текст письма',
    });
  });

  it('не отправляет письмо, если отправка выключена', async () => {
    service = await createService(false);

    await service.sendUserNotification('user@example.com', {
      subject: 'Тема',
      message: 'Текст',
    });

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('пробрасывает ошибку SMTP вызывающему коду', async () => {
    service = await createService(true);
    sendMail.mockRejectedValue(new Error('SMTP is down'));

    await expect(
      service.sendUserNotification('user@example.com', {
        subject: 'Тема',
        message: 'Текст',
      }),
    ).rejects.toThrow('SMTP is down');

    expect(errorSpy).toHaveBeenCalled();
  });
});
