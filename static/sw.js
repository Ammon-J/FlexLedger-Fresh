const CACHE_NAME = "flexledger-v3";
const CORE_ASSETS = [
  "/manifest.json",
  "/offline.html",
  "/app-icon.svg",
];
const DATABASE_NAME = "flexledger-offline";
const STORE_NAME = "outbox";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) =>
            key.startsWith("flexledger-") && key !== CACHE_NAME
          ).map((key) => caches.delete(key)),
        )
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const isOfflinePage = pathname === "/dashboard" ||
    pathname === "/expenses" ||
    pathname === "/blocks/new" ||
    pathname === "/expenses/new";
  const isStaticAsset = pathname.startsWith("/_fresh/") ||
    pathname.startsWith("/assets/") ||
    pathname === "/manifest.json" ||
    pathname === "/app-icon.svg";
  if (request.mode !== "navigate" && !isStaticAsset && !isOfflinePage) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cacheKey = isOfflinePage ? pathname : request;

    try {
      const response = await fetch(request);
      if (
        response.ok &&
        !response.redirected &&
        (isStaticAsset || isOfflinePage)
      ) {
        await cache.put(cacheKey, response.clone());
      }
      return response;
    } catch {
      let cached = await cache.match(cacheKey, {
        ignoreSearch: true,
        ignoreVary: true,
      });
      if (!cached && isOfflinePage) {
        const keys = await cache.keys();
        const match = keys.find((entry) => {
          const entryPath = new URL(entry.url).pathname.replace(/\/+$/, "") ||
            "/";
          return entryPath === pathname;
        });
        if (match) {
          cached = await cache.match(match, { ignoreVary: true });
        }
      }
      if (cached) {
        if (isOfflinePage) {
          return new Response(await cached.arrayBuffer(), {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }
        return cached;
      }
      if (request.mode === "navigate") {
        const offlinePage = await cache.match("/offline.html");
        if (offlinePage) return offlinePage;
      }
      return new Response("Offline", { status: 503 });
    }
  })());
});

function openOutbox() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function listOutbox() {
  return openOutbox().then((database) =>
    new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve({ database, writes: request.result });
      request.onerror = () => {
        database.close();
        reject(request.error);
      };
    })
  );
}

function deleteOutboxEntry(database, id) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function syncOutbox() {
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  if (windows.length) return;

  const { database, writes } = await listOutbox();
  try {
    for (const write of writes.sort((a, b) => a.createdAt - b.createdAt)) {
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
        await deleteOutboxEntry(database, write.id);
      } else if (response.status >= 500) {
        throw new Error(`Offline sync failed with status ${response.status}.`);
      }
    }
  } finally {
    database.close();
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag === "flexledger-outbox") {
    event.waitUntil(syncOutbox());
  }
});
