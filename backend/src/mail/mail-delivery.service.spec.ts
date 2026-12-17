import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MAIL_OPTIONS, MAIL_TRANSPORTER } from './mail.constants';
import { MailDeliveryService } from './mail-delivery.service';

describe('MailDeliveryService', () => {
  let service: MailDeliveryService;
  let errorSpy: jest.SpyInstance;
  let logSpy: jest.SpyInstance;

  const from = '"No Reply" <noreply@example.com>';
  const sendMail = jest.fn();
  const verify = jest.fn();

  const createService = async (
    enabled: boolean,
  ): Promise<MailDeliveryService> => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        MailDeliveryService,
        { provide: MAIL_TRANSPORTER, useValue: { sendMail, verify } },
        {
          provide: MAIL_OPTIONS,
          useValue: { enabled, from },
        },
      ],
    }).compile();

    return moduleRef.get(MailDeliveryService);
  };

  beforeEach(() => {
    sendMail.mockReset();
    verify.mockReset();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    errorSpy.mockRestore();
    logSpy.mockRestore();
  });

  describe('onModuleInit', () => {
    it('проверяет SMTP-соединение, если отправка включена', async () => {
      service = await createService(true);
      verify.mockResolvedValue(true);

      await service.onModuleInit();

      expect(verify).toHaveBeenCalledTimes(1);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('SMTP-соединение проверено'),
      );
    });

    it('не проверяет SMTP, если отправка выключена', async () => {
      service = await createService(false);

      await service.onModuleInit();

      expect(verify).not.toHaveBeenCalled();
    });

    it('не падает, если SMTP недоступен, и логирует причину', async () => {
      service = await createService(true);
      verify.mockRejectedValue(new Error('SMTP is down'));

      await expect(service.onModuleInit()).resolves.toBeUndefined();

      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining('SMTP is down'),
      );
    });
  });

  it('отправляет письмо с темой и текстом', async () => {
    service = await createService(true);
    sendMail.mockResolvedValue({ messageId: '1' });

    await service.send('user@example.com', {
      subject: 'Новая заявка',
      text: 'Текст письма',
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

    await service.send('user@example.com', {
      subject: 'Тема',
      text: 'Текст',
    });

    expect(sendMail).not.toHaveBeenCalled();
  });

  it('пробрасывает ошибку SMTP вызывающему коду без своего лога', async () => {
    service = await createService(true);
    sendMail.mockRejectedValue(new Error('SMTP is down'));

    await expect(
      service.send('user@example.com', {
        subject: 'Тема',
        text: 'Текст',
      }),
    ).rejects.toThrow('SMTP is down');

    expect(errorSpy).not.toHaveBeenCalled();
  });
});
