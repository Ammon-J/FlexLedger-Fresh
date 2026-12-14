// Import CSS files here for hot module reloading to work.
import "./assets/styles.css";
import "./assets/auth.css";
import "./assets/dashboard.css";
import "./assets/landing.css";
import "./assets/account.css";
import {
  OFFLINE_CACHE_NAME,
  OFFLINE_PAGES_READY_KEY,
  OFFLINE_USER_ID_KEY,
  syncPendingWrites,
} from "./lib/offline.ts";

let retryTimer: ReturnType<typeof setTimeout> | undefined;
const offlineSetupPaths = new Set([
  "/dashboard",
  "/expenses",
  "/blocks/new",
  "/expenses/new",
]);
const offlinePageMarkers: Record<string, string> = {
  "/dashboard": "Your day, accounted for.",
  "/expenses": "Keep your vehicle in good shape.",
  "/blocks/new": 'name="startOdometer"',
  "/expenses/new": 'name="type"',
};
const assetImportPattern =
  /(?:\bfrom\s*|\bimport\s*\(?)(["'])((?:\.{1,2}|\/assets|\/_fresh)\/[^"']+)\1/g;
const inlineAssetPattern =
  /["'](\/(?:assets|_fresh)\/[^"']+\.(?:js|css|svg|png|woff2?))["']/g;

function syncOutbox() {
  void syncPendingWrites().then((result) => {
    globalThis.dispatchEvent(
      new CustomEvent("flexledger:sync-result", { detail: result }),
    );
    const shouldRetry = result.pending.some((entry) =>
      entry.status === undefined || entry.status >= 500 ||
      entry.status === 408 || entry.status === 429
    );
    if (retryTimer !== undefined) clearTimeout(retryTimer);
    if (shouldRetry && globalThis.navigator.onLine) {
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        syncOutbox();
      }, 10_000);
    }
    if (result.pending.length || result.rejected.length) {
      console.warn("Some offline entries still need attention:", result);
    }
  }).catch((error) => {
    console.error("Could not sync offline entries:", error);
  });
}

async function cacheAsset(
  url: string,
  cache: Cache,
  cachedUrls: Set<string>,
): Promise<void> {
  const assetUrl = new URL(url, globalThis.location.origin);
  if (
    assetUrl.origin !== globalThis.location.origin ||
    !/^\/(?:assets|_fresh)\/.+\.(?:js|css|svg|png|woff2?)$/.test(
      assetUrl.pathname,
    ) ||
    cachedUrls.has(assetUrl.href)
  ) {
    return;
  }
  cachedUrls.add(assetUrl.href);

  const request = new Request(assetUrl, { credentials: "same-origin" });
  const response = await fetch(request, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(
      `Could not prepare offline asset ${assetUrl.pathname} (${response.status}).`,
    );
  }
  await cache.put(request, response.clone());

  const contentType = response.headers.get("content-type") ?? "";
  if (assetUrl.pathname.endsWith(".js") || contentType.includes("javascript")) {
    const source = await response.text();
    for (const match of source.matchAll(assetImportPattern)) {
      if (match[2]) {
        await cacheAsset(new URL(match[2], assetUrl).href, cache, cachedUrls);
      }
    }
  } else if (
    assetUrl.pathname.endsWith(".css") || contentType.includes("text/css")
  ) {
    const source = await response.text();
    const urls = source.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g);
    for (const match of urls) {
      if (match[2] && !match[2].startsWith("data:")) {
        await cacheAsset(new URL(match[2], assetUrl).href, cache, cachedUrls);
      }
    }
  }
}

async function cacheOfflinePage(
  path: string,
  cache: Cache,
  cachedUrls: Set<string>,
): Promise<void> {
  const pageUrl = new URL(path, globalThis.location.origin);
  const pageRequest = new Request(pageUrl, { credentials: "same-origin" });
  const cachedPage = await cache.match(pageRequest);
  const response = cachedPage ??
    await fetch(pageRequest, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(
      `Could not prepare offline page ${path} (${response.status}).`,
    );
  }

  const html = await response.clone().text();
  if (!html.includes(offlinePageMarkers[path])) {
    throw new Error(
      `The offline response for ${path} was not the expected page.`,
    );
  }
  const pageDocument = new DOMParser().parseFromString(html, "text/html");
  const inlineAssets = Array.from(
    pageDocument.querySelectorAll<HTMLScriptElement>("script:not([src])"),
  ).flatMap((script) =>
    Array.from((script.textContent ?? "").matchAll(inlineAssetPattern)).map(
      (match) => new URL(match[1], globalThis.location.origin).href,
    )
  );
  const assets = [
    ...Array.from(
      pageDocument.querySelectorAll<HTMLScriptElement>("script[src]"),
    ).map((script) => script.src),
    ...Array.from(
      pageDocument.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"], link[rel="modulepreload"], link[rel="preload"][as="script"]',
      ),
    ).map((link) => link.href),
    ...inlineAssets,
  ];
  for (const asset of new Set(assets)) {
    await cacheAsset(asset, cache, cachedUrls);
  }
  if (!cachedPage) await cache.put(pageRequest, response.clone());
}

async function prepareOfflinePages(): Promise<void> {
  if (!globalThis.navigator.onLine) return;
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
    });
    if (response.status === 401) {
      if (!globalThis.navigator.onLine) return;
      globalThis.localStorage.removeItem(OFFLINE_USER_ID_KEY);
      globalThis.localStorage.removeItem(OFFLINE_PAGES_READY_KEY);
      globalThis.dispatchEvent(new Event("flexledger:account-ready"));
      return;
    }
    if (!response.ok) {
      throw new Error(`Could not verify offline access (${response.status}).`);
    }

    const result = await response.json() as {
      user?: { id?: unknown };
    };
    if (typeof result.user?.id !== "string") {
      throw new Error("The authenticated user ID was missing.");
    }
    globalThis.localStorage.setItem(OFFLINE_USER_ID_KEY, result.user.id);
    globalThis.dispatchEvent(new Event("flexledger:account-ready"));

    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const cachedUrls = new Set<string>();
    for (
      const path of [
        "/dashboard",
        "/expenses",
        "/blocks/new",
        "/expenses/new",
      ]
    ) {
      await cacheOfflinePage(path, cache, cachedUrls);
    }
    globalThis.localStorage.setItem(
      OFFLINE_PAGES_READY_KEY,
      `${OFFLINE_CACHE_NAME}:${result.user.id}`,
    );
    globalThis.dispatchEvent(new Event("flexledger:offline-ready"));
  } catch (error) {
    console.error("Could not prepare signed-in pages for offline use:", error);
  }
}

if (typeof window !== "undefined") {
  globalThis.addEventListener("online", syncOutbox);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncOutbox();
  });
  globalThis.addEventListener("load", () => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", {
        updateViaCache: "none",
      }).then(() => {
        syncOutbox();
        if (offlineSetupPaths.has(globalThis.location.pathname)) {
          void prepareOfflinePages();
        }
      }).catch((error) => {
        console.error("Could not register the offline service worker:", error);
      });
    }
    syncOutbox();
  });
}
