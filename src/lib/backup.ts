/**
 * Export everything to one JSON file (photos/stickers as base64 data URLs)
 * and import it back. The import replaces all current data.
 */
import { db } from './db';

const BLOB_TAG = '__blob__';
interface TaggedBlob { [BLOB_TAG]: string } // data URL

const blobToDataURL = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

const dataURLToBlob = async (url: string) => (await fetch(url)).blob();

/** Walk a value, converting Blobs ↔ tagged data URLs */
async function mapBlobs(v: unknown, dir: 'out' | 'in'): Promise<unknown> {
  if (dir === 'out' && v instanceof Blob) return { [BLOB_TAG]: await blobToDataURL(v) } satisfies TaggedBlob;
  if (dir === 'in' && v && typeof v === 'object' && BLOB_TAG in v) return dataURLToBlob((v as TaggedBlob)[BLOB_TAG]);
  if (Array.isArray(v)) return Promise.all(v.map((x) => mapBlobs(x, dir)));
  if (v && typeof v === 'object' && !(v instanceof Blob)) {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = await mapBlobs(x, dir);
    return out;
  }
  return v;
}

export async function exportAll(): Promise<Blob> {
  const tables: Record<string, unknown[]> = {};
  for (const t of db.tables) tables[t.name] = (await mapBlobs(await t.toArray(), 'out')) as unknown[];
  const json = JSON.stringify({ app: 'planner-2027', version: 1, exportedAt: new Date().toISOString(), tables });
  return new Blob([json], { type: 'application/json' });
}

export async function downloadBackup() {
  const blob = await exportAll();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `planner-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importAll(file: File) {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'planner-2027' || typeof data.tables !== 'object') throw new Error('This doesn\'t look like a planner backup.');
  const converted: Record<string, unknown[]> = {};
  for (const [name, rows] of Object.entries(data.tables as Record<string, unknown[]>)) {
    converted[name] = (await mapBlobs(rows, 'in')) as unknown[];
  }
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear();
      if (converted[t.name]?.length) await t.bulkPut(converted[t.name]);
    }
  });
}
