import { useEffect, useState } from "preact/hooks";
import {
  getOfflineUserId,
  listOfflineWrites,
  offlinePagesReadyFor,
  type QueuedWrite,
} from "../lib/offline.ts";

interface Block {
  _id: string;
  clientMutationId?: string;
  date: string;
  startOdometer: number;
  endOdometer: number;
  milesDriven?: number;
  earnings?: number;
  routeNotes?: string;
  pendingSync?: boolean;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function queuedBlock(write: QueuedWrite): Block | undefined {
  const { payload } = write;
  const date = payload.date;
  const startOdometer = numberValue(payload.startOdometer);
  const endOdometer = numberValue(payload.endOdometer);
  if (
    typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    startOdometer === undefined || endOdometer === undefined
  ) {
    return undefined;
  }
  const earnings = numberValue(payload.earnings);
  return {
    _id: write.id,
    clientMutationId: write.id,
    date,
    startOdometer,
    endOdometer,
    milesDriven: endOdometer - startOdometer,
    ...(earnings === undefined ? {} : { earnings }),
    ...(typeof payload.routeNotes === "string"
      ? { routeNotes: payload.routeNotes }
      : {}),
    pendingSync: true,
  };
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default function DashboardBlocks() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [online, setOnline] = useState(true);
  const [offlinePagesReady, setOfflinePagesReady] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    const updateOnline = () => setOnline(globalThis.navigator.onLine);
    updateOnline();
    globalThis.addEventListener("online", updateOnline);
    globalThis.addEventListener("offline", updateOnline);

    const url = new URL(globalThis.location.href);
    if (url.searchParams.get("deleted") === "1") {
      setDeletedNotice(true);
      url.searchParams.delete("deleted");
      globalThis.history.replaceState(
        globalThis.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }

    async function loadBlocks() {
      try {
        const userId = getOfflineUserId();
        const writes = await listOfflineWrites();
        const localBlocks = userId
          ? writes.filter((write) =>
            write.endpoint === "/api/blocks" &&
            write.payload.clientUserId === userId
          ).map(queuedBlock).filter((block): block is Block => Boolean(block))
          : [];
        if (!active) return;
        setSignedIn(Boolean(userId));
        setOfflinePagesReady(offlinePagesReadyFor(userId));
        setBlocks(localBlocks);

        const response = await fetch("/api/blocks", {
          credentials: "same-origin",
        });
        if (response.status === 401) return;
        const result = await response.json() as { blocks?: Block[] };
        if (!response.ok || !Array.isArray(result.blocks)) {
          throw new Error("Delivery blocks could not be loaded.");
        }
        if (!active) return;
        setSignedIn(true);
        const serverIds = new Set(
          result.blocks.map((block) => block.clientMutationId).filter(
            (id): id is string => Boolean(id),
          ),
        );
        setBlocks([
          ...localBlocks.filter((block) =>
            !serverIds.has(block.clientMutationId ?? "")
          ),
          ...result.blocks.map((block) => ({ ...block, pendingSync: false })),
        ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)));
      } catch (cause) {
        if (!active) return;
        if (globalThis.navigator.onLine) {
          console.error("Could not load delivery blocks:", cause);
        }
      }
    }

    function handleRefresh() {
      void loadBlocks();
    }

    void loadBlocks();
    globalThis.addEventListener("flexledger:sync-result", handleRefresh);
    globalThis.addEventListener("flexledger:account-ready", handleRefresh);
    globalThis.addEventListener("flexledger:offline-ready", handleRefresh);

    return () => {
      active = false;
      globalThis.removeEventListener("online", updateOnline);
      globalThis.removeEventListener("offline", updateOnline);
      globalThis.removeEventListener("flexledger:sync-result", handleRefresh);
      globalThis.removeEventListener("flexledger:account-ready", handleRefresh);
      globalThis.removeEventListener("flexledger:offline-ready", handleRefresh);
    };
  }, []);

  const totalMiles = blocks.reduce(
    (total, block) =>
      total + (block.milesDriven ?? block.endOdometer - block.startOdometer),
    0,
  );
  const totalEarnings = blocks.reduce(
    (total, block) => total + (block.earnings ?? 0),
    0,
  );
  const canAddOffline = online || offlinePagesReady;

  return (
    <>
      {deletedNotice && (
        <div class="block-deleted-notice" role="status">
          <span>The delivery block was successfully deleted.</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setDeletedNotice(false)}
          >
            ×
          </button>
        </div>
      )}
      {blocks.length > 0 && (
        <div class="stats-grid">
          <div class="stat-card">
            <span>Miles driven</span>
            <strong>{totalMiles.toLocaleString()} mi</strong>
            <small>
              {blocks.length} delivery block{blocks.length === 1 ? "" : "s"}
            </small>
          </div>
          <div class="stat-card">
            <span>Earnings</span>
            <strong>${totalEarnings.toFixed(2)}</strong>
            <small>From your blocks</small>
          </div>
        </div>
      )}
      <div class="section-heading">
        <h2>Delivery blocks</h2>
        {signedIn && canAddOffline && (
          <a class="section-action" href="/blocks/new">＋ Add Delivery Block</a>
        )}
      </div>
      {signedIn && !online && !offlinePagesReady && (
        <p class="offline-pages-message">
          Reconnect and keep this page open to prepare the entry forms for
          offline use.
        </p>
      )}
      {blocks.length > 0 && (
        <div class="block-list">
          {blocks.map((block) => {
            const miles = block.milesDriven ??
              block.endOdometer - block.startOdometer;
            const content = (
              <>
                <div>
                  <strong>{formatDate(block.date)}</strong>
                  <span>{miles.toLocaleString()} total miles</span>
                  {block.pendingSync && (
                    <span class="record-sync-status">Not synced yet</span>
                  )}
                </div>
                <div class="block-values">
                  <strong>${(block.earnings ?? 0).toFixed(2)}</strong>
                  <span>
                    {block.startOdometer.toLocaleString()} →{" "}
                    {block.endOdometer.toLocaleString()}
                  </span>
                </div>
              </>
            );
            return block.pendingSync
              ? (
                <div
                  class="block-card pending-block-card"
                  key={block._id}
                >
                  {content}
                </div>
              )
              : (
                <a
                  class="block-card"
                  href={`/blocks/${block._id}`}
                  key={block._id}
                >
                  {content}
                </a>
              );
          })}
        </div>
      )}
      {!signedIn && online && (
        <div class="signed-out-actions">
          <a class="secondary-button block-signin" href="/login">
            Sign in to view your delivery blocks
          </a>
          <a class="signup-prompt" href="/signup">
            New to FlexLedger? Create an account
          </a>
        </div>
      )}
    </>
  );
}
