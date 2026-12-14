import { useEffect, useState } from "preact/hooks";
import {
  getOfflineUserId,
  listOfflineWrites,
  offlinePagesReadyFor,
  syncPendingWrites,
  type SyncResult,
} from "../lib/offline.ts";

type SyncState =
  | "checking"
  | "offline"
  | "syncing"
  | "pending"
  | "synced"
  | "error";

function recordLabel(count: number): string {
  return `${count} record${count === 1 ? "" : "s"}`;
}

export default function DashboardSyncStatus() {
  const [online, setOnline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [state, setState] = useState<SyncState>("checking");
  const [message, setMessage] = useState("");
  const [hasOfflineUser, setHasOfflineUser] = useState(false);
  const [offlinePagesReady, setOfflinePagesReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function applyResult(result?: SyncResult) {
      const isOnline = globalThis.navigator.onLine;
      const userId = getOfflineUserId();
      const allWrites = await listOfflineWrites();
      const queued = userId
        ? allWrites.filter((write) => write.payload.clientUserId === userId)
        : [];
      const queuedIds = new Set(queued.map((write) => write.id));
      const accountPending = result?.pending.filter((entry) =>
        queuedIds.has(entry.id)
      ) ?? [];
      if (!active) return;

      setOnline(isOnline);
      setHasOfflineUser(Boolean(userId));
      setOfflinePagesReady(offlinePagesReadyFor(userId));
      setPendingCount(queued.length);

      const noServerResponse = accountPending.some((entry) =>
        entry.status === undefined
      );
      if (!isOnline || noServerResponse) {
        setState("offline");
        setMessage(
          queued.length
            ? "Saved on this device. It will sync automatically when you reconnect."
            : "New entries will be saved on this device and sync when you reconnect.",
        );
      } else if (userId && result?.rejected.length) {
        setState("error");
        setMessage(result.rejected[0].message);
      } else if (queued.length) {
        setState("pending");
        setMessage(
          accountPending.some((entry) =>
              entry.status === 401 || entry.status === 403
            )
            ? "Sign in to the same account to sync these entries."
            : "The database has not confirmed these entries yet. Retrying automatically.",
        );
      } else {
        setState("synced");
        setMessage(
          result?.synced.length
            ? `${
              recordLabel(result.synced.length)
            } synced successfully to the database.`
            : "Your delivery and maintenance entries are up to date.",
        );
      }
    }

    async function refreshAndSync() {
      try {
        const userId = getOfflineUserId();
        const allWrites = await listOfflineWrites();
        const queued = userId
          ? allWrites.filter((write) => write.payload.clientUserId === userId)
          : [];
        if (!active) return;
        const isOnline = globalThis.navigator.onLine;
        setOnline(isOnline);
        setHasOfflineUser(Boolean(userId));
        setOfflinePagesReady(offlinePagesReadyFor(userId));
        setPendingCount(queued.length);

        if (!isOnline) {
          await applyResult();
          return;
        }
        if (!queued.length) {
          await applyResult();
          return;
        }

        setState("syncing");
        setMessage(`Syncing ${recordLabel(queued.length)} to the database.`);
        await applyResult(await syncPendingWrites());
      } catch (error) {
        console.error("Could not check dashboard sync status:", error);
        if (active) {
          setState("error");
          setMessage("Sync status could not be checked. Please try again.");
        }
      }
    }

    function handleSyncResult(event: Event) {
      void applyResult((event as CustomEvent<SyncResult>).detail).catch(
        (error) => {
          console.error("Could not refresh dashboard sync status:", error);
          if (active) {
            setState("error");
            setMessage("Sync status could not be checked. Please try again.");
          }
        },
      );
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") refreshAndSync();
    }

    function handleAccountReady() {
      void refreshAndSync();
    }

    function handleOfflineReady() {
      void refreshAndSync();
    }

    globalThis.addEventListener("online", refreshAndSync);
    globalThis.addEventListener("offline", refreshAndSync);
    globalThis.addEventListener("flexledger:sync-result", handleSyncResult);
    globalThis.addEventListener("flexledger:account-ready", handleAccountReady);
    globalThis.addEventListener("flexledger:offline-ready", handleOfflineReady);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    void refreshAndSync();

    return () => {
      active = false;
      globalThis.removeEventListener("online", refreshAndSync);
      globalThis.removeEventListener("offline", refreshAndSync);
      globalThis.removeEventListener(
        "flexledger:sync-result",
        handleSyncResult,
      );
      globalThis.removeEventListener(
        "flexledger:account-ready",
        handleAccountReady,
      );
      globalThis.removeEventListener(
        "flexledger:offline-ready",
        handleOfflineReady,
      );
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const title = state === "checking"
    ? "Checking sync status..."
    : state === "offline"
    ? pendingCount
      ? `Offline · ${recordLabel(pendingCount)} pending`
      : "Offline · no pending entries"
    : state === "syncing"
    ? `Syncing · ${recordLabel(pendingCount)} pending`
    : state === "pending"
    ? `Online · ${recordLabel(pendingCount)} pending`
    : state === "error"
    ? "Sync needs attention"
    : online
    ? "Online · all records synced"
    : "Offline";

  const icon = state === "synced" ? "✓" : state === "error" ? "!" : "↻";

  return (
    <div
      class={`sync-banner sync-banner-${state}`}
      role="status"
      aria-live="polite"
    >
      <span class="sync-check" aria-hidden="true">{icon}</span>
      <div>
        <strong>{title}</strong>
        <span>{message}</span>
        {online && hasOfflineUser && !offlinePagesReady && (
          <span class="offline-pages-message">
            Preparing the forms for offline use. Keep this page open while
            online.
          </span>
        )}
        {state === "offline" && hasOfflineUser &&
          (offlinePagesReady
            ? (
              <div class="offline-entry-actions">
                <a href="/blocks/new">＋ Delivery block</a>
                <a href="/expenses/new">＋ Maintenance log</a>
              </div>
            )
            : (
              <span class="offline-pages-message">
                Offline forms are not ready. Reconnect and keep this page open
                to prepare them.
              </span>
            ))}
      </div>
    </div>
  );
}
