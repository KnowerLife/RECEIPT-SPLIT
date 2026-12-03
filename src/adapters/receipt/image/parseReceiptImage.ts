import type { Receipt } from '../../../domain/model/types';
import { parseReceiptText } from '../pdf/parsePdf';

export async function ocrImageFile(file: File): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('rus+eng', 1, {
    logger: () => {},
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

export async function parseReceiptImage(file: File): Promise<Receipt> {
  const text = await ocrImageFile(file);
  const receipt = parseReceiptText(text);
  receipt.meta.source = 'manual';
  if (receipt.items.length === 0) {
    throw new Error(
      'Не удалось распознать позиции на изображении. Попробуйте более чёткое фото или загрузите PDF/HTML.',
    );
  }
  return receipt;
}
