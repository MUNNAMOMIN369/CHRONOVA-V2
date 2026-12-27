import type { CustomSound } from "@/types";
import { createId } from "@/utils/id";

/** Uploaded audio lives in IndexedDB; localStorage only keeps its name. */

const DATABASE = "chronova";
const STORE = "sounds";
export const MAX_SOUND_BYTES = 10 * 1024 * 1024;

export const isCustomSound = (id: string) => id.startsWith("custom:");

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser does not allow saved sounds."));
      return;
    }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open sound storage."));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const readCustomSound = (id: string): Promise<Blob | undefined> =>
  run<Blob | undefined>("readonly", (store) => store.get(id));

export async function saveCustomSound(file: File): Promise<CustomSound> {
  const id = `custom:${createId()}`;
  await run("readwrite", (store) => store.put(file, id));
  const name = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 40);
  return { id, name: name || "Untitled sound" };
}

export async function deleteCustomSound(id: string): Promise<void> {
  await run("readwrite", (store) => store.delete(id));
}
