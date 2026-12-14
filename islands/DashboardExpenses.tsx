import { useEffect, useState } from "preact/hooks";
import {
  getOfflineUserId,
  listOfflineWrites,
  offlinePagesReadyFor,
  type QueuedWrite,
} from "../lib/offline.ts";

interface Expense {
  _id: string;
  clientMutationId?: string;
  date: string;
  type: string;
  cost?: number;
  notes?: string;
  pendingSync?: boolean;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function queuedExpense(write: QueuedWrite): Expense | undefined {
  const { payload } = write;
  const date = payload.date;
  if (
    typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    typeof payload.type !== "string" || !payload.type.trim()
  ) {
    return undefined;
  }
  const cost = numberValue(payload.cost);
  return {
    _id: write.id,
    clientMutationId: write.id,
    date,
    type: payload.type,
    ...(cost === undefined ? {} : { cost }),
    ...(typeof payload.notes === "string" ? { notes: payload.notes } : {}),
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

export default function DashboardExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [online, setOnline] = useState(true);
  const [offlinePagesReady, setOfflinePagesReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletedNotice, setDeletedNotice] = useState(false);

  useEffect(() => {
    let active = true;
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

    async function loadExpenses() {
      setLoading(true);
      setError("");
      try {
        const userId = getOfflineUserId();
        const writes = await listOfflineWrites();
        const localExpenses = userId
          ? writes.filter((write) =>
            write.endpoint === "/api/maintenance" &&
            write.payload.clientUserId === userId
          ).map(queuedExpense).filter((expense): expense is Expense =>
            Boolean(expense)
          )
          : [];
        if (!active) return;
        setSignedIn(Boolean(userId));
        setOnline(globalThis.navigator.onLine);
        setOfflinePagesReady(offlinePagesReadyFor(userId));
        setExpenses(localExpenses);

        const response = await fetch("/api/maintenance", {
          credentials: "same-origin",
        });
        if (response.status === 401) return;
        const result = await response.json() as {
          maintenance?: Expense[];
          message?: string;
        };
        if (!response.ok) {
          throw new Error(result.message ?? "Expenses could not be loaded.");
        }
        const maintenance = result.maintenance;
        if (!maintenance) {
          throw new Error("The expenses response was empty.");
        }
        if (!active) return;
        setSignedIn(true);
        const serverIds = new Set(
          maintenance.map((expense) => expense.clientMutationId).filter(
            (id): id is string => Boolean(id),
          ),
        );
        setExpenses([
          ...localExpenses.filter((expense) =>
            !serverIds.has(expense.clientMutationId ?? "")
          ),
          ...maintenance.map((expense) => ({
            ...expense,
            pendingSync: false,
          })),
        ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)));
      } catch (cause) {
        if (!active) return;
        if (globalThis.navigator.onLine) {
          console.error("Could not load vehicle expenses:", cause);
          setError("Vehicle expenses could not be loaded. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    function handleRefresh() {
      void loadExpenses();
    }

    void loadExpenses();
    globalThis.addEventListener("flexledger:sync-result", handleRefresh);
    globalThis.addEventListener("flexledger:account-ready", handleRefresh);
    globalThis.addEventListener("flexledger:offline-ready", handleRefresh);
    globalThis.addEventListener("online", handleRefresh);
    globalThis.addEventListener("offline", handleRefresh);

    return () => {
      active = false;
      globalThis.removeEventListener("flexledger:sync-result", handleRefresh);
      globalThis.removeEventListener("flexledger:account-ready", handleRefresh);
      globalThis.removeEventListener("flexledger:offline-ready", handleRefresh);
      globalThis.removeEventListener("online", handleRefresh);
      globalThis.removeEventListener("offline", handleRefresh);
    };
  }, []);

  const totalCost = expenses.reduce(
    (total, expense) => total + (expense.cost ?? 0),
    0,
  );

  return (
    <>
      {deletedNotice && (
        <div class="block-deleted-notice" role="status">
          <span>The vehicle expense was successfully deleted.</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setDeletedNotice(false)}
          >
            ×
          </button>
        </div>
      )}
      {error && (
        <p class="form-error expense-load-error" role="alert">{error}</p>
      )}
      {expenses.length > 0 && (
        <div class="stats-grid expense-stats">
          <div class="stat-card">
            <span>Total maintenance costs</span>
            <strong>${totalCost.toFixed(2)}</strong>
            <small>
              {expenses.length} expense{expenses.length === 1 ? "" : "s"} logged
            </small>
          </div>
          <div class="stat-card">
            <span>Most recent service</span>
            <strong>{formatDate(expenses[0].date)}</strong>
            <small>{expenses[0].type}</small>
          </div>
        </div>
      )}
      <div class="section-heading">
        <h2>Maintenance logs</h2>
        {signedIn && (online || offlinePagesReady) && (
          <a class="section-action" href="/expenses/new">＋ Log expense</a>
        )}
      </div>
      {signedIn && !online && !offlinePagesReady && (
        <p class="offline-pages-message">
          Reconnect and keep this page open to prepare the entry forms for
          offline use.
        </p>
      )}
      {expenses.length > 0 && (
        <div class="block-list expense-list">
          {expenses.map((expense) => {
            const content = (
              <>
                <div>
                  <strong>{formatDate(expense.date)}</strong>
                  <span>{expense.type}</span>
                  {expense.pendingSync && (
                    <span class="record-sync-status">Not synced yet</span>
                  )}
                </div>
                <div class="block-values">
                  <strong>
                    {expense.cost === undefined
                      ? "Cost not recorded"
                      : `$${expense.cost.toFixed(2)}`}
                  </strong>
                  <span>{expense.notes?.trim() || "View expense details"}</span>
                </div>
              </>
            );
            return expense.pendingSync
              ? (
                <div
                  class="block-card expense-card pending-block-card"
                  key={expense._id}
                >
                  {content}
                </div>
              )
              : (
                <a
                  class="block-card expense-card"
                  href={`/expenses/${expense._id}`}
                  key={expense._id}
                >
                  {content}
                </a>
              );
          })}
        </div>
      )}
      {!loading && expenses.length === 0 && signedIn && (
        <div class="empty-state expense-empty-state">
          <span class="empty-state-icon">＋</span>
          <h2>No maintenance logs yet</h2>
          <p>
            Keep track of repairs, replacements, and what they cost.
          </p>
          <a class="primary-button" href="/expenses/new">
            Log your first expense
          </a>
        </div>
      )}
      {!signedIn && !loading && (
        <div class="signed-out-actions">
          <a class="secondary-button block-signin" href="/login">
            Sign in to view your vehicle expenses
          </a>
          <a class="signup-prompt" href="/signup">
            New to FlexLedger? Create an account
          </a>
        </div>
      )}
      {loading && <p class="expense-loading">Loading vehicle expenses...</p>}
      {signedIn && (online || offlinePagesReady) && (
        <div class="expense-bottom-action">
          <a class="primary-button" href="/expenses/new">
            ＋ Log vehicle expense
          </a>
        </div>
      )}
    </>
  );
}
