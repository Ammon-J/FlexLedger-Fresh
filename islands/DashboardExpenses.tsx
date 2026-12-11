import { useEffect, useState } from "preact/hooks";

interface Expense {
  _id: string;
  date: string;
  type: string;
  cost?: number;
  notes?: string;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletedNotice, setDeletedNotice] = useState(false);

  useEffect(() => {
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

    fetch("/api/maintenance", { credentials: "same-origin" })
      .then(async (response) => {
        if (response.status === 401) return null;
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
        return { maintenance };
      })
      .then((result) => {
        if (result) {
          setSignedIn(true);
          setExpenses(result.maintenance);
        }
      })
      .catch((cause) => {
        console.error("Could not load vehicle expenses:", cause);
        setError("Vehicle expenses could not be loaded. Please try again.");
      })
      .finally(() => setLoading(false));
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
        {signedIn && (
          <a class="section-action" href="/expenses/new">＋ Log expense</a>
        )}
      </div>
      {expenses.length > 0 && (
        <div class="block-list expense-list">
          {expenses.map((expense) => (
            <a
              class="block-card expense-card"
              href={`/expenses/${expense._id}`}
              key={expense._id}
            >
              <div>
                <strong>{formatDate(expense.date)}</strong>
                <span>{expense.type}</span>
              </div>
              <div class="block-values">
                <strong>
                  {expense.cost === undefined
                    ? "Cost not recorded"
                    : `$${expense.cost.toFixed(2)}`}
                </strong>
                <span>{expense.notes?.trim() || "View expense details"}</span>
              </div>
            </a>
          ))}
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
      {signedIn && (
        <div class="expense-bottom-action">
          <a class="primary-button" href="/expenses/new">
            ＋ Log vehicle expense
          </a>
        </div>
      )}
    </>
  );
}
