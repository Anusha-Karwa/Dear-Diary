/**
 * Photos are stored as Blobs in IndexedDB. Big camera photos are scaled down
 * (longest side 1600px, JPEG) so the planner stays light. PNGs with transparency
 * (e.g. custom stickers) keep their format.
 */
import { db, newId, stamp } from './db';
import type { Photo } from './types';

export async function resizeImage(file: Blob, maxSide = 1600, keepPng = false): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5e6) { bmp.close?.(); return file; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const type = keepPng ? 'image/png' : 'image/jpeg';
    return await new Promise<Blob>((res) => canvas.toBlob((b) => res(b ?? file), type, 0.85));
  } catch {
    return file; // unsupported format (e.g. HEIC in some browsers): keep the original
  }
}

/** Save image files for an owner (journal entry, bucket item…). Returns the new photo ids in order. */
export async function addPhotos(files: Iterable<File>, ownerType: string, ownerId: string): Promise<string[]> {
  const ids: string[] = [];
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const photo: Photo = { id: newId(), ...stamp(), blob: await resizeImage(f), ownerType, ownerId };
    await db.photos.add(photo);
    ids.push(photo.id);
  }
  return ids;
}

export const setCaption = (id: string, caption: string) => db.photos.update(id, { caption, updatedAt: Date.now() });
export const deletePhoto = (id: string) => db.photos.delete(id);
