import { Injectable } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';

// Files uploaded via POST /files/upload are stored under a UUID-based filename.
// Only these paths are eligible for automatic deletion.
const UPLOAD_IMAGE_PATTERN =
  /^\/uploads\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(?:jpg|png|gif|webp))$/i;

@Injectable()
export class FilesService {
  getUploadedFilename(url: string): string | null {
    return UPLOAD_IMAGE_PATTERN.exec(url)?.[1] ?? null;
  }

  async deleteUploadedImage(url: string): Promise<void> {
    const filename = this.getUploadedFilename(url);
    if (!filename) {
      return;
    }

    const filePath = join(process.cwd(), 'public', 'uploads', filename);
    try {
      await unlink(filePath);
    } catch (error) {
      // A file that was already deleted does not prevent deleting its skill.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
