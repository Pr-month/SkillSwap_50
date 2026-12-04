import type { Express } from 'express';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { FilesController } from './files.controller';

jest.mock('node:fs/promises', () => ({
  mkdir: jest.fn(),
  writeFile: jest.fn(),
}));

const mockMkdir = jest.mocked(mkdir);
const mockWriteFile = jest.mocked(writeFile);

function createFile(mimetype = 'image/png'): Express.Multer.File {
  const buffer = Buffer.from('image bytes');

  return {
    fieldname: 'file',
    originalname: 'original-name.png',
    encoding: '7bit',
    mimetype,
    size: buffer.length,
    buffer,
    stream: Readable.from([buffer]),
    destination: '',
    filename: '',
    path: '',
  };
}

describe('FilesController', () => {
  const controller = new FilesController();
  const uploadsDirectory = join(process.cwd(), 'public', 'uploads');

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it.each([
    ['image/jpeg', 'jpg'],
    ['image/png', 'png'],
    ['image/gif', 'gif'],
    ['image/webp', 'webp'],
  ])('stores %s as .%s and returns its public URL', async (mimetype, ext) => {
    const file = createFile(mimetype);

    const { url } = await controller.upload(file);

    expect(url).toMatch(new RegExp(`^/uploads/[a-f0-9-]{36}\\.${ext}$`));
    expect(mockMkdir).toHaveBeenCalledWith(uploadsDirectory, {
      recursive: true,
    });
    expect(mockWriteFile).toHaveBeenCalledWith(
      join(uploadsDirectory, basename(url)),
      file.buffer,
      { flag: 'wx' },
    );
  });

  it('gives uploads with the same original filename distinct URLs', async () => {
    const file = createFile();

    const first = await controller.upload(file);
    const second = await controller.upload(file);

    expect(first.url).not.toBe(second.url);
  });

  it('does not write the file when creating the uploads directory fails', async () => {
    const error = new Error('Cannot create uploads directory');
    mockMkdir.mockRejectedValueOnce(error);

    await expect(controller.upload(createFile())).rejects.toBe(error);
    expect(mockWriteFile).not.toHaveBeenCalled();
  });

  it('rejects the upload when writing the file fails', async () => {
    const error = new Error('Cannot write uploaded file');
    mockWriteFile.mockRejectedValueOnce(error);

    await expect(controller.upload(createFile())).rejects.toBe(error);
  });
});
