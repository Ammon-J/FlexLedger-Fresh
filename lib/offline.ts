export type QueuedWrite = {
  id: string;
  endpoint: "/api/blocks" | "/api/maintenance";
  payload: Record<string, unknown>;
  createdAt: number;
};

export type SyncResult = {
  synced: string[];
  pending: { id: string; message: string; status?: number }[];
  rejected: { id: string; message: string }[];
};

export const OFFLINE_CACHE_NAME = "flexledger-v3";
export const OFFLINE_USER_ID_KEY = "flexledger-user-id";
export const OFFLINE_PAGES_READY_KEY = "flexledger-offline-pages-ready";

const DATABASE_NAME = "flexledger-offline";
const STORE_NAME = "outbox";
let syncInProgress: Promise<SyncResult> | undefined;

function safeLocalStorageGet(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function getOfflineUserId(): string | null {
  return safeLocalStorageGet(OFFLINE_USER_ID_KEY);
}

export function offlinePagesReadyFor(userId: string | null): boolean {
  return userId !== null &&
    safeLocalStorageGet(OFFLINE_PAGES_READY_KEY) ===
      `${OFFLINE_CACHE_NAME}:${userId}`;
}

function openOutbox(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Could not open the offline outbox."));
    request.onblocked = () =>
      reject(new Error("The offline outbox is blocked by another tab."));
  });
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("The offline write was aborted."));
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("The offline write failed."));
  });
}

async function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Could not read the offline outbox."));
  });
}

export async function enqueueOfflineWrite(
  endpoint: QueuedWrite["endpoint"],
  payload: Record<string, unknown>,
): Promise<QueuedWrite> {
  const write: QueuedWrite = {
    id: crypto.randomUUID(),
    endpoint,
    payload,
    createdAt: Date.now(),
  };
  const database = await openOutbox();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).add(write);
    await transactionComplete(transaction);
  } finally {
    database.close();
  }
  void registerBackgroundSync();
  return write;
}

export async function listOfflineWrites(): Promise<QueuedWrite[]> {
  const database = await openOutbox();
  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionComplete(transaction);
    const writes = await requestResult(
      transaction.objectStore(STORE_NAME).getAll() as IDBRequest<
        QueuedWrite[]
      >,
    );
    await done;
    return writes.sort((a, b) => a.createdAt - b.createdAt);
  } finally {
    database.close();
  }
}

async function removeOfflineWrite(id: string): Promise<void> {
  const database = await openOutbox();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    await transactionComplete(transaction);
  } finally {
    database.close();
  }
}

async function responseMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" && body !== null && "message" in body &&
      typeof body.message === "string"
    ) {
      return body.message;
    }
  } catch {
    // Error responses are not required to contain JSON.
  }
  return `The server rejected this entry (${response.status}).`;
}

export function syncPendingWrites(): Promise<SyncResult> {
  if (syncInProgress) {
    return syncInProgress.then(async (result) => {
      const attempted = new Set([
        ...result.synced,
        ...result.pending.map((entry) => entry.id),
        ...result.rejected.map((entry) => entry.id),
      ]);
      const hasNewWrites = (await listOfflineWrites()).some((write) =>
        !attempted.has(write.id)
      );
      return hasNewWrites ? await syncPendingWrites() : result;
    });
  }

  syncInProgress = syncOutbox().finally(() => {
    syncInProgress = undefined;
  });
  return syncInProgress;
}

async function syncOutbox(): Promise<SyncResult> {
  const result: SyncResult = { synced: [], pending: [], rejected: [] };
  const attempted = new Set<string>();
  while (true) {
    const writes = (await listOfflineWrites()).filter((write) =>
      !attempted.has(write.id)
    );
    if (!writes.length) break;

    for (const write of writes) {
      attempted.add(write.id);
      try {
        const response = await fetch(write.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            ...write.payload,
            clientMutationId: write.id,
          }),
        });
        if (response.ok || response.status === 409) {
          await removeOfflineWrite(write.id);
          result.synced.push(write.id);
        } else {
          const message = await responseMessage(response);
          if (
            response.status >= 400 && response.status < 500 &&
            response.status !== 401 && response.status !== 403 &&
            response.status !== 408 && response.status !== 429
          ) {
            await removeOfflineWrite(write.id);
            result.rejected.push({ id: write.id, message });
          } else {
            result.pending.push({
              id: write.id,
              message,
              status: response.status,
            });
          }
        }
      } catch {
        result.pending.push({
          id: write.id,
          message: "No connection. This entry is saved on this device.",
        });
      }
    }
  }
  return result;
}

async function registerBackgroundSync(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncManager = Reflect.get(registration, "sync");
    if (
      typeof syncManager === "object" && syncManager !== null &&
      typeof Reflect.get(syncManager, "register") === "function"
    ) {
      await Reflect.apply(
        Reflect.get(syncManager, "register"),
        syncManager,
        ["flexledger-outbox"],
      );
    }
  } catch (error) {
    console.error("Could not schedule background sync:", error);
  }
}
