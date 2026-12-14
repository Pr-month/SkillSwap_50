import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FilesService } from './files.service';

describe('FilesService', () => {
  const image = '/uploads/123e4567-e89b-12d3-a456-426614174000.png';
  let filesService: FilesService;
  let tempRoot: string;
  let cwdSpy: jest.SpyInstance;

  beforeEach(async () => {
    filesService = new FilesService();
    tempRoot = await mkdtemp(join(tmpdir(), 'skill-swap-files-'));
    await mkdir(join(tempRoot, 'public', 'uploads'), { recursive: true });
    cwdSpy = jest.spyOn(process, 'cwd').mockReturnValue(tempRoot);
  });

  afterEach(async () => {
    cwdSpy.mockRestore();
    await rm(tempRoot, { recursive: true, force: true });
  });

  it('deletes an uploaded image from public/uploads', async () => {
    const path = join(tempRoot, 'public', 'uploads', image.split('/').pop()!);
    await writeFile(path, 'image contents');

    await filesService.deleteUploadedImage(image);

    await expect(readFile(path)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('allows deleting a file which is already absent', async () => {
    await expect(
      filesService.deleteUploadedImage(image),
    ).resolves.toBeUndefined();
  });

  it('never deletes arbitrary paths or external images', async () => {
    const protectedPath = join(tempRoot, 'protected.txt');
    await writeFile(protectedPath, 'keep');

    await filesService.deleteUploadedImage('/uploads/../../protected.txt');
    await filesService.deleteUploadedImage('https://example.com/image.png');
    await filesService.deleteUploadedImage('/uploads/protected.txt');

    await expect(readFile(protectedPath, 'utf8')).resolves.toBe('keep');
  });

  it('only accepts images with the generated upload filename format', () => {
    expect(filesService.getUploadedFilename(image)).toBe(
      '123e4567-e89b-12d3-a456-426614174000.png',
    );
    expect(filesService.getUploadedFilename('/uploads/avatar.png')).toBeNull();
    expect(
      filesService.getUploadedFilename('/uploads/../../image.png'),
    ).toBeNull();
  });
});
