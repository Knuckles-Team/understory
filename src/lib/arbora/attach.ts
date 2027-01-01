import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { invokeConfirmed } from './call';
import { ArboraError } from './client';
import { unwrap } from './held';

export interface Attachment {
  name: string;
  mimeType: string;
  base64: string;
}

const IMAGES = ['image/png', 'image/jpeg', 'image/webp'];
const TEXTS = ['text/plain', 'text/markdown'];

/** One photo or file of the person; null when none was chosen. */
export async function pickAttachment(): Promise<Attachment | null> {
  const picked = await File.pickFileAsync({ mimeTypes: [...IMAGES, ...TEXTS] });
  if (picked.canceled) return null;
  const file = picked.result;
  return { name: file.name, mimeType: file.type, base64: await file.base64() };
}

/**
 * The part of a message for an attachment (UNDERSTORY-SURFACES-R053): a picture
 * is uploaded and named by its digest, a text goes with the message.
 */
export async function attachmentPart(file: Attachment): Promise<Record<string, unknown>> {
  const { mimeType, base64 } = file;
  if (TEXTS.includes(mimeType)) return { kind: 'file', file: { mimeType, bytes: base64 } };
  if (!IMAGES.includes(mimeType)) {
    throw new ArboraError('FILE_TYPE', 0, false, {}, 'Arbora takes pictures (PNG, JPEG, WebP) and plain text.');
  }
  const receipt = unwrap(
    await invokeConfirmed('a2a.media.upload', { media_type: mimeType, data: base64 }, Crypto.randomUUID()),
  ) as { digest: string };
  return { kind: 'file', file: { mimeType, uri: `media:${receipt.digest}` } };
}
