const BASE64_DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/s;

const getFileExtension = (mimeType: string): string => {
  if (mimeType === 'image/jpeg') return 'jpg';
  return mimeType.split('/')[1] || 'png';
};

/**
 * Восстанавливает File из data url, который FileReader вернул при выборе
 * изображения на шаге регистрации.
 */
export const dataUrlToFile = (dataUrl: string, fileName: string): File => {
  const match = BASE64_DATA_URL_PATTERN.exec(dataUrl);
  if (!match) {
    throw new Error('Не удалось подготовить изображение к загрузке');
  }

  const [, mimeType, base64] = match;
  const binary = atob(base64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new File([bytes], fileName, { type: mimeType });
};

export const dataUrlsToFiles = (dataUrls: string[]): File[] =>
  dataUrls.map((dataUrl, index) => {
    const mimeType = BASE64_DATA_URL_PATTERN.exec(dataUrl)?.[1] ?? 'image/png';
    const extension = getFileExtension(mimeType);

    return dataUrlToFile(dataUrl, `skill-image-${index + 1}.${extension}`);
  });
