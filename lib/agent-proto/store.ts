/**
 * Realtor panel prototype: browser storage.
 *
 * The Supabase project behind Home Hub is gone (its address no longer
 * resolves, checked 2026-12-21), so the prototype keeps everything in this
 * browser's IndexedDB. Photos are stored as Blobs, which IndexedDB handles
 * natively and which would blow straight through localStorage's ~5 MB cap.
 *
 * The static Broken Arrow page (public/broken-arrow/index.html) reads the same
 * database by name, so approved listings show up there in this browser.
 * Keep DB_NAME, the store names and the record shapes in step with it.
 */
import type { Agent, Listing } from "./types";

export const DB_NAME = "hh-agent-proto";
const VERSION = 1;
const AGENT = "agent";
const LISTINGS = "listings";

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AGENT)) db.createObjectStore(AGENT, { keyPath: "id" });
      if (!db.objectStoreNames.contains(LISTINGS))
        db.createObjectStore(LISTINGS, { keyPath: "ListingKey" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

function run<T>(
  store: string,
  mode: IDBTransactionMode,
  work: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = work(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      }),
  );
}

export async function getAgent(): Promise<Agent | null> {
  return (await run<Agent | undefined>(AGENT, "readonly", (s) => s.get("me"))) ?? null;
}

export function saveAgent(agent: Agent): Promise<IDBValidKey> {
  return run(AGENT, "readwrite", (s) => s.put(agent));
}

export async function listListings(): Promise<Listing[]> {
  const all = await run<Listing[]>(LISTINGS, "readonly", (s) => s.getAll());
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getListing(key: string): Promise<Listing | null> {
  return (await run<Listing | undefined>(LISTINGS, "readonly", (s) => s.get(key))) ?? null;
}

export function saveListing(listing: Listing): Promise<IDBValidKey> {
  return run(LISTINGS, "readwrite", (s) => s.put(listing));
}

export function deleteListing(key: string): Promise<undefined> {
  return run(LISTINGS, "readwrite", (s) => s.delete(key));
}

/** Wipes the prototype: agent profile and every listing. */
export async function resetAll(): Promise<void> {
  await run(AGENT, "readwrite", (s) => s.clear());
  await run(LISTINGS, "readwrite", (s) => s.clear());
}

export function newKey(): string {
  return crypto.randomUUID();
}

/**
 * Shrinks a photo to WebP with its longest side at most `max` px. Phones
 * shoot 4000px+ JPEGs; 2048px is plenty for a full-screen gallery and keeps
 * each photo around 300-500 KB.
 */
export async function toWebp(
  file: Blob,
  max = 2048,
  quality = 0.82,
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas support");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode"))),
      "image/webp",
      quality,
    ),
  );
  return { blob, width, height };
}
