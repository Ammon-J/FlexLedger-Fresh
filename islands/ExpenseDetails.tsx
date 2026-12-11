import { useEffect, useState } from "preact/hooks";

interface Expense {
  date: string;
  type: string;
  cost?: number;
  notes?: string;
}

interface ExpenseDetailsProps {
  id: string;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default function ExpenseDetails({ id }: ExpenseDetailsProps) {
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch(`/api/maintenance/${encodeURIComponent(id)}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        const result = await response.json() as {
          maintenance?: Expense;
          message?: string;
        };
        if (!response.ok) {
          setError(result.message ?? "The expense could not be loaded.");
          return;
        }
        if (!result.maintenance) {
          throw new Error("The expense response was empty.");
        }
        setExpense(result.maintenance);
      })
      .catch((cause) => {
        console.error("Could not load vehicle expense details:", cause);
        setError("The vehicle expense could not be loaded. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSave(event: Event) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    setError("");
    setSaving(true);
    try {
      const response = await fetch(
        `/api/maintenance/${encodeURIComponent(id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(
            Object.fromEntries(new FormData(form).entries()),
          ),
        },
      );
      const result = await response.json() as {
        maintenance?: Expense;
        message?: string;
      };
      if (!response.ok) {
        setError(result.message ?? "The expense could not be updated.");
        return;
      }
      if (!result.maintenance) {
        throw new Error("The updated expense response was empty.");
      }
      setExpense(result.maintenance);
      setEditing(false);
    } catch (cause) {
      console.error("Could not update vehicle expense:", cause);
      setError("The vehicle expense could not be updated. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!globalThis.confirm("Are you sure you want to delete this expense?")) {
      return;
    }
    setError("");
    setDeleting(true);
    try {
      const response = await fetch(
        `/api/maintenance/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        setError(result.message ?? "The expense could not be deleted.");
        return;
      }
      globalThis.location.assign("/expenses?deleted=1");
    } catch (cause) {
      console.error("Could not delete vehicle expense:", cause);
      setError("The vehicle expense could not be deleted. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <p class="block-detail-message">Loading vehicle expense...</p>;
  }

  if (!expense) {
    return (
      <div class="block-detail-message" role="alert">
        <p>{error}</p>
        {error.includes("Sign in") && (
          <a class="secondary-button" href="/login">Sign in</a>
        )}
      </div>
    );
  }

  if (editing) {
    return (
      <form
        class="auth-form block-detail-form expense-detail-form"
        onSubmit={handleSave}
      >
        <label>
          Service date<input
            name="date"
            type="date"
            defaultValue={expense.date.slice(0, 10)}
            required
          />
        </label>
        <label>
          Replaced or repaired<input
            name="type"
            type="text"
            maxLength={100}
            defaultValue={expense.type}
            required
          />
        </label>
        <label>
          Total cost
          <span class="expense-input-wrap">
            <span aria-hidden="true">$</span>
            <input
              name="cost"
              type="number"
              min="0"
              step="0.01"
              defaultValue={expense.cost ?? ""}
              required
            />
          </span>
        </label>
        <label>
          Notes <span class="optional">(optional)</span>
          <textarea
            name="notes"
            maxLength={1000}
            rows={4}
            defaultValue={expense.notes ?? ""}
          />
        </label>
        <div class="block-detail-form-actions">
          <button class="primary-button" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            class="secondary-button"
            type="button"
            onClick={() => {
              setError("");
              setEditing(false);
            }}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
        {error && <p class="form-error" role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <>
      <article class="block-detail-card expense-detail-card">
        <header class="block-detail-summary">
          <div>
            <span class="block-detail-kicker">VEHICLE MAINTENANCE</span>
            <h2>{expense.type}</h2>
          </div>
          <span class="block-detail-status">✓ Saved</span>
        </header>
        <div class="expense-detail-total">
          <span>Total cost</span>
          <strong>
            {expense.cost === undefined
              ? "Not recorded"
              : `$${expense.cost.toFixed(2)}`}
          </strong>
        </div>
        <dl class="block-detail-fields">
          <div>
            <dt>Service date</dt>
            <dd>{formatDate(expense.date)}</dd>
          </div>
          <div class="block-detail-notes">
            <dt>Notes</dt>
            <dd>
              {expense.notes?.trim() || "No notes added for this expense"}
            </dd>
          </div>
        </dl>
      </article>
      <div class="block-detail-actions">
        <button
          class="primary-button"
          type="button"
          onClick={() => {
            setError("");
            setEditing(true);
          }}
          disabled={deleting}
        >
          Edit expense
        </button>
        <button
          class="danger-button"
          type="button"
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Delete expense"}
        </button>
      </div>
      {error && (
        <p class="form-error block-detail-error" role="alert">{error}</p>
      )}
    </>
  );
}
